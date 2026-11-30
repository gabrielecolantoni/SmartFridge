from datetime import date, datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import update
from sqlalchemy.orm import Session

from .database import get_db
from . import models, schemas
from .consumptions import calculate_nutrition

router = APIRouter(
    tags=["Consumi automatici FEFO"]
)

@router.post("/consumption/fefo", status_code=201)
def create_fefo_consumption(
    request: schemas.FefoConsumptionCreate,
    db: Session = Depends(get_db)
):
    try:
        db.connection().exec_driver_sql("BEGIN IMMEDIATE")

        product = (
            db.query(models.Product)
            .filter(
                models.Product.id == request.product_id
            )
            .first()
        )

        if not product:
            raise HTTPException(
                status_code=404,
                detail="Prodotto non trovato"
            )

        today = date.today()

        query = (
            db.query(models.InventoryBatch)
            .filter(
                models.InventoryBatch.product_id == request.product_id,
                models.InventoryBatch.unit == request.unit,
                models.InventoryBatch.quantity_remaining > 0
            )
        )

        if not request.include_expired:
            query = query.filter(
                (
                    models.InventoryBatch.expiry_date >= today
                )
                |
                (
                    models.InventoryBatch.expiry_date.is_(None)
                )
            )

        batches = (
            query.order_by(
                models.InventoryBatch.expiry_date.is_(None),

                models.InventoryBatch.expiry_date.asc(),

                models.InventoryBatch.purchase_date.asc(),

                models.InventoryBatch.id.asc()
            ).all()
        )

        total_available = sum(
            batch.quantity_remaining
            for batch in batches
        )

        if total_available + 1e-9 < request.quantity:
            raise HTTPException(
                status_code=409,
                detail={
                    "message": "Qauntità insufficiente",
                    "requested": request.quantity,
                    "available": round(total_available, 6),
                    "unit": request.unit
                }
            )

        remaining_to_consume = request.quantity
        movements = []

        nutrition_totals = {
            "kcal": 0.0,
            "protein": 0.0,
            "carbs": 0.0,
            "fat": 0.0
        }

        nutrition_complete = {
            key: True for key in nutrition_totals
        }

        timestamp = datetime.now(
            timezone.utc
        ).replace(tzinfo=None)

        operation_id = str(uuid4())

        for batch in batches:

            if remaining_to_consume <= 1e-9:
                break

            quantity_to_take = min(
                batch.quantity_remaining,
                remaining_to_consume
            )

            if quantity_to_take <= 0:
                continue

            result = db.execute(
                update(models.InventoryBatch)
                .where(
                    models.InventoryBatch.id == batch.id,
                    models.InventoryBatch.quantity_remaining >= quantity_to_take
                )
                .values(
                    quantity_remaining=(
                        models.InventoryBatch.quantity_remaining - quantity_to_take
                    )
                )
            )

            if result.rowcount != 1:
                raise HTTPException(
                    status_code=409,
                    detail="Inventario modificato durante il consumo"
                )

            nutrition = calculate_nutrition(
                product,
                quantity_to_take,
                batch.unit
            )

            event = models.ConsumptionEvent(
                batch_id=batch.id,
                product_id=product.id,
                quantity=quantity_to_take,
                unit=batch.unit,
                consumed_at=timestamp,
                kcal=nutrition["kcal"],
                protein=nutrition["protein"],
                carbs=nutrition["carbs"],
                fat=nutrition["fat"],
                operation_id=operation_id
            )

            db.add(event)

            movements.append({
                "batch_id": batch.id,
                "quantity": quantity_to_take,
                "unit": batch.unit,
                "expiry_date": (
                    batch.expiry_date.isoformat()
                    if batch.expiry_date
                    else None
                )
            })

            for key in nutrition_totals:
                value = nutrition[key]

                if value is None:
                    nutrition_complete[key] = False
                else:
                    nutrition_totals[key] += value

            remaining_to_consume -= quantity_to_take

        if remaining_to_consume >= 1e-9:
            raise HTTPException(
                status_code=409,
                detail="Consumo incompleto: operazione annulata"
            )

        db.commit()

        for key in nutrition_totals:
            if nutrition_complete[key]:
                nutrition_totals[key] = round(
                    nutrition_totals[key], 3
                )
            else:
                nutrition_totals[key] = None

        return {
            "operation_id": operation_id,
            "product_id": product.id,
            "product": product.name,
            "quantity_consumed": request.quantity,
            "unit": request.unit,
            "batches_used": len(movements),
            "movements": movements,
            "nutrition": nutrition_totals,
            "consumed_at": (
                timestamp.replace(
                    tzinfo=timezone.utc
                ).isoformat().replace("+00:00", "Z")
            )
        }
    except Exception:
        db.rollback()
        raise

