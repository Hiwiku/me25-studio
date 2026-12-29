#!/usr/bin/env bash
# ME-25 Studio launcher: starts the local FastAPI server and opens the browser.
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

HOST="127.0.0.1"
PORT="${ME25_STUDIO_PORT:-8770}"
OPEN_BROWSER=1

usage() {
  cat <<'USAGE'
ME-25 Studio — веб-редактор и библиотека патчей BOSS ME-25.

Использование: ./run.sh [--port N] [--host ADDR] [--no-browser]

  --port N       начальный порт (по умолчанию 8770; если занят — берётся следующий свободный)
  --host ADDR    адрес прослушивания (по умолчанию 127.0.0.1 — только этот компьютер)
  --no-browser   не открывать браузер автоматически
  -h, --help     эта справка

Переменные окружения:
  ME25_STUDIO_PORT=8770   начальный порт
  ME25_NO_BROWSER=1       не открывать браузер
  ME25_MIDI_DEV=/dev/snd/midiC?D?   явно указать MIDI-порт педали
  ME25_DATA_DIR=...       папка для базы, бэкапов и снимков (по умолчанию ./data)
USAGE
}

while [ $# -gt 0 ]; do
  case "$1" in
    --port) PORT="${2:?--port требует число}"; shift 2 ;;
    --host) HOST="${2:?--host требует адрес}"; shift 2 ;;
    --no-browser) OPEN_BROWSER=0; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Неизвестный аргумент: $1 (см. ./run.sh --help)" >&2; exit 2 ;;
  esac
done

if ! [[ "$PORT" =~ ^[0-9]+$ ]] || [ "$PORT" -lt 1024 ] || [ "$PORT" -gt 65535 ]; then
  echo "Некорректный порт: $PORT" >&2
  exit 2
fi

PY="$DIR/.venv/bin/python"
if [ ! -x "$PY" ]; then
  echo "Первый запуск: создаю виртуальное окружение и ставлю зависимости…"
  python3 -m venv .venv
  .venv/bin/python -m pip install --quiet --upgrade pip
  .venv/bin/python -m pip install --quiet -r requirements.txt
fi
if ! "$PY" -c "import fastapi, uvicorn" >/dev/null 2>&1; then
  echo "Ставлю зависимости из requirements.txt…"
  "$PY" -m pip install --quiet -r requirements.txt
fi

# Find a free port starting from the requested one (so a stale instance never blocks launch).
START_PORT="$PORT"
FREE_PORT="$("$PY" - "$HOST" "$PORT" <<'PY' || true
import socket, sys
host, start = sys.argv[1], int(sys.argv[2])
for port in range(start, min(start + 60, 65536)):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        s.bind((host, port))
        print(port)
        sys.exit(0)
    except OSError:
        pass
    finally:
        s.close()
sys.exit(1)
PY
)"
if [ -z "$FREE_PORT" ]; then
  echo "Не удалось найти свободный порт в диапазоне ${START_PORT}–$((START_PORT + 59))." >&2
  exit 1
fi
PORT="$FREE_PORT"
if [ "$PORT" != "$START_PORT" ]; then
  echo "Порт $START_PORT занят — использую $PORT."
fi

URL="http://127.0.0.1:${PORT}"
if [ "$HOST" != "127.0.0.1" ] && [ "$HOST" != "localhost" ]; then
  URL="http://${HOST}:${PORT}"
fi

echo ""
echo "  ME-25 STUDIO"
echo "  http://127.0.0.1:${PORT}"
echo "  Данные: $DIR/data · Остановить: Ctrl+C"
echo ""

if [ "$OPEN_BROWSER" = "1" ] && [ -z "${ME25_NO_BROWSER:-}" ] && [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
  (
    for _ in $(seq 1 80); do
      if "$PY" - "$URL/api/schema" <<'PY' >/dev/null 2>&1
import sys, urllib.request
urllib.request.urlopen(sys.argv[1], timeout=0.6).read(1)
PY
      then
        if command -v xdg-open >/dev/null 2>&1; then
          xdg-open "$URL" >/dev/null 2>&1 || true
        elif command -v sensible-browser >/dev/null 2>&1; then
          sensible-browser "$URL" >/dev/null 2>&1 || true
        fi
        break
      fi
      sleep 0.2
    done
  ) &
fi

exec "$PY" -m uvicorn app.main:app --host "$HOST" --port "$PORT" --log-level warning
