"""Реестр адаптеров: выбор по типу источника и расширению файла."""
from __future__ import annotations

import sqlite3
from pathlib import Path

from ..repo import get_source, record_run, upsert_source
from .base import Adapter, RunResult, SourceError
from .csv_import import CsvAdapter
from .demo import DemoAdapter
from .json_feed import HttpJsonAdapter, JsonAdapter
from .yml_feed import YmlAdapter

EXTENSIONS = {
    ".csv": CsvAdapter, ".tsv": CsvAdapter,
    ".yml": YmlAdapter, ".yaml": YmlAdapter, ".xml": YmlAdapter,
    ".json": JsonAdapter,
}


def adapter_for(conn: sqlite3.Connection, source: dict, options: dict | None = None) -> Adapter:
    options = options or {}
    kind = source.get("kind")
    if kind == "demo":
        return DemoAdapter(conn, source, options)
    if kind == "api":
        return HttpJsonAdapter(conn, source, options)
    path = options.get("path")
    if not path:
        raise SourceError(
            "Для импорта нужен файл: укажите path (.csv, .yml или .json)"
        )
    suffix = Path(str(path)).suffix.lower()
    adapter = EXTENSIONS.get(suffix)
    if not adapter:
        raise SourceError(f"Формат {suffix or 'без расширения'} не поддерживается")
    return adapter(conn, source, options)


def run_source(conn: sqlite3.Connection, source: dict,
               options: dict | None = None) -> RunResult:
    try:
        adapter = adapter_for(conn, source, options)
        result = adapter.run()
    except SourceError as exc:
        record_run(conn, source["id"], "failed", 0, 0, str(exc))
        raise
    record_run(
        conn, source["id"], result.status, result.seen,
        result.created_offers + result.updated_offers,
        "; ".join(result.messages[:5]),
    )
    return result


def run_source_by_id(conn: sqlite3.Connection, source_id: str,
                     options: dict | None = None) -> RunResult:
    source = get_source(conn, source_id)
    if not source:
        raise SourceError("Источник не найден")
    if not source["enabled"]:
        raise SourceError("Источник отключён")
    return run_source(conn, source, options)


def import_file(conn: sqlite3.Connection, path: str, name: str | None = None,
                kind: str = "feed") -> RunResult:
    """Импорт файла как нового или существующего источника."""
    file_path = Path(path)
    if not file_path.exists():
        raise SourceError(f"Файл не найден: {file_path}")
    source_name = name or f"Файл: {file_path.name}"
    source_id = upsert_source(conn, {
        "name": source_name,
        "kind": kind,
        "trust": "import",
        "url": str(file_path),
        "note": "Импорт файла",
    })
    source = get_source(conn, source_id)
    return run_source(conn, source, {"path": str(file_path)})
