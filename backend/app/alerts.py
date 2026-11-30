from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session

from .database import get_db
from . import models

router = APIRouter(
    prefix="/alerts",
    tags=["Avvisi SmartFridge"]
)

LOCAL_TZ = ZoneInfo("Europe/Rome")

ALERT_TYPES = {
    "expired",
    "expiring_today",
    "expiring_soon"
}

def classify_expiry(expiry_date, today, days):
    if expiry_date is None:
        return None

    remaining = (expiry_date - today).days

    if remaining < 0:
        return "expired"

    if remaining == 0:
        return "expiring_today"

    if remaining <= days:
        return "expiring_soon"

    return None

@router.post("/refresh")
def refresh_expiry_alerts(
    days: int = Query(default=7, ge=0, le=365),
    db: Session = Depends(get_db)
):
    try:
        db.connection().exec_driver_sql("BEGIN IMMEDIATE")

        today = datetime.now(LOCAL_TZ).date()
        now = datetime.now(timezone.utc).replace(
            tzinfo=None
        )

        batches = db.query(
            models.InventoryBatch
        ).all()

        existing_alerts = {
            alert.batch_id: alert
            for alert in db.query(
                models.ExpiryAlert
            ).all()
        }

        created = 0
        updated = 0
        resolved = 0

        for batch in batches:
            alert_type = None

            if batch.quantity_remaining > 0:
                alert_type = classify_expiry(
                    batch.expiry_date,
                    today,
                    days
                )

            alert = existing_alerts.get(batch.id)

            if alert_type in ALERT_TYPES:
                if alert is None:
                    alert = models.ExpiryAlert(
                        batch_id = batch.id,
                        alert_type=alert_type,
                        is_active=True,
                        created_at=now,
                        updated_at=now,
                        is_read = False,
                        read_at = None
                    )

                    db.add(alert)
                    created += 1

                elif (
                    not alert.is_active
                    or alert.alert_type != alert_type   
                ):
                    alert.alert_type = alert_type
                    alert.is_active = True
                    alert.is_read = False
                    alert.read_at = None
                    alert.updated_at = now
                    updated += 1

            elif alert is not None and alert.is_active:
                alert.is_active = False
                alert.update_at = now
                resolved += 1

        know_batch_ids = {
            batch.id for batch in batches
        }

        for batch_id, alert in existing_alerts.items():
            if (
                batch_id not in know_batch_ids
                and alert.is_active
            ):
                alert.is_active = False
                alert.updated_at = now
                resolved += 1

        db.commit()

        active_alerts = (
            db.query(models.ExpiryAlert)
            .filter(
                models.ExpiryAlert.is_active.is_(True)
            )
            .order_by(models.ExpiryAlert.id.asc())
            .all()
        )

        return {
            "date": today.isoformat(),
            "warning_days": days,
            "created": created,
            "updated": updated,
            "resolved": resolved,
            "total_active": len(active_alerts),
            "alerts": [
                {
                    "id": alert.id,
                    "batch_id": alert.batch_id,
                    "alert_type": alert.alert_type,
                    "is_active": alert.is_active
                }
                for alert in active_alerts
            ]
        }
    except Exception:
        db.rollback()
        raise

def serialize_alert(alert):
    batch = alert.batch
    product = batch.product if batch else None

    return {
        "id": alert.id,
        "batch_id": alert.batch_id,
        "product_id": batch.product_id if batch else None,
        "product_name": product.name if product else None,
        "alert_type": alert.alert_type,
        "is_active": alert.is_active,
        "is_read": alert.is_read,
        "quantity_remaining": (
            batch.quantity_remaining if batch else None
        ),
        "unit": batch.unit if batch else None,
        "location": batch.location if batch else None,
        "expiry_date": (
            batch.expiry_date.isoformat()
            if batch and batch.expiry_date else None
        ),
        "created_at": (
            alert.created_at.isoformat() + "Z"
        ),
        "updated_at": (
            alert.updated_at.isoformat() + "Z"
        ),
        "read_at": (
            alert.read_at.isoformat() + "Z"
            if alert.read_at else None
        )
    }

@router.get("")
def get_alert(
    is_active: bool | None = None,
    is_read: bool | None = None,
    db: Session = Depends(get_db)
):
    query = db.query(models.ExpiryAlert)

    if is_active is not None:
        query = query.filter(
            models.ExpiryAlert.is_active == is_active
        )

    if is_read is not None:
        query = query.filter(
            models.ExpiryAlert.is_read == is_read
        )

    alerts = (
        query.order_by(
            models.ExpiryAlert.created_at.desc(),
            models.ExpiryAlert.id.desc()
        )
        .all()
    )

    return {
        "count": len(alerts),
        "unread_active": sum(
            1 for alert in alerts
            if alert.is_active and not alert.is_read
        ),
        "alerts": [
            serialize_alert(alert)
            for alert in alerts
        ]
    }

@router.post("/{alert_id}/read")
def mark_alert_read(
    alert_id: int,
    db: Session = Depends(get_db)
):
    try:
        alert = db.get(
            models.ExpiryAlert,
            alert_id
        )

        if alert is None:
            raise HTTPException(
                status_code = 404,
                detail="Avviso non trovato"
            )

        if not alert.is_active:
            raise HTTPException(
                status_code=409,
                detail="Avviso non più attivo"
            )

        if not alert.is_read:
            alert.is_read = True
            alert.read_at = datetime.now(
                timezone.utc
            ).replace(tzinfo=None)

            db.commit()
            db.refresh(alert)

        return {
            "message": "Avviso contrassegnato come letto",
            "alert_id": alert.id,
            "is_active": alert.is_active,
            "is_read": alert.is_read,
            "read_at": (
                alert.read_at.isoformat() + "Z"
                if alert.read_at else None
            )
        }

    except Exception:
        db.rollback()
        raise