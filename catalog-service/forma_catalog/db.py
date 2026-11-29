"""Хранилище каталога: SQLite, схема и подключение.

Сервис не зависит от внешних пакетов: только стандартная библиотека Python 3.11+.
"""
from __future__ import annotations

import datetime as dt
import os
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = ROOT / "data" / "catalog.db"

SCHEMA_VERSION = 1

SCHEMA = """
CREATE TABLE IF NOT EXISTS sources (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL UNIQUE,
  kind          TEXT NOT NULL CHECK (kind IN ('api','feed','import','manual','demo')),
  trust         TEXT NOT NULL CHECK (trust IN ('api','import','manual','demo')),
  url           TEXT,
  enabled       INTEGER NOT NULL DEFAULT 1,
  note          TEXT,
  last_run_at   TEXT,
  last_status   TEXT,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id            TEXT PRIMARY KEY,
  natural_key   TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  category      TEXT NOT NULL,
  kind          TEXT,
  manufacturer  TEXT,
  article       TEXT,
  material      TEXT,
  width_cm      REAL,
  depth_cm      REAL,
  height_cm     REAL,
  image_url     TEXT,
  source_id     TEXT REFERENCES sources(id) ON DELETE SET NULL,
  provenance    TEXT NOT NULL CHECK (provenance IN ('api','import','manual','demo')),
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_material ON products(material);

CREATE TABLE IF NOT EXISTS offers (
  id                 TEXT PRIMARY KEY,
  natural_key        TEXT NOT NULL UNIQUE,
  product_id         TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  shop               TEXT NOT NULL,
  price_rub          REAL NOT NULL CHECK (price_rub >= 0),
  delivery_cost_rub  REAL NOT NULL DEFAULT 0 CHECK (delivery_cost_rub >= 0),
  delivery_days      INTEGER,
  url                TEXT,
  availability       TEXT NOT NULL DEFAULT 'unknown'
                     CHECK (availability IN ('in_stock','out_of_stock','preorder','unknown')),
  condition          TEXT NOT NULL DEFAULT 'new' CHECK (condition IN ('new','used')),
  condition_grade    TEXT,
  acquisition        TEXT NOT NULL DEFAULT 'retail'
                     CHECK (acquisition IN ('retail','used','procurement')),
  location           TEXT,
  source_id          TEXT REFERENCES sources(id) ON DELETE SET NULL,
  provenance         TEXT NOT NULL CHECK (provenance IN ('api','import','manual','demo')),
  verified_at        TEXT,
  raw                TEXT,
  created_at         TEXT NOT NULL,
  updated_at         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_offers_product ON offers(product_id);
CREATE INDEX IF NOT EXISTS idx_offers_acq ON offers(acquisition, condition);

CREATE TABLE IF NOT EXISTS price_history (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  offer_id     TEXT NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  price_rub    REAL NOT NULL,
  availability TEXT NOT NULL,
  verified_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_history_offer ON price_history(offer_id, verified_at);

CREATE TABLE IF NOT EXISTS suppliers (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL UNIQUE,
  inn            TEXT,
  kpp            TEXT,
  address        TEXT,
  contact_person TEXT,
  email          TEXT,
  phone          TEXT,
  website        TEXT,
  note           TEXT,
  created_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quotes (
  id                TEXT PRIMARY KEY,
  supplier_id       TEXT NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  product_id        TEXT REFERENCES products(id) ON DELETE SET NULL,
  doc_number        TEXT,
  title             TEXT NOT NULL,
  price_rub         REAL NOT NULL CHECK (price_rub >= 0),
  vat_included      INTEGER NOT NULL DEFAULT 1,
  delivery_cost_rub REAL NOT NULL DEFAULT 0,
  delivery_days     INTEGER,
  valid_until       TEXT,
  file_path         TEXT,
  note              TEXT,
  provenance        TEXT NOT NULL DEFAULT 'manual',
  created_at        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quotes_supplier ON quotes(supplier_id);
CREATE INDEX IF NOT EXISTS idx_quotes_product ON quotes(product_id);

CREATE TABLE IF NOT EXISTS budget_items (
  id         TEXT PRIMARY KEY,
  code       TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  limit_rub  REAL,
  note       TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS decisions (
  id             TEXT PRIMARY KEY,
  product_id     TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  offer_id       TEXT REFERENCES offers(id) ON DELETE SET NULL,
  quote_id       TEXT REFERENCES quotes(id) ON DELETE SET NULL,
  supplier_id    TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
  budget_item_id TEXT REFERENCES budget_items(id) ON DELETE SET NULL,
  purpose        TEXT,
  responsible    TEXT,
  reason         TEXT NOT NULL,
  alternatives   TEXT,
  created_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS source_runs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id   TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  started_at  TEXT NOT NULL,
  finished_at TEXT,
  status      TEXT NOT NULL,
  seen        INTEGER NOT NULL DEFAULT 0,
  upserted    INTEGER NOT NULL DEFAULT 0,
  message     TEXT
);
"""


def now_iso() -> str:
    """Текущий момент с местным смещением, ISO 8601 без микросекунд.

    Дата проверки хранится с часовым поясом, поэтому её видно однозначно.
    """
    return dt.datetime.now().astimezone().replace(microsecond=0).isoformat()


def today() -> str:
    return dt.date.today().isoformat()


def resolve_db_path(path: str | os.PathLike | None = None) -> Path:
    if path:
        return Path(path)
    env = os.environ.get("FORMA_DB")
    return Path(env) if env else DEFAULT_DB_PATH


def connect(path: str | os.PathLike | None = None) -> sqlite3.Connection:
    db_path = resolve_db_path(path)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


def init_db(conn: sqlite3.Connection) -> None:
    conn.executescript(SCHEMA)
    conn.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")
    conn.commit()


def ensure_db(conn: sqlite3.Connection) -> None:
    """Создаёт схему, если база пустая или устаревшая."""
    version = conn.execute("PRAGMA user_version").fetchone()[0]
    if version < SCHEMA_VERSION:
        init_db(conn)
