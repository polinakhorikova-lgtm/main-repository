"""Демонстрационные данные.

ВСЕ позиции, цены, поставщики и реквизиты ниже синтетические и помечены
«ДЕМО». Они нужны, чтобы проверить поиск, сравнение и смету до подключения
реальных источников. Ссылки ведут на example.com и никуда не открывают товар.
"""
from __future__ import annotations

import sqlite3

from ..repo import (add_decision, add_quote, list_quotes, upsert_budget_item,
                    upsert_supplier)
from .base import Adapter, RunResult

SOURCE_NAME = "ДЕМО-каталог"

_ITEMS = [
    # Диван
    dict(name="ДЕМО · Диван «Осло»", category="Диваны", kind="sofa",
         manufacturer="ДЕМО-Фабрика", article="DEMO-SOFA-01", material="Ткань",
         width_cm=210, depth_cm=90, height_cm=82, shop="ДЕМО · Витрина",
         price_rub=42900, delivery_cost_rub=1500, delivery_days=5,
         availability="in_stock", url="https://example.com/demo/sofa-oslo",
         image_url="https://example.com/demo/sofa-oslo.jpg"),
    dict(name="ДЕМО · Диван «Осло»", category="Диваны", kind="sofa",
         manufacturer="ДЕМО-Фабрика", article="DEMO-SOFA-01", material="Ткань",
         width_cm=210, depth_cm=90, height_cm=82, shop="ДЕМО · Склад",
         price_rub=44500, delivery_cost_rub=0, delivery_days=12,
         availability="preorder", url="https://example.com/demo/sofa-oslo-2"),
    # Кресло, розница и б/у
    dict(name="ДЕМО · Кресло «Терра»", category="Кресла", kind="chair",
         manufacturer="ДЕМО-Мебель", article="DEMO-CHAIR-02", material="Ткань",
         width_cm=78, depth_cm=82, height_cm=79, shop="ДЕМО · Витрина",
         price_rub=16700, delivery_cost_rub=800, delivery_days=4,
         availability="in_stock", url="https://example.com/demo/chair-terra"),
    dict(name="ДЕМО · Кресло «Терра»", category="Кресла", kind="chair",
         manufacturer="ДЕМО-Мебель", article="DEMO-CHAIR-02", material="Ткань",
         width_cm=78, depth_cm=82, height_cm=79, shop="ДЕМО · Барахолка",
         price_rub=7900, delivery_cost_rub=0, delivery_days=0,
         availability="in_stock", condition="used", condition_grade="хорошее",
         location="Москва", acquisition="used",
         url="https://example.com/demo/used/chair-terra"),
    # Журнальный стол
    dict(name="ДЕМО · Стол журнальный «Круг»", category="Столы", kind="table",
         manufacturer="ДЕМО-Металл", article="DEMO-TABLE-03", material="Металл",
         width_cm=50, depth_cm=50, height_cm=50, shop="ДЕМО · Маркет",
         price_rub=6945, delivery_cost_rub=0, delivery_days=2,
         availability="in_stock", url="https://example.com/demo/table-krug"),
    dict(name="ДЕМО · Стол журнальный «Круг»", category="Столы", kind="table",
         manufacturer="ДЕМО-Металл", article="DEMO-TABLE-03", material="Металл",
         width_cm=50, depth_cm=50, height_cm=50, shop="ДЕМО · Витрина",
         price_rub=7400, delivery_cost_rub=0, delivery_days=3,
         availability="out_of_stock", url="https://example.com/demo/table-krug-2"),
    # Шкаф
    dict(name="ДЕМО · Шкаф «Линеа»", category="Шкафы", kind="cabinet",
         manufacturer="ДЕМО-Фабрика", article="DEMO-CAB-04", material="ЛДСП",
         width_cm=120, depth_cm=55, height_cm=210, shop="ДЕМО · Витрина",
         price_rub=28900, delivery_cost_rub=2000, delivery_days=7,
         availability="in_stock", url="https://example.com/demo/cabinet-linea"),
    dict(name="ДЕМО · Шкаф «Линеа»", category="Шкафы", kind="cabinet",
         manufacturer="ДЕМО-Фабрика", article="DEMO-CAB-04", material="ЛДСП",
         width_cm=120, depth_cm=55, height_cm=210, shop="ДЕМО · Склад",
         price_rub=27500, delivery_cost_rub=2500, delivery_days=14,
         availability="preorder", url="https://example.com/demo/cabinet-linea-2"),
    # Письменный стол
    dict(name="ДЕМО · Стол письменный «Бюро»", category="Столы", kind="desk",
         manufacturer="ДЕМО-Офис", article="DEMO-DESK-05", material="ЛДСП",
         width_cm=120, depth_cm=65, height_cm=75, shop="ДЕМО · Маркет",
         price_rub=19900, delivery_cost_rub=0, delivery_days=3,
         availability="in_stock", url="https://example.com/demo/desk-buro"),
    dict(name="ДЕМО · Стол письменный «Бюро»", category="Столы", kind="desk",
         manufacturer="ДЕМО-Офис", article="DEMO-DESK-05", material="ЛДСП",
         width_cm=120, depth_cm=65, height_cm=75, shop="ДЕМО · Поставщик",
         price_rub=21900, delivery_cost_rub=0, delivery_days=10,
         availability="in_stock", acquisition="procurement",
         url="https://example.com/demo/desk-buro-kp"),
    # Стеллаж
    dict(name="ДЕМО · Стеллаж «Форма»", category="Стеллажи", kind="shelf",
         manufacturer="ДЕМО-Офис", article="DEMO-SHELF-06", material="ЛДСП",
         width_cm=80, depth_cm=36, height_cm=160, shop="ДЕМО · Маркет",
         price_rub=8400, delivery_cost_rub=0, delivery_days=4,
         availability="in_stock", url="https://example.com/demo/shelf-forma"),
    dict(name="ДЕМО · Стеллаж «Форма»", category="Стеллажи", kind="shelf",
         manufacturer="ДЕМО-Офис", article="DEMO-SHELF-06", material="ЛДСП",
         width_cm=80, depth_cm=36, height_cm=160, shop="ДЕМО · Поставщик",
         price_rub=9800, delivery_cost_rub=0, delivery_days=8,
         availability="in_stock", acquisition="procurement",
         url="https://example.com/demo/shelf-forma-kp"),
    # Комод, б/у
    dict(name="ДЕМО · Комод «Канто»", category="Комоды", kind="cabinet",
         manufacturer="ДЕМО-Мебель", article="DEMO-DRW-07", material="МДФ",
         width_cm=90, depth_cm=45, height_cm=80, shop="ДЕМО · Витрина",
         price_rub=14900, delivery_cost_rub=1200, delivery_days=6,
         availability="in_stock", url="https://example.com/demo/dresser-kanto"),
    dict(name="ДЕМО · Комод «Канто»", category="Комоды", kind="cabinet",
         manufacturer="ДЕМО-Мебель", article="DEMO-DRW-07", material="МДФ",
         width_cm=90, depth_cm=45, height_cm=80, shop="ДЕМО · Барахолка",
         price_rub=5500, delivery_cost_rub=0, delivery_days=0,
         availability="in_stock", condition="used", condition_grade="удовлетворительное",
         location="Санкт-Петербург", acquisition="used",
         url="https://example.com/demo/used/dresser-kanto"),
    # Стул
    dict(name="ДЕМО · Стул «Плие»", category="Стулья", kind="chair",
         manufacturer="ДЕМО-Металл", article="DEMO-CHAIR-08", material="Металл",
         width_cm=45, depth_cm=50, height_cm=85, shop="ДЕМО · Маркет",
         price_rub=3200, delivery_cost_rub=0, delivery_days=2,
         availability="in_stock", url="https://example.com/demo/chair-plie"),
    # Кровать
    dict(name="ДЕМО · Кровать «Норд»", category="Кровати", material="Массив",
         manufacturer="ДЕМО-Фабрика", article="DEMO-BED-09",
         width_cm=160, depth_cm=200, height_cm=90, shop="ДЕМО · Витрина",
         price_rub=39900, delivery_cost_rub=2500, delivery_days=9,
         availability="in_stock", url="https://example.com/demo/bed-nord"),
    # Тумба
    dict(name="ДЕМО · Тумба «Мини»", category="Тумбы", kind="cabinet",
         manufacturer="ДЕМО-Мебель", article="DEMO-NST-10", material="ЛДСП",
         width_cm=40, depth_cm=40, height_cm=50, shop="ДЕМО · Маркет",
         price_rub=2900, delivery_cost_rub=0, delivery_days=2,
         availability="in_stock", url="https://example.com/demo/nightstand-mini"),
    dict(name="ДЕМО · Тумба «Мини»", category="Тумбы", kind="cabinet",
         manufacturer="ДЕМО-Мебель", article="DEMO-NST-10", material="ЛДСП",
         width_cm=40, depth_cm=40, height_cm=50, shop="ДЕМО · Барахолка",
         price_rub=1500, delivery_cost_rub=0, delivery_days=0,
         availability="in_stock", condition="used", condition_grade="хорошее",
         location="Москва", acquisition="used",
         url="https://example.com/demo/used/nightstand-mini"),
]


