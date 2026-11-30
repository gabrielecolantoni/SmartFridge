from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from .database import get_db
from . import models

router = APIRouter(
    prefix="/recommendations",
    tags=["Suggerimenti anti-spreco"]
)

LOCAL_TZ = ZoneInfo("Europe/Rome")

@router.get("/priority")
def get_consumption_priority(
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

    reccomandations = []
    expired = []
    other_batches = []

    for batch in batches:
        expiry = batch.expiry_date

        if expiry is None:
            days_remaining = None
            priority = "none"
            reason = "Scadenza non disponibile"

        else:
            days_remaining = (expiry - today).days

            if days_remaining < 0:
                priority = "expired"
                reason = "Data di scadenza superata"

            elif days_remaining == 0:
                priority = "high"
                reason = "Scade oggi"

            elif days_remaining <= days:
                priority = "medium"
                reason= (
                    f"Scade tra {days_remaining} giorni"
                )

            else:
                priority = "low"
                reason = "Scadenza non imminente"

        item = {
            "batch_id": batch.id,
            "product_id": batch.product_id,
            "product_name": batch.product.name,
            "quantity_remaining": batch.quantity_remaining,
            "unit": batch.unit,
            "location": batch.location,
            "expiry_date": (
                expiry.isoformat() if expiry else None
            ),
            "days_remaining": days_remaining,
            "priority": priority,
            "reason": reason
        }

        if priority == "expired":
            expired.append(item)
        elif priority in ("high", "medium"):
            reccomandations.append(item)
        else:
            other_batches.append(item)

    return {
        "today": today.isoformat(),
        "warning_days": days,
        "reccomendations_count": len(reccomandations),
        "expired_count": len(expired),
        "reccomendation": reccomandations,
        "expired_to_review": expired,
        "other_batches": other_batches
    }

@router.get("/products")
def get_product_reccomendations(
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

    grouped = {}

    for batch in batches:
        key = (batch.product_id, batch.unit)

        if key not in grouped:
            grouped[key] = {
                "product_id": batch.product_id,
                "product_name": batch.product.name,
                "unit": batch.unit,
                "total_quantity": 0.0,
                "priority_quantity": 0.0,
                "expired_quantity": 0.0,
                "total_batches": 0,
                "priority_batches": [],
                "expired_batches": [],
                "next_expiry_date": None,
                "days_to_next_expiry": None
            }

        item = grouped[key]
        quantity = float(batch.quantity_remaining)

        item["total_quantity"] += quantity
        item["total_batches"] += 1

        expiry = batch.expiry_date

        if expiry is None:
            continue

        remaining = (expiry - today).days

        if remaining >= 0:
            if (
                item["days_to_next_expiry"] is None
                or remaining < item["days_to_next_expiry"]
            ):
                item["days_to_next_expiry"] = remaining
                item["next_expiry_date"] = (
                    expiry.isoformat()
                )

        batch_info = {
            "batch_id": batch.id,
            "quantity": round(quantity, 3),
            "location": batch.location,
            "expiry_date": expiry.isoformat(),
            "days_remaining": remaining
        }

        if remaining < 0:
            item["expired_quantity"] += quantity
            item["expired_batches"].append(batch_info)

        elif remaining <= days:
            item["priority_quantity"] += quantity
            item["priority_batches"].append(batch_info)

    results = []

    for item in grouped.values():

        if item["priority_batches"]:
            if any(
                b["days_remaining"] == 0
                for b in item["priority_batches"]
            ):
                priority = "high"
            else:
                priority = "medium"

        elif item["expired_batches"]:
            priority = "review"
        else:
            priority = "low"

        item["priority"] = priority

        for field in (
            "total_quantity",
            "priority_quantity",
            "expired_quantity"
        ):
            item[field] = round(item[field], 3)

        results.append(item)

    priority_order = {
        "high": 0,
        "medium": 1,
        "review": 2,
        "low": 3
    }


    results.sort(
        key=lambda item: (
            priority_order[item["priority"]],
            item["days_to_next_expiry"]
            if item ["days_to_next_expiry"] is not None
            else float("inf"),
            item["product_name"],
            item["unit"]
        )
    )

    return {
        "today": today.isoformat(),
        "warning_days": days,
        "total_products": len({
            item["product_id"] for item in results
        }),
        "total_groups": len(results),
        "products_with_priority": sum(
            item["priority"] in ("high", "medium")
            for item in results
        ),
        "products": results
    }

@router.get("/actions")
def get_reccomended_actions(
    days: int = Query(default=7, ge=0, le=365),
    db: Session = Depends(get_db)
):
    summary = get_product_reccomendations(
        days=days,
        db=db
    )

    alerts = (
        db.query(models.ExpiryAlert)
        .filter(
            models.ExpiryAlert.is_active.is_(True)
        )
        .all()
    )

    alerts_by_batch = {
        alert.batch_id: alert
        for alert in alerts
    }

    actions = []
    expired_to_review = []

    for product in summary["products"]:

        for batch in product["priority_batches"]:
            alert = alerts_by_batch.get(
                batch["batch_id"]
            )

            days_remaining = batch["days_remaining"]

            priority = (
                "high" if days_remaining == 0
                else "medium"
            )

            actions.append({
                "action": "consume_first",
                "priority": priority,
                "product_id": product["product_id"],
                "product_name": product["product_name"],
                "batch_id": batch["batch_id"],
                "quantity": batch["quantity"],
                "unit": product["unit"],
                "location": batch["location"],
                "expiry_date": batch["expiry_date"],
                "days_remaining": days_remaining,
                "alert_id": alert.id if alert else None,
                "alert_active": alert is not None,
                "alert_read": (
                    alert.is_read if alert else None
                )
            })

        for batch in product["expired_batches"]:
            expired_to_review.append({
                "action": "review_expiry",
                "product_id": product["product_id"],
                "product_name": product["product_name"],
                "batch_id": batch["batch_id"],
                "quantity": batch["quantity"],
                "unit": product["unit"],
                "expiry_date": batch["expiry_date"],
                "days_remaining": batch["days_remaining"]
            })

    actions.sort(
        key=lambda item: (
            item["days_remaining"],
            item["product_name"],
            item["batch_id"]
        )
    )

    expired_to_review.sort(
        key=lambda item: (
            item["days_remaining"],
            item["batch_id"]
        )
    )

    return {
        "today": summary["today"],
        "warning_days": days,
        "actions_count": len(actions),
        "unread_actions": sum(
            1 for item in actions
            if item["alert_read"] is False
        ),
        "expired_to_review_count": len(expired_to_review),
        "actions": actions,
        "expired_to_review": expired_to_review
    }