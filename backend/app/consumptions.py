from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import update
from sqlalchemy.orm import Session

from .database import get_db
from . import models, schemas

router = APIRouter(
    tags = ["Consumi alimentari"]
)

def calculate_nutrition(product, quantity, unit):
    # Calcola i nutrienti in base alla quantità consumata

    expected_unit = (
        "ml"
        if product.nutrition_basis == "100ml"
        else "g"
    )

    if unit != expected_unit:
        return {
            "kcal": None,
            "protein": None,
            "carbs": None,
            "fat": None
        }

    factor = quantity / 100.0

    def calculate(value):
        if value is None:
            return None

        return round(value * factor, 3)

    return {
        "kcal": calculate(product.kcal_100g),
        "protein": calculate(product.protein_100g),
        "carbs": calculate(product.carbs_100g),
        "fat": calculate(product.fat_100g)
    }

def serialize_consumption(event):
    # Converte le date UTC nel formato ISO 8601 e resituisce un JSON

    timestamp = event.consumed_at

    if timestamp.tzinfo is None:
        timestamp = timestamp.replace(
            tzinfo=timezone.utc
        )

    return {
        "operation_id": event.operation_id,
        "id": event.id,
        "batch_id": event.batch_id,
        "product_id": event.product_id,
        "quantity": event.quantity,
        "unit": event.unit,
        "consumed_at": timestamp.isoformat().replace(
            "+00:00", "Z"
        ),
        "kcal": event.kcal,
        "protein": event.protein,
        "carbs": event.carbs,
        "fat": event.fat,
        "is_cancelled": event.is_cancelled,
        "cancelled_at": (
            event.cancelled_at.isoformat() + "Z"
            if event.cancelled_at else None
        )
    }

# Registrazione consumo
@router.post(
    "/consumption",
    status_code=201
)
def create_consumption(
    consumption: schemas.ConsumptionCreate,
    db: Session = Depends(get_db)
):
    batch = (
        db.query(models.InventoryBatch)
        .filter(
            models.InventoryBatch.id == consumption.batch_id
        )
        .first()
    )

    if not batch:
        raise HTTPException(
            status_code=404,
            detail="Lotto non trovato"
        )

    if batch.unit not in ("g", "ml", "pcs"):
        raise HTTPException(
            status_code = 422,
            detail = "Unità del lotto non normalizzata"
        )

    product = batch.product

    nutrition = calculate_nutrition(
        product,
        consumption.quantity,
        batch.unit
    )

    # Database sottrai la quantità soltato se è ancora disponibile
    
    result = db.execute(
        update(models.InventoryBatch)
        .where(
            models.InventoryBatch.id == batch.id,
            models.InventoryBatch.quantity_remaining >= consumption.quantity
        )
        .values(
            quantity_remaining=(
                models.InventoryBatch.quantity_remaining - consumption.quantity
            )
        )
    )

    if result.rowcount != 1:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Quantità disponibile insufficiente"
        )

    event = models.ConsumptionEvent(
        batch_id=batch.id,
        product_id=product.id,
        quantity=consumption.quantity,
        unit=batch.unit,
        consumed_at=datetime.now(timezone.utc).replace(
            tzinfo=None
        ),
        kcal=nutrition["kcal"],
        protein=nutrition["protein"],
        carbs=nutrition["carbs"],
        fat=nutrition["fat"]
    )

    try:
        db.add(event)
        db.commit()
        db.refresh(event)

    except Exception:
        db.rollback()
        raise

    return serialize_consumption(event)

#Storico Consumi
@router.get("/consumptions")
def get_consumptions(
    db: Session = Depends(get_db)
):

    events = (
        db.query(models.ConsumptionEvent)
        .order_by(
            models.ConsumptionEvent.consumed_at.desc(),
            models.ConsumptionEvent.id.desc()
        )
        .all()
    )

    return [
        serialize_consumption(event)
        for event in events
    ]