class DemoAdapter(Adapter):
    kind = "demo"
    trust = "demo"

    def load(self) -> tuple[list[dict], str]:
        return [dict(i) for i in _ITEMS], SOURCE_NAME

    def run(self) -> RunResult:
        result = self.import_items(self.load()[0], SOURCE_NAME)
        return result


def seed_demo(conn: sqlite3.Connection) -> dict:
    """Заполняет базу демонстрационным каталогом. Повторный запуск не дублирует."""
    from ..repo import get_source, list_suppliers, upsert_source, record_run

    source_id = upsert_source(conn, {
        "name": SOURCE_NAME,
        "kind": "demo",
        "trust": "demo",
        "note": "Синтетические данные для проверки сервиса. Не реальные товары.",
    })
    source = get_source(conn, source_id)
    result = DemoAdapter(conn, source).run()
    record_run(conn, source_id, result.status, result.seen,
               result.created_offers + result.updated_offers,
               "Демонстрационные данные")

    existing_suppliers = {s["name"] for s in list_suppliers(conn)}
    suppliers = {}
    for name, inn in (
        ("ДЕМО · Офис-Комплект", "0000000000"),
        ("ДЕМО · Мебель-Снаб", "0000000000"),
    ):
        if name not in existing_suppliers:
            supplier_id, _ = upsert_supplier(conn, {
                "name": name, "inn": inn,
                "address": "Демонстрационный адрес, 0",
                "contact_person": "Демо-контакт",
                "email": "demo@example.com",
                "phone": "+7 000 000-00-00",
                "website": "https://example.com/demo",
                "note": "Демонстрационные реквизиты",
            })
            suppliers[name] = supplier_id
        else:
            suppliers[name] = next(
                s["id"] for s in list_suppliers(conn) if s["name"] == name
            )

    quotes_created = 0
    if not list_quotes(conn):
        products = {p["name"]: p["id"] for p in conn.execute(
            "SELECT id, name FROM products WHERE name LIKE 'ДЕМО · %'").fetchall()}
        desk = products.get("ДЕМО · Стол письменный «Бюро»")
        shelf = products.get("ДЕМО · Стеллаж «Форма»")
        if desk:
            add_quote(conn, {
                "supplier_id": suppliers["ДЕМО · Офис-Комплект"],
                "product_id": desk, "doc_number": "ДЕМО-КП-01",
                "title": "Стол письменный «Бюро», 120×65×75",
                "price_rub": 21900, "delivery_cost_rub": 0, "delivery_days": 10,
                "valid_until": "2026-12-31", "note": "Демонстрационное КП",
            })
            quotes_created += 1
        if shelf:
            add_quote(conn, {
                "supplier_id": suppliers["ДЕМО · Мебель-Снаб"],
                "product_id": shelf, "doc_number": "ДЕМО-КП-02",
                "title": "Стеллаж «Форма», 80×36×160",
                "price_rub": 9800, "delivery_cost_rub": 600, "delivery_days": 8,
                "valid_until": "2026-12-31", "note": "Демонстрационное КП",
            })
            quotes_created += 1

    budget_id = upsert_budget_item(conn, {
        "code": "ДЕМО-01", "name": "Офисная мебель (демо)",
        "limit_rub": 150000, "note": "Демонстрационная статья бюджета",
    })
    upsert_budget_item(conn, {
        "code": "ДЕМО-02", "name": "Служебная закупка (демо)",
        "limit_rub": 80000, "note": "Демонстрационная статья бюджета",
    })

    if not conn.execute("SELECT 1 FROM decisions LIMIT 1").fetchone():
        shelf = conn.execute(
            "SELECT p.id AS pid, o.id AS oid FROM products p JOIN offers o"
            " ON o.product_id = p.id WHERE p.name = 'ДЕМО · Стеллаж «Форма»'"
            " AND o.acquisition = 'procurement' LIMIT 1").fetchone()
        if shelf:
            add_decision(conn, {
                "product_id": shelf["pid"], "offer_id": shelf["oid"],
                "supplier_id": suppliers["ДЕМО · Мебель-Снаб"],
                "budget_item_id": budget_id,
                "purpose": "Кабинет", "responsible": "Демо-пользователь",
                "reason": "ДЕМО: выбрано по цене и сроку поставки",
                "alternatives": [{"shop": "ДЕМО · Маркет", "price": 8400}],
            })

    return {
        "source_id": source_id,
        "products_created": result.created_products,
        "products_updated": result.updated_products,
        "offers_created": result.created_offers,
        "offers_updated": result.updated_offers,
        "quotes_created": quotes_created,
        "note": "Демонстрационные данные: товары, цены и реквизиты синтетические.",
    }
