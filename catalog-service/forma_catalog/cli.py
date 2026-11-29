"""Командная строка сервиса каталога «Форма»."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from . import compare, repo, search
from .db import DEFAULT_DB_PATH, connect, ensure_db
from .export import write_frontend_catalog
from .sources.demo import seed_demo
from .sources.registry import import_file, run_source_by_id

STATUS = {
    "in_stock": "в наличии", "out_of_stock": "нет", "preorder": "под заказ",
    "unknown": "неизвестно",
}
ACQ = {"retail": "розница", "used": "б/у", "procurement": "закупка"}
PROV = {"api": "API", "import": "импорт", "manual": "вручную", "demo": "ДЕМО"}


def money(value) -> str:
    if value is None:
        return "—"
    return f"{value:,.0f}".replace(",", " ") + " ₽"


def num(value) -> str:
    if value is None:
        return "?"
    return f"{value:g}"


def _table(rows: list[list[str]], headers: list[str]) -> str:
    widths = [len(h) for h in headers]
    for row in rows:
        for i, cell in enumerate(row):
            widths[i] = max(widths[i], len(str(cell)))
    line = "  ".join(h.ljust(widths[i]) for i, h in enumerate(headers))
    out = [line, "  ".join("-" * w for w in widths)]
    for row in rows:
        out.append("  ".join(str(c).ljust(widths[i]) for i, c in enumerate(row)))
    return "\n".join(out)


def print_search(result: dict) -> None:
    if not result["items"]:
        print("Ничего не найдено.")
        return
    rows = []
    for item in result["items"]:
        price = item.get("best_total")
        rows.append([
            item["name"][:46],
            item.get("category") or "",
            f'{num(item["width_cm"])}×{num(item["depth_cm"])}×{num(item["height_cm"])}',
            money(price),
            item.get("best_shop") or "—",
            STATUS.get(item.get("best_availability") or "", "—"),
            PROV.get(item.get("best_offer", {}).get("provenance") if item.get("best_offer") else "", "—"),
            (item.get("best_verified_at") or "")[:10],
        ])
    print(_table(rows, ["Товар", "Категория", "Ш×Г×В, см", "Цена+дост.", "Магазин",
                        "Наличие", "Данные", "Проверено"]))
    print(f"\nВсего: {result['total']}")


def cmd_search(conn, args) -> int:
    result = search.search(conn, {
        "q": args.q, "category": args.category, "material": args.material,
        "acquisition": args.acquisition, "condition": args.condition,
        "min_price": args.min_price, "max_price": args.max_price,
        "room_w": args.room, "room_d": args.room_depth,
        "only_fitting": args.fitting,
        "sort": args.sort, "limit": args.limit,
    })
    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        print_search(result)
    return 0


def cmd_compare(conn, args) -> int:
    if len(args.ids) == 1:
        data = compare.compare_product(conn, args.ids[0])
    else:
        data = compare.compare_products(conn, args.ids)
    if args.json:
        print(json.dumps(data, ensure_ascii=False, indent=2))
        return 0
    products = data.get("items") if "items" in data else [data]
    for item in products:
        product = item["product"]
        print(f'\n{product["name"]} — {num(product["width_cm"])}×'
              f'{num(product["depth_cm"])}×{num(product["height_cm"])} см')
        rows = []
        for offer in item["offers"]:
            rows.append([
                offer["shop"], money(offer["price_rub"]),
                money(offer["delivery_cost_rub"]), money(
                    float(offer["price_rub"]) + float(offer["delivery_cost_rub"] or 0)),
                STATUS.get(offer["availability"], offer["availability"]),
                ACQ.get(offer["acquisition"], offer["acquisition"]),
                (offer["verified_at"] or "")[:10],
            ])
        print(_table(rows, ["Магазин", "Цена", "Доставка", "Итого", "Наличие",
                            "Способ", "Проверено"]))
        if item.get("best_offer_id"):
            print(f"Лучшее: {item['best_offer_id']}, экономия против дорогого "
                  f"{money(item['savings_vs_max'])}")
    if "cheapest_total" in data:
        print(f"\nИтого по лучшим предложениям: {money(data['cheapest_total'])}")
    return 0


def cmd_estimate(conn, args) -> int:
    lines = []
    for raw in args.item:
        product_id, _, qty = raw.partition(":")
        lines.append({"product_id": product_id, "qty": float(qty or 1)})
    data = compare.estimate(conn, lines, args.budget)
    for line in data["lines"]:
        print(f'{line["name"][:44]:<46} {line["qty"]:g} × {money(line["unit_price"])}'
              f' = {money(line["line_total"])}  ({line["shop"]})')
    for miss in data["missing"]:
        print(f'НЕТ ПРЕДЛОЖЕНИЙ: {miss["name"]}')
    print(f'\nИтого: {money(data["total"])}')
    if data.get("budget") is not None:
        print(f'Бюджет: {money(data["budget"])}, остаток: {money(data["remaining"])}'
              f'{" — ПЕРЕРАСХОД" if data["over_budget"] else ""}')
    return 0


def cmd_import(conn, args) -> int:
    result = import_file(conn, args.path, args.name)
    print(json.dumps(result.as_dict(), ensure_ascii=False, indent=2))
    return 0 if result.status != "failed" else 1


def cmd_sources(conn, args) -> int:
    rows = [[s["name"], s["kind"], PROV.get(s["trust"], s["trust"]),
             "да" if s["enabled"] else "нет", s["last_status"] or "—",
             (s["last_run_at"] or "")[:16]] for s in repo.list_sources(conn)]
    print(_table(rows, ["Источник", "Тип", "Данные", "Вкл.", "Статус", "Запуск"]))
    return 0


def cmd_run_source(conn, args) -> int:
    result = run_source_by_id(conn, args.id, {"path": args.path} if args.path else {})
    print(json.dumps(result.as_dict(), ensure_ascii=False, indent=2))
    return 0 if result.status != "failed" else 1


def cmd_seed(conn, args) -> int:
    print(json.dumps(seed_demo(conn), ensure_ascii=False, indent=2))
    return 0


def cmd_export(conn, args) -> int:
    target = write_frontend_catalog(conn, args.out)
    print(f"Выгружено: {target}")
    return 0


def cmd_add_product(conn, args) -> int:
    product_id, created = repo.upsert_product(conn, {
        "name": args.name, "category": args.category,
        "manufacturer": args.manufacturer, "article": args.article,
        "material": args.material, "width_cm": args.width,
        "depth_cm": args.depth, "height_cm": args.height,
        "image_url": args.image, "kind": args.kind,
    })
    print(f'{"Создан" if created else "Обновлён"}: {product_id}')
    return 0


def cmd_add_offer(conn, args) -> int:
    offer_id, created = repo.upsert_offer(conn, {
        "product_id": args.product, "shop": args.shop, "price_rub": args.price,
        "delivery_cost_rub": args.delivery, "delivery_days": args.days,
        "url": args.url, "availability": args.availability,
        "condition": args.condition, "acquisition": args.acquisition,
        "location": args.location,
    })
    print(f'{"Создано" if created else "Обновлено"}: {offer_id}')
    return 0


def cmd_check_offer(conn, args) -> int:
    offer = repo.check_offer(conn, args.id, price=args.price,
                             availability=args.availability)
    print(f'Проверено: {money(offer["price_rub"])}, '
          f'{STATUS.get(offer["availability"], offer["availability"])}, '
          f'{offer["verified_at"]}')
    return 0


def cmd_add_supplier(conn, args) -> int:
    supplier_id, created = repo.upsert_supplier(conn, {
        "name": args.name, "inn": args.inn, "kpp": args.kpp,
        "address": args.address, "contact_person": args.contact,
        "email": args.email, "phone": args.phone, "website": args.website,
    })
    print(f'{"Создан" if created else "Обновлён"}: {supplier_id}')
    return 0


def cmd_add_quote(conn, args) -> int:
    quote_id = repo.add_quote(conn, {
        "supplier_id": args.supplier, "product_id": args.product,
        "title": args.title, "price_rub": args.price, "doc_number": args.doc,
        "delivery_cost_rub": args.delivery, "delivery_days": args.days,
        "valid_until": args.valid_until, "file_path": args.file,
    })
    print(f"КП добавлено: {quote_id}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="forma-catalog",
        description="Каталог мебели «Форма»: товары, предложения, сравнение, закупка.",
    )
    parser.add_argument("--db", default=None, help=f"путь к базе (по умолчанию {DEFAULT_DB_PATH})")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("init", help="создать базу")
    sub.add_parser("seed-demo", help="заполнить демонстрационными данными")
    sub.add_parser("sources", help="список источников")

    p = sub.add_parser("search", help="поиск и подбор")
    p.add_argument("q", nargs="?", default=None)
    p.add_argument("--category")
    p.add_argument("--material")
    p.add_argument("--acquisition", choices=["retail", "used", "procurement"])
    p.add_argument("--condition", choices=["new", "used"])
    p.add_argument("--min-price", type=float)
    p.add_argument("--max-price", type=float)
    p.add_argument("--room", type=float, help="ширина комнаты, см")
    p.add_argument("--room-depth", type=float, help="глубина комнаты, см")
    p.add_argument("--fitting", action="store_true", help="только помещающиеся")
    p.add_argument("--sort", default="price")
    p.add_argument("--limit", type=int, default=50)
    p.add_argument("--json", action="store_true")

    p = sub.add_parser("compare", help="сравнить предложения")
    p.add_argument("ids", nargs="+")
    p.add_argument("--json", action="store_true")

    p = sub.add_parser("estimate", help="смета по позициям")
    p.add_argument("--item", action="append", required=True,
                   help="product_id или product_id:количество")
    p.add_argument("--budget", type=float)

    p = sub.add_parser("import", help="импорт CSV, YML или JSON")
    p.add_argument("path")
    p.add_argument("--name")

    p = sub.add_parser("run-source", help="запустить источник")
    p.add_argument("id")
    p.add_argument("--path")

    p = sub.add_parser("export-frontend", help="выгрузка для планировщика")
    p.add_argument("--out", default=str(
        Path(__file__).resolve().parent.parent / "data" / "frontend-catalog.json"))

    p = sub.add_parser("add-product", help="добавить товар вручную")
    p.add_argument("--name", required=True)
    p.add_argument("--category", required=True)
    p.add_argument("--manufacturer")
    p.add_argument("--article")
    p.add_argument("--material")
    p.add_argument("--width", type=float)
    p.add_argument("--depth", type=float)
    p.add_argument("--height", type=float)
    p.add_argument("--image")
    p.add_argument("--kind")

    p = sub.add_parser("add-offer", help="добавить предложение вручную")
    p.add_argument("--product", required=True)
    p.add_argument("--shop", required=True)
    p.add_argument("--price", type=float, required=True)
    p.add_argument("--delivery", type=float, default=0)
    p.add_argument("--days", type=int)
    p.add_argument("--url")
    p.add_argument("--availability", default="unknown")
    p.add_argument("--condition", default="new", choices=["new", "used"])
    p.add_argument("--acquisition", default=None,
                   choices=["retail", "used", "procurement"])
    p.add_argument("--location")

    p = sub.add_parser("check-offer", help="отметить проверку предложения")
    p.add_argument("id")
    p.add_argument("--price", type=float)
    p.add_argument("--availability")

    p = sub.add_parser("add-supplier", help="добавить поставщика")
    p.add_argument("--name", required=True)
    p.add_argument("--inn")
    p.add_argument("--kpp")
    p.add_argument("--address")
    p.add_argument("--contact")
    p.add_argument("--email")
    p.add_argument("--phone")
    p.add_argument("--website")

    p = sub.add_parser("add-quote", help="добавить КП")
    p.add_argument("--supplier", required=True)
    p.add_argument("--title", required=True)
    p.add_argument("--price", type=float, required=True)
    p.add_argument("--product")
    p.add_argument("--doc")
    p.add_argument("--delivery", type=float, default=0)
    p.add_argument("--days", type=int)
    p.add_argument("--valid-until")
    p.add_argument("--file")

    p = sub.add_parser("serve", help="запустить HTTP API")
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=8099)
    return parser


COMMANDS = {
    "init": lambda conn, args: 0,
    "seed-demo": cmd_seed,
    "sources": cmd_sources,
    "search": cmd_search,
    "compare": cmd_compare,
    "estimate": cmd_estimate,
    "import": cmd_import,
    "run-source": cmd_run_source,
    "export-frontend": cmd_export,
    "add-product": cmd_add_product,
    "add-offer": cmd_add_offer,
    "check-offer": cmd_check_offer,
    "add-supplier": cmd_add_supplier,
    "add-quote": cmd_add_quote,
}


def main(argv: list[str] | None = None) -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.cmd == "serve":
        from .api import serve
        serve(args.host, args.port, args.db)
        return 0
    conn = connect(args.db)
    ensure_db(conn)
    try:
        return COMMANDS[args.cmd](conn, args)
    except (ValueError, OSError) as exc:
        print(f"Ошибка: {exc}", file=sys.stderr)
        return 1
    finally:
        conn.close()