@router.get("/history")
def get_consumption_history(
    start_date: date | None = None,
    end_date : date | None = None,
    product_id: int | None = None,
    db: Session = Depends(get_db)
):
    if start_date and end_date and end_date < start_date:
        raise HTTPException(
            status_code=400,
            detail="end_date deve essere >= start_date"
        )

    query = db.query(models.ConsumptionEvent)

    if product_id is not None:
        query = query.filter(
            models.ConsumptionEvent.product_id == product_id
        )

    events = query.order_by(
        models.ConsumptionEvent.consumed_at.desc()
    ).all()

    results = []
    localz_tz = ZoneInfo("Europe/Rome")

    for event in events:
        timestamp = event.consumed_at

        if isinstance(timestamp, str):
            timestamp = datetime.fromisoformat(
                timestamp.replace("Z", "+00:00")
            )

        if timestamp.tzinfo is None:
            timestamp = timestamp.replace(
                tzinfo=timezone.utc
            )

        local_time = timestamp.astimezone(localz_tz)
        local_date = local_time.date()

        if start_date and local_date < start_date:
            continue

        if end_date and local_date > end_date:
            continue

        product = (db.
            query(models.Product)
            .filter(
                models.Product.id == event.product_id
            ).first()
        )

        results.append({
            "operation_id": event.operation_id,
            "id": event.id,
            "product_id_": event.product_id,
            "product_id": product.name,
            "consumed_at": local_time.isoformat(),
            "nutrition": {
                "kcal": float(event.kcal or 0),
                "protein": float(event.protein or 0),
                "carbs": float(event.carbs or 0),
                "fat": float(event.fat or 0)
            },
            "quantity": event.quantity,
            "unit": event.unit,
            "is_cancelled": event.is_cancelled,
            "batch_id": event.batch_id
        })

    return {
        "count": len(results),
        "consumptions": results
    }

@router.get("/consumption/{consumption_id}")
def get_consumption_detail(
    consumption_id: int,
    db: Session = Depends(get_db)
):
    event = db.query(models.ConsumptionEvent).filter(
        models.ConsumptionEvent.id == consumption_id
    ).first()

    if event is None:
        raise HTTPException(
            status_code=404,
            detail="Consumazione non trovata"
        )

    product = db.query(models.Product).filter(
        models.Product.id == event.product_id
    ).first()

    batch = db.query(models.InventoryBatch).filter(
        models.InventoryBatch.id == event.batch_id
    ).first()

    return {
        "operation_id": event.operation_id,
        "id": event.id,
        "product": {
            "id": event.product_id,
            "name": product.name if product else None
        },
        "consumption": {
            "quantity": event.quantity,
            "unit": event.unit,
            "consumed_at": event.consumed_at
        },
        "batch": {
            "id": event.batch_id,
            "expiry_date": (
                batch.expiry_date if batch else None
            ),
            "quantity_remaining": (
                batch.quantity_remaining if batch else None
            )
        },
        "nutrition": {
            "kcal": event.kcal,
            "protein": event.protein,
            "carbs": event.carbs,
            "fat": event.fat
        }
    }

@router.post("/consumption/{consumption_id}/cancel")
def cancel_consumption(
    consumption_id: int,
    db: Session = Depends(get_db)
):
    try:
        event = db.get(
            models.ConsumptionEvent,
            consumption_id
        )

        if event is None:
            raise HTTPException(
                status_code = 404,
                detail="Consumo non trovato"
            )

        batch = db.get(
            models.InventoryBatch,
            event.batch_id
        )

        if batch is None:
            raise HTTPException(
                status_code=409,
                detail="Lotto originale non trovato"
            )

        if event.quantity <= 0 or event.unit != batch.unit:
            raise HTTPException(
                status_code=409,
                detail="Dati del consumo non coerenti"
            )

        now = datetime.now(timezone.utc).replace(tzinfo=None)

        result = db.execute(
            update(models.ConsumptionEvent)
            .where(
                models.ConsumptionEvent.id == consumption_id,
                models.ConsumptionEvent.is_cancelled.is_(False)
            )
            .values(
                is_cancelled=True,
                cancelled_at=now
            )
        )

        if result.rowcount != 1:
            raise HTTPException(
                status_code = 409,
                detail = "Consumo già annullato"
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

        db.commit()

        db.refresh(event)
        db.refresh(batch)

        return {
            "message": "Consumo annullato correttamente",
            "consumption_id": event.id,
            "batch_id": batch.id,
            "quantity_restored": event.quantity,
            "unit": event.unit,
            "quantity_remaining": batch.quantity_remaining,
            "is_cancelled": event.is_cancelled,
            "cancelled_at": (
                event.cancelled_at.isoformat() + "Z"
            )
        }

    except Exception:
        db.rollback()
        raise

