"""Общая основа адаптеров источников."""
from __future__ import annotations

import json
import sqlite3
from dataclasses import dataclass, field

from .. import normalize
from ..repo import upsert_offer, upsert_product

PRODUCT_FIELDS = (
    "name", "category", "kind", "manufacturer", "article", "material",
    "width_cm", "depth_cm", "height_cm", "image_url",
)
OFFER_FIELDS = (
    "shop", "price_rub", "delivery_cost_rub", "delivery_days", "url",
    "availability", "condition", "condition_grade", "acquisition", "location",
    "verified_at",
)


class SourceError(Exception):
    """Источник недоступен или данные не соответствуют формату."""


class NotConfigured(SourceError):
    """Для источника нужны реквизиты доступа: ключ API, токен или URL."""


@dataclass
class RunResult:
    source_id: str
    status: str = "ok"
    seen: int = 0
    created_products: int = 0
    updated_products: int = 0
    created_offers: int = 0
    updated_offers: int = 0
    skipped: int = 0
    messages: list[str] = field(default_factory=list)

    def as_dict(self) -> dict:
        return {
            "source_id": self.source_id,
            "status": self.status,
            "seen": self.seen,
            "created_products": self.created_products,
            "updated_products": self.updated_products,
            "created_offers": self.created_offers,
            "updated_offers": self.updated_offers,
            "skipped": self.skipped,
            "messages": self.messages[:20],
        }


class Adapter:
    """Базовый адаптер: разбирает источник и пишет товары и предложения."""

    kind = "import"
    trust = "import"

    def __init__(self, conn: sqlite3.Connection, source: dict, options: dict | None = None):
        self.conn = conn
        self.source = source
        self.options = options or {}
        self.provenance = source.get("trust") or self.trust
        if self.provenance not in ("api", "import", "manual", "demo"):
            self.provenance = "import"

    # --- переопределяется наследниками ---
    def load(self) -> tuple[list[dict], str]:
        """Возвращает список позиций и название магазина по умолчанию."""
        raise NotImplementedError

    def run(self) -> RunResult:
        items, shop = self.load()
        return self.import_items(items, shop)

    # --- общая запись ---
    def import_items(self, items: list[dict], shop_default: str = "") -> RunResult:
        result = RunResult(source_id=self.source["id"])
        for raw in items:
            result.seen += 1
            try:
                product_data, offer_data = self.split(raw, shop_default)
                product_id, created_p = upsert_product(
                    self.conn, product_data, self.source["id"], self.provenance
                )
                offer_data["product_id"] = product_id
                _, created_o = upsert_offer(
                    self.conn, offer_data, self.source["id"], self.provenance
                )
            except ValueError as exc:
                result.skipped += 1
                if len(result.messages) < 20:
                    name = normalize.text(raw.get("name") or raw.get("title") or "?")
                    result.messages.append(f"{name}: {exc}")
                continue
            if created_p:
                result.created_products += 1
            else:
                result.updated_products += 1
            if created_o:
                result.created_offers += 1
            else:
                result.updated_offers += 1
        if result.skipped and not (result.created_offers + result.updated_offers):
            result.status = "failed"
        elif result.skipped:
            result.status = "partial"
        return result

    def split(self, raw: dict, shop_default: str) -> tuple[dict, dict]:
        product = {k: raw.get(k) for k in PRODUCT_FIELDS if raw.get(k) not in (None, "")}
        offer = {k: raw.get(k) for k in OFFER_FIELDS if raw.get(k) not in (None, "")}
        if not product.get("name"):
            raise ValueError("нет названия")
        if offer.get("price_rub") in (None, ""):
            raise ValueError("нет цены")
        if not offer.get("shop"):
            offer["shop"] = shop_default or self.source.get("name") or "Источник"
        if offer.get("condition") == "used" and not offer.get("acquisition"):
            offer["acquisition"] = "used"
        return product, offer


def dump_raw(raw: dict) -> str:
    return json.dumps(raw, ensure_ascii=False)
