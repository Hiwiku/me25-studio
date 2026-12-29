import os
import sys
import threading
import webbrowser
from pathlib import Path
import uvicorn

if os.name == 'nt':
    os.environ.setdefault('ME25_DATA_DIR', str(Path(os.environ['LOCALAPPDATA']) / 'ME25-Studio'))

from app.main import app

if __name__ == '__main__':
    server = uvicorn.Server(uvicorn.Config(app, host='127.0.0.1', port=8770))
    def open_browser():
        while not server.started:
            threading.Event().wait(.1)
        webbrowser.open('http://127.0.0.1:8770/')
    if '--no-browser' not in sys.argv:
        threading.Thread(target=open_browser, daemon=True).start()
    server.run()
