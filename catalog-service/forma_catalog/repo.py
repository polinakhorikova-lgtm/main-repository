"""Операции с каталогом: товары, предложения, поставщики, КП, бюджет, решения."""
from __future__ import annotations

import json
import sqlite3
import uuid
from typing import Any, Iterable

from . import normalize
from .db import now_iso

PROVENANCES = ("api", "import", "manual", "demo")
PRODUCT_FIELDS = (
    "name", "category", "kind", "manufacturer", "article", "material",
    "width_cm", "depth_cm", "height_cm", "image_url",
)
OFFER_FIELDS = (
    "product_id", "shop", "price_rub", "delivery_cost_rub", "delivery_days",
    "url", "availability", "condition", "condition_grade", "acquisition",
    "location", "verified_at",
)

KIND_BY_CATEGORY = (
    ("диван", "sofa"), ("кресло", "chair"), ("стул", "chair"),
    ("тахта", "sofa"), ("пуф", "chair"),
    ("письменн", "desk"), ("рабоч", "desk"),
    ("стол", "table"), ("столик", "table"),
    ("шкаф", "cabinet"), ("комод", "cabinet"), ("тумб", "cabinet"),
    ("стеллаж", "shelf"), ("полка", "shelf"), ("этажерк", "shelf"),
)


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


def row_dict(row: sqlite3.Row | None) -> dict | None:
    return dict(row) if row is not None else None


def rows_dict(rows: Iterable[sqlite3.Row]) -> list[dict]:
    return [dict(r) for r in rows]


def _clean(value):
    if isinstance(value, str):
        value = normalize.text(value)
        return value or None
    return value


def _require(data: dict, field: str, label: str) -> Any:
    value = _clean(data.get(field))
    if value in (None, ""):
        raise ValueError(f"Поле «{label}» обязательно")
    return value


def infer_kind(category: str) -> str | None:
    k = normalize.key(category)
    for needle, kind in KIND_BY_CATEGORY:
        if needle in k:
            return kind
    return None


# --- источники ------------------------------------------------------------

def upsert_source(conn: sqlite3.Connection, data: dict) -> str:
    name = _require(data, "name", "Название источника")
    kind = _clean(data.get("kind")) or "manual"
    if kind not in ("api", "feed", "import", "manual", "demo"):
        raise ValueError("kind источника: api, feed, import, manual или demo")
    trust = _clean(data.get("trust")) or ("import" if kind == "feed" else kind)
    if trust not in PROVENANCES:
        raise ValueError("trust: api, import, manual или demo")
    existing = conn.execute("SELECT id FROM sources WHERE name = ?", (name,)).fetchone()
    if existing:
        conn.execute(
            "UPDATE sources SET kind=?, trust=?, url=?, enabled=?, note=? WHERE id=?",
            (kind, trust, _clean(data.get("url")), 1 if data.get("enabled", 1) else 0,
             _clean(data.get("note")), existing["id"]),
        )
        conn.commit()
        return existing["id"]
    source_id = new_id("src")
    conn.execute(
        "INSERT INTO sources (id, name, kind, trust, url, enabled, note, created_at)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (source_id, name, kind, trust, _clean(data.get("url")),
         1 if data.get("enabled", 1) else 0, _clean(data.get("note")), now_iso()),
    )
    conn.commit()
    return source_id


def get_source(conn: sqlite3.Connection, source_id: str) -> dict | None:
    return row_dict(conn.execute("SELECT * FROM sources WHERE id = ?", (source_id,)).fetchone())


def list_sources(conn: sqlite3.Connection) -> list[dict]:
    return rows_dict(conn.execute("SELECT * FROM sources ORDER BY name").fetchall())


def record_run(conn: sqlite3.Connection, source_id: str, status: str,
               seen: int, upserted: int, message: str = "",
               started_at: str | None = None) -> None:
    now = now_iso()
    conn.execute(
        "INSERT INTO source_runs (source_id, started_at, finished_at, status, seen, upserted, message)"
        " VALUES (?, ?, ?, ?, ?, ?, ?)",
        (source_id, started_at or now, now, status, seen, upserted, message),
    )
    conn.execute(
        "UPDATE sources SET last_run_at = ?, last_status = ? WHERE id = ?",
        (now, status, source_id),
    )
    conn.commit()


