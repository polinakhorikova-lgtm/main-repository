import json
import os
import tempfile
import unittest
from pathlib import Path

from forma_catalog.db import connect, init_db
from forma_catalog.sources.base import SourceError
from forma_catalog.sources.demo import seed_demo
from forma_catalog.sources.registry import import_file

CSV = (
    "Название;Категория;Цена;Магазин;Наличие;Ширина;Глубина;Высота;Материал;Ссылка\n"
    "Стол «Тест»;Столы;12 900,50;Тест-Магазин;В наличии;120;60;75;ЛДСП;https://example.com/t\n"
    "Кресло «Тест»;Кресла;7 000;Тест-Магазин;Нет в наличии;70;70;80;Ткань;\n"
    ";Столы;1000;Тест-Магазин;В наличии;1;1;1;ЛДСП;\n"
)

YML = """<?xml version="1.0" encoding="UTF-8"?>
<yml_catalog date="2026-11-29">
  <shop>
    <name>Фид-Магазин</name>
    <categories><category id="1">Шкафы</category></categories>
    <offers>
      <offer id="A1" available="true">
        <name>Шкаф «Фид»</name>
        <price>25900</price>
        <currencyId>RUB</currencyId>
        <categoryId>1</categoryId>
        <vendor>Фид-Фабрика</vendor>
        <vendorCode>F-1</vendorCode>
        <url>https://example.com/feed/1</url>
        <param name="Ширина">100</param>
        <param name="Глубина">50</param>
        <param name="Высота">200</param>
        <param name="Материал">ЛДСП</param>
      </offer>
      <offer id="A2" available="false">
        <name>Шкаф «Фид 2»</name>
        <price>100</price>
        <currencyId>USD</currencyId>
      </offer>
    </offers>
  </shop>
</yml_catalog>
"""

JSON_FEED = {
    "shop": "JSON-Магазин",
    "items": [
        {"name": "Комод «JSON»", "category": "Комоды", "price_rub": 15900,
         "width_cm": 90, "depth_cm": 45, "height_cm": 80, "material": "МДФ",
         "availability": "in_stock", "url": "https://example.com/json/1"},
    ],
}


class SourceTests(unittest.TestCase):
    def setUp(self):
        self.conn = connect(":memory:")
        init_db(self.conn)
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)

    def tearDown(self):
        self.conn.close()
        self.tmp.cleanup()

    def _write(self, name: str, content: str) -> str:
        path = self.dir / name
        path.write_text(content, encoding="utf-8")
        return str(path)

    def test_csv_import(self):
        result = import_file(self.conn, self._write("price.csv", CSV), "CSV-тест")
        self.assertEqual(result.seen, 3)
        self.assertEqual(result.created_offers, 2)
        self.assertEqual(result.skipped, 1)
        row = self.conn.execute(
            "SELECT * FROM offers WHERE shop = 'Тест-Магазин' AND price_rub > 10000"
        ).fetchone()
        self.assertEqual(row["availability"], "in_stock")
        self.assertEqual(row["provenance"], "import")
        product = self.conn.execute(
            "SELECT * FROM products WHERE name = 'Стол «Тест»'").fetchone()
        self.assertEqual(product["material"], "ЛДСП")
        self.assertEqual(product["width_cm"], 120)

    def test_csv_import_is_idempotent(self):
        path = self._write("price.csv", CSV)
        import_file(self.conn, path, "CSV-тест")
        import_file(self.conn, path, "CSV-тест")
        count = self.conn.execute("SELECT COUNT(*) FROM offers").fetchone()[0]
        self.assertEqual(count, 2)

    def test_yml_import(self):
        result = import_file(self.conn, self._write("feed.yml", YML), "YML-тест")
        self.assertEqual(result.created_offers, 1)  # USD-оффер пропущен
        offer = self.conn.execute("SELECT * FROM offers").fetchone()
        self.assertEqual(offer["price_rub"], 25900)
        self.assertEqual(offer["shop"], "Фид-Магазин")
        product = self.conn.execute("SELECT * FROM products").fetchone()
        self.assertEqual(product["category"], "Шкафы")
        self.assertEqual(product["height_cm"], 200)

    def test_json_import(self):
        result = import_file(self.conn, self._write("feed.json", json.dumps(JSON_FEED)),
                             "JSON-тест")
        self.assertEqual(result.created_offers, 1)
        product = self.conn.execute("SELECT * FROM products").fetchone()
        self.assertEqual(product["kind"], "cabinet")

    def test_api_without_token_fails(self):
        from forma_catalog.sources.json_feed import HttpJsonAdapter
        from forma_catalog.repo import upsert_source, get_source
        source_id = upsert_source(self.conn, {
            "name": "API-тест", "kind": "api", "trust": "api",
            "url": "https://example.com/api",
        })
        adapter = HttpJsonAdapter(self.conn, get_source(self.conn, source_id), {})
        os.environ.pop("FORMA_SOURCE_TOKEN", None)
        with self.assertRaises(SourceError):
            adapter.run()

    def test_demo_seed_idempotent(self):
        seed_demo(self.conn)
        first = self.conn.execute("SELECT COUNT(*) FROM offers").fetchone()[0]
        seed_demo(self.conn)
        second = self.conn.execute("SELECT COUNT(*) FROM offers").fetchone()[0]
        self.assertEqual(first, second)
        self.assertEqual(second, 18)
        demo = self.conn.execute(
            "SELECT COUNT(*) FROM offers WHERE provenance = 'demo'").fetchone()[0]
        self.assertEqual(demo, 18)

    def test_used_offers_have_location(self):
        seed_demo(self.conn)
        rows = self.conn.execute(
            "SELECT location FROM offers WHERE condition = 'used'").fetchall()
        self.assertTrue(all(r["location"] for r in rows))


if __name__ == "__main__":
    unittest.main()
