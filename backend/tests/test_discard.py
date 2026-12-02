import unittest
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app import models
from app.inventory import router as inventory_router
from app.consumptions import router as consumption_router


class DiscardTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        self.Session = sessionmaker(bind=self.engine)
        Base.metadata.create_all(self.engine)
        with self.Session() as db:
            today = datetime.now(ZoneInfo("Europe/Rome")).date()
            now = datetime.now(timezone.utc).replace(tzinfo=None)
            product = models.Product(name="Mele", category="Frutta")
            db.add(product)
            db.flush()
            batch = models.InventoryBatch(product_id=product.id, quantity_initial=100,
                quantity_remaining=60, unit="g", purchase_date=today-timedelta(days=10),
                expiry_date=today-timedelta(days=1), location="Frigo")
            db.add(batch)
            db.flush()
            self.batch_id = batch.id
            event = models.ConsumptionEvent(batch_id=batch.id, product_id=product.id,
                quantity=40, unit="g", kcal=20, protein=1, carbs=3, fat=0,
                consumed_at=now, is_cancelled=False)
            db.add(event)
            db.add(models.ExpiryAlert(batch_id=batch.id, alert_type="expired", is_active=True))
            db.flush()
            self.event_id = event.id
            db.commit()
        app = FastAPI()
        app.include_router(inventory_router)
        app.include_router(consumption_router)
        def override_db():
            with self.Session() as db:
                yield db
        app.dependency_overrides[get_db] = override_db
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        self.engine.dispose()

    def discard(self, quantity=60, reason="expired", batch_id=None):
        return self.client.post(f"/inventory/{batch_id or self.batch_id}/discard",
                                json={"expected_quantity": quantity, "reason": reason})

    def test_discard_preserves_consumption_and_resolves_alert(self):
        response = self.discard()
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["quantity_discarded"], 60)
        with self.Session() as db:
            batch = db.get(models.InventoryBatch, self.batch_id)
            self.assertEqual(batch.quantity_remaining, 0)
            self.assertEqual(batch.quantity_initial, 100)
            event = db.get(models.ConsumptionEvent, self.event_id)
            self.assertEqual(event.quantity, 40)
            self.assertEqual(event.kcal, 20)
            self.assertFalse(event.is_cancelled)
            self.assertEqual(db.query(models.DiscardEvent).one().quantity, 60)
            self.assertFalse(db.query(models.ExpiryAlert).one().is_active)
            self.assertEqual(db.query(models.Product).count(), 1)

    def test_stale_and_duplicate_requests_do_not_discard_twice(self):
        self.assertEqual(self.discard(61).status_code, 409)
        self.assertEqual(self.discard().status_code, 200)
        self.assertEqual(self.discard().status_code, 409)
        with self.Session() as db:
            self.assertEqual(db.query(models.DiscardEvent).count(), 1)

    def test_invalid_requests_and_expiry_reason(self):
        self.assertEqual(self.discard(0).status_code, 422)
        self.assertEqual(self.discard(-1).status_code, 422)
        self.assertEqual(self.discard(reason="invalid").status_code, 422)
        self.assertEqual(self.discard(batch_id=999).status_code, 404)
        with self.Session() as db:
            db.get(models.InventoryBatch, self.batch_id).expiry_date = None
            db.commit()
        self.assertEqual(self.discard().status_code, 409)
        self.assertEqual(self.discard(reason="other").status_code, 200)

    def test_cancelling_previous_consumption_only_restores_consumed_quantity(self):
        self.assertEqual(self.discard().status_code, 200)
        response = self.client.post(f"/consumption/{self.event_id}/cancel")
        self.assertEqual(response.status_code, 200, response.text)
        with self.Session() as db:
            self.assertEqual(db.get(models.InventoryBatch, self.batch_id).quantity_remaining, 40)
            self.assertEqual(db.query(models.DiscardEvent).one().quantity, 60)
            self.assertTrue(db.get(models.ConsumptionEvent, self.event_id).is_cancelled)

if __name__ == "__main__":
    unittest.main(verbosity=2)
