import json
import unittest
from datetime import date, timedelta
from unittest.mock import AsyncMock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.models import Product, InventoryBatch
from app.ai.context import build_inventory_context, InventoryContextError, MAX_INPUT_CHARS
from app.ai.client import build_payload
from app.ai.router import router
from app.ai.schemas import ChatRequest

TODAY = date(2026, 12, 5)


class InventoryContextTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False},
                                    poolclass=StaticPool)
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session() as db:
            milk = Product(name="Latte", category="Latticini")
            pasta = Product(name="Pasta", category="Pasta e riso")
            db.add_all([milk, pasta])
            db.flush()
            self.milk_id = milk.id
            for pid, q, unit, location, days in [
                (milk.id, 450, "ml", "Frigo", 1),
                (milk.id, 200, "ml", "Frigo", -1),
                (milk.id, 300, "ml", "Frigo", None),
                (milk.id, 500, "ml", "Dispensa", 10),
                (milk.id, 1, "pz", "Frigo", 0),
                (milk.id, 0, "ml", "Frigo", 2),
                (pasta.id, 500, "g", "Dispensa", 20),
            ]:
                db.add(InventoryBatch(product_id=pid, quantity_initial=max(q, 1),
                                      quantity_remaining=q, unit=unit, location=location,
                                      expiry_date=TODAY + timedelta(days=days) if days is not None else None))
            db.commit()

    def tearDown(self):
        self.engine.dispose()

    def snapshot(self, message="Quanto latte ho?", **kwargs):
        with self.Session() as db:
            return build_inventory_context(db, ChatRequest(message=message), today=TODAY, **kwargs)

    def test_expired_unknown_units_and_locations_are_separate(self):
        ctx = self.snapshot()
        self.assertFalse(ctx.metadata()["partial"])
        self.assertEqual(ctx.total_products, 2)
        self.assertEqual(ctx.total_groups, 4)
        row = next(r for r in ctx.rows if r[0] == self.milk_id and r[4:6] == ["Frigo", "ml"])
        self.assertEqual(row[6:], ["450", "300", "200", "450", "2026-12-06"])
        pieces = next(r for r in ctx.rows if r[5] == "pz")
        self.assertEqual(pieces[6:], ["1", "0", "0", "1", "2026-12-05"])
        pantry = next(r for r in ctx.rows if r[1] == "Latte" and r[4] == "Dispensa")
        self.assertEqual(pantry[6:], ["500", "0", "0", "0", "2026-12-15"])

    def test_fresh_snapshot_after_inventory_change(self):
        with self.Session() as db:
            batch = db.query(InventoryBatch).filter_by(product_id=self.milk_id,
                                                       quantity_remaining=450).one()
            batch.quantity_remaining = 100
            db.commit()
        ctx = self.snapshot()
        row = next(r for r in ctx.rows if r[1] == "Latte" and r[4:6] == ["Frigo", "ml"])
        self.assertEqual(row[6], "100")

    def test_empty_inventory(self):
        with self.Session() as db:
            db.query(InventoryBatch).update({InventoryBatch.quantity_remaining: 0})
            db.commit()
        ctx = self.snapshot()
        self.assertEqual(ctx.rows, [])
        self.assertEqual(ctx.total_groups, 0)
        self.assertFalse(ctx.metadata()["partial"])

    def test_bounded_context_and_whole_product_selection(self):
        ctx = self.snapshot()
        milk_rows = [r for r in ctx.rows if r[0] == self.milk_id]
        from app.ai.context import InventoryContext
        budget = len(InventoryContext(TODAY.isoformat(), 4, milk_rows, 2, 1).as_prompt())
        bounded = self.snapshot(max_chars=budget)
        self.assertTrue(bounded.metadata()["partial"])
        self.assertEqual(bounded.rows, milk_rows)
        self.assertLessEqual(len(bounded.as_prompt()), budget)
        self.assertEqual(bounded.included_products, 1)

    def test_payload_preserves_snapshot_and_new_question(self):
        ctx = self.snapshot()
        request = ChatRequest(message="Quanto latte ho?", history=[
            {"role": "user", "content": "x" * 1500},
            {"role": "assistant", "content": "y" * 1500},
            {"role": "user", "content": "Ciao"},
            {"role": "assistant", "content": "Ciao!"}
        ])
        payload = build_payload(request, stream=True, context=ctx)
        messages = payload["messages"]
        self.assertIn(ctx.as_prompt(), messages[0]["content"])
        self.assertEqual(messages[-1]["content"], request.message)
        self.assertEqual([m["content"] for m in messages[1:-1]], ["Ciao", "Ciao!"])
        self.assertLessEqual(len(ctx.as_prompt()) + sum(len(m["content"]) for m in messages[1:]), MAX_INPUT_CHARS)

    def test_routes_use_context_for_both_chat_modes_and_preview(self):
        ctx = self.snapshot()
        app = FastAPI()
        app.include_router(router)
        answer = {"model": "test", "response": "Latte", "duration_seconds": 1,
                  "tokens_generated": 1, "tokens_per_second": 1,
                  "inventory_context": ctx.metadata()}

        async def fake_stream(request, context):
            self.assertEqual(context, ctx)
            yield {"type": "delta", "content": "Latte"}
            yield {"type": "done", "inventory_context": context.metadata()}

        with TestClient(app) as http, \
                patch("app.ai.router.load_inventory_context", return_value=ctx) as load, \
                patch("app.ai.router.generate_chat", new=AsyncMock(return_value=answer)) as generate, \
                patch("app.ai.router.stream_chat", new=fake_stream):
            response = http.get("/ai/inventory-context")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), ctx.as_dict())
            response = http.post("/ai/chat", json={"message": "Quanto latte ho?"})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(generate.await_args.args[1], ctx)
            self.assertEqual(response.json()["inventory_context"], ctx.metadata())
            response = http.post("/ai/chat/stream", json={"message": "Quanto latte ho?"})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(json.loads(response.text.splitlines()[-1])["inventory_context"], ctx.metadata())
            self.assertEqual(load.call_count, 3)

    def test_unavailable_inventory_fails_before_generation(self):
        app = FastAPI()
        app.include_router(router)
        with TestClient(app) as http, \
                patch("app.ai.router.load_inventory_context", side_effect=InventoryContextError("offline")), \
                patch("app.ai.router.generate_chat", new=AsyncMock()) as generate:
            for path in ("/ai/chat", "/ai/chat/stream"):
                self.assertEqual(http.post(path, json={"message": "Ciao"}).status_code, 503)
            generate.assert_not_awaited()


if __name__ == "__main__":
    unittest.main()
