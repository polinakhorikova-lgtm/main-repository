"""Выгрузка каталога в формате планировщика «Форма» (plano/src/model.ts)."""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

from .repo import best_offers, rows_dict

TYPE_LABEL = {"retail": "Новая", "used": "Б/у", "procurement": "Тендер"}


def frontend_catalog(conn: sqlite3.Connection) -> list[dict]:
    """Позиции с лучшим предложением в полях, которые понимает планировщик.

    Поле price — цена товара без доставки, как в model.ts.
    """
    products = rows_dict(conn.execute("SELECT * FROM products ORDER BY name").fetchall())
    best = best_offers(conn, [p["id"] for p in products],
                       {"include_out_of_stock": True})
    items = []
    for product in products:
        offer = best.get(product["id"])
        if not offer:
            continue
        items.append({
            "product_id": product["id"],
            "kind": product["kind"],
            "name": product["name"],
            "w": product["width_cm"],
            "d": product["depth_cm"],
            "h": product["height_cm"],
            "price": float(offer["price_rub"]),
            "material": product["material"] or "",
            "shop": offer["shop"],
            "type": TYPE_LABEL.get(offer["acquisition"], "Новая"),
            "url": offer["url"] or "",
            "availability": offer["availability"],
            "provenance": offer["provenance"],
            "verified_at": offer["verified_at"],
        })
    return items


def write_frontend_catalog(conn: sqlite3.Connection, path: str | Path) -> Path:
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "generated_by": "forma-catalog",
        "note": "Данные из сервиса каталога. Признак provenance: api | import | manual | demo.",
        "items": frontend_catalog(conn),
    }
    target.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return target
