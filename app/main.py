"""ME-25 Studio — FastAPI backend for the BOSS ME-25 patch editor/librarian."""
from __future__ import annotations

import base64
import binascii
import json
import os
import struct
import threading
import time
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import store
from .device import DeviceError, ME25Device
from .protocol import (
    BANKS,
    PATCH_SIZE,
    PERFORMANCE_FIELDS,
    PERFORMANCE_TOGGLES,
    TEMP_ADDR,
    decode_patch,
    make_syx_file,
    parse_syx_file,
    patch_name,
    schema,
    set_patch_name,
    validate_patch,
)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC_DIR = os.path.join(BASE_DIR, "static")

DEVICE_LOCK = threading.RLock()  # serializes high-level working operations


def _log(direction: str, summary: str, hex_preview: str = "") -> None:
    try:
        store.add_log(direction, summary, hex_preview)
    except Exception:
        pass


if os.name == "nt":
    from .winmidi import WindowsDevice
    device = WindowsDevice(log_fn=_log)
else:
    device = ME25Device(log_fn=_log)


# --------------------------------------------------------------------------- #
# Lifespan
# --------------------------------------------------------------------------- #
@asynccontextmanager
async def lifespan(_: FastAPI):
    store.init_storage()
    try:
        if store.get_working() is None:
            raw = device.read_temp()
            store.set_working(raw, source="temp", dirty=False)
            _log("op", "Старт: черновик взят из TEMP-буфера педали")
    except Exception:
        pass
    yield
    device.reset()


app = FastAPI(title="ME-25 Studio", version="1.0.0", lifespan=lifespan)

from starlette.middleware.trustedhost import TrustedHostMiddleware
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"])

@app.middleware("http")
async def local_only(request, call_next):
    origin = request.headers.get("origin")
    if request.method not in ("GET", "HEAD") and origin and origin != f"http://{request.headers['host']}":
        return Response(status_code=403)
    response = await call_next(request)
    response.headers["X-Frame-Options"] = "DENY"
    return response


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #
def _device_error(exc: Exception) -> HTTPException:
    return HTTPException(status_code=503, detail=str(exc))


def _slot_payload(bank: int, patch: int, raw: bytes, favorite: bool | None = None, cached_at: float | None = None) -> dict[str, Any]:
    dec = decode_patch(raw)
    if favorite is None:
        row = store.get_slot(bank, patch)
        favorite = bool(row["favorite"]) if row else False
        cached_at = row["cached_at"] if row else None
    return {
        "bank": bank,
        "patch": patch,
        "favorite": favorite,
        "cached_at": cached_at,
        "raw": raw.hex(),
        "decoded": dec,
    }


def _slot_from_row(row: dict[str, Any]) -> dict[str, Any]:
    return _slot_payload(row["bank"], row["patch"], row["raw"], row["favorite"], row.get("cached_at"))


def _enrich_working(w: dict[str, Any]) -> dict[str, Any]:
    raw = w["raw"]
    out = {k: v for k, v in w.items() if k != "raw"}
    out["raw"] = raw.hex()
    out["decoded"] = decode_patch(raw)
    return out


def _working_out() -> dict[str, Any] | None:
    w = store.get_working()
    return _enrich_working(w) if w else None


def _require_working() -> dict[str, Any]:
    w = store.get_working()
    if not w:
        raise HTTPException(status_code=404, detail="Черновик ещё не загружен")
    return w


def _library_item_out(row: dict[str, Any]) -> dict[str, Any]:
    raw = row["raw"]
    out = {k: v for k, v in row.items() if k != "raw"}
    out["raw"] = raw.hex()
    out["decoded"] = decode_patch(raw)
    return out


