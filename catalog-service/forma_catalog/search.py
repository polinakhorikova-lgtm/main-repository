"""Поиск и подбор: фильтры по товару, предложению и помещению."""
from __future__ import annotations

import sqlite3

from . import normalize
from .repo import best_offers, rows_dict

SORTS = {
    "price": "(best_price IS NULL), best_price ASC",
    "-price": "(best_price IS NULL), best_price DESC",
    "name": "p.name COLLATE NOCASE ASC",
    "fresh": "best_verified_at DESC",
    "new": "p.created_at DESC",
}


def _num(value):
    return normalize.number(value)


def fit_in_room(product: dict, room_w: float, room_d: float,
                room_h: float | None = None, clearance: float = 0,
                allow_rotate: bool = True) -> dict:
    """Проверяет, помещается ли предмет в комнату с учётом проходов.

    clearance — минимальный зазор до стен с каждой стороны, см.
    Поворот на 90° учитывается, если allow_rotate.
    """
    w, d, h = product.get("width_cm"), product.get("depth_cm"), product.get("height_cm")
    if not w or not d:
        return {"fits": None, "reason": "Нет габаритов товара", "orientation": None,
                "gaps_cm": None}
    orientations = [(w, d)]
    if allow_rotate and abs(w - d) > 0.01:
        orientations.append((d, w))

    failures = []
    for ow, od in orientations:
        if ow > room_w:
            failures.append(f"ширина {ow:g} см больше комнаты {room_w:g} см")
            continue
        if od > room_d:
            failures.append(f"глубина {od:g} см больше комнаты {room_d:g} см")
            continue
        if room_h and h and h > room_h:
            failures.append(f"высота {h:g} см выше потолка {room_h:g} см")
            continue
        gap_w, gap_d = round(room_w - ow, 1), round(room_d - od, 1)
        if clearance and (gap_w < clearance or gap_d < clearance):
            failures.append(
                f"проход {min(gap_w, gap_d):g} см меньше нужных {clearance:g} см"
            )
            continue
        return {"fits": True, "reason": "", "orientation": f"{ow:g}x{od:g}",
                "gaps_cm": [gap_w, gap_d]}
    return {"fits": False, "reason": failures[0] if failures else "Не помещается",
            "orientation": None, "gaps_cm": None}