# --- товары ---------------------------------------------------------------

def upsert_product(conn: sqlite3.Connection, data: dict, source_id: str | None = None,
                   provenance: str = "manual") -> tuple[str, bool]:
    if provenance not in PROVENANCES:
        raise ValueError("Недопустимый признак происхождения")
    name = _require(data, "name", "Название")
    category = _clean(data.get("category")) or "Прочее"
    manufacturer = _clean(data.get("manufacturer")) or ""
    article = _clean(data.get("article")) or ""

    w = normalize.number(data.get("width_cm"))
    d = normalize.number(data.get("depth_cm"))
    h = normalize.number(data.get("height_cm"))
    for label, value in (("Ширина", w), ("Глубина", d), ("Высота", h)):
        if value is not None and value <= 0:
            raise ValueError(f"{label} должна быть больше нуля")

    natural_key = normalize.product_key(name, manufacturer, article, category)
    existing = conn.execute(
        "SELECT * FROM products WHERE natural_key = ?", (natural_key,)
    ).fetchone()

    fields = {
        "name": name,
        "category": category,
        "kind": _clean(data.get("kind")) or infer_kind(category),
        "manufacturer": manufacturer or None,
        "article": article or None,
        "material": normalize.material(data.get("material")) or None,
        "width_cm": normalize.rounded(w),
        "depth_cm": normalize.rounded(d),
        "height_cm": normalize.rounded(h),
        "image_url": _clean(data.get("image_url")),
    }
    now = now_iso()

    if existing:
        merged = {k: (fields[k] if fields[k] is not None else existing[k]) for k in PRODUCT_FIELDS}
        conn.execute(
            "UPDATE products SET name=?, category=?, kind=?, manufacturer=?, article=?,"
            " material=?, width_cm=?, depth_cm=?, height_cm=?, image_url=?,"
            " source_id=COALESCE(?, source_id), provenance=?, updated_at=? WHERE id=?",
            (merged["name"], merged["category"], merged["kind"], merged["manufacturer"],
             merged["article"], merged["material"], merged["width_cm"], merged["depth_cm"],
             merged["height_cm"], merged["image_url"], source_id, provenance, now,
             existing["id"]),
        )
        conn.commit()
        return existing["id"], False

    product_id = new_id("prd")
    conn.execute(
        "INSERT INTO products (id, natural_key, name, category, kind, manufacturer, article,"
        " material, width_cm, depth_cm, height_cm, image_url, source_id, provenance,"
        " created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (product_id, natural_key, fields["name"], fields["category"], fields["kind"],
         fields["manufacturer"], fields["article"], fields["material"], fields["width_cm"],
         fields["depth_cm"], fields["height_cm"], fields["image_url"], source_id,
         provenance, now, now),
    )
    conn.commit()
    return product_id, True


def get_product(conn: sqlite3.Connection, product_id: str) -> dict | None:
    return row_dict(conn.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone())


def find_product(conn: sqlite3.Connection, name: str) -> dict | None:
    row = conn.execute(
        "SELECT * FROM products WHERE natural_key = ?",
        (normalize.product_key(name),),
    ).fetchone()
    if row:
        return dict(row)
    rows = conn.execute("SELECT * FROM products WHERE lower(name) = lower(?)", (name,)).fetchall()
    return dict(rows[0]) if rows else None


