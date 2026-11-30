from collections import defaultdict
from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from .database import get_db
from . import models

router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard SmartFridge"]
)

LOCAL_TZ = ZoneInfo("Europe/Rome")

def get_expiry_status(expiry_date, today, days):
    if expiry_date is None:
        return "no_expiry"

    remaining = (expiry_date - today).days

    if remaining < 0:
        return "expired"

    if remaining == 0:
        return "expiring_today"

    if remaining <= days:
        return "expiring_soon"

    return "ok"


@router.get("/inventory")
def get_inventory_dashboard(
    days: int = Query(default=7, ge=0, le=365),
    db: Session = Depends(get_db)
):
    today = datetime.now(LOCAL_TZ).date()

    batches = (
        db.query(models.InventoryBatch)
        .filter(
            models.InventoryBatch.quantity_remaining > 0
        )
        .all()
    )

    product_ids = set()

    quantities = defaultdict(float)

    expiry_count = {
        "expired": 0,
        "expiring_today": 0,
        "expiring_soon": 0,
        "ok": 0,
        "no_expiry": 0
    }

    locations = {}

    for batch in batches:
        product_ids.add(batch.product_id)

        quantity = batch.quantity_remaining
        unit = batch.unit
        location = batch.location

        quantities[unit] += quantity

        if location not in locations:
            locations[location] = {
                "batches": 0,
                "product_ids": set(),
                "quantities_by_unit": defaultdict(float)
            }

        loc = locations[location]

        loc["batches"] += 1
        loc["product_ids"].add(batch.product_id)
        loc["quantities_by_unit"][unit] += quantity

        status = get_expiry_status(
            batch.expiry_date,
            today,
            days
        )

        expiry_count[status] += 1

    location_result = {}

    for name, data in sorted(locations.items()):
        location_result[name] = {
            "batches": data["batches"],
            "products": len(data["product_ids"]),
            "quantities_by_unit": {
                unit: round(value, 3)
                for unit, value in sorted(
                    data["quantities_by_unit"].items()
                )
            }
        }

    return {
        "today": today.isoformat(),
        "warning_days": days,
        "total_products": len(product_ids),
        "total_batches": len(batches),
        "quantities_by_unit": {
            unit: round(value, 3)
            for unit, value in sorted(quantities.items())
        },
        "expiry_counts": expiry_count,
        "locations": location_result
    }