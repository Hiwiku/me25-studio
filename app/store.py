"""SQLite persistence for ME-25 Studio.

Everything that matters survives a browser reload, a backend restart or an
unplugged pedal: cached device slots, the current working draft, the patch
library, per-slot safety backups, full snapshots and the SysEx activity log.
"""
from __future__ import annotations

import json
import os
import sqlite3
import threading
import time
from contextlib import contextmanager
from typing import Any, Iterator

from .protocol import patch_name, slot_category

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.environ.get("ME25_DATA_DIR", os.path.join(BASE_DIR, "data"))
DB_PATH = os.path.join(DATA_DIR, "me25.db")
BACKUP_DIR = os.path.join(DATA_DIR, "backups")
EXPORT_DIR = os.path.join(DATA_DIR, "exports")
SNAPSHOT_DIR = os.path.join(DATA_DIR, "snapshots")

_init_lock = threading.Lock()
_initialized = False


def init_storage() -> None:
    global _initialized
    with _init_lock:
        if _initialized:
            return
        os.makedirs(DATA_DIR, exist_ok=True)
        os.makedirs(BACKUP_DIR, exist_ok=True)
        os.makedirs(EXPORT_DIR, exist_ok=True)
        os.makedirs(SNAPSHOT_DIR, exist_ok=True)
        with _conn() as con:
            con.executescript(
                """
                PRAGMA journal_mode=WAL;
                CREATE TABLE IF NOT EXISTS settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS slots (
                    bank INTEGER NOT NULL,
                    patch INTEGER NOT NULL,
                    name TEXT NOT NULL,
                    raw BLOB NOT NULL,
                    category TEXT NOT NULL DEFAULT '',
                    favorite INTEGER NOT NULL DEFAULT 0,
                    cached_at REAL NOT NULL,
                    PRIMARY KEY (bank, patch)
                );
                CREATE TABLE IF NOT EXISTS working (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    raw BLOB NOT NULL,
                    name TEXT NOT NULL,
                    source TEXT NOT NULL DEFAULT 'temp',
                    source_bank INTEGER,
                    source_patch INTEGER,
                    source_library_id INTEGER,
                    source_name TEXT,
                    dirty INTEGER NOT NULL DEFAULT 0,
                    updated_at REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS library (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    author TEXT NOT NULL DEFAULT '',
                    tags TEXT NOT NULL DEFAULT '[]',
                    notes TEXT NOT NULL DEFAULT '',
                    favorite INTEGER NOT NULL DEFAULT 0,
                    raw BLOB NOT NULL,
                    created_at REAL NOT NULL,
                    updated_at REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS slot_backups (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    bank INTEGER NOT NULL,
                    patch INTEGER NOT NULL,
                    name TEXT NOT NULL,
                    raw BLOB NOT NULL,
                    reason TEXT NOT NULL DEFAULT '',
                    created_at REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS snapshots (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    label TEXT NOT NULL,
                    note TEXT NOT NULL DEFAULT '',
                    count INTEGER NOT NULL,
                    payload TEXT NOT NULL,
                    path TEXT NOT NULL DEFAULT '',
                    created_at REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    ts REAL NOT NULL,
                    direction TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    hex TEXT NOT NULL DEFAULT ''
                );
                """
            )
        _initialized = True


@contextmanager
def _conn() -> Iterator[sqlite3.Connection]:
    con = sqlite3.connect(DB_PATH, timeout=10.0)
    con.row_factory = sqlite3.Row
    try:
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise
    finally:
        con.close()


# --------------------------------------------------------------------------- #
# Settings
# --------------------------------------------------------------------------- #
def get_setting(key: str, default: str | None = None) -> str | None:
    with _conn() as con:
        row = con.execute("SELECT value FROM settings WHERE key=?", (key,)).fetchone()
    return row["value"] if row else default


def set_setting(key: str, value: str) -> None:
    with _conn() as con:
        con.execute(
            "INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (key, value),
        )