def update_product(conn: sqlite3.Connection, product_id: str, data: dict) -> dict:
    """Частичное обновление товара: меняются только переданные поля."""
    existing = get_product(conn, product_id)
    if not existing:
        raise ValueError("Товар не найден")
    merged = dict(existing)
    for field in PRODUCT_FIELDS:
        if field in data and data[field] not in (None, ""):
            merged[field] = data[field]
    if "material" in data:
        merged["material"] = normalize.material(data.get("material")) or existing["material"]
    for label, field in (("Ширина", "width_cm"), ("Глубина", "depth_cm"), ("Высота", "height_cm")):
        if field in data:
            value = normalize.number(data[field])
            if value is not None and value <= 0:
                raise ValueError(f"{label} должна быть больше нуля")
            merged[field] = normalize.rounded(value) if value is not None else existing[field]
    natural_key = normalize.product_key(
        merged["name"], merged.get("manufacturer") or "",
        merged.get("article") or "", merged["category"],
    )
    conflict = conn.execute(
        "SELECT id FROM products WHERE natural_key = ? AND id <> ?",
        (natural_key, product_id),
    ).fetchone()
    if conflict:
        raise ValueError("Такой товар уже есть в каталоге")
    conn.execute(
        "UPDATE products SET natural_key=?, name=?, category=?, kind=?, manufacturer=?,"
        " article=?, material=?, width_cm=?, depth_cm=?, height_cm=?, image_url=?,"
        " updated_at=? WHERE id=?",
        (natural_key, merged["name"], merged["category"], merged["kind"],
         merged["manufacturer"], merged["article"], merged["material"],
         merged["width_cm"], merged["depth_cm"], merged["height_cm"],
         merged["image_url"], now_iso(), product_id),
    )
    conn.commit()
    return get_product(conn, product_id)


def delete_product(conn: sqlite3.Connection, product_id: str) -> bool:
    cur = conn.execute("DELETE FROM products WHERE id = ?", (product_id,))
    conn.commit()
    return cur.rowcount > 0


# --- предложения ----------------------------------------------------------

def upsert_offer(conn: sqlite3.Connection, data: dict, source_id: str | None = None,
                 provenance: str = "manual") -> tuple[str, bool]:
    if provenance not in PROVENANCES:
        raise ValueError("Недопустимый признак происхождения")
    product_id = _require(data, "product_id", "Товар")
    if not get_product(conn, product_id):
        raise ValueError(f"Товар {product_id} не найден")

    shop = _require(data, "shop", "Магазин")
    price = normalize.number(data.get("price_rub"))
    if price is None or price < 0:
        raise ValueError("Цена должна быть числом не меньше нуля")

    cond = normalize.condition(data.get("condition"))
    acq = _clean(data.get("acquisition"))
    acq = normalize.acquisition(acq) if acq else ("used" if cond == "used" else "retail")
    if acq == "used" and not cond:
        cond = "used"
    avail = normalize.availability(data.get("availability"))
    delivery = normalize.number(data.get("delivery_cost_rub")) or 0.0
    days = normalize.number(data.get("delivery_days"))
    url = _clean(data.get("url"))
    verified = _clean(data.get("verified_at")) or now_iso()

    natural_key = normalize.offer_key(product_id, shop, cond, url or "")
    existing = conn.execute(
        "SELECT * FROM offers WHERE natural_key = ?", (natural_key,)
    ).fetchone()

    if existing:
        changed = (abs(float(existing["price_rub"]) - price) > 0.009
                   or existing["availability"] != avail)
        conn.execute(
            "UPDATE offers SET shop=?, price_rub=?, delivery_cost_rub=?, delivery_days=?,"
            " url=?, availability=?, condition=?, condition_grade=?, acquisition=?,"
            " location=?, source_id=COALESCE(?, source_id), provenance=?, verified_at=?,"
            " raw=?, updated_at=? WHERE id=?",
            (shop, price, delivery, int(days) if days is not None else None, url, avail,
             cond, _clean(data.get("condition_grade")), acq, _clean(data.get("location")),
             source_id, provenance, verified, json.dumps(data, ensure_ascii=False),
             now_iso(), existing["id"]),
        )
        if changed:
            conn.execute(
                "INSERT INTO price_history (offer_id, price_rub, availability, verified_at)"
                " VALUES (?,?,?,?)",
                (existing["id"], price, avail, verified),
            )
        conn.commit()
        return existing["id"], False

    offer_id = new_id("off")
    conn.execute(
        "INSERT INTO offers (id, natural_key, product_id, shop, price_rub, delivery_cost_rub,"
        " delivery_days, url, availability, condition, condition_grade, acquisition, location,"
        " source_id, provenance, verified_at, raw, created_at, updated_at)"
        " VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (offer_id, natural_key, product_id, shop, price, delivery,
         int(days) if days is not None else None, url, avail, cond,
         _clean(data.get("condition_grade")), acq, _clean(data.get("location")),
         source_id, provenance, verified, json.dumps(data, ensure_ascii=False),
         now_iso(), now_iso()),
    )
    conn.execute(
        "INSERT INTO price_history (offer_id, price_rub, availability, verified_at)"
        " VALUES (?,?,?,?)",
        (offer_id, price, avail, verified),
    )
    conn.commit()
    return offer_id, True


