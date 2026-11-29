"""Сравнение предложений и смета по выбранным позициям."""
from __future__ import annotations

import sqlite3

from .repo import best_offers, get_product, list_offers


def _total(offer: dict) -> float:
    return float(offer["price_rub"]) + float(offer["delivery_cost_rub"] or 0)


def compare_product(conn: sqlite3.Connection, product_id: str,
                    include_out_of_stock: bool = True) -> dict:
    product = get_product(conn, product_id)
    if not product:
        raise ValueError("Товар не найден")
    offers = list_offers(conn, {"product_id": product_id})
    if not include_out_of_stock:
        offers = [o for o in offers if o["availability"] != "out_of_stock"]
    offers.sort(key=_total)

    available = [o for o in offers if o["availability"] != "out_of_stock"]
    best = (available or offers or [None])[0]
    worst = offers[-1] if offers else None
    savings = round(_total(worst) - _total(best), 2) if best and worst and worst["id"] != best["id"] else 0

    return {
        "product": product,
        "offers": offers,
        "best_offer_id": best["id"] if best else None,
        "price_min": float(best["price_rub"]) if best else None,
        "price_max": float(worst["price_rub"]) if worst else None,
        "total_min": _total(best) if best else None,
        "savings_vs_max": savings,
        "shops": len({o["shop"] for o in offers}),
        "has_out_of_stock": any(o["availability"] == "out_of_stock" for o in offers),
    }


def compare_products(conn: sqlite3.Connection, product_ids: list[str]) -> dict:
    items = [compare_product(conn, pid) for pid in product_ids]
    cheapest = [i for i in items if i["best_offer_id"]]
    total = round(sum(i["total_min"] for i in cheapest), 2)
    return {
        "items": items,
        "cheapest_total": total,
        "positions": len(items),
        "without_offers": [i["product"]["id"] for i in items if not i["best_offer_id"]],
    }


def estimate(conn: sqlite3.Connection, lines: list[dict],
             budget: float | None = None, include_delivery: bool = True) -> dict:
    """Смета: лучшее предложение на позицию, количество, итог и остаток бюджета."""
    if not lines:
        raise ValueError("Список позиций пуст")
    rows, missing = [], []
    total = 0.0
    for line in lines:
        product_id = line.get("product_id")
        qty = float(line.get("qty") or 1)
        if qty <= 0:
            raise ValueError("Количество должно быть больше нуля")
        product = get_product(conn, product_id)
        if not product:
            raise ValueError(f"Товар {product_id} не найден")
        best = best_offers(conn, [product_id], {"include_out_of_stock": False}).get(product_id)
        if not best:
            missing.append({"product_id": product_id, "name": product["name"]})
            continue
        unit = float(best["price_rub"]) + (float(best["delivery_cost_rub"] or 0)
                                          if include_delivery else 0)
        line_total = round(unit * qty, 2)
        total += line_total
        rows.append({
            "product_id": product_id,
            "name": product["name"],
            "qty": qty,
            "offer_id": best["id"],
            "shop": best["shop"],
            "unit_price": float(best["price_rub"]),
            "delivery": float(best["delivery_cost_rub"] or 0),
            "line_total": line_total,
            "availability": best["availability"],
            "provenance": best["provenance"],
            "verified_at": best["verified_at"],
        })
    result = {
        "lines": rows,
        "total": round(total, 2),
        "missing": missing,
        "budget": float(budget) if budget is not None else None,
    }
    if budget is not None:
        result["remaining"] = round(float(budget) - total, 2)
        result["over_budget"] = total > float(budget)
    return result
