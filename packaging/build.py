"""Run from repository root with Python 3.10+, ar, zstd and uv."""
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path
from urllib.request import urlretrieve

out = Path('dist').resolve()
out.mkdir(exist_ok=True)
name = 'me25-studio'
version = '1.0.0'

def populate(dest):
    dest.mkdir(parents=True, exist_ok=True)
    shutil.copytree('static', dest/'static')
    (dest/'app').mkdir()
    for file in Path('app').glob('*.py'):
        shutil.copy(file, dest/'app')
    for file in ['launch.py', 'LICENSE', 'README.md', 'README.ru.md']:
        shutil.copy(file, dest)

with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    tree = root/'tree'
    populate(tree/'usr/share'/name)
    binary = tree/'usr/bin/boss'
    binary.parent.mkdir(parents=True)
    shutil.copy('packaging/boss', binary)
    binary.chmod(0o755)
    def archive(folder, target):
        subprocess.run(['tar','--owner=0','--group=0','-caf',target,'-C',folder,'.'],check=True)
    control = root/'meta'
    control.mkdir()
    (control/'control').write_text(f"""Package: {name}
Version: {version}-1
Architecture: all
Maintainer: Hiwiku <Hiwiku@users.noreply.github.com>
Depends: python3 (>= 3.10), python3-fastapi, python3-uvicorn
Description: Local patch editor for BOSS ME-25
""")
    (root/'debian-binary').write_text('2.0\n')
    archive(control, root/'control.tar.gz')
    archive(tree, root/'data.tar.gz')
    subprocess.run(['ar','rc',out/f'{name}_{version}-1_all.deb','debian-binary','control.tar.gz','data.tar.gz'],cwd=root,check=True)
    (tree/'.PKGINFO').write_text(f"""pkgname = {name}
pkgbase = {name}
pkgver = {version}-1
pkgdesc = Local patch editor for BOSS ME-25
arch = any
license = GPL-3.0-only
size = {sum(p.stat().st_size for p in tree.rglob('*') if p.is_file())}
depend = python
depend = python-fastapi
depend = uvicorn
""")
    subprocess.run(['tar','--owner=0','--group=0','-caf',out/f'{name}-{version}-1-any.pkg.tar.zst','.PKGINFO','usr'],cwd=tree,check=True)
    win = root/'windows'
    populate(win)
    urlretrieve('https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip',root/'py.zip')
    with zipfile.ZipFile(root/'py.zip') as z:
        z.extractall(win)
    subprocess.run(['uv','pip','install','--target',win,'--python-platform','x86_64-pc-windows-msvc','--python-version','3.12','--only-binary',':all:','fastapi','uvicorn','python-rtmidi','colorama'],check=True)
    (win/'boss.cmd').write_bytes(b'@echo off\r\ncd /d "%~dp0"\r\npython.exe launch.py %*\r\nif errorlevel 1 pause\r\n')
    shutil.make_archive(str(out/f'{name}-{version}-win64'),'zip',root,'windows')