def get_offer(conn: sqlite3.Connection, offer_id: str) -> dict | None:
    return row_dict(conn.execute("SELECT * FROM offers WHERE id = ?", (offer_id,)).fetchone())


def check_offer(conn: sqlite3.Connection, offer_id: str, price: float | None = None,
                availability: str | None = None, verified_at: str | None = None,
                note: str | None = None) -> dict:
    """Фиксирует проверку предложения: новую цену, наличие и дату проверки."""
    offer = get_offer(conn, offer_id)
    if not offer:
        raise ValueError("Предложение не найдено")
    new_price = normalize.number(price) if price is not None else float(offer["price_rub"])
    if new_price is None or new_price < 0:
        raise ValueError("Цена должна быть числом не меньше нуля")
    new_avail = normalize.availability(availability) if availability else offer["availability"]
    when = verified_at or now_iso()
    conn.execute(
        "UPDATE offers SET price_rub=?, availability=?, verified_at=?, updated_at=?"
        " WHERE id=?",
        (new_price, new_avail, when, now_iso(), offer_id),
    )
    conn.execute(
        "INSERT INTO price_history (offer_id, price_rub, availability, verified_at)"
        " VALUES (?,?,?,?)",
        (offer_id, new_price, new_avail, when),
    )
    conn.commit()
    return get_offer(conn, offer_id)


def list_offers(conn: sqlite3.Connection, filters: dict | None = None) -> list[dict]:
    filters = filters or {}
    where, params = ["1=1"], []
    for column, value in (
        ("product_id", filters.get("product_id")),
        ("shop", filters.get("shop")),
        ("availability", filters.get("availability")),
        ("condition", filters.get("condition")),
        ("acquisition", filters.get("acquisition")),
        ("location", filters.get("location")),
    ):
        if value:
            where.append(f"o.{column} = ?")
            params.append(value)
    if filters.get("product_ids"):
        ids = list(filters["product_ids"])
        where.append(f"o.product_id IN ({','.join('?' * len(ids))})")
        params.extend(ids)
    if filters.get("min_price") is not None:
        where.append("o.price_rub >= ?")
        params.append(float(filters["min_price"]))
    if filters.get("max_price") is not None:
        where.append("o.price_rub <= ?")
        params.append(float(filters["max_price"]))
    sql = (
        "SELECT o.*, p.name AS product_name, p.category AS category, p.kind AS kind,"
        " p.material AS material, p.width_cm AS width_cm, p.depth_cm AS depth_cm,"
        " p.height_cm AS height_cm, p.image_url AS image_url"
        " FROM offers o JOIN products p ON p.id = o.product_id"
        f" WHERE {' AND '.join(where)}"
        " ORDER BY (o.price_rub + o.delivery_cost_rub), o.verified_at DESC"
    )
    if filters.get("limit"):
        sql += " LIMIT ?"
        params.append(int(filters["limit"]))
    return rows_dict(conn.execute(sql, params).fetchall())


