"""Импорт JSON: собственный контракт сервиса и ответы партнёрских API.

Контракт:
{
  "shop": "Название магазина",
  "items": [
    {"name": "...", "category": "...", "price_rub": 12900, "url": "...",
     "availability": "in_stock", "width_cm": 210, "depth_cm": 90, "height_cm": 82}
  ]
}
Допустимы русские названия полей, как в CSV-импорте.
"""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from pathlib import Path

from .base import Adapter, SourceError
from .csv_import import ALIASES


def _map_item(item: dict) -> dict:
    mapped = {}
    for key, value in item.items():
        field = ALIASES.get(str(key).strip().lower()) or str(key).strip().lower()
        if value not in (None, ""):
            mapped[field] = value
    return mapped


def parse_payload(payload) -> tuple[list[dict], str]:
    if isinstance(payload, list):
        payload = {"items": payload}
    if not isinstance(payload, dict):
        raise SourceError("Ожидался объект JSON с полем items")
    raw_items = payload.get("items") or payload.get("offers") or payload.get("products")
    if not isinstance(raw_items, list):
        raise SourceError("В JSON нет массива items")
    shop = str(payload.get("shop") or payload.get("seller") or "")
    return [_map_item(i) for i in raw_items if isinstance(i, dict)], shop


def read_json(path: str | os.PathLike) -> tuple[list[dict], str]:
    file_path = Path(path)
    if not file_path.exists():
        raise SourceError(f"Файл не найден: {file_path}")
    try:
        payload = json.loads(file_path.read_text(encoding="utf-8-sig"))
    except json.JSONDecodeError as exc:
        raise SourceError(f"Некорректный JSON: {exc}") from exc
    return parse_payload(payload)


class JsonAdapter(Adapter):
    kind = "import"

    def load(self) -> tuple[list[dict], str]:
        path = self.options.get("path")
        if not path:
            raise SourceError("Не указан путь к JSON: options.path")
        return read_json(path)


class HttpJsonAdapter(Adapter):
    """Партнёрский API: GET по URL, токен из переменной окружения.

    Токен не хранится в базе: задайте переменную, имя которой указано в
    options.token_env (по умолчанию FORMA_SOURCE_TOKEN).
    """

    kind = "api"
    trust = "api"

    def load(self) -> tuple[list[dict], str]:
        url = self.options.get("url") or self.source.get("url")
        if not url:
            raise SourceError("У источника не задан URL API")
        token_env = self.options.get("token_env") or "FORMA_SOURCE_TOKEN"
        token = os.environ.get(token_env, "").strip()
        if not token:
            raise SourceError(
                f"Нет токена API: задайте переменную окружения {token_env}. "
                "Без токена источник не запускается."
            )
        request = urllib.request.Request(
            url,
            headers={
                "Authorization": f"Bearer {token}",
                "Accept": "application/json",
                "User-Agent": "forma-catalog/1.0",
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=25) as response:
                payload = json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            raise SourceError(f"API ответил ошибкой {exc.code}") from exc
        except (urllib.error.URLError, TimeoutError) as exc:
            raise SourceError(f"API недоступен: {exc}") from exc
        except json.JSONDecodeError as exc:
            raise SourceError("API вернул не JSON") from exc
        return parse_payload(payload)
