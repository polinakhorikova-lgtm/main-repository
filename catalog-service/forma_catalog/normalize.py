"""Нормализация значений из разных источников.

Один и тот же товар приходит из магазина, фида, CSV и ручного ввода
в разном виде. Здесь приводятся к общим значениям материал, наличие,
состояние, цена и габариты, чтобы поиск и сравнение работали одинаково.
"""
from __future__ import annotations

import re

_SPACES = re.compile(r"\s+")
_NUM = re.compile(r"\d+(?:[.,]\d+)?")
_DIMS = re.compile(
    r"(\d+(?:[.,]\d+)?)\s*[xх×*]\s*(\d+(?:[.,]\d+)?)"
    r"(?:\s*[xх×*]\s*(\d+(?:[.,]\d+)?))?",
    re.IGNORECASE,
)


def text(value) -> str:
    if value is None:
        return ""
    return _SPACES.sub(" ", str(value)).strip()


def key(value) -> str:
    """Ключ для сравнения: нижний регистр, ё→е, без лишней пунктуации."""
    s = text(value).lower().replace("ё", "е")
    s = re.sub(r"[«»\"'`]", "", s)
    s = re.sub(r"[\s_]+", " ", s)
    return s.strip(" .,-")


# --- материал -------------------------------------------------------------

MATERIALS = {
    "лдсп": "ЛДСП",
    "дсп": "ЛДСП",
    "мдф": "МДФ",
    "массив": "Массив",
    "дерево": "Массив",
    "дуб": "Массив",
    "береза": "Массив",
    "сосна": "Массив",
    "ясень": "Массив",
    "металл": "Металл",
    "сталь": "Металл",
    "алюминий": "Металл",
    "ткань": "Ткань",
    "текстиль": "Ткань",
    "велюр": "Ткань",
    "рогожка": "Ткань",
    "шенилл": "Ткань",
    "кожа": "Кожа",
    "экокожа": "Кожа",
    "стекло": "Стекло",
    "пластик": "Пластик",
    "ротанг": "Ротанг",
    "камень": "Камень",
    "керамика": "Керамика",
    "бетон": "Бетон",
    "комбинированный": "Комбинированный",
}

MATERIAL_ALIASES = {
    "лдсп": "лдсп", "laminate": "лдсп",
    "мдф": "мдф", "mdf": "мдф",
    "массив": "массив", "solid wood": "массив", "wood": "массив",
    "металл": "металл", "metal": "металл", "steel": "металл",
    "ткань": "ткань", "fabric": "ткань", "textile": "ткань",
    "кожа": "кожа", "leather": "кожа", "экокожа": "кожа",
    "стекло": "стекло", "glass": "стекло",
    "пластик": "пластик", "plastic": "пластик",
}


def material(value) -> str:
    raw = text(value)
    if not raw:
        return ""
    k = key(raw)
    if k in MATERIALS:
        return MATERIALS[k]
    for word, canon in MATERIALS.items():
        if re.search(rf"(^|\W){re.escape(word)}(\W|$)", k):
            return canon
    for alias, canon_key in MATERIAL_ALIASES.items():
        if alias in k:
            return MATERIALS[canon_key]
    return raw[:1].upper() + raw[1:]


# --- наличие / состояние / способ покупки ---------------------------------

AVAILABILITY = {
    "in_stock": "in_stock", "instock": "in_stock", "available": "in_stock",
    "in stock": "in_stock", "есть в наличии": "in_stock",
    "в наличии": "in_stock", "есть": "in_stock", "на складе": "in_stock",
    "out_of_stock": "out_of_stock", "outofstock": "out_of_stock",
    "out of stock": "out_of_stock", "soldout": "out_of_stock",
    "нет в наличии": "out_of_stock", "нет": "out_of_stock",
    "sold_out": "out_of_stock", "распродано": "out_of_stock",
    "preorder": "preorder", "под заказ": "preorder", "предзаказ": "preorder",
    "ожидается": "preorder", "unknown": "unknown", "неизвестно": "unknown",
}


def availability(value) -> str:
    k = key(value)
    if not k:
        return "unknown"
    if k in AVAILABILITY:
        return AVAILABILITY[k]
    if "нет" in k and "налич" in k:
        return "out_of_stock"
    if "налич" in k or "склад" in k:
        return "in_stock"
    if "заказ" in k or "предзаказ" in k:
        return "preorder"
    return "unknown"


CONDITION = {
    "new": "new", "новая": "new", "новое": "new", "новый": "new",
    "used": "used", "б/у": "used", "бу": "used", "бывшее": "used",
}


def condition(value) -> str:
    k = key(value)
    if k in CONDITION:
        return CONDITION[k]
    if "б/у" in k or "бу" in k.split() or "used" in k or "бывш" in k:
        return "used"
    return "new"


ACQUISITION = {
    "retail": "retail", "розница": "retail", "магазин": "retail",
    "маркетплейс": "retail", "новая": "retail", "новый": "retail",
    "used": "used", "б/у": "used", "бу": "used", "объявление": "used",
    "procurement": "procurement", "тендер": "procurement",
    "служебная": "procurement", "закупка": "procurement", "кп": "procurement",
}


def acquisition(value) -> str:
    k = key(value)
    if k in ACQUISITION:
        return ACQUISITION[k]
    if "б/у" in k or "бу" in k.split() or "объявлен" in k:
        return "used"
    if "тендер" in k or "закуп" in k or "кп" in k.split():
        return "procurement"
    return "retail"


# --- числа ----------------------------------------------------------------

def number(value) -> float | None:
    """Цена или размер: «12 900,50 ₽» → 12900.5, пусто → None."""
    if value is None or value == "":
        return None
    if isinstance(value, (int, float)):
        return float(value)
    s = text(value).replace("\u00a0", " ").replace(" ", "")
    m = _NUM.search(s)
    if not m:
        return None
    try:
        return float(m.group(0).replace(",", "."))
    except ValueError:
        return None


def dims(value) -> tuple[float, float, float] | None:
    """Габариты из строки «210x90x82 см» → (210, 90, 82)."""
    m = _DIMS.search(text(value))
    if not m:
        return None
    w = float(m.group(1).replace(",", "."))
    d = float(m.group(2).replace(",", "."))
    h = float(m.group(3).replace(",", ".")) if m.group(3) else 0.0
    return (w, d, h)


def rounded(value, digits: int = 1):
    if value is None:
        return None
    return round(float(value), digits)


def product_key(name, manufacturer="", article="", category="") -> str:
    """Естественный ключ товара для дедупликации при повторном импорте."""
    return "|".join(
        [key(name), key(manufacturer), key(article), key(category)]
    )


def offer_key(product_id: str, shop: str, condition: str, url: str = "") -> str:
    return "|".join([product_id, key(shop), condition, text(url).lower()])
