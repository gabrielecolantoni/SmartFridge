import unittest
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.models import Product, InventoryBatch
from app.shopping import router, calculate_targets, ShoppingItem, StockTarget
from app.ai.context import build_inventory_context
from app.ai.schemas import ChatRequest


class ShoppingTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False},
                                    poolclass=StaticPool)
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        today = datetime.now(ZoneInfo("Europe/Rome")).date()
        with self.Session() as db:
            p = Product(name="Latte")
            db.add(p)
            db.flush()
            self.pid = p.id
            for amount, unit, expiry in [
                (450, "ml", today), (100, "ml", None),
                (300, "ml", today-timedelta(days=1)), (10, "g", today),
                (0, "ml", today),
            ]:
                db.add(InventoryBatch(product_id=p.id, quantity_initial=max(amount,1),
                       quantity_remaining=amount, unit=unit, expiry_date=expiry))
            db.commit()
        app = FastAPI()
        app.include_router(router)
        def override():
            with self.Session() as db:
                yield db
        app.dependency_overrides[get_db] = override
        self.http = TestClient(app)

    def tearDown(self):
        self.http.close()
        self.engine.dispose()

    def target(self, amount=1500):
        r = self.http.put(f"/shopping/targets/{self.pid}/ml", json={"target_quantity":amount})
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()

    def test_manual_crud_and_inventory_unchanged(self):
        r = self.http.post("/shopping/items", json={"name":"Mele","quantity":2,"unit":"pcs"})
        self.assertEqual(r.status_code, 201)
        i = r.json()["id"]
        self.assertEqual(self.http.patch(f"/shopping/items/{i}",json={"quantity":3,"purchased":True}).json()["quantity"],3)
        self.assertEqual(self.http.get("/shopping/items").json()[0]["purchased"],True)
        with self.Session() as db:
            self.assertEqual(db.query(InventoryBatch).count(),5)
            self.assertEqual(sum(b.quantity_remaining for b in db.query(InventoryBatch)),860)
        self.assertEqual(self.http.delete("/shopping/purchased").status_code,204)
        self.assertEqual(self.http.get("/shopping/items").json(),[])

    def test_recommendation_separates_units_expiry_and_pending(self):
        row = self.target()
        self.assertEqual(row["nonexpired_quantity"],450)
        self.assertEqual(row["unknown_expiry_quantity"],100)
        self.assertEqual(row["expired_quantity"],300)
        self.assertEqual(row["suggested_quantity"],950)
        self.http.post("/shopping/items",json={"product_id":self.pid,"quantity":200,"unit":"ml"})
        self.assertEqual(self.http.get("/shopping/recommendations").json()[0]["suggested_quantity"],750)
        self.http.post("/shopping/items",json={"product_id":self.pid,"quantity":100,"unit":"g"})
        self.assertEqual(self.http.get("/shopping/recommendations").json()[0]["suggested_quantity"],750)

    def test_accept_is_recalculated_and_stale_click_rejected(self):
        self.target()
        url = f"/shopping/recommendations/{self.pid}/ml/accept"
        self.assertEqual(self.http.post(url,json={"target_quantity":900}).status_code,409)
        self.assertEqual(self.http.post(url,json={"target_quantity":950}).status_code,201)
        self.assertEqual(self.http.post(url,json={"target_quantity":950}).status_code,409)
        self.assertEqual(self.http.get("/shopping/recommendations").json(),[])
        self.assertEqual(len(self.http.get("/shopping/items").json()),1)

    def test_validation_and_target_upsert(self):
        self.assertEqual(self.http.post("/shopping/items",json={"quantity":1,"unit":"g"}).status_code,422)
        self.assertEqual(self.http.post("/shopping/items",json={"name":"x","quantity":-1,"unit":"g"}).status_code,422)
        self.assertEqual(self.http.post("/shopping/items",json={"product_id":9999,"quantity":1,"unit":"g"}).status_code,404)
        self.target()
        self.target(1000)
        self.assertEqual(len(self.http.get("/shopping/targets").json()),1)
        self.assertEqual(self.http.delete(f"/shopping/targets/{self.pid}/ml").status_code,204)

    def test_ai_shopping_context_read_only(self):
        self.target()
        self.http.post("/shopping/items",json={"name":"Mele","quantity":2,"unit":"pcs"})
        with self.Session() as db:
            context = build_inventory_context(db,ChatRequest(message="Cosa comprare per la spesa?"))
            self.assertEqual(context.shopping["pending"],[["Mele",2.0,"pcs"]])
            self.assertEqual(context.shopping["suggestions"],[["Latte",950.0,"ml",100.0]])
            self.assertIsNone(build_inventory_context(db,ChatRequest(message="Ciao")).shopping)
            self.assertEqual(db.query(ShoppingItem).count(),1)


if __name__ == "__main__":
    unittest.main()
