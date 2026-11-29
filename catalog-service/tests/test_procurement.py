import unittest

from forma_catalog import repo
from forma_catalog.db import connect, init_db
from forma_catalog.sources.demo import seed_demo


class ProcurementTests(unittest.TestCase):
    def setUp(self):
        self.conn = connect(":memory:")
        init_db(self.conn)
        seed_demo(self.conn)

    def tearDown(self):
        self.conn.close()

    def test_demo_suppliers_and_quotes(self):
        self.assertEqual(len(repo.list_suppliers(self.conn)), 2)
        quotes = repo.list_quotes(self.conn)
        self.assertEqual(len(quotes), 2)
        self.assertTrue(all(q["supplier_name"] for q in quotes))
        self.assertTrue(all(q["valid_until"] for q in quotes))

    def test_budget_items(self):
        items = repo.list_budget_items(self.conn)
        self.assertEqual(len(items), 2)
        self.assertTrue(all(i["limit_rub"] for i in items))

    def test_decision_requires_reason(self):
        product = self.conn.execute("SELECT id FROM products LIMIT 1").fetchone()
        with self.assertRaises(ValueError):
            repo.add_decision(self.conn, {"product_id": product["id"]})

    def test_decision_with_offer_and_budget(self):
        row = self.conn.execute(
            "SELECT p.id AS pid, o.id AS oid, o.acquisition FROM products p"
            " JOIN offers o ON o.product_id = p.id"
            " WHERE o.acquisition = 'procurement' LIMIT 1").fetchone()
        supplier = repo.list_suppliers(self.conn)[0]
        budget = repo.list_budget_items(self.conn)[0]
        decision_id = repo.add_decision(self.conn, {
            "product_id": row["pid"], "offer_id": row["oid"],
            "supplier_id": supplier["id"], "budget_item_id": budget["id"],
            "purpose": "Кабинет", "responsible": "Тест",
            "reason": "Дешевле и быстрее поставка",
        })
        decisions = repo.list_decisions(self.conn, row["pid"])
        self.assertIn(decision_id, [d["id"] for d in decisions])

    def test_quote_for_unknown_supplier(self):
        with self.assertRaises(ValueError):
            repo.add_quote(self.conn, {
                "supplier_id": "sup_missing", "title": "КП", "price_rub": 100,
            })

    def test_source_run_recorded(self):
        source = next(s for s in repo.list_sources(self.conn) if s["kind"] == "demo")
        runs = self.conn.execute(
            "SELECT COUNT(*) FROM source_runs WHERE source_id = ?", (source["id"],)
        ).fetchone()[0]
        self.assertGreaterEqual(runs, 1)


if __name__ == "__main__":
    unittest.main()