def best_offers(conn: sqlite3.Connection, product_ids: list[str],
                filters: dict | None = None) -> dict[str, dict]:
    """Лучшее предложение на товар: сначала в наличии, затем дешевле с доставкой."""
    if not product_ids:
        return {}
    filters = filters or {}
    where, params = ["o.product_id IN ({})".format(",".join("?" * len(product_ids)))], list(product_ids)
    for column, value in (
        ("condition", filters.get("condition")),
        ("acquisition", filters.get("acquisition")),
        ("shop", filters.get("shop")),
        ("location", filters.get("location")),
    ):
        if value:
            where.append(f"o.{column} = ?")
            params.append(value)
    if filters.get("min_price") is not None:
        where.append("o.price_rub >= ?")
        params.append(float(filters["min_price"]))
    if filters.get("max_price") is not None:
        where.append("o.price_rub <= ?")
        params.append(float(filters["max_price"]))
    if not filters.get("include_out_of_stock"):
        where.append("o.availability <> 'out_of_stock'")
    sql = (
        "SELECT * FROM ("
        "  SELECT o.*, ROW_NUMBER() OVER ("
        "    PARTITION BY o.product_id"
        "    ORDER BY (o.price_rub + o.delivery_cost_rub), o.verified_at DESC"
        "  ) AS rn FROM offers o WHERE " + " AND ".join(where) +
        ") WHERE rn = 1"
    )
    rows = conn.execute(sql, params).fetchall()
    return {row["product_id"]: dict(row) for row in rows}


def price_history(conn: sqlite3.Connection, offer_id: str, limit: int = 50) -> list[dict]:
    return rows_dict(conn.execute(
        "SELECT * FROM price_history WHERE offer_id = ? ORDER BY verified_at DESC LIMIT ?",
        (offer_id, limit),
    ).fetchall())


# --- поставщики -----------------------------------------------------------

def upsert_supplier(conn: sqlite3.Connection, data: dict) -> tuple[str, bool]:
    name = _require(data, "name", "Название поставщика")
    existing = conn.execute("SELECT * FROM suppliers WHERE name = ?", (name,)).fetchone()
    fields = ["inn", "kpp", "address", "contact_person", "email", "phone", "website", "note"]
    values = [_clean(data.get(f)) for f in fields]
    if existing:
        merged = [values[i] if values[i] is not None else existing[f] for i, f in enumerate(fields)]
        conn.execute(
            "UPDATE suppliers SET inn=?, kpp=?, address=?, contact_person=?, email=?,"
            " phone=?, website=?, note=? WHERE id=?",
            (*merged, existing["id"]),
        )
        conn.commit()
        return existing["id"], False
    supplier_id = new_id("sup")
    conn.execute(
        "INSERT INTO suppliers (id, name, inn, kpp, address, contact_person, email, phone,"
        " website, note, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        (supplier_id, name, *values, now_iso()),
    )
    conn.commit()
    return supplier_id, True


def list_suppliers(conn: sqlite3.Connection) -> list[dict]:
    return rows_dict(conn.execute("SELECT * FROM suppliers ORDER BY name").fetchall())


def get_supplier(conn: sqlite3.Connection, supplier_id: str) -> dict | None:
    return row_dict(conn.execute("SELECT * FROM suppliers WHERE id = ?", (supplier_id,)).fetchone())


# --- КП и бюджет ----------------------------------------------------------

def add_quote(conn: sqlite3.Connection, data: dict) -> str:
    supplier_id = _require(data, "supplier_id", "Поставщик")
    if not get_supplier(conn, supplier_id):
        raise ValueError("Поставщик не найден")
    product_id = _clean(data.get("product_id"))
    if product_id and not get_product(conn, product_id):
        raise ValueError("Товар не найден")
    title = _require(data, "title", "Предмет КП")
    price = normalize.number(data.get("price_rub"))
    if price is None or price < 0:
        raise ValueError("Цена КП должна быть числом не меньше нуля")
    quote_id = new_id("qte")
    conn.execute(
        "INSERT INTO quotes (id, supplier_id, product_id, doc_number, title, price_rub,"
        " vat_included, delivery_cost_rub, delivery_days, valid_until, file_path, note,"
        " provenance, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (quote_id, supplier_id, product_id, _clean(data.get("doc_number")), title, price,
         1 if data.get("vat_included", True) else 0,
         normalize.number(data.get("delivery_cost_rub")) or 0.0,
         int(normalize.number(data.get("delivery_days")))
         if normalize.number(data.get("delivery_days")) is not None else None,
         _clean(data.get("valid_until")), _clean(data.get("file_path")),
         _clean(data.get("note")), _clean(data.get("provenance")) or "manual", now_iso()),
    )
    conn.commit()
    return quote_id


