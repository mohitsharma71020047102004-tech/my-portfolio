from __future__ import annotations

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.app import main


class StoreApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.database_path = Path(self.temporary_directory.name) / "test-store.db"
        self.database_patch = patch.object(main, "DATABASE_PATH", self.database_path)
        self.database_patch.start()
        main.initialize_database()
        self.client_context = TestClient(main.app)
        self.client = self.client_context.__enter__()

    def tearDown(self) -> None:
        self.client_context.__exit__(None, None, None)
        self.database_patch.stop()
        self.temporary_directory.cleanup()

    def test_health_and_product_catalog(self) -> None:
        self.assertEqual(self.client.get("/api/health").json(), {"status": "ok"})
        response = self.client.get("/api/products")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()), 8)

    def test_product_filters_are_combined(self) -> None:
        response = self.client.get("/api/products", params={"category": "home", "search": "mug"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual([product["id"] for product in response.json()], ["mug-sunday"])

    def test_demo_checkout_uses_database_prices(self) -> None:
        response = self.client.post(
            "/api/orders",
            json={
                "customer_name": "  Alex Example  ",
                "customer_email": "ALEX@example.com",
                "shipping_address": "10 Example Street, Sample City",
                "items": [
                    {"product_id": "mug-sunday", "quantity": 2},
                    {"product_id": "candle-rituals", "quantity": 1},
                ],
            },
        )
        self.assertEqual(response.status_code, 201)
        order = response.json()
        self.assertEqual(order["subtotal_cents"], 8000)
        self.assertEqual(order["customer_name"], "Alex Example")
        self.assertEqual(order["customer_email"], "alex@example.com")
        self.assertEqual(order["status"], "demo_confirmed")
        self.assertEqual(len(order["items"]), 2)

        fetched_order = self.client.get(f"/api/orders/{order['id']}")
        self.assertEqual(fetched_order.status_code, 200)
        self.assertEqual(fetched_order.json()["order_number"], order["order_number"])

    def test_order_rejects_bad_email_and_unknown_products(self) -> None:
        invalid_email = self.client.post(
            "/api/orders",
            json={
                "customer_name": "Alex",
                "customer_email": "not-an-email",
                "shipping_address": "10 Example Street",
                "items": [{"product_id": "mug-sunday", "quantity": 1}],
            },
        )
        self.assertEqual(invalid_email.status_code, 422)

        unknown_product = self.client.post(
            "/api/orders",
            json={
                "customer_name": "Alex",
                "customer_email": "alex@example.com",
                "shipping_address": "10 Example Street",
                "items": [{"product_id": "not-a-product", "quantity": 1}],
            },
        )
        self.assertEqual(unknown_product.status_code, 404)

    def test_product_quantity_limit_applies_after_duplicates_are_combined(self) -> None:
        response = self.client.post(
            "/api/orders",
            json={
                "customer_name": "Alex",
                "customer_email": "alex@example.com",
                "shipping_address": "10 Example Street",
                "items": [
                    {"product_id": "mug-sunday", "quantity": 12},
                    {"product_id": "mug-sunday", "quantity": 12},
                ],
            },
        )
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
