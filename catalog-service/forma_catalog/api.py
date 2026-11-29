"""HTTP API каталога: стандартная библиотека, без внешних зависимостей."""
from __future__ import annotations

import base64
import json
import os
import re
import sqlite3
import sys
import traceback
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

from . import compare, normalize, repo, search
from .db import ROOT, connect, ensure_db
from .sources.base import SourceError
from .sources.registry import run_source_by_id

ROUTES: list[tuple[str, re.Pattern, object]] = []
QUOTE_DIR = ROOT / "data" / "quotes"
MAX_BODY = 12 * 1024 * 1024


def route(method: str, pattern: str):
    def decorator(fn):
        ROUTES.append((method, re.compile(f"^{pattern}$"), fn))
        return fn
    return decorator


@dataclass
class Request:
    conn: sqlite3.Connection
    params: dict
    query: dict
    body: dict = field(default_factory=dict)


class ApiError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


def _q(query: dict, name: str, default=None):
    values = query.get(name)
    return values[0] if values else default


def _int_param(query: dict, name: str):
    value = _q(query, name)
    return int(value) if value not in (None, "") else None


# --- служебные ------------------------------------------------------------

@route("GET", r"/api/health")
def health(req: Request):
    return {"status": "ok", "service": "forma-catalog", "schema": 1}


@route("GET", r"/api/meta")
def meta(req: Request):
    return search.facets(req.conn)


# --- товары ---------------------------------------------------------------

@route("GET", r"/api/products")
def products_list(req: Request):
    params = {k: _q(req.query, k) for k in (
        "q", "category", "kind", "material", "acquisition", "condition", "shop",
        "location", "min_price", "max_price", "min_w", "max_w", "min_d", "max_d",
        "min_h", "max_h", "room_w", "room_d", "room_h", "clearance", "sort",
        "limit", "offset", "include_out_of_stock", "only_fitting",
    )}
    if _q(req.query, "include_out_of_stock") in ("1", "true", "yes"):
        params["include_out_of_stock"] = True
    if _q(req.query, "only_fitting") in ("1", "true", "yes"):
        params["only_fitting"] = True
    return search.search(req.conn, params)


@route("POST", r"/api/products")
def products_create(req: Request):
    product_id, created = repo.upsert_product(
        req.conn, req.body, provenance=req.body.get("provenance") or "manual"
    )
    return {"id": product_id, "created": created, "product": repo.get_product(req.conn, product_id)}


@route("GET", r"/api/products/(?P<id>[^/]+)")
def product_get(req: Request):
    product = repo.get_product(req.conn, req.params["id"])
    if not product:
        raise ApiError(404, "Товар не найден")
    offers = repo.list_offers(req.conn, {"product_id": product["id"]})
    product["offers"] = offers
    return product


@route("PATCH", r"/api/products/(?P<id>[^/]+)")
def product_patch(req: Request):
    return repo.update_product(req.conn, req.params["id"], req.body)


@route("DELETE", r"/api/products/(?P<id>[^/]+)")
def product_delete(req: Request):
    if not repo.delete_product(req.conn, req.params["id"]):
        raise ApiError(404, "Товар не найден")
    return {"deleted": True}


@route("GET", r"/api/products/(?P<id>[^/]+)/offers")
def product_offers(req: Request):
    if not repo.get_product(req.conn, req.params["id"]):
        raise ApiError(404, "Товар не найден")
    return {"items": repo.list_offers(req.conn, {"product_id": req.params["id"]})}


@route("GET", r"/api/products/(?P<id>[^/]+)/compare")
def product_compare(req: Request):
    return compare.compare_product(req.conn, req.params["id"])


@route("GET", r"/api/products/(?P<id>[^/]+)/fit")
def product_fit(req: Request):
    product = repo.get_product(req.conn, req.params["id"])
    if not product:
        raise ApiError(404, "Товар не найден")
    room_w, room_d = _q(req.query, "room_w"), _q(req.query, "room_d")
    if not room_w or not room_d:
        raise ApiError(400, "Нужны параметры room_w и room_d в сантиметрах")
    return search.fit_in_room(
        product, float(room_w), float(room_d),
        normalize.number(_q(req.query, "room_h")),
        normalize.number(_q(req.query, "clearance")) or 0,
    )


# --- предложения ----------------------------------------------------------

