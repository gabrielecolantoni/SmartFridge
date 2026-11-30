from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from .database import get_db
from . import models

router = APIRouter(
    prefix="/expiry",
    tags=["Scadenze alimentari"]
)

LOCAL_TZ = ZoneInfo("Europe/Rome")

@router.get("/summary")
def get_expiry_summary(
    days: int = Query(default=7, ge=0, le=365),
    db: Session = Depends(get_db)
):
    today = datetime.now(LOCAL_TZ).date()

    batches = (
        db.query(models.InventoryBatch)
        .filter(
            models.InventoryBatch.quantity_remaining > 0
        )
        .order_by(
            models.InventoryBatch.expiry_date.is_(None),
            models.InventoryBatch.expiry_date.asc(),
            models.InventoryBatch.id.asc()
        )
        .all()
    )

    groups = {
        "expired": [],
        "expiring_today": [],
        "expiring_soon": [],
        "ok": [],
        "no_expiry": []
    }

    for batch in batches:
        product = batch.product
        expiry_date = batch.expiry_date

        if expiry_date is None:
            status = "no_expiry"
            days_remaining: None

        else:
            days_remaining = (expiry_date - today).days

            if days_remaining < 0:
                status = "expired"
            elif days_remaining == 0:
                status = "expiring_today"
            elif days_remaining <= days:
                status = "expiring_soon"
            else:
                status = "ok"

        item = {
            "batch_id": batch.id,
            "product_id": batch.product_id,
            "product_name": product.name,
            "quantity_remaining": batch.quantity_remaining,
            "unit": batch.unit,
            "location": batch.location,
            "expiry_date": (
                expiry_date.isoformat()
                if expiry_date else None
            ),
            "days_remaining": days_remaining,
            "status": status
        }

        groups[status].append(item)

    counts = {
        key: len(value)
        for key, value in groups.items()
    }

    return {
        "today": today.isoformat(),
        "warning_days": days,
        "total_batches": sum(counts.values()),
        "counts": counts,
        "groups": groups
    }