def _parse_hex(raw_hex: str) -> bytes:
    try:
        raw = bytes.fromhex(raw_hex.strip())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Некорректный hex патча") from exc
    try:
        return validate_patch(raw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


def _audition(raw: bytes) -> str | None:
    """Send a patch to the pedal's TEMP buffer; returns a warning string on failure."""
    try:
        device.write_temp(raw)
        return None
    except DeviceError as exc:
        return str(exc)


def _slot_address_or_400(bank: int, patch: int) -> None:
    if not (1 <= bank <= 12):
        raise HTTPException(status_code=400, detail="Банк должен быть 1..12")
    if not (1 <= patch <= 10):
        raise HTTPException(status_code=400, detail="Патч должен быть 1..10")


def _rgb_syx(raw: bytes) -> bytes:
    """Stand-alone .syx with a neutral address (for library export)."""
    return make_syx_file(raw)


def _syx_bundle(entries: list[tuple[int, int, bytes]]) -> bytes:
    return b"".join(make_syx_file(raw, bank, patch) for bank, patch, raw in entries)


def _download(content: bytes, filename: str, media_type: str = "application/octet-stream") -> Response:
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _parse_m2l(blob: bytes) -> list[bytes]:
    """Parse ME-25-Edit librarian .m2l files into 128-byte device patches.

    ME-25-Edit's .m2l entries store the patch body shifted by 4 bytes (the
    COMP/FX on/off + type bytes are not part of the entry); restoring them
    with a 4-byte zero prefix yields a valid device patch.
    """
    out: list[bytes] = []
    if not blob.startswith(b"ME2LibrarianFile"):
        return out
    off = 0xA0
    while off + 16 <= len(blob) and blob[off : off + 4] == b"\x00\x00\x00\x8C":
        _length, _idx, dlen, _z = struct.unpack(">IIII", blob[off : off + 16])
        entry = blob[off + 16 : off + 16 + dlen]
        off += 16 + dlen
        if len(entry) != 128:
            continue
        dev = bytes(4) + entry[:124]
        try:
            out.append(validate_patch(dev))
        except ValueError:
            continue
    return out


# --------------------------------------------------------------------------- #
# Models
# --------------------------------------------------------------------------- #
class WorkingPatchReq(BaseModel):
    changes: dict[str, int] | None = None
    name: str | None = None
    live: bool = False


class LoadReq(BaseModel):
    source: str
    bank: int | None = None
    patch: int | None = None
    id: int | None = None
    snapshot_id: int | None = None
    raw: str | None = None
    audition: bool = True


class FavoriteReq(BaseModel):
    favorite: bool = True


class ConfirmReq(BaseModel):
    confirm: bool = False


class ScanReq(BaseModel):
    banks: list[int] | None = None


class SnapshotReq(BaseModel):
    label: str = ""
    note: str = ""


class LibraryAddReq(BaseModel):
    use_working: bool = True
    raw: str | None = None
    name: str | None = None
    author: str = ""
    tags: list[str] = Field(default_factory=list)
    notes: str = ""
    favorite: bool = False


class LibraryPatchReq(BaseModel):
    name: str | None = None
    author: str | None = None
    tags: list[str] | None = None
    notes: str | None = None
    favorite: bool | None = None


class LibraryLoadReq(BaseModel):
    audition: bool = True


class ImportReq(BaseModel):
    filename: str
    content_base64: str


# --------------------------------------------------------------------------- #
# Schema / status
# --------------------------------------------------------------------------- #
@app.get("/api/schema")
def api_schema() -> dict[str, Any]:
    data = schema()
    data["temp_addr"] = list(TEMP_ADDR)
    data["performance_note"] = "0x2B — темп (BPM) для режима Delay: Tap; 0x3F — порог шумодава; 0x57 — уровень SOLO."
    return data


@app.get("/api/status")
def api_status(force: bool = False) -> dict[str, Any]:
    st = device.status(force=force)
    st["counts"] = {
        "slots_cached": store.slot_count(),
        "library": len(store.list_library()),
        "snapshots": len(store.list_snapshots(100)),
        "backups": len(store.list_slot_backups(1000)),
    }
    st["server_time"] = time.time()
    return st


@app.post("/api/device/reconnect")
def api_reconnect() -> dict[str, Any]:
    device.reset()
    st = device.status(force=True)
    st["counts"] = {
        "slots_cached": store.slot_count(),
        "library": len(store.list_library()),
        "snapshots": len(store.list_snapshots(100)),
        "backups": len(store.list_slot_backups(1000)),
    }
    return st


# --------------------------------------------------------------------------- #
# Working buffer
# --------------------------------------------------------------------------- #
@app.get("/api/working")
def api_working() -> dict[str, Any]:
    return {"working": _working_out()}


@app.patch("/api/working")
def api_working_patch(req: WorkingPatchReq) -> dict[str, Any]:
    with DEVICE_LOCK:
        w = _require_working()
        raw = bytearray(w["raw"])
        if req.changes:
            for addr_key, value in req.changes.items():
                try:
                    addr = int(addr_key, 0)
                except ValueError:
                    raise HTTPException(status_code=400, detail=f"Некорректный адрес параметра: {addr_key}")
                meta = _param_meta(addr)
                if meta is None:
                    raise HTTPException(status_code=400, detail=f"Неизвестный параметр 0x{addr:02X}")
                try:
                    ivalue = int(value)
                except (TypeError, ValueError):
                    raise HTTPException(status_code=400, detail=f"Некорректное значение для 0x{addr:02X}")
                if addr == 0x2B:
                    lo, hi = 0, 127
                else:
                    lo, hi = meta["min"], meta["max"]
                if not (lo <= ivalue <= hi):
                    raise HTTPException(status_code=400, detail=f"Значение {ivalue} вне диапазона {lo}..{hi} для «{meta['label']}»")
                raw[addr] = ivalue
        if req.name is not None:
            set_patch_name(raw, req.name)
        updated = store.update_working_raw(bytes(raw), dirty=True)
        live_error: str | None = None
        if req.live:
            live_error = _audition(bytes(raw))
    return {"working": _enrich_working(updated), "live_error": live_error}


def _param_meta(addr: int) -> dict[str, Any] | None:
    from .protocol import PARAM_INDEX

    return PARAM_INDEX.get(addr)


@app.post("/api/working/pull-temp")
def api_pull_temp() -> dict[str, Any]:
    """Read the pedal's TEMP buffer into the working draft."""
    with DEVICE_LOCK:
        try:
            raw = device.read_temp()
        except DeviceError as exc:
            raise _device_error(exc)
        w = store.set_working(raw, source="temp", dirty=False)
        return {"working": _enrich_working(w), "warning": None}


@app.post("/api/working/push-temp")
def api_push_temp() -> dict[str, Any]:
    with DEVICE_LOCK:
        w = _require_working()
        try:
            device.write_temp(w["raw"])
        except DeviceError as exc:
            raise _device_error(exc)
        return {"ok": True, "working": _enrich_working(w)}


@app.post("/api/working/load")
def api_working_load(req: LoadReq) -> dict[str, Any]:
    with DEVICE_LOCK:
        warning: str | None = None
        if req.source == "slot":
            if req.bank is None or req.patch is None:
                raise HTTPException(status_code=400, detail="Нужны bank и patch")
            _slot_address_or_400(req.bank, req.patch)
            raw: bytes | None = None
            try:
                raw = device.read_slot(req.bank, req.patch)
                store.upsert_slot(req.bank, req.patch, raw)
            except DeviceError as exc:
                row = store.get_slot(req.bank, req.patch)
                if row:
                    raw = row["raw"]
                    warning = f"Педаль недоступна — загружена копия из кэша ({exc})"
                else:
                    raise _device_error(exc)
            w = store.set_working(raw, source="slot", source_bank=req.bank, source_patch=req.patch, dirty=False)
        elif req.source == "library":
            if req.id is None:
                raise HTTPException(status_code=400, detail="Нужен id")
            item = store.get_library(req.id)
            if not item:
                raise HTTPException(status_code=404, detail="Патч библиотеки не найден")
            w = store.set_working(item["raw"], source="library", source_library_id=item["id"], source_name=item["name"], dirty=False)
        elif req.source == "backup":
            if req.id is None:
                raise HTTPException(status_code=400, detail="Нужен id")
            b = store.get_slot_backup(req.id)
            if not b:
                raise HTTPException(status_code=404, detail="Бэкап не найден")
            w = store.set_working(b["raw"], source="backup", source_name=f"бэкап #{b['id']} · {b['name']}", dirty=False)
        elif req.source == "snapshot":
            if req.snapshot_id is None or req.bank is None or req.patch is None:
                raise HTTPException(status_code=400, detail="Нужны snapshot_id, bank и patch")
            snap = store.get_snapshot(req.snapshot_id)
            if not snap:
                raise HTTPException(status_code=404, detail="Снимок не найден")
            hex_raw = snap["slots"].get(f"{req.bank}:{req.patch}")
            if not hex_raw:
                raise HTTPException(status_code=404, detail="В снимке нет такого слота")
            w = store.set_working(bytes.fromhex(hex_raw), source="snapshot", source_name=f"снимок #{snap['id']} · {snap['label']}", dirty=False)
        elif req.source == "raw":
            if not req.raw:
                raise HTTPException(status_code=400, detail="Нужен raw")
            w = store.set_working(_parse_hex(req.raw), source="raw", dirty=False)
        elif req.source == "temp":
            try:
                temp = device.read_temp()
            except DeviceError as exc:
                raise _device_error(exc)
            w = store.set_working(temp, source="temp", dirty=False)
        else:
            raise HTTPException(status_code=400, detail=f"Неизвестный источник: {req.source}")

        if req.audition and req.source != "temp":
            err = _audition(w["raw"])
            if err:
                warning = f"{warning}. {err}" if warning else err
        return {"working": _enrich_working(w), "warning": warning}


@app.post("/api/working/revert")
def api_working_revert() -> dict[str, Any]:
    """Reload the working buffer from its original source."""
    with DEVICE_LOCK:
        w = _require_working()
        warning: str | None = None
        src = w["source"]
        if src == "slot" and w.get("source_bank") and w.get("source_patch"):
            bank, patch = int(w["source_bank"]), int(w["source_patch"])
            raw_old = w["raw"]
            raw: bytes | None = None
            try:
                raw = device.read_slot(bank, patch)
                store.upsert_slot(bank, patch, raw)
            except DeviceError as exc:
                row = store.get_slot(bank, patch)
                if row:
                    raw = row["raw"]
                    warning = f"Педаль недоступна — использована копия из кэша ({exc})"
                else:
                    raise _device_error(exc)
            w = store.set_working(raw, source="slot", source_bank=bank, source_patch=patch, dirty=False)
            err = _audition(raw)
            if err:
                warning = f"{warning}. {err}" if warning else err
        elif src == "library" and w.get("source_library_id"):
            item = store.get_library(int(w["source_library_id"]))
            if not item:
                raise HTTPException(status_code=404, detail="Исходный патч библиотеки удалён")
            w = store.set_working(item["raw"], source="library", source_library_id=item["id"], source_name=item["name"], dirty=False)
            err = _audition(item["raw"])
            if err:
                warning = err
        elif src == "temp":
            try:
                raw = device.read_temp()
            except DeviceError as exc:
                raise _device_error(exc)
            w = store.set_working(raw, source="temp", dirty=False)
        elif src in ("backup", "snapshot", "raw"):
            origin = store.get_setting("draft_origin")
            if not origin:
                raise HTTPException(409, "Исходная версия недоступна")
            w = store.update_working_raw(_parse_hex(origin), dirty=False)
            warning = _audition(w["raw"])
        else:
            raise HTTPException(status_code=400, detail="Неизвестный источник черновика")
        return {"working": _enrich_working(w), "warning": warning}


# --------------------------------------------------------------------------- #
# Device slots
# --------------------------------------------------------------------------- #
@app.get("/api/slots")
def api_slots() -> dict[str, Any]:
    rows = store.list_slots_full()
    return {"slots": [_slot_from_row(r) for r in rows], "total": len(rows)}


@app.post("/api/slots/scan")
def api_slots_scan(req: ScanReq | None = None) -> dict[str, Any]:
    banks = req.banks if req and req.banks else list(range(1, 13))
    for b in banks:
        if not (1 <= b <= 12):
            raise HTTPException(status_code=400, detail="Банк должен быть 1..12")
    with DEVICE_LOCK:
        out: list[dict[str, Any]] = []
        t0 = time.time()
        for bank in sorted(set(banks)):
            for patch in range(1, 11):
                try:
                    raw = device.read_slot(bank, patch, quiet=True)
                except DeviceError as exc:
                    if out:
                        _log("op", f"SCAN прерван на банке {bank:02d}: {exc}")
                    raise _device_error(exc)
                store.upsert_slot(bank, patch, raw)
        for bank in sorted(set(banks)):
            for patch in range(1, 11):
                row = store.get_slot(bank, patch)
                if row:
                    out.append(_slot_from_row(row))
        _log("op", f"SCAN банки {sorted(set(banks))} · {len(out)} слотов за {time.time() - t0:.1f} с")
        return {"slots": out, "total": store.slot_count(), "elapsed": round(time.time() - t0, 2)}


@app.get("/api/slots/export")
def api_slots_export(scope: str = "user", format: str = "syx") -> Response:
    rows = store.list_slots_full()
    if scope == "user":
        rows = [r for r in rows if r["bank"] <= 6]
    if not rows:
        raise HTTPException(status_code=404, detail="Кэш слотов пуст — сначала синхронизируйся с педалью")
    if format == "json":
        data = {
            "format": "me25-studio-slots",
            "version": 1,
            "exported_at": time.time(),
            "slots": [
                {"bank": r["bank"], "patch": r["patch"], "name": patch_name(r["raw"]), "raw_hex": r["raw"].hex()}
                for r in rows
            ],
        }
        return _download(json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8"), f"me25-{scope}-slots.json", "application/json")
    blob = _syx_bundle([(r["bank"], r["patch"], r["raw"]) for r in rows])
    return _download(blob, f"me25-{scope}-slots.syx", "application/octet-stream")


@app.get("/api/slots/{bank}/{patch}")
def api_slot_get(bank: int, patch: int) -> dict[str, Any]:
    _slot_address_or_400(bank, patch)
    row = store.get_slot(bank, patch)
    if not row:
        raise HTTPException(status_code=404, detail="Слот не найден в кэше")
    return {"slot": _slot_from_row(row)}


@app.get("/api/slots/{bank}/{patch}/syx")
def api_slot_syx(bank: int, patch: int) -> Response:
    _slot_address_or_400(bank, patch)
    row = store.get_slot(bank, patch)
    if not row:
        raise HTTPException(status_code=404, detail="Слот не найден в кэше — сначала прочитай его с педали")
    raw = row["raw"]
    safe = "".join(c if c.isalnum() or c in "-_" else "_" for c in patch_name(raw).strip())[:32] or f"patch-{bank}-{patch}"
    return _download(make_syx_file(raw, bank, patch), f"{bank:02d}-{patch:02d}_{safe}.syx")


@app.post("/api/slots/{bank}/{patch}/read")
def api_slot_read(bank: int, patch: int) -> dict[str, Any]:
    _slot_address_or_400(bank, patch)
    with DEVICE_LOCK:
        try:
            raw = device.read_slot(bank, patch)
        except DeviceError as exc:
            raise _device_error(exc)
        store.upsert_slot(bank, patch, raw)
        row = store.get_slot(bank, patch)
        return {"slot": _slot_from_row(row) if row else _slot_payload(bank, patch, raw)}


@app.post("/api/slots/{bank}/{patch}/favorite")
def api_slot_favorite(bank: int, patch: int, req: FavoriteReq) -> dict[str, Any]:
    _slot_address_or_400(bank, patch)
    if not store.set_slot_favorite(bank, patch, req.favorite):
        raise HTTPException(status_code=404, detail="Слот не найден в кэше — сначала прочитай его с педали")
    return {"ok": True, "bank": bank, "patch": patch, "favorite": req.favorite}


@app.post("/api/slots/{bank}/{patch}/backup")
def api_slot_backup(bank: int, patch: int) -> dict[str, Any]:
    _slot_address_or_400(bank, patch)
    with DEVICE_LOCK:
        try:
            raw = device.read_slot(bank, patch)
        except DeviceError as exc:
            raise _device_error(exc)
        store.upsert_slot(bank, patch, raw)
        b = store.add_slot_backup(bank, patch, raw, reason="ручной бэкап слота")
        _log("op", f"BACKUP {bank:02d}/{patch:02d} · {b['name']}")
        return {"backup": b}


@app.post("/api/slots/{bank}/{patch}/save")
def api_slot_save(bank: int, patch: int, req: ConfirmReq) -> dict[str, Any]:
    _slot_address_or_400(bank, patch)
    if bank > 6:
        raise HTTPException(status_code=400, detail="Sound Library (банки 7–12) только для чтения. Сохранять можно в USER-банки 1–6.")
    if not req.confirm:
        raise HTTPException(status_code=400, detail="Нужно подтверждение записи в память педали (confirm=true)")
    with DEVICE_LOCK:
        w = _require_working()
        raw = w["raw"]
        try:
            current = device.read_slot(bank, patch, quiet=True)
        except DeviceError as exc:
            raise _device_error(exc)
        store.upsert_slot(bank, patch, current)
        backup = store.add_slot_backup(bank, patch, current, reason=f"перед записью «{w['name']}»")
        try:
            device.write_slot(bank, patch, raw)
        except DeviceError as exc:
            raise _device_error(exc)
        # Verify by reading the slot back.
        try:
            check = device.read_slot(bank, patch, quiet=True)
        except DeviceError as exc:
            raise _device_error(DeviceError(f"Запись отправлена, но проверка чтением не удалась: {exc}"))
        if check != raw:
            raise HTTPException(
                status_code=502,
                detail=f"Проверка после записи не совпала: в слоте «{patch_name(check)}» вместо «{patch_name(raw)}». Бэкап #{backup['id']} сохранён.",
            )
        store.upsert_slot(bank, patch, raw)
        updated = store.set_working(raw, source="slot", source_bank=bank, source_patch=patch, dirty=False)
        _audition(raw)  # keep TEMP in sync; non-critical
        _log("op", f"SAVE USER {bank:02d}/{patch:02d} ← «{patch_name(raw)}» (бэкап #{backup['id']})")
        row = store.get_slot(bank, patch)
        return {"ok": True, "slot": _slot_from_row(row) if row else _slot_payload(bank, patch, raw), "backup": backup, "working": _enrich_working(updated)}


# --------------------------------------------------------------------------- #
# Slot backups
# --------------------------------------------------------------------------- #
@app.get("/api/backups")
def api_backups(limit: int = 80) -> dict[str, Any]:
    return {"backups": store.list_slot_backups(limit=limit)}


@app.get("/api/backups/{backup_id}")
def api_backup_get(backup_id: int) -> dict[str, Any]:
    b = store.get_slot_backup(backup_id)
    if not b:
        raise HTTPException(status_code=404, detail="Бэкап не найден")
    raw = b["raw"]
    b["raw_hex"] = raw.hex()
    b.pop("raw", None)
    b["decoded"] = decode_patch(raw)
    return {"backup": b}


@app.get("/api/backups/{backup_id}/syx")
def api_backup_syx(backup_id: int) -> Response:
    b = store.get_slot_backup(backup_id)
    if not b:
        raise HTTPException(status_code=404, detail="Бэкап не найден")
    raw = b["raw"]
    safe = "".join(c if c.isalnum() or c in "-_" else "_" for c in (b["name"] or "backup").strip())[:32] or "backup"
    return _download(make_syx_file(raw, int(b["bank"]), int(b["patch"])), f"backup-{backup_id:04d}_{safe}.syx")


@app.post("/api/backups/{backup_id}/load")
def api_backup_load(backup_id: int, req: LibraryLoadReq) -> dict[str, Any]:
    b = store.get_slot_backup(backup_id)
    if not b:
        raise HTTPException(status_code=404, detail="Бэкап не найден")
    with DEVICE_LOCK:
        w = store.set_working(b["raw"], source="backup", source_name=f"бэкап #{b['id']} · {b['name']}", dirty=False)
        warning = _audition(b["raw"]) if req.audition else None
        return {"working": _enrich_working(w), "warning": warning}


@app.post("/api/backups/{backup_id}/restore")
def api_backup_restore(backup_id: int, req: ConfirmReq) -> dict[str, Any]:
    b = store.get_slot_backup(backup_id)
    if not b:
        raise HTTPException(status_code=404, detail="Бэкап не найден")
    bank, patch = int(b["bank"]), int(b["patch"])
    if not (1 <= bank <= 6):
        raise HTTPException(status_code=400, detail="Восстанавливать можно только в USER-банки 1–6")
    if not req.confirm:
        raise HTTPException(status_code=400, detail="Нужно подтверждение восстановления (confirm=true)")
    with DEVICE_LOCK:
        try:
            current = device.read_slot(bank, patch, quiet=True)
        except DeviceError as exc:
            raise _device_error(exc)
        store.upsert_slot(bank, patch, current)
        safety = store.add_slot_backup(bank, patch, current, reason=f"перед восстановлением бэкапа #{b['id']}")
        raw = b["raw"]
        try:
            device.write_slot(bank, patch, raw)
            check = device.read_slot(bank, patch, quiet=True)
        except DeviceError as exc:
            raise _device_error(exc)
        if check != raw:
            raise HTTPException(status_code=502, detail=f"Проверка после восстановления не совпала. Страховочный бэкап #{safety['id']} сохранён.")
        store.upsert_slot(bank, patch, raw)
        _audition(raw)
        _log("op", f"RESTORE USER {bank:02d}/{patch:02d} ← бэкап #{b['id']} «{b['name']}» (страховка #{safety['id']})")
        row = store.get_slot(bank, patch)
        return {"ok": True, "slot": _slot_from_row(row) if row else _slot_payload(bank, patch, raw), "safety_backup": safety}


# --------------------------------------------------------------------------- #
# Snapshots
# --------------------------------------------------------------------------- #
@app.get("/api/snapshots")
def api_snapshots(limit: int = 30) -> dict[str, Any]:
    return {"snapshots": store.list_snapshots(limit=limit)}


def _take_snapshot(label: str, note: str = "") -> dict[str, Any]:
    slots: dict[str, str] = {}
    t0 = time.time()
    for bank in range(1, 7):
        for patch in range(1, 11):
            raw = device.read_slot(bank, patch, quiet=True)
            slots[f"{bank}:{patch}"] = raw.hex()
    label = label.strip() or time.strftime("Снимок %d.%m.%Y %H:%M")
    meta = store.add_snapshot(label, note, slots)
    try:
        blob = _syx_bundle([(int(k.split(":")[0]), int(k.split(":")[1]), bytes.fromhex(v)) for k, v in slots.items()])
        path = os.path.join(store.SNAPSHOT_DIR, f"snapshot_{meta['id']:04d}_{int(meta['created_at'])}.syx")
        with open(path, "wb") as fh:
            fh.write(blob)
        store.set_snapshot_path(meta["id"], path)
        meta["path"] = path
    except (OSError, ValueError):
        # The snapshot itself is already safely in SQLite; only the .syx mirror failed.
        pass
    _log("op", f"SNAPSHOT #{meta['id']} «{meta['label']}» · {len(slots)} слотов за {time.time() - t0:.1f} с")
    return meta


@app.post("/api/snapshots")
def api_snapshot_create(req: SnapshotReq) -> dict[str, Any]:
    with DEVICE_LOCK:
        try:
            meta = _take_snapshot(req.label, req.note)
        except DeviceError as exc:
            raise _device_error(exc)
        return {"snapshot": meta}


@app.get("/api/snapshots/{snap_id}")
def api_snapshot_get(snap_id: int) -> dict[str, Any]:
    snap = store.get_snapshot(snap_id)
    if not snap:
        raise HTTPException(status_code=404, detail="Снимок не найден")
    slots = []
    for key, hex_raw in snap["slots"].items():
        bank, patch = (int(x) for x in key.split(":"))
        raw = bytes.fromhex(hex_raw)
        slots.append({"bank": bank, "patch": patch, "raw": hex_raw, "decoded": decode_patch(raw)})
    slots.sort(key=lambda s: (s["bank"], s["patch"]))
    return {
        "snapshot": {"id": snap["id"], "label": snap["label"], "note": snap["note"], "count": snap["count"], "path": snap["path"], "created_at": snap["created_at"], "slots": slots}
    }


@app.post("/api/snapshots/{snap_id}/restore")
def api_snapshot_restore(snap_id: int, req: ConfirmReq) -> dict[str, Any]:
    snap = store.get_snapshot(snap_id)
    if not snap:
        raise HTTPException(status_code=404, detail="Снимок не найден")
    if not req.confirm:
        raise HTTPException(status_code=400, detail="Нужно подтверждение восстановления (confirm=true)")
    with DEVICE_LOCK:
        # Safety net: snapshot the current user memory before overwriting anything.
        try:
            safety = _take_snapshot(f"Авто-бэкап перед восстановлением #{snap['id']}", "создан автоматически перед restore")
        except DeviceError as exc:
            raise _device_error(exc)
        restored = 0
        errors: list[str] = []
        for bank in range(1, 7):
            for patch in range(1, 11):
                hex_raw = snap["slots"].get(f"{bank}:{patch}")
                if not hex_raw:
                    continue
                raw = bytes.fromhex(hex_raw)
                try:
                    device.write_slot(bank, patch, raw)
                    check = device.read_slot(bank, patch, quiet=True)
                except DeviceError as exc:
                    errors.append(f"{bank:02d}/{patch:02d}: {exc}")
                    break
                if check != raw:
                    errors.append(f"{bank:02d}/{patch:02d}: проверка не совпала")
                    break
                store.upsert_slot(bank, patch, raw)
                restored += 1
            if errors:
                break
        _log("op", f"RESTORE SNAPSHOT #{snap['id']} · восстановлено {restored} слотов, ошибок {len(errors)} (страховочный снимок #{safety['id']})")
        if errors and restored == 0:
            raise HTTPException(status_code=502, detail=f"Ни один слот не восстановлен: {errors[:3]}")
        result: dict[str, Any] = {"ok": not errors, "restored": restored, "errors": errors, "safety_snapshot": safety}
        if errors:
            result["warning"] = "Часть слотов не восстановлена — подробности в errors"
        return result


@app.delete("/api/snapshots/{snap_id}")
def api_snapshot_delete(snap_id: int) -> dict[str, Any]:
    snap = store.get_snapshot(snap_id)
    if not snap:
        raise HTTPException(status_code=404, detail="Снимок не найден")
    path = snap.get("path") or ""
    store.delete_snapshot(snap_id)
    if path:
        try:
            os.remove(path)
        except OSError:
            pass
    return {"ok": True}


@app.get("/api/snapshots/{snap_id}/export")
def api_snapshot_export(snap_id: int, format: str = "syx") -> Response:
    snap = store.get_snapshot(snap_id)
    if not snap:
        raise HTTPException(status_code=404, detail="Снимок не найден")
    entries = []
    for key, hex_raw in snap["slots"].items():
        bank, patch = (int(x) for x in key.split(":"))
        entries.append((bank, patch, bytes.fromhex(hex_raw)))
    entries.sort(key=lambda e: (e[0], e[1]))
    base = f"me25-snapshot-{snap_id}"
    if format == "json":
        data = {
            "format": "me25-studio-snapshot",
            "version": 1,
            "label": snap["label"],
            "note": snap["note"],
            "created_at": snap["created_at"],
            "slots": [{"bank": b, "patch": p, "name": patch_name(raw), "raw_hex": raw.hex()} for b, p, raw in entries],
        }
        return _download(json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8"), f"{base}.json", "application/json")
    return _download(_syx_bundle(entries), f"{base}.syx", "application/octet-stream")


# --------------------------------------------------------------------------- #
# Library
# --------------------------------------------------------------------------- #
@app.get("/api/library")
def api_library() -> dict[str, Any]:
    items = store.list_library()
    return {"items": [_library_item_out(i) for i in items], "total": len(items)}


@app.post("/api/library")
def api_library_add(req: LibraryAddReq) -> dict[str, Any]:
    if req.use_working and not req.raw:
        w = _require_working()
        raw = w["raw"]
    elif req.raw:
        raw = _parse_hex(req.raw)
    else:
        w = _require_working()
        raw = w["raw"]
    name = (req.name or "").strip() or patch_name(raw).strip() or "Untitled"
    tags = [t.strip() for t in req.tags if t and t.strip()]
    item = store.add_library(name, raw, author=req.author.strip(), tags=tags, notes=req.notes, favorite=req.favorite)
    _log("op", f"LIBRARY + «{item['name']}» (#{item['id']})")
    return {"item": _library_item_out(item)}


@app.patch("/api/library/{item_id}")
def api_library_patch(item_id: int, req: LibraryPatchReq) -> dict[str, Any]:
    item = store.get_library(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Патч библиотеки не найден")
    fields: dict[str, Any] = {}
    if req.name is not None and req.name.strip():
        fields["name"] = req.name.strip()[:60]
        raw = bytearray(item["raw"])
        set_patch_name(raw, req.name.strip())
        fields["raw"] = bytes(raw)
    if req.author is not None:
        fields["author"] = req.author.strip()
    if req.tags is not None:
        fields["tags"] = [t.strip() for t in req.tags if t and t.strip()]
    if req.notes is not None:
        fields["notes"] = req.notes
    if req.favorite is not None:
        fields["favorite"] = req.favorite
    updated = store.update_library(item_id, **fields)
    if not updated:
        raise HTTPException(status_code=404, detail="Патч библиотеки не найден")
    return {"item": _library_item_out(updated)}


@app.delete("/api/library/{item_id}")
def api_library_delete(item_id: int) -> dict[str, Any]:
    if not store.delete_library(item_id):
        raise HTTPException(status_code=404, detail="Патч библиотеки не найден")
    return {"ok": True}


@app.post("/api/library/{item_id}/load")
def api_library_load(item_id: int, req: LibraryLoadReq) -> dict[str, Any]:
    item = store.get_library(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Патч библиотеки не найден")
    with DEVICE_LOCK:
        w = store.set_working(item["raw"], source="library", source_library_id=item["id"], source_name=item["name"], dirty=False)
        warning = _audition(item["raw"]) if req.audition else None
        return {"working": _enrich_working(w), "warning": warning}


@app.get("/api/library/{item_id}/syx")
def api_library_export_one(item_id: int) -> Response:
    item = store.get_library(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Патч библиотеки не найден")
    safe = "".join(c if c.isalnum() or c in "-_" else "_" for c in item["name"])[:40] or f"patch-{item_id}"
    return _download(_rgb_syx(item["raw"]), f"{safe}.syx")


@app.get("/api/library/export")
def api_library_export(format: str = "json") -> Response:
    items = store.list_library()
    if format == "syx":
        if not items:
            raise HTTPException(status_code=404, detail="Библиотека пуста")
        blob = b"".join(_rgb_syx(i["raw"]) for i in items)
        return _download(blob, "me25-library.syx")
    data = {
        "format": "me25-studio-library",
        "version": 1,
        "exported_at": time.time(),
        "items": [
            {"name": i["name"], "author": i["author"], "tags": i["tags"], "notes": i["notes"], "favorite": i["favorite"], "raw_hex": i["raw"].hex()}
            for i in items
        ],
    }
    return _download(json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8"), "me25-library.json", "application/json")


@app.post("/api/library/import")
def api_library_import(req: ImportReq) -> dict[str, Any]:
    try:
        blob = base64.b64decode(req.content_base64, validate=False)
    except (binascii.Error, ValueError) as exc:
        raise HTTPException(status_code=400, detail="Некорректный base64") from exc
    if not blob:
        raise HTTPException(status_code=400, detail="Пустой файл")
    filename = req.filename or "import"
    ext = os.path.splitext(filename)[1].lower()
    added: list[dict[str, Any]] = []
    fmt = ""

    def _add(raw: bytes, name: str | None = None, author: str = "import", notes: str = "", tags: list[str] | None = None) -> None:
        nm = (name or "").strip() or patch_name(raw).strip() or "Imported"
        item = store.add_library(nm, raw, author=author, tags=tags or [], notes=notes)
        added.append({"id": item["id"], "name": item["name"]})

    if blob.startswith(b"ME2LibrarianFile") or ext == ".m2l":
        fmt = "m2l"
        raw_list = _parse_m2l(blob)
        if not raw_list:
            raise HTTPException(status_code=400, detail="Не удалось разобрать .m2l файл")
        for raw in raw_list:
            _add(raw, author="ME-25-Edit .m2l", notes=f"Импорт из {filename}; в .m2l нет состояния COMP/FX (выключен)")
    elif ext == ".json" or blob.lstrip().startswith((b"{", b"[")):
        fmt = "json"
        try:
            data = json.loads(blob.decode("utf-8"))
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Некорректный JSON") from exc
        entries: list[Any]
        if isinstance(data, dict) and isinstance(data.get("items"), list):
            entries = data["items"]
        elif isinstance(data, dict) and isinstance(data.get("slots"), list):
            entries = data["slots"]
            # Snapshot export → library items.
            for e in entries:
                if isinstance(e, dict) and e.get("raw_hex"):
                    raw = _parse_hex(e["raw_hex"])
                    _add(raw, e.get("name"), author="snapshot import", notes=f"Импорт из {filename}")
            return {"format": fmt, "added": added, "count": len(added)}
        elif isinstance(data, list):
            entries = data
        else:
            raise HTTPException(status_code=400, detail="В JSON нет списка items/slots")
        for e in entries:
            if not isinstance(e, dict):
                continue
            hex_raw = e.get("raw_hex") or e.get("raw")
            if not hex_raw:
                continue
            try:
                raw = validate_patch(bytes.fromhex(str(hex_raw).strip()))
            except Exception:
                continue
            tags = e.get("tags") if isinstance(e.get("tags"), list) else []
            _add(raw, e.get("name"), author=str(e.get("author") or "import"), notes=str(e.get("notes") or ""), tags=[str(t) for t in tags])
    else:
        # Plain SysEx (optionally several messages).
        fmt = "syx"
        parsed = parse_syx_file(blob)
        if not parsed:
            raise HTTPException(status_code=400, detail="В файле не найдено валидных SysEx-патчей ME-25 (141 байт, F0 41 10 00 00 45 12 …)")
        for _addr, raw in parsed:
            _add(raw, author="SysEx import", notes=f"Импорт из {filename}")
    if not added:
        raise HTTPException(status_code=400, detail="Не найдено ни одного патча для импорта")
    _log("op", f"IMPORT {filename} ({fmt}) · добавлено {len(added)}")
    return {"format": fmt, "added": added, "count": len(added)}


# --------------------------------------------------------------------------- #
# Logs
# --------------------------------------------------------------------------- #
@app.get("/api/logs")
def api_logs(after: int = 0, limit: int = 80) -> dict[str, Any]:
    logs = store.list_logs(after=after, limit=limit)
    return {"logs": logs, "last_id": logs[-1]["id"] if logs else (after or store.last_log_id())}


# --------------------------------------------------------------------------- #
# Static frontend
# --------------------------------------------------------------------------- #
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
def index() -> FileResponse:
    return FileResponse(os.path.join(STATIC_DIR, "index.html"), headers={"Cache-Control": "no-store"})


@app.get("/favicon.ico")
def favicon() -> Response:
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<rect width="64" height="64" rx="14" fill="#15171a"/>'
        '<rect x="12" y="14" width="40" height="36" rx="8" fill="#ff7a45"/>'
        '<circle cx="24" cy="26" r="5" fill="#15171a"/><circle cx="40" cy="26" r="5" fill="#15171a"/>'
        '<circle cx="24" cy="40" r="5" fill="#15171a"/><circle cx="40" cy="40" r="5" fill="#15171a"/>'
        "</svg>"
    ).encode("utf-8")
    return Response(content=svg, media_type="image/svg+xml", headers={"Cache-Control": "max-age=86400"})