@route("GET", r"/api/offers")
def offers_list(req: Request):
    filters = {
        "product_id": _q(req.query, "product_id"),
        "shop": _q(req.query, "shop"),
        "availability": _q(req.query, "availability"),
        "condition": _q(req.query, "condition"),
        "acquisition": _q(req.query, "acquisition"),
        "location": _q(req.query, "location"),
        "min_price": normalize.number(_q(req.query, "min_price")),
        "max_price": normalize.number(_q(req.query, "max_price")),
        "limit": _int_param(req.query, "limit"),
    }
    return {"items": repo.list_offers(req.conn, filters)}


@route("POST", r"/api/offers")
def offers_create(req: Request):
    offer_id, created = repo.upsert_offer(
        req.conn, req.body, provenance=req.body.get("provenance") or "manual"
    )
    return {"id": offer_id, "created": created, "offer": repo.get_offer(req.conn, offer_id)}


@route("POST", r"/api/offers/(?P<id>[^/]+)/check")
def offer_check(req: Request):
    return repo.check_offer(
        req.conn, req.params["id"],
        price=req.body.get("price_rub"),
        availability=req.body.get("availability"),
        verified_at=req.body.get("verified_at"),
        note=req.body.get("note"),
    )


@route("GET", r"/api/offers/(?P<id>[^/]+)/history")
def offer_history(req: Request):
    if not repo.get_offer(req.conn, req.params["id"]):
        raise ApiError(404, "Предложение не найдено")
    return {"items": repo.price_history(req.conn, req.params["id"])}


@route("GET", r"/api/used")
def used_list(req: Request):
    filters = {
        "condition": "used",
        "location": _q(req.query, "location"),
        "min_price": normalize.number(_q(req.query, "min_price")),
        "max_price": normalize.number(_q(req.query, "max_price")),
        "limit": _int_param(req.query, "limit") or 100,
    }
    items = repo.list_offers(req.conn, filters)
    max_w = normalize.number(_q(req.query, "max_w"))
    if max_w:
        items = [i for i in items if i.get("width_cm") is None or i["width_cm"] <= max_w]
    return {"items": items}


# --- сравнение и смета ----------------------------------------------------

@route("GET", r"/api/compare")
def compare_ids(req: Request):
    ids = [i for i in (_q(req.query, "ids") or "").split(",") if i.strip()]
    if not ids:
        raise ApiError(400, "Укажите ids через запятую")
    return compare.compare_products(req.conn, ids)


@route("POST", r"/api/estimate")
def estimate_post(req: Request):
    lines = req.body.get("items") or []
    budget = normalize.number(req.body.get("budget"))
    return compare.estimate(req.conn, lines, budget)


# --- служебная закупка ----------------------------------------------------

@route("GET", r"/api/suppliers")
def suppliers_list(req: Request):
    return {"items": repo.list_suppliers(req.conn)}


@route("POST", r"/api/suppliers")
def suppliers_create(req: Request):
    supplier_id, created = repo.upsert_supplier(req.conn, req.body)
    return {"id": supplier_id, "created": created}


@route("GET", r"/api/quotes")
def quotes_list(req: Request):
    return {"items": repo.list_quotes(req.conn, {
        "supplier_id": _q(req.query, "supplier_id"),
        "product_id": _q(req.query, "product_id"),
    })}


@route("POST", r"/api/quotes")
def quotes_create(req: Request):
    body = dict(req.body)
    file_name = body.pop("file_name", None)
    file_base64 = body.pop("file_base64", None)
    quote_id = repo.add_quote(req.conn, body)
    if file_name and file_base64:
        QUOTE_DIR.mkdir(parents=True, exist_ok=True)
        suffix = Path(str(file_name)).suffix.lower()[:10]
        target = QUOTE_DIR / f"{quote_id}{suffix}"
        try:
            target.write_bytes(base64.b64decode(file_base64))
        except (ValueError, TypeError) as exc:
            raise ApiError(400, "Файл КП не читается как base64") from exc
        req.conn.execute("UPDATE quotes SET file_path = ? WHERE id = ?", (str(target), quote_id))
        req.conn.commit()
    return {"id": quote_id}


@route("GET", r"/api/budget-items")
def budget_list(req: Request):
    return {"items": repo.list_budget_items(req.conn)}


@route("POST", r"/api/budget-items")
def budget_create(req: Request):
    return {"id": repo.upsert_budget_item(req.conn, req.body)}


