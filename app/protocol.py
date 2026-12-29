"""BOSS ME-25 SysEx protocol, patch model and parameter schema.

The wire protocol follows the ME-25 MIDI implementation used by ME-25-Edit:
  * 141-byte patch payloads: F0 41 10 00 00 45 12 <addr4> <128 data bytes> <cs> F7
  * read request:  F0 41 10 00 00 45 11 <addr4> 00 00 00 7F <cs> F7
  * Roland checksum: (128 - (sum & 0x7F)) & 0x7F
  * 128 data bytes = 64 little-endian 16-bit words, value parameters live on
    the odd addresses (0x01, 0x03, ...), name chars on 0x61, 0x63, ... 0x7F.
"""
from __future__ import annotations

from typing import Any

PATCH_SIZE = 128
SYSEX_HEADER = bytes([0xF0, 0x41, 0x10, 0x00, 0x00, 0x45])
IDENTITY_REQUEST = bytes([0xF0, 0x7E, 0x10, 0x06, 0x01, 0xF7])

NAME_ADDR = 0x61
NAME_LEN = 16


# --------------------------------------------------------------------------- #
# SysEx framing
# --------------------------------------------------------------------------- #
def roland_checksum(payload: bytes) -> int:
    total = sum(payload) & 0x7F
    return 0 if total == 0 else (128 - total) & 0x7F


def verify_checksum(message: bytes) -> bool:
    if len(message) < 12 or message[0] != 0xF0 or message[-1] != 0xF7:
        return False
    return roland_checksum(message[7:-2]) == message[-2]


def build_read(addr: tuple[int, int, int, int]) -> bytes:
    body = SYSEX_HEADER + bytes([0x11, *addr, 0x00, 0x00, 0x00, 0x7F])
    return body + bytes([roland_checksum(body[7:]), 0xF7])


def build_write(addr: tuple[int, int, int, int], data: bytes) -> bytes:
    if len(data) != PATCH_SIZE:
        raise ValueError(f"patch must be {PATCH_SIZE} bytes, got {len(data)}")
    if any(b > 0x7F for b in data):
        raise ValueError("patch data must be 7-bit (0..127)")
    body = SYSEX_HEADER + bytes([0x12, *addr]) + bytes(data)
    return body + bytes([roland_checksum(body[7:]), 0xF7])


def build_patch_sysex(addr: tuple[int, int, int, int], data: bytes) -> bytes:
    """141-byte stand-alone SysEx file for a patch."""
    return build_write(addr, data)


def parse_patch_reply(message: bytes) -> bytes | None:
    """Extract the 128-byte patch data from a 141-byte SysEx reply."""
    if len(message) != 141 or message[0] != 0xF0 or message[-1] != 0xF7:
        return None
    if message[1:7] != bytes([0x41, 0x10, 0x00, 0x00, 0x45, 0x12]):
        return None
    if not verify_checksum(message):
        return None
    return bytes(message[11:139])


# --------------------------------------------------------------------------- #
# Addresses
# --------------------------------------------------------------------------- #
TEMP_ADDR = (0x7F, 0x7F, 0x00, 0x00)


def slot_address(bank: int, patch: int) -> tuple[int, int, int, int]:
    """Address of a stored patch.

    bank 1..6  : User memory, linear offset 0..59
    bank 7..12 : Sound Library (writable on ME-25), 1 offset byte per bank
    """
    if not (1 <= patch <= 10):
        raise ValueError("patch must be 1..10")
    if 1 <= bank <= 6:
        return (0x7F, 0x00, (bank - 1) * 10 + (patch - 1), 0x00)
    if 7 <= bank <= 12:
        return (0x7F, bank - 6, patch - 1, 0x00)
    raise ValueError("bank must be 1..12")


