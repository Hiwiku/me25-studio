# ME-25 Studio

**Android preview** · [Русский](README.ru.md) · [Desktop](https://github.com/Hiwiku/me25-studio/tree/main)

Tap an effect in the signal chain to jump to its panel. Drag a dial vertically or tap it to choose an exact value. Without a saved draft, the editor opens in a demo that cannot send patches or save edits.

This branch adds a standalone Android 8+ USB Host editor. No server, network permission or computer is required. Power the ME-25 separately, use a USB OTG data adapter, tap **USB**, grant access and read **Читать TEMP**. Lower the monitoring volume before previewing. Verify TEMP operation on your device before using persistent writes. This is a hardware-untested debug build. Local backups are private to the app and removed on uninstall. Keep an independent desktop snapshot.

Run `bash android/check.sh` to compare MIDI frames with the desktop implementation. Build `dist/me25-debug.apk` with `bash android/build.sh` on Linux using JDK 17, Python 3.10+ and `ANDROID_HOME` containing SDK Platform 35 and Build Tools 35.0.0. The debug signing key stays under `~/.android/`. CI artifacts are signed with disposable keys and cannot update a local installation. See below for the desktop version.

[Русский](README.ru.md) · [Android branch](https://github.com/Hiwiku/me25-studio/tree/android)

ME-25 Studio is an independent patch editor and librarian for the BOSS ME-25 guitar processor. The desktop app runs a local FastAPI server and opens a Russian-language editor in your browser. It sends MIDI SysEx over USB; guitar audio stays on the pedal.

## Install

Download a package from [Releases](https://github.com/Hiwiku/me25-studio/releases) or build it below.

| Platform | Install and run |
|---|---|
| Arch Linux | `sudo pacman -U ./me25-studio-1.0.0-1-any.pkg.tar.zst`, then `boss` |
| Debian 13 | `sudo apt install ./me25-studio_1.0.0-1_all.deb`, then `boss` |
| Windows x64 (experimental) | Install the BOSS MIDI driver, extract the entire ZIP, run `windows\boss.cmd` |

On Linux from source, install Python 3.10+ with venv and pip, then run `./run.sh`. First launch downloads dependencies. The default URL is http://127.0.0.1:8770. Keep the terminal open; Ctrl+C stops the server. Use one tab and keep the unauthenticated server on loopback.

## First session

1. Close other MIDI editors. Connect the powered ME-25 via USB. On Linux you need access to the ALSA raw MIDI device. Click **Переподключить** to reconnect.
2. The first sync caches 120 patches. Check **Бэкапы** for the initial snapshot of 60 USER patches and export a copy. Repeat the scan with **Патчи → Синхронизировать**.
3. Lower your monitor volume. Opening a patch replaces unsaved TEMP settings. Drag knobs vertically or use the arrow keys. LIVE sends edits to TEMP. **В библиотеку** saves a local copy.
4. **Сохранить в слот** writes a confirmed USER slot after backing up its contents, then checks the result by reading it back. A snapshot restore overwrites up to 60 slots. Keep power connected. A failed restore can leave partial changes; check the safety snapshot before retrying.

## Data and development

The local library imports SysEx, Studio JSON and ME-25-Edit `.m2l` (experimental: COMP/FX starts disabled). Offline edits use the local cache. Stop the app before copying the whole data directory: `data/` for the source launcher, `$XDG_DATA_HOME/me25-studio` (defaults to `~/.local/share/me25-studio`) for Linux packages, `%LOCALAPPDATA%\ME25-Studio` for Windows. Override with `ME25_DATA_DIR`.

Build all desktop packages on Linux with Python 3.10+, GNU tar, ar, zstd, uv and internet access: `python3 packaging/build.py`. Output: `dist/`. Check the Arch archive with `pacman -Qip dist/*.zst`. Hardware testing so far covers Linux reads and TEMP exchange. Back up before testing writes.

## Credits and license

GPL-3.0-only, see [LICENSE](LICENSE). Fonts: Barlow Condensed, Manrope and JetBrains Mono under the SIL OFL in `static/fonts/`. Protocol reference: [ME-25-Edit](https://sourceforge.net/projects/me-25edit/). No affiliation with Roland or BOSS. No device dumps or user patches are included.