def list_quotes(conn: sqlite3.Connection, filters: dict | None = None) -> list[dict]:
    filters = filters or {}
    where, params = ["1=1"], []
    if filters.get("supplier_id"):
        where.append("q.supplier_id = ?")
        params.append(filters["supplier_id"])
    if filters.get("product_id"):
        where.append("q.product_id = ?")
        params.append(filters["product_id"])
    sql = (
        "SELECT q.*, s.name AS supplier_name FROM quotes q"
        " JOIN suppliers s ON s.id = q.supplier_id"
        f" WHERE {' AND '.join(where)} ORDER BY q.price_rub"
    )
    return rows_dict(conn.execute(sql, params).fetchall())


def upsert_budget_item(conn: sqlite3.Connection, data: dict) -> str:
    code = _require(data, "code", "Код статьи бюджета")
    name = _require(data, "name", "Название статьи бюджета")
    limit = normalize.number(data.get("limit_rub"))
    existing = conn.execute("SELECT id FROM budget_items WHERE code = ?", (code,)).fetchone()
    if existing:
        conn.execute(
            "UPDATE budget_items SET name=?, limit_rub=?, note=? WHERE id=?",
            (name, limit, _clean(data.get("note")), existing["id"]),
        )
        conn.commit()
        return existing["id"]
    item_id = new_id("bgt")
    conn.execute(
        "INSERT INTO budget_items (id, code, name, limit_rub, note, created_at)"
        " VALUES (?,?,?,?,?,?)",
        (item_id, code, name, limit, _clean(data.get("note")), now_iso()),
    )
    conn.commit()
    return item_id


def list_budget_items(conn: sqlite3.Connection) -> list[dict]:
    return rows_dict(conn.execute("SELECT * FROM budget_items ORDER BY code").fetchall())


# --- обоснование выбора ---------------------------------------------------

def add_decision(conn: sqlite3.Connection, data: dict) -> str:
    product_id = _require(data, "product_id", "Товар")
    if not get_product(conn, product_id):
        raise ValueError("Товар не найден")
    reason = _require(data, "reason", "Обоснование выбора")
    offer_id = _clean(data.get("offer_id"))
    if offer_id:
        offer = get_offer(conn, offer_id)
        if not offer or offer["product_id"] != product_id:
            raise ValueError("Предложение не относится к этому товару")
    quote_id = _clean(data.get("quote_id"))
    if quote_id and not conn.execute("SELECT 1 FROM quotes WHERE id = ?", (quote_id,)).fetchone():
        raise ValueError("КП не найдено")
    supplier_id = _clean(data.get("supplier_id"))
    if supplier_id and not get_supplier(conn, supplier_id):
        raise ValueError("Поставщик не найден")
    budget_item_id = _clean(data.get("budget_item_id"))
    if budget_item_id and not conn.execute(
        "SELECT 1 FROM budget_items WHERE id = ?", (budget_item_id,)
    ).fetchone():
        raise ValueError("Статья бюджета не найдена")
    alternatives = data.get("alternatives")
    decision_id = new_id("dec")
    conn.execute(
        "INSERT INTO decisions (id, product_id, offer_id, quote_id, supplier_id,"
        " budget_item_id, purpose, responsible, reason, alternatives, created_at)"
        " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        (decision_id, product_id, offer_id, quote_id, supplier_id, budget_item_id,
         _clean(data.get("purpose")), _clean(data.get("responsible")), reason,
         json.dumps(alternatives, ensure_ascii=False) if alternatives else None, now_iso()),
    )
    conn.commit()
    return decision_id


def list_decisions(conn: sqlite3.Connection, product_id: str | None = None) -> list[dict]:
    where, params = "1=1", []
    if product_id:
        where, params = "d.product_id = ?", [product_id]
    return rows_dict(conn.execute(
        "SELECT d.*, p.name AS product_name, s.name AS supplier_name, b.code AS budget_code"
        " FROM decisions d JOIN products p ON p.id = d.product_id"
        " LEFT JOIN suppliers s ON s.id = d.supplier_id"
        " LEFT JOIN budget_items b ON b.id = d.budget_item_id"
        f" WHERE {where} ORDER BY d.created_at DESC",
        params,
    ).fetchall())