def address_to_slot(addr: tuple[int, int, int, int]) -> tuple[int, int] | None:
    a0, a1, a2, a3 = addr
    if a0 != 0x7F or a3 != 0:
        return None
    if a1 == 0x7F:
        return None  # temp buffer
    if a1 == 0x00 and a2 < 60:
        return (a2 // 10 + 1, a2 % 10 + 1)
    if 1 <= a1 <= 6 and a2 < 10:
        return (a1 + 6, a2 + 1)
    return None


BANKS = [
    {"id": 1, "name": "USER 01", "short": "U1", "kind": "user"},
    {"id": 2, "name": "USER 02", "short": "U2", "kind": "user"},
    {"id": 3, "name": "USER 03", "short": "U3", "kind": "user"},
    {"id": 4, "name": "USER 04", "short": "U4", "kind": "user"},
    {"id": 5, "name": "USER 05", "short": "U5", "kind": "user"},
    {"id": 6, "name": "USER 06", "short": "U6", "kind": "user"},
    {"id": 7, "name": "CLEAN", "short": "C", "kind": "library"},
    {"id": 8, "name": "DRIVE", "short": "D", "kind": "library"},
    {"id": 9, "name": "LEAD", "short": "L", "kind": "library"},
    {"id": 10, "name": "CRUNCH", "short": "CR", "kind": "library"},
    {"id": 11, "name": "METAL", "short": "M", "kind": "library"},
    {"id": 12, "name": "SFX", "short": "FX", "kind": "library"},
]

CATEGORY_NAMES = {
    0: "Clean",
    1: "Crunch",
    2: "Drive",
    3: "Metal",
    4: "Lead",
    5: "SFX",
}


# --------------------------------------------------------------------------- #
# Patch helpers
# --------------------------------------------------------------------------- #
def patch_name(data: bytes | bytearray) -> str:
    chars = [chr(data[NAME_ADDR + 2 * i]) for i in range(NAME_LEN) if NAME_ADDR + 2 * i < len(data)]
    return "".join(chars).rstrip()


def set_patch_name(data: bytearray, name: str) -> None:
    clean = "".join(c for c in name if 0x20 <= ord(c) <= 0x7E)[:NAME_LEN].ljust(NAME_LEN)
    for i, ch in enumerate(clean):
        data[NAME_ADDR + 2 * i] = ord(ch)
        if NAME_ADDR + 2 * i + 1 < len(data):
            data[NAME_ADDR + 2 * i + 1] = 0


def validate_patch(data: bytes | bytearray) -> bytes:
    if not isinstance(data, (bytes, bytearray)):
        raise ValueError("patch data must be bytes")
    if len(data) != PATCH_SIZE:
        raise ValueError(f"patch must be exactly {PATCH_SIZE} bytes")
    if any(b < 0 or b > 0x7F for b in data):
        raise ValueError("patch bytes must be 0..127")
    return bytes(data)


def slot_category(data: bytes | bytearray) -> str:
    return CATEGORY_NAMES.get(data[0x59], "Unknown")


# --------------------------------------------------------------------------- #
# Parameter schema
# --------------------------------------------------------------------------- #
def _field(addr: int, label: str, min_: int = 0, max_: int = 99, **extra: Any) -> dict[str, Any]:
    d = {"addr": addr, "label": label, "min": min_, "max": max_}
    d.update(extra)
    return d


def _type(name: str, fields: list[dict[str, Any]], note: str | None = None, **extra: Any) -> dict[str, Any]:
    d: dict[str, Any] = {"name": name, "fields": fields}
    if note:
        d["note"] = note
    d.update(extra)
    return d


# Harmonist display tables from ME-25-Edit midi.xml (indices 0..99).
def _harmonist_labels() -> tuple[list[str], list[str]]:
    keys = []
    for i in range(100):
        if i <= 4:
            keys.append("C")
        elif i <= 13:
            keys.append("C#")
        elif i <= 22:
            keys.append("D")
        elif i <= 31:
            keys.append("D#")
        elif i <= 40:
            keys.append("E")
        elif i <= 49:
            keys.append("F")
        elif i <= 58:
            keys.append("F#")
        elif i <= 67:
            keys.append("G")
        elif i <= 76:
            keys.append("G#")
        elif i <= 85:
            keys.append("A")
        elif i <= 94:
            keys.append("A#")
        else:
            keys.append("B")
    harm = []
    for i in range(100):
        if i <= 4:
            harm.append("-8")
        elif i <= 14:
            harm.append("-6")
        elif i <= 24:
            harm.append("-5")
        elif i <= 34:
            harm.append("-4")
        elif i <= 44:
            harm.append("-3")
        elif i <= 54:
            harm.append("0")
        elif i <= 64:
            harm.append("+3")
        elif i <= 74:
            harm.append("+4")
        elif i <= 84:
            harm.append("+5")
        elif i <= 94:
            harm.append("+6")
        else:
            harm.append("+8")
    return keys, harm


_HARM_KEY_LABELS, _HARM_VAL_LABELS = _harmonist_labels()


EFFECTS: list[dict[str, Any]] = [
    {
        "id": "pedal",
        "num": "P",
        "title": "PEDAL FX",
        "subtitle": "Expression pedal effect",
        "accent": "#5ec8c8",
        "on_addr": 0x41,
        "type_addr": 0x43,
        "type_label": "Mode",
        "types": [
            _type(
                "Wah",
                [
                    _field(0x45, "Pedal Min", 0, 127),
                    _field(0x47, "Pedal Max", 0, 127),
                    _field(0x49, "Level", 0, 127),
                ],
                note="Rocker pedal sweeps a classic wah. Min/Max tame the sweep range.",
            ),
            _type(
                "+1 Octave",
                [
                    _field(0x45, "Pedal Min", 0, 127),
                    _field(0x47, "Pedal Max", 0, 127),
                    _field(0x49, "Level", 0, 127),
                ],
                note="Pitch bends up to one octave as you push the pedal forward. Single notes work best.",
            ),
            _type(
                "-1 Octave",
                [
                    _field(0x45, "Pedal Min", 0, 127),
                    _field(0x47, "Pedal Max", 0, 127),
                    _field(0x49, "Level", 0, 127),
                ],
                note="Pitch dives down towards an octave below. Play single notes.",
            ),
            _type(
                "Freeze",
                [
                    _field(0x45, "Pedal Min", 0, 127),
                    _field(0x47, "Pedal Max", 0, 127),
                    _field(0x49, "Level", 0, 127),
                ],
                note="Toe down holds the sound like tape freeze; heel down releases it.",
            ),
        ],
    },
    {
        "id": "comp",
        "num": "01",
        "title": "COMP / FX",
        "subtitle": "Dynamics & tone shaping",
        "accent": "#f2b84b",
        "on_addr": 0x01,
        "type_addr": 0x03,
        "type_label": "Effect",
        "types": [
            _type(
                "Compressor",
                [_field(0x05, "Sustain"), _field(0x07, "Attack"), _field(0x09, "Level")],
                note="Smooths dynamics and evens out picking. SUSTAIN sets the compression amount.",
            ),
            _type(
                "T-Wah",
                [_field(0x05, "Sens"), _field(0x07, "Tone"), _field(0x09, "Peak")],
                note="Touch wah opens by picking intensity. SENS controls how hard you must dig in.",
            ),
            _type(
                "Acoustic Sim",
                [_field(0x05, "Low"), _field(0x07, "High"), _field(0x09, "Level")],
                note="Turns an electric guitar into an acoustic-style tone.",
            ),
        ],
    },
    {
        "id": "od",
        "num": "02",
        "title": "OD / DS",
        "subtitle": "Overdrive & distortion",
        "accent": "#ff7a45",
        "on_addr": 0x0B,
        "type_addr": 0x0D,
        "type_label": "Model",
        "types": [
            _type("Boost", [_field(0x0F, "Drive"), _field(0x11, "Tone"), _field(0x13, "Level")],
                  note="Clean gain boost to push the preamp or another pedal."),
            _type("O.D.1", [_field(0x0F, "Drive"), _field(0x11, "Tone"), _field(0x13, "Level")]),
            _type("T-Scream", [_field(0x0F, "Drive"), _field(0x11, "Tone"), _field(0x13, "Level")]),
            _type("Blues", [_field(0x0F, "Drive"), _field(0x11, "Tone"), _field(0x13, "Level")]),
            _type("Distortion", [_field(0x0F, "Drive"), _field(0x11, "Tone"), _field(0x13, "Level")]),
            _type("Classic", [_field(0x0F, "Drive"), _field(0x11, "Tone"), _field(0x13, "Level")]),
            _type("Modern", [_field(0x0F, "Drive"), _field(0x11, "Tone"), _field(0x13, "Level")]),
            _type("Metal", [_field(0x0F, "Drive"), _field(0x11, "Tone"), _field(0x13, "Level")]),
            _type("Core", [_field(0x0F, "Drive"), _field(0x11, "Tone"), _field(0x13, "Level")]),
            _type("Fuzz", [_field(0x0F, "Drive"), _field(0x11, "Tone"), _field(0x13, "Level")]),
        ],
    },
    {
        "id": "preamp",
        "num": "03",
        "title": "PREAMP",
        "subtitle": "COSM amp modelling",
        "accent": "#ff5d5d",
        "on_addr": 0x2D,
        "type_addr": 0x2F,
        "type_label": "Amp",
        "types": [
            _type(
                "Clean",
                [
                    _field(0x31, "Drive"),
                    _field(0x33, "Low"),
                    _field(0x35, "Mid"),
                    _field(0x37, "High"),
                    _field(0x39, "Volume"),
                    _field(0x3B, "Tone"),
                ],
                note="Smooth, warm clean amp.",
            ),
            _type(
                "Twin",
                [
                    _field(0x31, "Drive"),
                    _field(0x33, "Low"),
                    _field(0x35, "Mid"),
                    _field(0x37, "High"),
                    _field(0x39, "Volume"),
                    _field(0x3B, "Tone"),
                ],
                note="Sparkling American clean with lots of headroom.",
            ),
            _type(
                "Tweed",
                [
                    _field(0x31, "Drive"),
                    _field(0x33, "Low"),
                    _field(0x35, "Mid"),
                    _field(0x37, "High"),
                    _field(0x39, "Volume"),
                    _field(0x3B, "Tone"),
                ],
                note="Vintage tweed grind, breaks up sweetly.",
            ),
            _type(
                "V.O. Drive",
                [
                    _field(0x31, "Drive"),
                    _field(0x33, "Low"),
                    _field(0x35, "Mid"),
                    _field(0x37, "High"),
                    _field(0x39, "Volume"),
                    _field(0x3B, "Tone"),
                ],
                note="Vintage British combo drive.",
            ),
            _type(
                "BG Lead",
                [
                    _field(0x31, "Drive"),
                    _field(0x33, "Low"),
                    _field(0x35, "Mid"),
                    _field(0x37, "High"),
                    _field(0x39, "Volume"),
                    _field(0x3B, "Tone"),
                ],
                note="Classic British crunch & lead.",
            ),
            _type(
                "MS Vintage",
                [
                    _field(0x31, "Drive"),
                    _field(0x33, "Low"),
                    _field(0x35, "Mid"),
                    _field(0x37, "High"),
                    _field(0x39, "Volume"),
                    _field(0x3B, "Tone"),
                ],
                note="Hot-rodded vintage British stack.",
            ),
            _type(
                "MS Modern",
                [
                    _field(0x31, "Drive"),
                    _field(0x33, "Low"),
                    _field(0x35, "Mid"),
                    _field(0x37, "High"),
                    _field(0x39, "Volume"),
                    _field(0x3B, "Tone"),
                ],
                note="Tight modern high-gain British tone.",
            ),
            _type(
                "5150 Drive",
                [
                    _field(0x31, "Drive"),
                    _field(0x33, "Low"),
                    _field(0x35, "Mid"),
                    _field(0x37, "High"),
                    _field(0x39, "Volume"),
                    _field(0x3B, "Tone"),
                ],
                note="Aggressive high-gain lead amp.",
            ),
            _type(
                "R-Fier",
                [
                    _field(0x31, "Drive"),
                    _field(0x33, "Low"),
                    _field(0x35, "Mid"),
                    _field(0x37, "High"),
                    _field(0x39, "Volume"),
                    _field(0x3B, "Tone"),
                ],
                note="Modern metal rectifier roar.",
            ),
            _type(
                "Ultra Metal",
                [
                    _field(0x31, "Drive"),
                    _field(0x33, "Low"),
                    _field(0x35, "Mid"),
                    _field(0x37, "High"),
                    _field(0x39, "Volume"),
                    _field(0x3B, "Tone"),
                ],
                note="Extreme tight high-gain for drop tunings.",
            ),
        ],
    },
    {
        "id": "mod",
        "num": "04",
        "title": "MODULATION",
        "subtitle": "Chorus, phaser, pitch & more",
        "accent": "#6fa8ff",
        "on_addr": 0x15,
        "type_addr": 0x17,
        "type_label": "Effect",
        "types": [
            _type(
                "Chorus",
                [_field(0x19, "Rate"), _field(0x1B, "Depth"), _field(0x1D, "Effect Level")],
            ),
            _type(
                "Phaser",
                [_field(0x19, "Rate"), _field(0x1B, "Depth"), _field(0x1D, "Resonance")],
            ),
            _type(
                "Flanger",
                [_field(0x19, "Rate"), _field(0x1B, "Depth"), _field(0x1D, "Resonance")],
            ),
            _type(
                "Rotary",
                [_field(0x19, "Rate"), _field(0x1B, "Depth"), _field(0x1D, "Effect Level")],
            ),
            _type(
                "Uni-V",
                [_field(0x19, "Rate"), _field(0x1B, "Depth"), _field(0x1D, "Effect Level")],
            ),
            _type(
                "Tremolo",
                [_field(0x19, "Rate"), _field(0x1B, "Depth"), _field(0x1D, "Effect Level")],
            ),
            _type(
                "Harmonist",
                [
                    _field(0x19, "Key", labels=_HARM_KEY_LABELS),
                    _field(0x1B, "Harmony", labels=_HARM_VAL_LABELS),
                    _field(0x1D, "Effect Level"),
                ],
                note="Adds a pitched harmony voice. Set Key to the song key and Harmony to the interval.",
            ),
            _type(
                "Octave",
                [
                    _field(0x1B, "Direct Level"),
                    _field(0x1D, "Effect Level"),
                ],
                note="Adds a sub-octave voice. Play single notes for the cleanest tracking.",
            ),
        ],
    },
    {
        "id": "delay",
        "num": "05",
        "title": "DELAY",
        "subtitle": "Echo generator",
        "accent": "#7bd88f",
        "on_addr": 0x21,
        "type_addr": 0x23,
        "type_label": "Range",
        "types": [
            _type("1–99 ms", [_field(0x25, "Time", 1, 100, scale="ms"), _field(0x27, "Feedback"), _field(0x29, "Level")],
                  note="Short doubling slap, 1–100 ms in 1 ms steps."),
            _type("100–990 ms", [_field(0x25, "Time", 16, 100, scale="x10ms"), _field(0x27, "Feedback"), _field(0x29, "Level")],
                  note="Classic echo, 160–1000 ms in 10 ms steps."),
            _type("1–6 s", [_field(0x25, "Time", 16, 60, scale="x100ms"), _field(0x27, "Feedback"), _field(0x29, "Level")],
                  note="Long ambient delay, 1.6–6 seconds in 100 ms steps."),
            _type("Tap Tempo", [_field(0x25, "Time", 0, 100, scale="beat"), _field(0x27, "Feedback"), _field(0x29, "Level")],
                  note="Tap the SOLO pedal in time. Tempo (BPM) lives in the Performance panel."),
        ],
    },
    {
        "id": "reverb",
        "num": "06",
        "title": "REVERB",
        "subtitle": "Room & hall ambience",
        "accent": "#8fc7e8",
        "on_addr": 0x4B,
        "type_addr": 0x4D,
        "type_label": "Space",
        "types": [
            _type("Room", [_field(0x53, "Effect Level")],
                  note="Small room ambience."),
            _type("Hall", [_field(0x53, "Effect Level")],
                  note="Large concert hall decay."),
        ],
    },
]

# Address -> (group, label) lookup used for validation and summaries.
PARAM_INDEX: dict[int, dict[str, Any]] = {}
for _fx in EFFECTS:
    PARAM_INDEX[_fx["on_addr"]] = {"fx": _fx["id"], "label": f'{_fx["title"]} On/Off', "min": 0, "max": 1}
    PARAM_INDEX[_fx["type_addr"]] = {
        "fx": _fx["id"],
        "label": f'{_fx["title"]} {_fx["type_label"]}',
        "min": 0,
        "max": len(_fx["types"]) - 1,
    }
    for _t in _fx["types"]:
        for _f in _t["fields"]:
            if _f["addr"] not in PARAM_INDEX:
                PARAM_INDEX[_f["addr"]] = {
                    "fx": _fx["id"],
                    "label": f'{_fx["title"]} {_f["label"]}',
                    "min": _f["min"],
                    "max": _f["max"],
                }

PERFORMANCE_FIELDS = [
    {"addr": 0x2B, "label": "Tempo (Tap Delay)", "min": 0, "max": 120, "unit": "BPM", "default": 110},
    {"addr": 0x3F, "label": "Noise Suppressor", "min": 0, "max": 9, "default": 5, "zero_label": "OFF"},
    {"addr": 0x57, "label": "Solo Level", "min": 0, "max": 99, "default": 50},
]
PERFORMANCE_TOGGLES = [
    {"addr": 0x3D, "label": "Super Stack", "hint": "Big-stack cabinet simulation"},
    {"addr": 0x55, "label": "Solo", "hint": "Boost + level for solos"},
]

for _f in PERFORMANCE_FIELDS:
    PARAM_INDEX[_f["addr"]] = {"fx": "perf", "label": _f["label"], "min": _f["min"], "max": _f["max"]}
for _t in PERFORMANCE_TOGGLES:
    PARAM_INDEX[_t["addr"]] = {"fx": "perf", "label": _t["label"], "min": 0, "max": 1}

# Extra raw parameters that are exposed only in the advanced inspector.
ADVANCED_FIELDS = [
    {"addr": 0x2B, "label": "Tempo", "min": 0, "max": 120},
    {"addr": 0x59, "label": "Library Category", "min": 0, "max": 127},
    {"addr": 0x5B, "label": "Library Slot", "min": 0, "max": 127},
    {"addr": 0x5D, "label": "Reserved 5D", "min": 0, "max": 127},
    {"addr": 0x5F, "label": "Reserved 5F", "min": 0, "max": 127},
]


def schema() -> dict[str, Any]:
    return {
        "banks": BANKS,
        "effects": EFFECTS,
        "performance": {"fields": PERFORMANCE_FIELDS, "toggles": PERFORMANCE_TOGGLES},
        "name_addr": NAME_ADDR,
        "name_len": NAME_LEN,
        "patch_size": PATCH_SIZE,
    }


def decode_patch(data: bytes | bytearray) -> dict[str, Any]:
    data = validate_patch(data)
    enabled = []
    for fx in EFFECTS:
        if data[fx["on_addr"]]:
            t_idx = data[fx["type_addr"]]
            t_name = fx["types"][t_idx]["name"] if 0 <= t_idx < len(fx["types"]) else f"?{t_idx}"
            enabled.append({"id": fx["id"], "title": fx["title"], "type": t_name, "accent": fx["accent"]})
    return {
        "name": patch_name(data),
        "hex": data.hex(),
        "category_index": data[0x59],
        "category": slot_category(data),
        "library_slot": data[0x5B],
        "enabled": enabled,
        "summary": " · ".join(x["title"] for x in enabled) if enabled else "Dry bypass",
    }


def make_syx_file(data: bytes | bytearray, bank: int | None = None, patch: int | None = None) -> bytes:
    """141-byte SysEx for a patch; includes the slot address when known."""
    data = validate_patch(data)
    if bank and patch:
        addr = slot_address(bank, patch)
    else:
        addr = (0x7F, 0x00, 0x00, 0x00)
    return build_write(addr, data)


def parse_syx_file(blob: bytes) -> list[tuple[tuple[int, int, int, int], bytes]]:
    """Parse one or more 141-byte patch SysEx messages from a file."""
    out: list[tuple[tuple[int, int, int, int], bytes]] = []
    i = 0
    while True:
        start = blob.find(b"\xF0", i)
        if start < 0:
            break
        end = blob.find(b"\xF7", start + 1)
        if end < 0:
            break
        msg = blob[start : end + 1]
        i = end + 1
        if len(msg) == 141 and msg[1:7] == bytes([0x41, 0x10, 0x00, 0x00, 0x45, 0x12]) and verify_checksum(msg):
            out.append((tuple(msg[7:11]), bytes(msg[11:139])))  # type: ignore[arg-type]
    return out