@router.get("/consumption/operation/{operation_id}")
def get_fefo_operation(
    operation_id: str,
    db: Session = Depends(get_db)
):
    events = (
        db.query(models.ConsumptionEvent)
        .filter(
            models.ConsumptionEvent.operation_id == operation_id
        )
        .order_by(models.ConsumptionEvent.id.asc())
        .all()
    )

    if not events:
        raise HTTPException(
            status_code=404,
            detail="Operazione FEFO non trovata"
        )

    product = db.get(
        models.Product,
        events[0].product_id
    )

    movements = []
    nutrition_totals = {
        "kcal": 0.0,
        "protein": 0.0,
        "carbs": 0.0,
        "fat": 0.0
    }

    nutrition_complete = {
        key: True for key in nutrition_totals
    }

    quantity_total = 0.0
    quantity_active = 0.0

    for event in events:
        batch = db.get(
            models.InventoryBatch,
            event.batch_id
        )

        if event.product_id != events[0].product_id:
            raise HTTPException(
                status_code=409,
                detail="Prodotti non coerenti nell'operazione"
            )

        if event.unit != events[0].unit:
            raise HTTPException(
                status_code=409,
                detail="Unità non coerenti nell'operazione"
            )

        quantity_total += event.quantity

        if not event.is_cancelled:
            quantity_active += event.quantity

        movements.append({
            "event_id": event.id,
            "batch_id": event.batch_id,
            "quantity": event.quantity,
            "unit": event.unit,
            "expiry_date": (
                batch.expiry_date.isoformat()
                if batch and batch.expiry_date
                else None
            ),
            "is_cancelled": event.is_cancelled,
            "cancelled_at": (
                event.cancelled_at.isoformat() + "Z"
                if event.cancelled_at
                else None
            )
        })

        if event.is_cancelled:
            continue

        for key in nutrition_totals:
            value = getattr(event, key)

            if value is None:
                nutrition_complete[key] = False
            else:
                nutrition_totals[key] += value

    for key in nutrition_totals:
        if nutrition_complete[key]:
            nutrition_totals[key] = round(
                nutrition_totals[key], 3
            )
        else:
            nutrition_totals[key] = None

    if all(event.is_cancelled for event in events):
        status = "cancelled"
    elif any(event.is_cancelled for event in events):
        status = "partially_cancelled"
    else:
        status = "active"

    timestamp = events[0].consumed_at

    if timestamp.tzinfo is None:
        timestamp = timestamp.replace(
            tzinfo=timezone.utc
        )

    return {
        "operation_id": operation_id,
        "product_id": events[0].product_id,
        "product": product.name if product else None,
        "quantity_consumed": round(quantity_total, 6),
        "quantity_active": round(quantity_active, 6),
        "unit": events[0].unit,
        "batches_used": len(events),
        "status": status,
        "movements": movements,
        "nutrition": nutrition_totals,
        "consumed_at": (
            timestamp.isoformat().replace("+00:00", "Z")
        )
    }

@router.post("/consumed/operation/{operation_id}/cancel")
def cancel_fefo_operation(
    operation_id: str,
    db: Session = Depends(get_db)
):
    try:
        db.connection().exec_driver_sql("BEGIN IMMEDIATE")

        events = (
            db.query(models.ConsumptionEvent)
            .filter(
                models.ConsumptionEvent.operation_id == operation_id
            )
            .order_by(models.ConsumptionEvent.id.asc())
            .all()
        )

        if not events:
            raise HTTPException(
                status_code=404,
                detail="Operazione FEFO non trovata"
            )

        active_events = [
            event for event in events
            if not event.is_cancelled
        ]

        if not active_events:
            raise HTTPException(
                status_code=409,
                detail="Operazione già annullata"
            )

        batches = {}

        for event in active_events:
            batch = db.get(
                models.InventoryBatch,
                event.batch_id
            )

            if batch is None:
                raise HTTPException(
                    status_code=409,
                    detail=f"Lotto {event.batch_id} non trovato"
                )

            if (
                event.quantity <= 0
                or event.unit != batch.unit
                or event.product_id != batch.product_id
            ):
                raise HTTPException(
                    status_code=409,
                    detail=f"Evento {event.id} non coerente"
                )

            batches[event.batch_id] = batch

        timestamp = datetime.now(
            timezone.utc
        ).replace(tzinfo=None)

        restored_movements = []
        total_restored = 0.0

        for event in active_events:

            result = db.execute(
                update(models.ConsumptionEvent)
                .where(
                    models.ConsumptionEvent.id == event.id,
                    models.ConsumptionEvent.is_cancelled.is_(False)
                )
                .values(
                    is_cancelled=True,
                    cancelled_at=timestamp
                )
            )

            if result.rowcount != 1:
                raise HTTPException(
                    status_code=409,
                    detail="Evento modificato durante l'annullamento"
                )

            db.execute(
                update(models.InventoryBatch)
                .where(
                    models.InventoryBatch.id == event.batch_id
                )
                .values(
                    quantity_remaining=(
                        models.InventoryBatch.quantity_remaining
                        + event.quantity
                    )
                )
            )

            total_restored += event.quantity

            restored_movements.append({
                "event_id": event.id,
                "batch_id": event.batch_id,
                "quantity_restored": event.quantity,
                "unit": event.unit
            })

        db.commit()

        return{
            "message": "Operazione FEFO annullata correttamente",
            "operation_id": operation_id,
            "status": "cancelled",
            "events_cancelled": len(active_events),
            "quantity_restored": round(total_restored, 6),
            "unit": events[0].unit,
            "movements": restored_movements,
            "cancelled_at": (
                timestamp.replace(
                    tzinfo=timezone.utc
                ).isoformat().replace("+00:00", "Z")
            )
        }

    except Exception:
        db.rollback()
        raise