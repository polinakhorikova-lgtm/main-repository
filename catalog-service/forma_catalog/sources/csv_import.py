"""Импорт CSV: выгрузки магазинов, прайсы поставщиков, ручные таблицы.

Обязательные колонки: название, цена. Остальные — по возможности.
Разделитель определяется автоматически («;» или «,»).
"""
from __future__ import annotations

import csv
import io
import os
from pathlib import Path

from .base import Adapter, SourceError

COLUMNS = {
    "name": ("name", "название", "наименование", "товар", "title"),
    "category": ("category", "категория", "группа", "тип товара"),
    "kind": ("kind", "вид"),
    "manufacturer": ("manufacturer", "производитель", "бренд", "vendor", "brand"),
    "article": ("article", "артикул", "sku", "vendorcode", "код"),
    "material": ("material", "материал"),
    "width_cm": ("width", "ширина", "ширина, см", "width_cm"),
    "depth_cm": ("depth", "глубина", "глубина, см", "depth_cm"),
    "height_cm": ("height", "высота", "высота, см", "height_cm"),
    "image_url": ("image", "изображение", "картинка", "image_url", "picture"),
    "price_rub": ("price", "цена", "цена, руб", "price_rub", "стоимость"),
    "delivery_cost_rub": ("delivery", "доставка", "доставка, руб", "delivery_cost"),
    "delivery_days": ("delivery_days", "срок", "срок, дней", "срок доставки"),
    "shop": ("shop", "магазин", "продавец", "площадка"),
    "url": ("url", "ссылка", "link"),
    "availability": ("availability", "наличие", "статус"),
    "condition": ("condition", "состояние"),
    "condition_grade": ("condition_grade", "степень износа", "состояние (оценка)"),
    "acquisition": ("acquisition", "способ покупки", "тип"),
    "location": ("location", "местоположение", "город"),
    "verified_at": ("verified_at", "проверено", "дата проверки"),
}

ALIASES = {}
for field, names in COLUMNS.items():
    for name in names:
        ALIASES[name] = field


def _map_row(row: dict) -> dict:
    mapped = {}
    for key, value in row.items():
        if key is None:
            continue
        field = ALIASES.get(str(key).strip().lower().replace("\ufeff", ""))
        if field and value not in (None, ""):
            mapped[field] = str(value).strip()
    return mapped


def read_csv(path: str | os.PathLike) -> tuple[list[dict], str]:
    file_path = Path(path)
    if not file_path.exists():
        raise SourceError(f"Файл не найден: {file_path}")
    raw_bytes = file_path.read_bytes()
    for encoding in ("utf-8-sig", "cp1251"):
        try:
            text = raw_bytes.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    else:
        raise SourceError("Не удалось определить кодировку CSV (нужен UTF-8 или Windows-1251)")

    first_line = text.splitlines()[0] if text.splitlines() else ""
    delimiter = ";" if first_line.count(";") >= first_line.count(",") else ","
    reader = csv.DictReader(io.StringIO(text), delimiter=delimiter)
    if not reader.fieldnames:
        raise SourceError("В CSV нет строки заголовков")
    items = [_map_row(row) for row in reader]
    shop = file_path.stem.replace("_", " ").strip()
    return [i for i in items if i], shop


class CsvAdapter(Adapter):
    kind = "import"

    def load(self) -> tuple[list[dict], str]:
        path = self.options.get("path")
        if not path:
            raise SourceError("Не указан путь к CSV: options.path")
        return read_csv(path)
