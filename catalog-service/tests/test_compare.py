import unittest

from forma_catalog import compare, repo
from forma_catalog.db import connect, init_db
from forma_catalog.sources.demo import seed_demo


class CompareTests(unittest.TestCase):
    def setUp(self):
        self.conn = connect(":memory:")
        init_db(self.conn)
        seed_demo(self.conn)
        self.ids = {
            p["name"]: p["id"]
            for p in self.conn.execute("SELECT id, name FROM products").fetchall()
        }

    def tearDown(self):
        self.conn.close()

    def test_compare_product(self):
        data = compare.compare_product(
            self.conn, self.ids["ДЕМО · Диван «Осло»"])
        self.assertEqual(len(data["offers"]), 2)
        totals = [o["price_rub"] + o["delivery_cost_rub"] for o in data["offers"]]
        self.assertEqual(totals, sorted(totals))
        self.assertGreater(data["savings_vs_max"], 0)
        self.assertEqual(data["shops"], 2)

    def test_compare_products(self):
        data = compare.compare_products(self.conn, [
            self.ids["ДЕМО · Диван «Осло»"],
            self.ids["ДЕМО · Кресло «Терра»"],
        ])
        self.assertEqual(data["positions"], 2)
        self.assertGreater(data["cheapest_total"], 0)

    def test_estimate_with_budget(self):
        data = compare.estimate(self.conn, [
            {"product_id": self.ids["ДЕМО · Стол журнальный «Круг»"], "qty": 2},
            {"product_id": self.ids["ДЕМО · Стул «Плие»"], "qty": 4},
        ], budget=30000)
        expected = 6945 * 2 + 3200 * 4
        self.assertAlmostEqual(data["total"], expected)
        self.assertFalse(data["over_budget"])
        self.assertAlmostEqual(data["remaining"], 30000 - expected)

    def test_estimate_missing_offer(self):
        product_id, _ = repo.upsert_product(self.conn, {
            "name": "Без предложений", "category": "Столы",
        })
        data = compare.estimate(self.conn, [{"product_id": product_id}])
        self.assertEqual(data["missing"][0]["product_id"], product_id)
        self.assertEqual(data["total"], 0)

    def test_price_history_on_change(self):
        offer = repo.list_offers(self.conn, {"product_id": self.ids["ДЕМО · Стул «Плие»"]})[0]
        repo.check_offer(self.conn, offer["id"], price=2990, availability="in_stock")
        history = repo.price_history(self.conn, offer["id"])
        self.assertEqual(history[0]["price_rub"], 2990)
        self.assertGreaterEqual(len(history), 2)


if __name__ == "__main__":
    unittest.main()
