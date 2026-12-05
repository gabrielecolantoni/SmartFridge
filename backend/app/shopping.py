"""Persistent shopping list and deterministic replenishment rules."""
from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated, Literal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator
from sqlalchemy import Boolean, Float, ForeignKey, Integer, String, UniqueConstraint, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from .database import Base, get_db
from .models import InventoryBatch, Product

router = APIRouter(prefix="/shopping", tags=["Lista della spesa"])
Unit = Literal["g", "ml", "pcs"]
Amount = Annotated[float, Field(gt=0, le=1_000_000_000, allow_inf_nan=False)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]


class ShoppingItem(Base):
    __tablename__ = "shopping_items"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    product_id: Mapped[int | None] = mapped_column(ForeignKey("products.id"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(200))
    quantity: Mapped[float] = mapped_column(Float)
    unit: Mapped[str] = mapped_column(String(20))
    purchased: Mapped[bool] = mapped_column(Boolean, default=False)
    note: Mapped[str] = mapped_column(String(300), default="")
    source: Mapped[str] = mapped_column(String(20), default="manual")


class StockTarget(Base):
    __tablename__ = "shopping_stock_targets"
    __table_args__ = (UniqueConstraint("product_id", "unit"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    unit: Mapped[str] = mapped_column(String(20))
    target_quantity: Mapped[float] = mapped_column(Float)


class ItemCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    product_id: int | None = Field(default=None, gt=0)
    name: Name | None = None
    quantity: Amount
    unit: Unit
    note: Note = ""

    @model_validator(mode="after")
    def check_name(self):
        if self.product_id is None and self.name is None:
            raise ValueError("Indicare un prodotto oppure un nome")
        return self


class ItemUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    quantity: Amount | None = None
    purchased: bool | None = None
    note: Note | None = None

    @model_validator(mode="after")
    def non_null(self):
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("I campi modificati non possono essere null")
        return self


class TargetInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    target_quantity: Amount


def item_dict(item, product=None):
    return {"id": item.id, "product_id": item.product_id,
            "name": product.name if product else item.name,
            "brand": product.brand if product else None,
            "quantity": item.quantity, "unit": item.unit,
            "purchased": item.purchased, "note": item.note, "source": item.source}


def list_items(db):
    return [item_dict(item, product) for item, product in db.execute(
        select(ShoppingItem, Product).outerjoin(Product, ShoppingItem.product_id == Product.id)
        .order_by(ShoppingItem.purchased, ShoppingItem.id)
    )]


def require_product(db, product_id):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(404, "Prodotto non trovato")
    return product


def require_item(db, item_id):
    item = db.get(ShoppingItem, item_id)
    if item is None:
        raise HTTPException(404, "Voce non trovata")
    return item


def decimal(value):
    return Decimal(str(value))


def calculate_targets(db, today=None):
    today = today or datetime.now(ZoneInfo("Europe/Rome")).date()
    # Inventory and pending quantities are never mixed across products or units.
    stock = {}
    for pid, unit, quantity, expiry in db.execute(
        select(InventoryBatch.product_id, InventoryBatch.unit,
               InventoryBatch.quantity_remaining, InventoryBatch.expiry_date)
        .where(InventoryBatch.quantity_remaining > 0)
    ):
        amounts = stock.setdefault((pid, unit), [Decimal(0), Decimal(0), Decimal(0)])
        index = 1 if expiry is None else 2 if expiry < today else 0
        amounts[index] += decimal(quantity)
    pending = {}
    for item in db.scalars(select(ShoppingItem).where(
        ShoppingItem.purchased.is_(False), ShoppingItem.product_id.is_not(None)
    )):
        key = (item.product_id, item.unit)
        pending[key] = pending.get(key, Decimal(0)) + decimal(item.quantity)
    result = []
    for target, product in db.execute(
        select(StockTarget, Product).join(Product, StockTarget.product_id == Product.id)
        .order_by(Product.name, StockTarget.unit, StockTarget.id)
    ):
        key = (target.product_id, target.unit)
        known, unknown, expired = stock.get(key, [Decimal(0)] * 3)
        planned = pending.get(key, Decimal(0))
        missing = max(Decimal(0), decimal(target.target_quantity) - known - unknown - planned)
        result.append({
            "product_id": product.id, "name": product.name, "brand": product.brand,
            "unit": target.unit, "target_quantity": target.target_quantity,
            "nonexpired_quantity": float(known), "unknown_expiry_quantity": float(unknown),
            "expired_quantity": float(expired), "pending_quantity": float(planned),
            "suggested_quantity": float(missing),
        })
    return result


@router.get("/items")
def get_items(db: Session = Depends(get_db)):
    return list_items(db)


@router.post("/items", status_code=201)
def create_item(body: ItemCreate, db: Session = Depends(get_db)):
    product = require_product(db, body.product_id) if body.product_id is not None else None
    item = ShoppingItem(product_id=body.product_id,
                        name=product.name if product else body.name,
                        quantity=body.quantity, unit=body.unit, note=body.note,
                        purchased=False, source="manual")
    db.add(item)
    db.commit()
    db.refresh(item)
    return item_dict(item, product)


@router.patch("/items/{item_id}")
def update_item(item_id: int, body: ItemUpdate, db: Session = Depends(get_db)):
    item = require_item(db, item_id)
    for key, value in body.model_dump(exclude_unset=True).items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return item_dict(item, db.get(Product, item.product_id) if item.product_id else None)


@router.delete("/items/{item_id}", status_code=204)
def delete_item(item_id: int, db: Session = Depends(get_db)):
    db.delete(require_item(db, item_id))
    db.commit()
    return Response(status_code=204)


@router.delete("/purchased", status_code=204)
def clear_purchased(db: Session = Depends(get_db)):
    for item in db.scalars(select(ShoppingItem).where(ShoppingItem.purchased.is_(True))):
        db.delete(item)
    db.commit()
    return Response(status_code=204)


@router.get("/targets")
def get_targets(db: Session = Depends(get_db)):
    return calculate_targets(db)


@router.put("/targets/{product_id}/{unit}")
def set_target(product_id: int, unit: Unit, body: TargetInput, db: Session = Depends(get_db)):
    # SQLite serializes target upserts and acceptance against stock changes.
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    require_product(db, product_id)
    target = db.scalar(select(StockTarget).where(
        StockTarget.product_id == product_id, StockTarget.unit == unit))
    if target is None:
        target = StockTarget(product_id=product_id, unit=unit)
        db.add(target)
    target.target_quantity = body.target_quantity
    db.commit()
    return next(row for row in calculate_targets(db)
                if row["product_id"] == product_id and row["unit"] == unit)


@router.delete("/targets/{product_id}/{unit}", status_code=204)
def delete_target(product_id: int, unit: Unit, db: Session = Depends(get_db)):
    target = db.scalar(select(StockTarget).where(
        StockTarget.product_id == product_id, StockTarget.unit == unit))
    if target is None:
        raise HTTPException(404, "Scorta obiettivo non trovata")
    db.delete(target)
    db.commit()
    return Response(status_code=204)


@router.get("/recommendations")
def recommendations(db: Session = Depends(get_db)):
    return [row for row in calculate_targets(db) if row["suggested_quantity"] > 0]


@router.post("/recommendations/{product_id}/{unit}/accept", status_code=201)
def accept_recommendation(product_id: int, unit: Unit, body: TargetInput,
                          db: Session = Depends(get_db)):
    # Recalculate in the same write transaction. A repeated/stale click cannot
    # create a duplicate recommendation or silently change the quantity.
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    product = require_product(db, product_id)
    row = next((r for r in calculate_targets(db)
                if r["product_id"] == product_id and r["unit"] == unit), None)
    if row is None or row["suggested_quantity"] <= 0 or decimal(row["suggested_quantity"]) != decimal(body.target_quantity):
        raise HTTPException(409, "Suggerimento cambiato: aggiorna la lista e riprova")
    item = ShoppingItem(product_id=product_id, name=product.name,
                        quantity=row["suggested_quantity"], unit=unit, purchased=False,
                        note="Reintegro scorta obiettivo", source="recommendation")
    db.add(item)
    db.commit()
    db.refresh(item)
    return item_dict(item, product)