# --------------------------------------------------------------------------- #
# Slots cache
# --------------------------------------------------------------------------- #
def upsert_slot(bank: int, patch: int, raw: bytes, cached: bool = True) -> None:
    name = patch_name(raw).strip() or "Untitled"
    cat = slot_category(raw)
    now = time.time()
    with _conn() as con:
        old = con.execute("SELECT favorite, cached_at FROM slots WHERE bank=? AND patch=?", (bank, patch)).fetchone()
        fav = old["favorite"] if old else 0
        cached_at = now if cached else (old["cached_at"] if old else 0.0)
        con.execute(
            """
            INSERT INTO slots(bank, patch, name, raw, category, favorite, cached_at)
            VALUES(?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(bank, patch) DO UPDATE SET
                name=excluded.name, raw=excluded.raw, category=excluded.category,
                favorite=COALESCE((SELECT favorite FROM slots WHERE bank=excluded.bank AND patch=excluded.patch), 0),
                cached_at=excluded.cached_at
            """,
            (bank, patch, name, sqlite3.Binary(raw), cat, fav, cached_at),
        )


def list_slots() -> list[dict[str, Any]]:
    with _conn() as con:
        rows = con.execute(
            "SELECT bank, patch, name, category, favorite, cached_at, length(raw) AS size FROM slots ORDER BY bank, patch"
        ).fetchall()
    return [
        {
            "bank": r["bank"],
            "patch": r["patch"],
            "name": r["name"],
            "category": r["category"],
            "favorite": bool(r["favorite"]),
            "cached_at": r["cached_at"],
        }
        for r in rows
    ]


def list_slots_full() -> list[dict[str, Any]]:
    with _conn() as con:
        rows = con.execute("SELECT * FROM slots ORDER BY bank, patch").fetchall()
    return [_slot_row(r) for r in rows]


def get_slot(bank: int, patch: int) -> dict[str, Any] | None:
    with _conn() as con:
        row = con.execute("SELECT * FROM slots WHERE bank=? AND patch=?", (bank, patch)).fetchone()
    return _slot_row(row) if row else None


def _slot_row(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "bank": row["bank"],
        "patch": row["patch"],
        "name": row["name"],
        "raw": bytes(row["raw"]),
        "category": row["category"],
        "favorite": bool(row["favorite"]),
        "cached_at": row["cached_at"],
    }


def set_slot_favorite(bank: int, patch: int, favorite: bool) -> bool:
    with _conn() as con:
        cur = con.execute("UPDATE slots SET favorite=? WHERE bank=? AND patch=?", (1 if favorite else 0, bank, patch))
    return cur.rowcount > 0


def slot_count() -> int:
    with _conn() as con:
        return int(con.execute("SELECT COUNT(*) AS n FROM slots").fetchone()["n"])


# --------------------------------------------------------------------------- #
# Working draft (persistent edit buffer)
# --------------------------------------------------------------------------- #
def get_working() -> dict[str, Any] | None:
    with _conn() as con:
        row = con.execute("SELECT * FROM working WHERE id=1").fetchone()
    if not row:
        return None
    return {
        "raw": bytes(row["raw"]),
        "name": row["name"],
        "source": row["source"],
        "source_bank": row["source_bank"],
        "source_patch": row["source_patch"],
        "source_library_id": row["source_library_id"],
        "source_name": row["source_name"],
        "dirty": bool(row["dirty"]),
        "updated_at": row["updated_at"],
    }


def set_working(
    raw: bytes,
    source: str,
    source_bank: int | None = None,
    source_patch: int | None = None,
    source_library_id: int | None = None,
    source_name: str | None = None,
    dirty: bool = False,
) -> dict[str, Any]:
    now = time.time()
    name = patch_name(raw).strip() or "Untitled"
    with _conn() as con:
        con.execute(
            """
            INSERT INTO working(id, raw, name, source, source_bank, source_patch, source_library_id, source_name, dirty, updated_at)
            VALUES(1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                raw=excluded.raw, name=excluded.name, source=excluded.source,
                source_bank=excluded.source_bank, source_patch=excluded.source_patch,
                source_library_id=excluded.source_library_id, source_name=excluded.source_name,
                dirty=excluded.dirty, updated_at=excluded.updated_at
            """,
            (
                sqlite3.Binary(raw),
                name,
                source,
                source_bank,
                source_patch,
                source_library_id,
                source_name,
                1 if dirty else 0,
                now,
            ),
        )
        con.execute("INSERT OR REPLACE INTO settings(key,value) VALUES('draft_origin',?)", (raw.hex(),))
    return get_working() or {}


