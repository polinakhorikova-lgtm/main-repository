import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

from forma_catalog.api import Handler
from forma_catalog.db import connect, init_db
from forma_catalog.sources.demo import seed_demo


class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.db = str(Path(cls.tmp.name) / "api.db")
        conn = connect(cls.db)
        init_db(conn)
        seed_demo(conn)
        conn.close()
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        cls.httpd.db_path = cls.db
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.httpd.server_address[1]}"

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.tmp.cleanup()

    def call(self, path, method="GET", body=None):
        data = json.dumps(body).encode() if body is not None else None
        request = urllib.request.Request(
            self.base + path, data=data, method=method,
            headers={"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                return response.status, json.loads(response.read().decode())
        except urllib.error.HTTPError as exc:
            return exc.code, json.loads(exc.read().decode())

    def test_health(self):
        status, data = self.call("/api/health")
        self.assertEqual(status, 200)
        self.assertEqual(data["status"], "ok")

    def test_products(self):
        status, data = self.call("/api/products")
        self.assertEqual(status, 200)
        self.assertGreaterEqual(data["total"], 10)
        status, data = self.call("/api/products?max_price=5000")
        self.assertTrue(data["items"])
        for item in data["items"]:
            self.assertLessEqual(item["best_total"], 5000)

    def test_room_filter(self):
        status, data = self.call("/api/products?room_w=100&room_d=100&only_fitting=1")
        self.assertEqual(status, 200)
        self.assertTrue(data["items"])
        for item in data["items"]:
            self.assertTrue(item["fit"]["fits"])

    def test_compare_and_estimate(self):
        _, listing = self.call("/api/products")
        ids = [i["id"] for i in listing["items"][:2]]
        status, data = self.call(f"/api/compare?ids={','.join(ids)}")
        self.assertEqual(status, 200)
        self.assertEqual(data["positions"], 2)
        status, data = self.call("/api/estimate", "POST", {
            "items": [{"product_id": ids[0], "qty": 1}], "budget": 100000,
        })
        self.assertEqual(status, 200)
        self.assertFalse(data["over_budget"])

    def test_create_product_and_offer(self):
        status, data = self.call("/api/products", "POST", {
            "name": "Товар из API", "category": "Столы", "material": "Металл",
            "width_cm": 80, "depth_cm": 80, "height_cm": 75,
        })
        self.assertEqual(status, 200)
        product_id = data["id"]
        status, data = self.call("/api/offers", "POST", {
            "product_id": product_id, "shop": "API-Магазин", "price_rub": 5000,
            "availability": "in_stock", "url": "https://example.com/api/1",
        })
        self.assertEqual(status, 200)
        offer_id = data["id"]
        status, data = self.call(f"/api/offers/{offer_id}/check", "POST", {
            "price_rub": 4800, "availability": "in_stock",
        })
        self.assertEqual(status, 200)
        self.assertEqual(data["price_rub"], 4800)

    def test_sources_and_run(self):
        status, data = self.call("/api/sources")
        self.assertEqual(status, 200)
        demo = next(s for s in data["items"] if s["kind"] == "demo")
        status, data = self.call(f"/api/sources/{demo['id']}/run", "POST", {})
        self.assertEqual(status, 200)
        self.assertEqual(data["status"], "ok")

    def test_not_found_and_bad_input(self):
        status, _ = self.call("/api/products/nope")
        self.assertEqual(status, 404)
        status, data = self.call("/api/offers", "POST", {"shop": "X"})
        self.assertEqual(status, 400)
        self.assertIn("error", data)
        status, _ = self.call("/api/unknown")
        self.assertEqual(status, 404)

    def test_export_frontend(self):
        status, data = self.call("/api/export/frontend")
        self.assertEqual(status, 200)
        self.assertTrue(data["items"])
        item = data["items"][0]
        for field in ("kind", "name", "w", "d", "h", "price", "shop", "type", "url"):
            self.assertIn(field, item)


if __name__ == "__main__":
    unittest.main()