@route("GET", r"/api/decisions")
def decisions_list(req: Request):
    return {"items": repo.list_decisions(req.conn, _q(req.query, "product_id"))}


@route("POST", r"/api/decisions")
def decisions_create(req: Request):
    return {"id": repo.add_decision(req.conn, req.body)}


# --- источники и выгрузка -------------------------------------------------

@route("GET", r"/api/sources")
def sources_list(req: Request):
    return {"items": repo.list_sources(req.conn)}


@route("POST", r"/api/sources")
def sources_create(req: Request):
    return {"id": repo.upsert_source(req.conn, req.body)}


@route("POST", r"/api/sources/(?P<id>[^/]+)/run")
def sources_run(req: Request):
    options = {k: v for k, v in req.body.items() if k in ("path", "url", "token_env")}
    result = run_source_by_id(req.conn, req.params["id"], options)
    return result.as_dict()


@route("GET", r"/api/export/frontend")
def export_frontend(req: Request):
    from .export import frontend_catalog
    return {"items": frontend_catalog(req.conn)}


# --- HTTP-слой ------------------------------------------------------------

class Handler(BaseHTTPRequestHandler):
    server_version = "FormaCatalog/1.0"

    def _send(self, status: int, payload: dict | None = None, raw: bytes | None = None,
              content_type: str = "application/json; charset=utf-8") -> None:
        body = raw if raw is not None else json.dumps(
            payload, ensure_ascii=False, default=str
        ).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        origin = self.headers.get("Origin", "")
        if _origin_allowed(origin):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type,X-Api-Token")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _dispatch(self, method: str) -> None:
        parsed = urlparse(self.path)
        path = unquote(parsed.path).rstrip("/") or "/"
        query = parse_qs(parsed.query)

        if method == "OPTIONS":
            self._send(204)
            return

        body = {}
        if method in ("POST", "PATCH", "PUT"):
            length = int(self.headers.get("Content-Length") or 0)
            if length > MAX_BODY:
                self._send(413, {"error": "Слишком большой запрос"})
                return
            raw = self.rfile.read(length) if length else b""
            if raw:
                try:
                    body = json.loads(raw.decode("utf-8"))
                except (json.JSONDecodeError, UnicodeDecodeError):
                    self._send(400, {"error": "Тело запроса должно быть JSON"})
                    return
                if not isinstance(body, dict):
                    self._send(400, {"error": "Тело запроса должно быть объектом JSON"})
                    return

        token = os.environ.get("FORMA_API_TOKEN", "").strip()
        if token and method != "GET" and self.headers.get("X-Api-Token") != token:
            self._send(401, {"error": "Нужен заголовок X-Api-Token"})
            return

        for route_method, pattern, handler in ROUTES:
            if route_method != method:
                continue
            match = pattern.match(path)
            if not match:
                continue
            conn = connect(self.server.db_path)
            try:
                ensure_db(conn)
                req = Request(conn=conn, params=match.groupdict(), query=query, body=body)
                payload = handler(req)
                self._send(200, payload if payload is not None else {})
            except ApiError as exc:
                self._send(exc.status, {"error": exc.message})
            except ValueError as exc:
                self._send(400, {"error": str(exc)})
            except SourceError as exc:
                self._send(422, {"error": str(exc)})
            except Exception:
                traceback.print_exc(file=sys.stderr)
                self._send(500, {"error": "Внутренняя ошибка сервиса"})
            finally:
                conn.close()
            return
        self._send(404, {"error": "Метод не найден", "path": path})

    def do_GET(self):
        self._dispatch("GET")

    def do_POST(self):
        self._dispatch("POST")

    def do_PATCH(self):
        self._dispatch("PATCH")

    def do_DELETE(self):
        self._dispatch("DELETE")

    def do_OPTIONS(self):
        self._dispatch("OPTIONS")

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.address_string(), fmt % args))


def _origin_allowed(origin: str) -> bool:
    if not origin:
        return False
    return bool(re.match(r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$", origin))


def serve(host: str = "127.0.0.1", port: int = 8099, db_path: str | None = None) -> None:
    conn = connect(db_path)
    ensure_db(conn)
    conn.close()
    httpd = ThreadingHTTPServer((host, port), Handler)
    httpd.db_path = db_path
    print(f"Форма · каталог: http://{host}:{port}/api/health")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