def update_working_raw(raw: bytes, dirty: bool = True) -> dict[str, Any]:
    now = time.time()
    name = patch_name(raw).strip() or "Untitled"
    with _conn() as con:
        con.execute("UPDATE working SET raw=?, name=?, dirty=?, updated_at=? WHERE id=1", (sqlite3.Binary(raw), name, 1 if dirty else 0, now))
        if con.total_changes == 0:
            con.execute(
                "INSERT INTO working(id, raw, name, source, dirty, updated_at) VALUES(1, ?, ?, 'temp', ?, ?)",
                (sqlite3.Binary(raw), name, 1 if dirty else 0, now),
            )
    return get_working() or {}


# --------------------------------------------------------------------------- #
# Library
# --------------------------------------------------------------------------- #
def _library_row(row: sqlite3.Row) -> dict[str, Any]:
    try:
        tags = json.loads(row["tags"])
    except Exception:
        tags = []
    return {
        "id": row["id"],
        "name": row["name"],
        "author": row["author"],
        "tags": tags,
        "notes": row["notes"],
        "favorite": bool(row["favorite"]),
        "raw": bytes(row["raw"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def list_library() -> list[dict[str, Any]]:
    with _conn() as con:
        rows = con.execute("SELECT * FROM library ORDER BY favorite DESC, updated_at DESC").fetchall()
    return [_library_row(r) for r in rows]


def get_library(item_id: int) -> dict[str, Any] | None:
    with _conn() as con:
        row = con.execute("SELECT * FROM library WHERE id=?", (item_id,)).fetchone()
    return _library_row(row) if row else None


def add_library(name: str, raw: bytes, author: str = "", tags: list[str] | None = None, notes: str = "", favorite: bool = False) -> dict[str, Any]:
    now = time.time()
    with _conn() as con:
        cur = con.execute(
            "INSERT INTO library(name, author, tags, notes, favorite, raw, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?)",
            (name, author, json.dumps(tags or [], ensure_ascii=False), notes, 1 if favorite else 0, sqlite3.Binary(raw), now, now),
        )
        item_id = cur.lastrowid
    return get_library(int(item_id)) or {}


def update_library(item_id: int, **fields: Any) -> dict[str, Any] | None:
    allowed = {"name", "author", "tags", "notes", "favorite", "raw"}
    updates: list[str] = []
    values: list[Any] = []
    for key, value in fields.items():
        if key not in allowed or value is None:
            continue
        if key == "tags":
            value = json.dumps(value, ensure_ascii=False)
        elif key == "favorite":
            value = 1 if value else 0
        elif key == "raw":
            value = sqlite3.Binary(value)
        updates.append(f"{key}=?")
        values.append(value)
    if not updates:
        return get_library(item_id)
    updates.append("updated_at=?")
    values.append(time.time())
    values.append(item_id)
    with _conn() as con:
        con.execute(f"UPDATE library SET {', '.join(updates)} WHERE id=?", values)
    return get_library(item_id)


def delete_library(item_id: int) -> bool:
    with _conn() as con:
        cur = con.execute("DELETE FROM library WHERE id=?", (item_id,))
    return cur.rowcount > 0


# --------------------------------------------------------------------------- #
# Slot backups & full snapshots
# --------------------------------------------------------------------------- #
def add_slot_backup(bank: int, patch: int, raw: bytes, reason: str = "before overwrite") -> dict[str, Any]:
    now = time.time()
    with _conn() as con:
        cur = con.execute(
            "INSERT INTO slot_backups(bank, patch, name, raw, reason, created_at) VALUES(?,?,?,?,?,?)",
            (bank, patch, patch_name(raw).strip(), sqlite3.Binary(raw), reason, now),
        )
        backup_id = cur.lastrowid
    # Mirror to disk as a .syx file for extra safety.
    try:
        from .protocol import make_syx_file

        fname = f"slot_b{bank:02d}_p{patch:02d}_{int(now)}_{backup_id}.syx"
        with open(os.path.join(BACKUP_DIR, fname), "wb") as fh:
            fh.write(make_syx_file(raw, bank, patch))
    except Exception:
        pass
    return {"id": backup_id, "bank": bank, "patch": patch, "name": patch_name(raw).strip(), "reason": reason, "created_at": now}


def list_slot_backups(limit: int = 80) -> list[dict[str, Any]]:
    with _conn() as con:
        rows = con.execute(
            "SELECT id, bank, patch, name, reason, created_at FROM slot_backups ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
    return [dict(r) for r in rows]


def get_slot_backup(backup_id: int) -> dict[str, Any] | None:
    with _conn() as con:
        row = con.execute("SELECT * FROM slot_backups WHERE id=?", (backup_id,)).fetchone()
    if not row:
        return None
    d = dict(row)
    d["raw"] = bytes(row["raw"])
    return d


def prune_slot_backups(keep: int = 600) -> None:
    with _conn() as con:
        con.execute(
            "DELETE FROM slot_backups WHERE id NOT IN (SELECT id FROM slot_backups ORDER BY id DESC LIMIT ?)", (keep,)
        )


def add_snapshot(label: str, note: str, slots: dict[str, str], path: str = "") -> dict[str, Any]:
    now = time.time()
    with _conn() as con:
        cur = con.execute(
            "INSERT INTO snapshots(label, note, count, payload, path, created_at) VALUES(?,?,?,?,?,?)",
            (label, note, len(slots), json.dumps(slots), path, now),
        )
        snap_id = cur.lastrowid
    return {"id": snap_id, "label": label, "note": note, "count": len(slots), "path": path, "created_at": now}


def list_snapshots(limit: int = 30) -> list[dict[str, Any]]:
    with _conn() as con:
        rows = con.execute(
            "SELECT id, label, note, count, path, created_at FROM snapshots ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
    return [dict(r) for r in rows]


def get_snapshot(snap_id: int) -> dict[str, Any] | None:
    with _conn() as con:
        row = con.execute("SELECT * FROM snapshots WHERE id=?", (snap_id,)).fetchone()
    if not row:
        return None
    d = dict(row)
    d["slots"] = json.loads(row["payload"])
    return d


def set_snapshot_path(snap_id: int, path: str) -> None:
    with _conn() as con:
        con.execute("UPDATE snapshots SET path=? WHERE id=?", (path, snap_id))


def delete_snapshot(snap_id: int) -> bool:
    with _conn() as con:
        cur = con.execute("DELETE FROM snapshots WHERE id=?", (snap_id,))
    return cur.rowcount > 0


# --------------------------------------------------------------------------- #
# Activity log
# --------------------------------------------------------------------------- #
def add_log(direction: str, summary: str, hex_preview: str = "") -> int:
    with _conn() as con:
        cur = con.execute(
            "INSERT INTO logs(ts, direction, summary, hex) VALUES(?,?,?,?)",
            (time.time(), direction, summary, hex_preview),
        )
        log_id = cur.lastrowid
        con.execute("DELETE FROM logs WHERE id NOT IN (SELECT id FROM logs ORDER BY id DESC LIMIT 400)")
    return int(log_id)


def list_logs(after: int = 0, limit: int = 80) -> list[dict[str, Any]]:
    with _conn() as con:
        if after:
            rows = con.execute("SELECT * FROM logs WHERE id>? ORDER BY id ASC LIMIT ?", (after, limit)).fetchall()
        else:
            rows = con.execute("SELECT * FROM logs ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
            rows = list(reversed(rows))
    return [dict(r) for r in rows]


def last_log_id() -> int:
    with _conn() as con:
        row = con.execute("SELECT COALESCE(MAX(id), 0) AS m FROM logs").fetchone()
    return int(row["m"])
