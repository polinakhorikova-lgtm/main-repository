"""Импорт товарного фида YML (Яндекс.Маркет): разрешённый формат выгрузок."""
from __future__ import annotations

import os
import xml.etree.ElementTree as ET
from pathlib import Path

from .. import normalize
from .base import Adapter, SourceError

PARAM_DIMS = ("габариты", "размеры", "габаритные размеры")


def _text(node, tag: str) -> str:
    found = node.find(tag)
    return (found.text or "").strip() if found is not None and found.text else ""


def _params(node) -> dict[str, str]:
    result = {}
    for param in node.findall("param"):
        name = (param.get("name") or "").strip().lower()
        if name and param.text:
            result[name] = param.text.strip()
    return result


def read_yml(path: str | os.PathLike) -> tuple[list[dict], str]:
    file_path = Path(path)
    if not file_path.exists():
        raise SourceError(f"Файл не найден: {file_path}")
    try:
        root = ET.parse(file_path).getroot()
    except ET.ParseError as exc:
        raise SourceError(f"Некорректный XML: {exc}") from exc

    shop_node = root.find("shop")
    shop_name = _text(shop_node, "name") if shop_node is not None else ""
    categories = {}
    if shop_node is not None:
        for cat in shop_node.findall("./categories/category"):
            if cat.get("id") and cat.text:
                categories[cat.get("id")] = cat.text.strip()

    items = []
    for offer in root.iter("offer"):
        currency = _text(offer, "currencyId") or "RUB"
        if currency.upper() != "RUB":
            continue
        params = _params(offer)
        category_id = _text(offer, "categoryId")
        name = _text(offer, "name")
        width = params.get("ширина") or params.get("width")
        depth = params.get("глубина") or params.get("depth")
        height = params.get("высота") or params.get("height")
        if not (width and depth):
            dims = normalize.dims(
                params.get("габариты") or params.get("размеры") or name
            )
            if dims:
                width, depth, height = dims
        available = (offer.get("available") or "").lower()
        items.append({
            "name": name,
            "category": categories.get(category_id, ""),
            "manufacturer": _text(offer, "vendor"),
            "article": _text(offer, "vendorCode") or (offer.get("id") or ""),
            "material": params.get("материал") or params.get("material"),
            "width_cm": width,
            "depth_cm": depth,
            "height_cm": height,
            "image_url": _text(offer, "picture"),
            "price_rub": _text(offer, "price"),
            "url": _text(offer, "url"),
            "availability": "in_stock" if available == "true"
                            else "out_of_stock" if available == "false" else "unknown",
            "condition": params.get("состояние") or "new",
            "shop": shop_name,
        })
    return items, shop_name


class YmlAdapter(Adapter):
    kind = "feed"

    def load(self) -> tuple[list[dict], str]:
        path = self.options.get("path")
        if not path:
            raise SourceError("Не указан путь к YML: options.path")
        return read_yml(path)
