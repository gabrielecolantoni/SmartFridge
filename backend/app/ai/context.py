"""Read-only, bounded inventory snapshots for the local assistant."""
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import Decimal
import json
import re
import unicodedata
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from ..database import SessionLocal
from ..models import InventoryBatch, Product
from .schemas import ChatRequest
from ..shopping import calculate_targets, list_items

LOCAL_TZ = ZoneInfo("Europe/Rome")
# Character budget is deliberately conservative; it is not a tokenizer.
MAX_CONTEXT_CHARS = 2200
MAX_INPUT_CHARS = 3400
COLUMNS = (
    "id", "nome", "marca", "categoria", "luogo", "unità",
    "non_scaduti", "senza_data", "scaduti", "entro_7_giorni", "prima_scadenza"
)
STOP_WORDS = set(
    "che cosa quali quale quanto quanta quanti quante come posso potrei "
    "voglio vorrei devo oggi domani della dello delle degli nella nello "
    "delle sono avere abbiamo ancora attualmente rimane rimangono "
    "prodotto prodotti alimento alimenti ingredienti comprare cucinare "
    "consumare scadenza scadenze scaduti scaduto scaduta scadute "
    "prima spesa ricetta inventario tutti tutto tutte disponibile disponibili "
    "dopo con per dal dei del una uno gli alla delle mio mia miei mie "
    "frigorifero".split()
)


class InventoryContextError(Exception):
    pass


def terms(text: str) -> set[str]:
    normalized = unicodedata.normalize("NFKD", text.casefold())
    normalized = "".join(c for c in normalized if not unicodedata.combining(c))
    normalized = re.sub(r"\bfrigorifer[oi]\b", "frigo", normalized)
    return {word for word in re.findall(r"[a-z0-9]+", normalized)
            if len(word) >= 3 and word not in STOP_WORDS}


def overlap(query: set[str], fields: set[str]) -> int:
    # Basic plural matching for Italian terms (e.g. zucchina/zucchine).
    return sum(any(q == f or (len(q) >= 5 and len(f) >= 5 and q[:-1] == f[:-1])
                   for f in fields) for q in query)


def quantity(value: Decimal) -> str:
    return format(value.normalize(), "f")


def compact(value) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


@dataclass(frozen=True)
class InventoryContext:
    date: str
    total_groups: int
    rows: list[list]
    total_products: int
    included_products: int
    shopping: dict | None = None

    def metadata(self) -> dict:
        return {
            "date": self.date,
            "total_groups": self.total_groups,
            "included_groups": len(self.rows),
            "total_products": self.total_products,
            "included_products": self.included_products,
            "partial": len(self.rows) < self.total_groups,
        }

    def as_prompt(self) -> str:
        # All values are data, including names imported from external sources.
        return compact({**self.metadata(), "rows": self.rows, **({"shopping": self.shopping} if self.shopping is not None else {})})

    def as_dict(self) -> dict:
        return {**self.metadata(), "columns": list(COLUMNS), "rows": self.rows, **({"shopping": self.shopping} if self.shopping is not None else {})}


def build_inventory_context(db: Session, request: ChatRequest,
                            today: date | None = None,
                            max_chars: int = MAX_CONTEXT_CHARS) -> InventoryContext:
    today = today or datetime.now(LOCAL_TZ).date()
    deadline = today + timedelta(days=7)
    # A single SELECT gives a consistent snapshot; no writes or lazy loads.
    batches = db.execute(
        select(Product.id, Product.name, Product.brand, Product.category,
               InventoryBatch.location, InventoryBatch.unit,
               InventoryBatch.quantity_remaining, InventoryBatch.expiry_date)
        .join(InventoryBatch, InventoryBatch.product_id == Product.id)
        .where(InventoryBatch.quantity_remaining > 0)
        .order_by(Product.id, InventoryBatch.unit, InventoryBatch.location, InventoryBatch.id)
    )
    groups = {}
    for pid, name, brand, category, location, unit, remaining, expiry in batches:
        key = (pid, unit, location)
        if key not in groups:
            groups[key] = {
                "fields": [pid, name, brand or "", category or "", location, unit],
                "nonexpired": Decimal(0), "unknown": Decimal(0),
                "expired": Decimal(0), "soon": Decimal(0), "next": None,
            }
        group = groups[key]
        amount = Decimal(str(remaining))
        if expiry is None:
            group["unknown"] += amount
        elif expiry < today:
            group["expired"] += amount
        else:
            group["nonexpired"] += amount
            if expiry <= deadline:
                group["soon"] += amount
            if group["next"] is None or expiry < group["next"]:
                group["next"] = expiry

    # Select whole products (all their units and locations) or omit them.
    products = {}
    for key, group in groups.items():
        products.setdefault(key[0], []).append(group)
    current_terms = terms(request.message)
    previous_terms = terms(" ".join(m.content for m in request.history[-6:] if m.role == "user"))

    def priority(item):
        pid, items = item
        names = terms(" ".join(str(x) for x in items[0]["fields"][1:4]))
        places = terms(" ".join(g["fields"][4] for g in items))
        dates = [g["next"] for g in items if g["next"] is not None]
        return (-overlap(current_terms, names), -overlap(current_terms, places),
                -overlap(previous_terms, names), -overlap(previous_terms, places),
                -int(any(g["expired"] > 0 for g in items)),
                min(dates, default=date.max), pid)

    def row(group):
        return [*group["fields"], quantity(group["nonexpired"]),
                quantity(group["unknown"]), quantity(group["expired"]),
                quantity(group["soon"]),
                group["next"].isoformat() if group["next"] else None]

    budget = min(max_chars, MAX_INPUT_CHARS - len(request.message))
    budget = max(0, budget)
    shopping = None
    # Include shopping facts only for shopping-related requests; no write tools.
    shopping_words = {"spesa", "comprare", "acquistare", "acquisti", "lista", "reintegrare", "scorte", "scorta", "rifornire", "comperare", "comprato", "acquistato"}
    words = set(re.findall(r"[a-z]+", request.message.casefold()))
    if words & shopping_words:
        pending = [i for i in list_items(db) if not i["purchased"]]
        suggestions = [r for r in calculate_targets(db, today) if r["suggested_quantity"] > 0]
        shopping = {"pending_count": len(pending), "suggestion_count": len(suggestions), "pending": [], "suggestions": []}
        # Reserve at most ~800 characters for shopping, keep inventory budget intact overall.
        for key, values in (("pending", [[i["name"], i["quantity"], i["unit"]] for i in pending]),
                            ("suggestions", [[r["name"], r["suggested_quantity"], r["unit"], r["unknown_expiry_quantity"]] for r in suggestions])):
            for value in values:
                shopping[key].append(value)
                if len(compact(shopping)) > 800:
                    shopping[key].pop()
        shopping["partial"] = len(shopping["pending"]) < len(pending) or len(shopping["suggestions"]) < len(suggestions)
    selected = []
    included = 0

    def snapshot(rows, count):
        return InventoryContext(today.isoformat(), len(groups), rows, len(products), count, shopping)

    for _, items in sorted(products.items(), key=priority):
        candidate = selected + [row(group) for group in items]
        if len(snapshot(candidate, included + 1).as_prompt()) <= budget:
            selected = candidate
            included += 1
    return snapshot(selected, included)


def load_inventory_context(request: ChatRequest) -> InventoryContext:
    # Release the session before CPU-heavy generation, including streaming.
    try:
        with SessionLocal() as db:
            return build_inventory_context(db, request)
    except SQLAlchemyError as exc:
        raise InventoryContextError("Inventario temporaneamente non disponibile") from exc
