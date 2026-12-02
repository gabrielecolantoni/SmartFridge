from datetime import date, timedelta, datetime, timezone
from typing import Literal
from zoneinfo import ZoneInfo
from pydantic import BaseModel, ConfigDict, Field

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .database import get_db
from . import models, schemas

router = APIRouter(
    tags=["Gestione Inventario"]
)

#Lotti in scadenza
@router.get("/inventory/expiring")
def get_expiring_inventory(
    days: int = Query(default=7, ge=0, le=365),
    db: Session = Depends(get_db)
):
    today = date.today()
    end_date = today + timedelta(days=days)

    batches = (
        db.query(models.InventoryBatch)
        .filter(
            models.InventoryBatch.expiry_date.isnot(None),
            models.InventoryBatch.expiry_date <= end_date,
            models.InventoryBatch.quantity_remaining > 0
        ).order_by(models.InventoryBatch.expiry_date)
        .all()
    )

    return [
        {
            "batch_id": batch.id,
            "product": batch.product.name,
            "quantity_remaining": batch.quantity_remaining,
            "unit": batch.unit,
            "expiry_date": batch.expiry_date,
            "location": batch.location,
            "days_to_expiry": (
                batch.expiry_date - today
            ).days
        } for batch in batches
    ]

#Riepilogo della disponibilità
@router.get("/inventory/summary")
def inventory_summary(
    db: Session = Depends(get_db)
):
    batches = (
        db.query(models.InventoryBatch)
        .filter(
            models.InventoryBatch.quantity_remaining > 0
        ).all()
    )

    summary = {}

    for batch in batches:
        key = (batch.product_id, batch.unit)

        if key not in summary:
            summary[key] = {
                "product_id": batch.product_id,
                "product": batch.product.name,
                "unit": batch.unit,
                "total_quantity": 0.0,
                "batch_count": 0
            }

        summary[key]["total_quantity"] += (
            batch.quantity_remaining
        )

        summary[key]["batch_count"] += 1

    return list(summary.values())

# Modifica di un lotto
@router.patch(
    "/inventory/{batch_id}",
    response_model=schemas.InventoryBatchResponse
)
def update_inventory_batch(
    batch_id: int,
    changes: schemas.InventoryBatchUpdate,
    db: Session = Depends(get_db)
):

    batch = (
        db.query(models.InventoryBatch)
        .filter(models.InventoryBatch.id == batch_id)
        .first()
    )

    if not batch:
        raise HTTPException(
            status_code = 404,
            detail="Lotto non trovato"
        )

    update_data = changes.model_dump(
        exclude_unset=True
    )

    non_nullable_fields = {
        "quantity_initial",
        "quantity_remaining",
        "purchase_date",
        "location"
    }

    for field in non_nullable_fields:
        if field in update_data and update_data[field] is None:
            raise HTTPException(
                status_code=422,
                detail=f"{field} non può essere null"
            )

    initial = update_data.get(
        "quantity_initia",
        batch.quantity_initial
    )

    remaining = update_data.get(
        "quantity_remaining",
        batch.quantity_remaining
    )

    if remaining > initial:
        raise HTTPException(
            status_code=422,
            detail="La quantità rimanente non può superare quella iniziale"
        )

    for field, value in update_data.items():
        setattr(batch, field, value)

    db.commit()
    db.refresh(batch)

    return batch

# Gestione Inventario
@router.post(
    "/inventory",
    response_model=schemas.InventoryBatchResponse,
    status_code=201
)
def add_inventory(
    batch: schemas.InventoryBatchCreate,
    db: Session = Depends(get_db)
):

    product = db.query(models.Product).filter(
        models.Product.id == batch.product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    new_batch = models.InventoryBatch(
        **batch.model_dump(),
        quantity_remaining=batch.quantity_initial
    )

    db.add(new_batch)
    db.commit()
    db.refresh(new_batch)

    return new_batch


class DiscardRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    expected_quantity: float = Field(gt=0, allow_inf_nan=False)
    reason: Literal["expired", "other"]


@router.post("/inventory/{batch_id}/discard")
def discard_inventory_batch(
    batch_id: int,
    request: DiscardRequest,
    db: Session = Depends(get_db),
):
    # Serialize with FEFO/cancellation and reject stale confirmations.
    try:
        db.connection().exec_driver_sql("BEGIN IMMEDIATE")
        batch = db.get(models.InventoryBatch, batch_id)
        if batch is None:
            raise HTTPException(404, "Lotto non trovato")
        if batch.quantity_remaining <= 0 or batch.quantity_remaining != request.expected_quantity:
            raise HTTPException(409, "La disponibilità è cambiata. Aggiorna l'inventario prima di confermare.")
        today = datetime.now(ZoneInfo("Europe/Rome")).date()
        if request.reason == "expired" and (batch.expiry_date is None or batch.expiry_date >= today):
            raise HTTPException(409, "Il lotto non risulta scaduto. Aggiorna l'inventario.")
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        event = models.DiscardEvent(
            batch_id=batch.id, product_id=batch.product_id,
            quantity=batch.quantity_remaining, unit=batch.unit,
            reason=request.reason, discarded_at=now,
        )
        db.add(event)
        batch.quantity_remaining = 0
        alert = db.query(models.ExpiryAlert).filter_by(batch_id=batch.id).first()
        if alert is not None and alert.is_active:
            alert.is_active = False
            alert.updated_at = now
        db.flush()
        result = {
            "discard_id": event.id, "batch_id": batch.id,
            "quantity_discarded": event.quantity, "unit": event.unit,
            "quantity_remaining": 0, "reason": event.reason,
        }
        db.commit()
        return result
    except Exception:
        db.rollback()
        raise
