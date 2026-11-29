import unittest

from forma_catalog import search
from forma_catalog.db import connect, init_db
from forma_catalog.sources.demo import seed_demo


class SearchTests(unittest.TestCase):
    def setUp(self):
        self.conn = connect(":memory:")
        init_db(self.conn)
        seed_demo(self.conn)

    def tearDown(self):
        self.conn.close()

    def test_all_products(self):
        result = search.search(self.conn, {})
        self.assertEqual(result["total"], 10)

    def test_material_filter(self):
        result = search.search(self.conn, {"material": "ЛДСП"})
        self.assertGreater(result["total"], 0)
        for item in result["items"]:
            self.assertEqual(item["material"], "ЛДСП")

    def test_budget_filter(self):
        result = search.search(self.conn, {"max_price": 10000})
        self.assertTrue(result["items"])
        for item in result["items"]:
            self.assertLessEqual(item["best_total"], 10000)

    def test_used_filter(self):
        result = search.search(self.conn, {"condition": "used"})
        self.assertEqual(result["total"], 3)
        for item in result["items"]:
            self.assertEqual(item["best_offer"]["condition"], "used")

    def test_procurement_filter(self):
        result = search.search(self.conn, {"acquisition": "procurement"})
        self.assertEqual(result["total"], 2)

    def test_room_fit(self):
        result = search.search(self.conn, {"room_w": 100, "room_d": 100})
        names = {i["name"]: i["fit"] for i in result["items"]}
        sofa = next(v for k, v in names.items() if "Диван" in k)
        self.assertFalse(sofa["fits"])
        small = next(v for k, v in names.items() if "Тумба" in k)
        self.assertTrue(small["fits"])

    def test_only_fitting(self):
        result = search.search(self.conn, {
            "room_w": 100, "room_d": 100, "only_fitting": True,
        })
        self.assertTrue(all(i["fit"]["fits"] for i in result["items"]))

    def test_sort_price(self):
        result = search.search(self.conn, {"sort": "price"})
        prices = [i["best_total"] for i in result["items"]]
        self.assertEqual(prices, sorted(prices))

    def test_facets(self):
        data = search.facets(self.conn)
        self.assertEqual(data["counts"]["products"], 10)
        self.assertIn("Диваны", [c["value"] for c in data["categories"]])


if __name__ == "__main__":
    unittest.main()
