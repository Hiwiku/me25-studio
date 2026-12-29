"""ALSA raw-MIDI transport for the BOSS ME-25.

The ME-25 exposes a USB Audio Class MIDI interface.  On Linux it shows up as
/dev/snd/midiC<N>D0 and speaks the same SysEx protocol that ME-25-Edit uses
(see app.protocol).  Talking to the rawmidi node directly keeps the backend
free of external MIDI libraries.
"""
from __future__ import annotations

import errno
import glob
import os
import re
import select
import threading
import time
from typing import Any, Callable

from .protocol import (
    IDENTITY_REQUEST,
    PATCH_SIZE,
    TEMP_ADDR,
    build_read,
    build_write,
    parse_patch_reply,
    slot_address,
)

LogFn = Callable[[str, str, str], None]  # (direction, summary, hex_preview)


class DeviceError(RuntimeError):
    pass


def find_midi_port() -> tuple[str | None, int | None, str]:
    """Return (device_path, card_index, human_detail) for the ME-25."""
    env = os.environ.get("ME25_MIDI_DEV")
    if env:
        return (env if os.path.exists(env) else None, None, f"ME25_MIDI_DEV={env}")

    card_idx: int | None = None
    card_desc = ""
    try:
        with open("/proc/asound/cards", "r", encoding="utf-8", errors="replace") as fh:
            text = fh.read()
    except OSError:
        text = ""

    # 4 [ME25           ]: USB-Audio - ME-25
    for m in re.finditer(r"^\s*(\d+)\s+\[([^\]]+)\]:\s*(.*)$", text, re.MULTILINE):
        idx, ident, desc = int(m.group(1)), m.group(2), m.group(3)
        if "ME25" in ident.upper() or "ME-25" in desc.upper():
            card_idx = idx
            card_desc = desc.strip()
            break

    candidates: list[str] = []
    if card_idx is not None:
        candidates = sorted(glob.glob(f"/dev/snd/midiC{card_idx}D*"))
    if not candidates:
        detail = "ME-25 not found in /proc/asound/cards"
        return (None, card_idx, detail)
    path = candidates[0]
    detail = f"card {card_idx} ({card_desc}) → {path}" if card_idx is not None else path
    return (path, card_idx, detail)


