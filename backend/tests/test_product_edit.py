"""Run inside the backend container with python - < backend/tests/test_product_edit.py."""
import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models
from app.database import Base, get_db
from app.catalog import router as catalog_router
from app.consumptions import router as consumption_router


class ProductEditingTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        self.Session = sessionmaker(bind=self.engine)
        Base.metadata.create_all(self.engine)
        with self.Session() as db:
            first = models.Product(name="Test A", barcode=None, kcal_100g=400,
                                   protein_100g=20, carbs_100g=50, fat_100g=13,
                                   nutrition_basis="100g")
            second = models.Product(name="Test B", barcode="0123456789012")
            db.add_all([first, second])
            db.flush()
            batch = models.InventoryBatch(product_id=first.id, quantity_initial=500,
                                           quantity_remaining=500, unit="g")
            db.add(batch)
            db.flush()
            self.product_id = first.id
            self.batch_id = batch.id
            db.commit()

        app = FastAPI()
        app.include_router(catalog_router)
        app.include_router(consumption_router)

        def override_db():
            with self.Session() as db:
                yield db

        app.dependency_overrides[get_db] = override_db
        self.client = TestClient(app)
        self.url = f"/products/{self.product_id}"

    def tearDown(self):
        self.client.close()
        self.engine.dispose()

    def test_partial_update_and_history(self):
        payload = {"batch_id": self.batch_id, "quantity": 50}
        old = self.client.post("/consumption", json=payload)
        self.assertEqual(old.status_code, 201, old.text)
        self.assertEqual(old.json()["kcal"], 200)
        result = self.client.patch(self.url, json={"name": "Test A corrected", "kcal_100g": 450})
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()["id"], self.product_id)
        self.assertEqual(result.json()["protein_100g"], 20)
        new = self.client.post("/consumption", json=payload)
        self.assertEqual(new.status_code, 201, new.text)
        self.assertEqual(new.json()["kcal"], 225)
        with self.Session() as db:
            events = db.query(models.ConsumptionEvent).order_by(models.ConsumptionEvent.id).all()
            self.assertEqual([event.kcal for event in events], [200, 225])
            self.assertEqual(db.get(models.InventoryBatch, self.batch_id).quantity_remaining, 400)

    def test_barcode_conflict_assignment_and_removal(self):
        conflict = self.client.patch(self.url, json={"barcode": "0123456789012"})
        self.assertEqual(conflict.status_code, 409, conflict.text)
        valid = self.client.patch(self.url, json={"barcode": "00123456"})
        self.assertEqual(valid.status_code, 200, valid.text)
        self.assertEqual(valid.json()["barcode"], "00123456")
        removed = self.client.patch(self.url, json={"barcode": None})
        self.assertEqual(removed.status_code, 200, removed.text)
        self.assertIsNone(removed.json()["barcode"])

    def test_invalid_patch(self):
        for changes in ({"barcode": "123456789"}, {"name": "  "},
                        {"name": None}, {"kcal_100g": -1},
                        {"nutrition_basis": "100ml"}):
            with self.subTest(changes=changes):
                response = self.client.patch(self.url, json=changes)
                self.assertEqual(response.status_code, 422, response.text)

    def test_explicit_basis_change(self):
        response = self.client.patch(self.url, json={
            "nutrition_basis": "100ml", "kcal_100g": 45,
            "protein_100g": None, "carbs_100g": 5, "fat_100g": 0
        })
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["nutrition_basis"], "100ml")
        self.assertIsNone(response.json()["protein_100g"])
        self.assertEqual(response.json()["fat_100g"], 0)
        with self.Session() as db:
            self.assertEqual(db.get(models.InventoryBatch, self.batch_id).unit, "g")


if __name__ == "__main__":
    unittest.main(verbosity=2)
