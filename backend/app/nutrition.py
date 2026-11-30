from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .database import get_db
from .models import ConsumptionEvent

router = APIRouter(prefix="/nutrition", tags=["Nutrition"])

LOCAL_TZ = ZoneInfo("Europe/Rome")

def get_local_date(timestamp):

    if isinstance(timestamp, str):
        timestamp = datetime.fromisoformat(
            timestamp.replace("Z", "+00:00")
        )

    if timestamp.tzinfo is None:
        timestamp = timestamp.replace(tzinfo=timezone.utc)

    return timestamp.astimezone(LOCAL_TZ).date()

@router.get("/summary")
def get_nutrition_summary(
    start_date: date | None = None,
    end_date: date | None = None,
    db: Session = Depends(get_db)
):
    today = datetime.now(LOCAL_TZ).date()

    start_date = start_date or today
    end_date = end_date or start_date

    if end_date < start_date:
        raise HTTPException(
            status_code=400,
            detail="end_date deve essere >= start_date"
        )

    daily={}
    totals={
        "kcal": 0.0,
        "protein": 0.0,
        "carbs": 0.0,
        "fat": 0.0
    }
    events_count = 0

    events = (db.query(ConsumptionEvent)
              .filter(ConsumptionEvent.is_cancelled.is_(False))
              .all())

    for event in events:
        day = get_local_date(event.consumed_at)

        if not (start_date <= day <= end_date):
            continue

        day_key = day.isoformat()

        if day_key not in daily:
            daily[day_key] = {
                "date": day_key,
                "events": 0,
                "kcal": 0.0,
                "protein": 0.0,
                "carbs": 0.0,
                "fat": 0.0
            }

        events_count += 1
        daily[day_key]["events"] += 1

        for nutrient in totals:
            value = float(
                getattr(event, nutrient, 0) or 0
            )

            totals[nutrient] += value
            daily[day_key][nutrient] += value

    for nutrient in totals:
        totals[nutrient] = round(totals[nutrient], 2)

    for item in daily.values():
        for nutrient in totals:
            item[nutrient] = round(item[nutrient], 2)
    return {
        "start_date": start_date.isoformat(),
        "end_date": end_date.isoformat(),
        "events": events_count,
        "totals": totals,
        "daily": sorted(
            daily.values(),
            key=lambda item: item["date"]
        )
    }