class ME25Device:
    def __init__(self, log_fn: LogFn | None = None):
        self._lock = threading.RLock()
        self._fd: int | None = None
        self._port: str | None = None
        self._log = log_fn or (lambda *_: None)
        self._status_cache: dict[str, Any] | None = None
        self._status_cache_time = 0.0
        self.last_error: str | None = None
        self.last_seen: float | None = None

    # ------------------------------------------------------------------ #
    # Low-level transport
    # ------------------------------------------------------------------ #
    def _ensure_open_locked(self) -> int:
        if self._fd is not None:
            return self._fd
        port, _, detail = find_midi_port()
        if not port:
            raise DeviceError(f"ME-25 MIDI port not found ({detail}). Проверь USB-кабель и что педаль включена.")
        try:
            fd = os.open(port, os.O_RDWR | os.O_NONBLOCK)
        except OSError as exc:
            if exc.errno == errno.EACCES:
                raise DeviceError(f"Нет доступа к {port}: {exc.strerror}. Проверь права ACL на устройство.") from exc
            if exc.errno == errno.EBUSY:
                raise DeviceError(f"{port} занят другим приложением (закрой ME-25-Edit).") from exc
            raise DeviceError(f"Не удалось открыть {port}: {exc.strerror}") from exc
        self._fd = fd
        self._port = port
        return fd

    def _close_locked(self) -> None:
        if self._fd is not None:
            try:
                os.close(self._fd)
            except OSError:
                pass
        self._fd = None

    def _drain_locked(self, settle: float = 0.015) -> None:
        assert self._fd is not None
        deadline = time.monotonic() + settle
        while True:
            remain = deadline - time.monotonic()
            if remain <= 0:
                break
            try:
                ready, _, _ = select.select([self._fd], [], [], remain)
            except (OSError, ValueError):
                break
            if not ready:
                break
            try:
                chunk = os.read(self._fd, 4096)
            except BlockingIOError:
                break
            except OSError:
                break
            if not chunk:
                break

    def _read_frame_locked(self, timeout: float) -> bytes | None:
        assert self._fd is not None
        deadline = time.monotonic() + timeout
        buf = bytearray()
        while time.monotonic() < deadline:
            remain = max(0.0, deadline - time.monotonic())
            try:
                ready, _, _ = select.select([self._fd], [], [], min(0.05, remain))
            except (OSError, ValueError) as exc:
                raise DeviceError(f"Ошибка select на MIDI-порте: {exc}") from exc
            if not ready:
                continue
            try:
                chunk = os.read(self._fd, 4096)
            except BlockingIOError:
                continue
            except OSError as exc:
                raise DeviceError(f"Ошибка чтения MIDI: {exc.strerror}") from exc
            if not chunk:
                continue
            buf.extend(chunk)
            # Extract a complete SysEx frame F0 ... F7.
            while True:
                start = buf.find(0xF0)
                if start < 0:
                    buf.clear()
                    break
                if start > 0:
                    del buf[:start]
                # Another F0 before F7 means the previous frame was truncated.
                try:
                    second_f0 = buf.index(0xF0, 1)
                except ValueError:
                    second_f0 = -1
                try:
                    end = buf.index(0xF7, 1)
                except ValueError:
                    end = -1
                if end >= 0 and (second_f0 < 0 or end < second_f0):
                    return bytes(buf[: end + 1])
                if second_f0 >= 0:
                    del buf[:second_f0]
                    continue
                break
        return None

    def _transact(self, message: bytes, expect_reply: bool, timeout: float = 1.2, retries: int = 3) -> bytes | None:
        with self._lock:
            last_exc: Exception | None = None
            for attempt in range(retries):
                try:
                    fd = self._ensure_open_locked()
                    self._drain_locked()
                    try:
                        if os.write(fd, message) != len(message):
                            raise DeviceError("Неполная запись MIDI")
                    except OSError as exc:
                        raise DeviceError(f"Ошибка записи MIDI: {exc.strerror}") from exc
                    if not expect_reply:
                        time.sleep(0.035)
                        return None
                    frame = self._read_frame_locked(timeout)
                    if frame is not None:
                        self.last_error = None
                        return frame
                    last_exc = DeviceError("Таймаут ответа ME-25 (нет SysEx-ответа)")
                except DeviceError as exc:
                    last_exc = exc
                    self.last_error = str(exc)
                    if "занят" in str(exc) or "Нет доступа" in str(exc) or "not found" in str(exc):
                        break
                    # Broken port / USB hiccup: reopen on the next attempt.
                    self._close_locked()
                    time.sleep(0.12)
            self._close_locked()
            if last_exc:
                raise last_exc
            raise DeviceError("ME-25 не ответил")

    # ------------------------------------------------------------------ #
    # Public protocol
    # ------------------------------------------------------------------ #
    def ping(self) -> dict[str, Any]:
        frame = self._transact(IDENTITY_REQUEST, expect_reply=True, timeout=0.7, retries=2)
        self.last_seen = time.time()
        identity_hex = frame.hex(" ").upper() if frame else ""
        ok = bool(frame and frame.startswith(bytes.fromhex("F0 7E 10 06 02 41 45 02 00 00")))
        if not ok:
            raise DeviceError("Устройство ответило не как ME-25")
        return {"identity": identity_hex, "port": self._port or find_midi_port()[0] or ""}

    def status(self, force: bool = False, ttl: float = 2.0) -> dict[str, Any]:
        now = time.monotonic()
        with self._lock:
            if not force and self._status_cache is not None and (now - self._status_cache_time) < ttl:
                return dict(self._status_cache)
        port, card, detail = find_midi_port()
        info: dict[str, Any] = {
            "connected": False,
            "port": port or "",
            "card": card,
            "detail": detail,
            "identity": "",
            "last_error": None,
            "last_seen": self.last_seen,
        }
        if not port:
            info["last_error"] = "ME-25 не найден"
            self.last_error = info["last_error"]
        else:
            try:
                res = self.ping()
                info.update({"connected": True, "port": res["port"], "identity": res["identity"], "last_error": None})
            except DeviceError as exc:
                info["last_error"] = str(exc)
                self.last_error = str(exc)
        info["last_seen"] = self.last_seen
        with self._lock:
            self._status_cache = info
            self._status_cache_time = time.monotonic()
        return dict(info)

    def invalidate_status(self) -> None:
        with self._lock:
            self._status_cache = None

    def read_patch(self, addr: tuple[int, int, int, int], quiet: bool = False) -> bytes:
        with self._lock:
            request = build_read(addr)
            last_err: Exception | None = None
            for _ in range(2):
                try:
                    frame = self._transact(request, expect_reply=True, timeout=1.2, retries=2)
                except DeviceError as exc:
                    last_err = exc
                    break
                data = parse_patch_reply(frame) if frame else None
                if data is not None and frame[7:11] == bytes(addr) and max(data) < 128:
                    self.last_seen = time.time()
                    if not quiet:
                        from .protocol import patch_name

                        self._log("rx", f"READ {self._addr_label(addr)} · {patch_name(data).strip() or '(no name)'}", frame[:24].hex(" "))
                    return data
                last_err = DeviceError("Некорректный SysEx-ответ на чтение патча")
            raise DeviceError(str(last_err) if last_err else "ME-25 не ответил на чтение")

    def write_patch(self, addr: tuple[int, int, int, int], data: bytes) -> None:
        if len(data) != PATCH_SIZE:
            raise DeviceError("Патч должен быть 128 байт")
        message = build_write(addr, data)
        with self._lock:
            self._transact(message, expect_reply=False, retries=2)
            self.last_seen = time.time()
            self._log("tx", f"WRITE {self._addr_label(addr)} · {len(data)} B", message[:24].hex(" "))

    @staticmethod
    def _addr_label(addr: tuple[int, int, int, int]) -> str:
        a0, a1, a2, a3 = addr
        if (a0, a1, a2, a3) == TEMP_ADDR:
            return "TEMP 7F 7F 00 00"
        if a0 == 0x7F and a1 == 0 and a2 < 60:
            return f"USER {a2 // 10 + 1:02d}/{a2 % 10 + 1:02d}"
        if a0 == 0x7F and 1 <= a1 <= 6 and a2 < 10:
            return f"LIB  {a1 + 6:02d}/{a2 + 1:02d}"
        return " ".join(f"{b:02X}" for b in addr)

    def read_temp(self, quiet: bool = False) -> bytes:
        return self.read_patch(TEMP_ADDR, quiet=quiet)

    def write_temp(self, data: bytes) -> None:
        self.write_patch(TEMP_ADDR, data)

    def read_slot(self, bank: int, patch: int, quiet: bool = False) -> bytes:
        return self.read_patch(slot_address(bank, patch), quiet=quiet)

    def write_slot(self, bank: int, patch: int, data: bytes) -> None:
        self.write_patch(slot_address(bank, patch), data)

    def reset(self) -> None:
        """Close and invalidate cached status; useful after USB re-plug."""
        with self._lock:
            self._close_locked()
            self._status_cache = None
            self.last_error = None