def search(conn: sqlite3.Connection, params: dict) -> dict:
    """Ищет товары и прикладывает лучшее предложение по каждому."""
    where, args = ["1=1"], []

    query = normalize.text(params.get("q"))
    if query:
        like = f"%{normalize.key(query)}%"
        where.append(
            "(lower(p.name) LIKE ? OR lower(COALESCE(p.manufacturer,'')) LIKE ?"
            " OR lower(COALESCE(p.article,'')) LIKE ? OR lower(p.category) LIKE ?)"
        )
        args.extend([like] * 4)

    for column, value in (
        ("category", params.get("category")),
        ("kind", params.get("kind")),
    ):
        if value:
            where.append(f"lower(p.{column}) = lower(?)")
            args.append(normalize.text(value))
    if params.get("material"):
        where.append("p.material = ?")
        args.append(normalize.material(params["material"]))

    for column, low, high in (
        ("width_cm", params.get("min_w"), params.get("max_w")),
        ("depth_cm", params.get("min_d"), params.get("max_d")),
        ("height_cm", params.get("min_h"), params.get("max_h")),
    ):
        if low is not None and str(low) != "":
            where.append(f"p.{column} >= ?")
            args.append(_num(low))
        if high is not None and str(high) != "":
            where.append(f"p.{column} <= ?")
            args.append(_num(high))

    products = rows_dict(conn.execute(
        f"SELECT p.* FROM products p WHERE {' AND '.join(where)}", args
    ).fetchall())

    offer_filters = {
        "condition": params.get("condition"),
        "acquisition": params.get("acquisition"),
        "shop": params.get("shop"),
        "location": params.get("location"),
        "min_price": _num(params.get("min_price")),
        "max_price": _num(params.get("max_price")),
        "include_out_of_stock": bool(params.get("include_out_of_stock")),
    }
    best = best_offers(conn, [p["id"] for p in products], offer_filters)

    price_filter = offer_filters["min_price"] is not None or offer_filters["max_price"] is not None
    acquisition_filter = bool(offer_filters["acquisition"] or offer_filters["condition"]
                              or offer_filters["shop"] or offer_filters["location"])

    items = []
    for product in products:
        offer = best.get(product["id"])
        if (price_filter or acquisition_filter) and not offer:
            continue
        row = dict(product)
        row["best_offer"] = _public_offer(offer)
        row["best_price"] = float(offer["price_rub"]) if offer else None
        row["best_total"] = (float(offer["price_rub"]) + float(offer["delivery_cost_rub"])
                             if offer else None)
        row["best_shop"] = offer["shop"] if offer else None
        row["best_availability"] = offer["availability"] if offer else None
        row["best_verified_at"] = offer["verified_at"] if offer else None
        row["best_acquisition"] = offer["acquisition"] if offer else None
        items.append(row)

    room_w, room_d = _num(params.get("room_w")), _num(params.get("room_d"))
    if room_w and room_d:
        room_h = _num(params.get("room_h"))
        clearance = _num(params.get("clearance")) or 0
        for row in items:
            row["fit"] = fit_in_room(row, room_w, room_d, room_h, clearance,
                                     allow_rotate=params.get("allow_rotate", True) is not False)
        if params.get("only_fitting"):
            items = [r for r in items if r["fit"]["fits"] is not False]

    sort = params.get("sort") or "price"
    key = SORTS.get(sort, SORTS["price"])
    if sort.startswith("-"):
        pass
    if key == SORTS["price"]:
        items.sort(key=lambda r: (r["best_total"] is None, r["best_total"] or 0))
    elif key == SORTS["-price"]:
        items.sort(key=lambda r: (r["best_total"] is None, -(r["best_total"] or 0)))
    elif key == SORTS["name"]:
        items.sort(key=lambda r: r["name"].lower())
    elif key == SORTS["fresh"]:
        items.sort(key=lambda r: r["best_verified_at"] or "", reverse=True)
    else:
        items.sort(key=lambda r: r["created_at"], reverse=True)

    total = len(items)
    limit = int(params.get("limit") or 50)
    offset = int(params.get("offset") or 0)
    return {"total": total, "limit": limit, "offset": offset,
            "items": items[offset:offset + limit]}


def _public_offer(offer: dict | None) -> dict | None:
    if not offer:
        return None
    keys = ("id", "shop", "price_rub", "delivery_cost_rub", "delivery_days", "url",
            "availability", "condition", "condition_grade", "acquisition", "location",
            "provenance", "verified_at")
    return {k: offer.get(k) for k in keys}


def facets(conn: sqlite3.Connection) -> dict:
    """Справочники для фильтров: категории, материалы, магазины, счётчики."""
    def distinct(column, table="products"):
        rows = conn.execute(
            f"SELECT {column} AS v, COUNT(*) AS n FROM {table}"
            f" WHERE {column} IS NOT NULL AND {column} <> '' GROUP BY {column} ORDER BY n DESC"
        ).fetchall()
        return [{"value": r["v"], "count": r["n"]} for r in rows]

    return {
        "categories": distinct("category"),
        "materials": distinct("material"),
        "kinds": distinct("kind"),
        "shops": distinct("shop", "offers"),
        "locations": distinct("location", "offers"),
        "counts": {
            "products": conn.execute("SELECT COUNT(*) FROM products").fetchone()[0],
            "offers": conn.execute("SELECT COUNT(*) FROM offers").fetchone()[0],
            "used_offers": conn.execute(
                "SELECT COUNT(*) FROM offers WHERE condition = 'used'").fetchone()[0],
            "sources": conn.execute("SELECT COUNT(*) FROM sources").fetchone()[0],
            "suppliers": conn.execute("SELECT COUNT(*) FROM suppliers").fetchone()[0],
            "quotes": conn.execute("SELECT COUNT(*) FROM quotes").fetchone()[0],
        },
    }
