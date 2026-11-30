import unittest
from datetime import date

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.models import Product, InventoryBatch
from app.categories import router


class CategoryTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        self.Session = sessionmaker(bind=self.engine)
        Base.metadata.create_all(self.engine)
        with self.Session() as db:
            product = Product(name="Test", category="Categoria storica")
            db.add(product)
            db.flush()
            batch = InventoryBatch(product_id=product.id, quantity_initial=100,
                                   quantity_remaining=100, unit="g",
                                   expiry_date=date(2026, 12, 1))
            db.add(batch)
            db.commit()
        app = FastAPI()
        app.include_router(router)
        def override_db():
            with self.Session() as db:
                yield db
        app.dependency_overrides[get_db] = override_db
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        self.engine.dispose()

    def rules(self):
        response = self.client.get("/categories")
        self.assertEqual(response.status_code, 200, response.text)
        return {item["name"].lower(): item["default_expiry_days"] for item in response.json()}

    def test_defaults_and_legacy_categories(self):
        rules = self.rules()
        self.assertIn("categoria storica", rules)
        self.assertIn("frutta", rules)
        self.assertTrue(all(value is None for value in rules.values()))

    def test_upsert_and_disable_without_touching_lots(self):
        for name, days in [("Frutta", 7), (" frutta ", 10), ("Frutta", None)]:
            response = self.client.put("/categories", json={"name": name, "default_expiry_days": days})
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(self.rules()["frutta"], days)
        self.assertEqual(self.client.put("/categories", json={"name": "Frutta secca"}).status_code, 200)
        self.assertIn("frutta secca", self.rules())
        with self.Session() as db:
            self.assertEqual(db.query(Product).one().category, "Categoria storica")
            self.assertEqual(db.query(InventoryBatch).one().expiry_date, date(2026, 12, 1))

    def test_invalid_rules(self):
        for body in [{"name": "  "}, {"name": "x"*101}, {"name": "Frutta", "default_expiry_days": 0},
                     {"name": "Frutta", "default_expiry_days": -1}, {"name": "Frutta", "default_expiry_days": 1.5},
                     {"name": "Frutta", "default_expiry_days": 3651}, {"name": "Frutta", "default_expiry_days": True}]:
            self.assertEqual(self.client.put("/categories", json=body).status_code, 422, body)


if __name__ == "__main__":
    unittest.main(verbosity=2)
