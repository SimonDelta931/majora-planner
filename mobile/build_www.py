#!/usr/bin/env python3
"""Mette insieme il planner per telefono: finisce nell'app Android e vale anche come web app."""
import json
import shutil
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
args = [a for a in sys.argv[1:] if a != "--casa"]
casa = "--casa" in sys.argv  # l'app dei clienti; senza, la versione Pro
out = Path(args[0]) if args else root / f"android/app/src/{'casa' if casa else 'pro'}/assets/www"
shutil.rmtree(out, ignore_errors=True)
shutil.copytree(root / "web", out)
shutil.copy(root / "packaging/majora.png", out / "icon.png")
if casa:
    (out / "casa").mkdir()
    for f in ("casa.js", "casa.css"):
        shutil.copy(root / "client" / f, out / "casa" / f)
    shutil.copy(root / "src/main/resources/desktop/config.js", out / "casa/config.js")
    head = '<link rel="stylesheet" href="casa/casa.css">\n'
    body = '<script src="casa/config.js"></script>\n<script src="casa/casa.js"></script>\n'
else:
    shutil.copytree(root / "src/main/resources/desktop", out / "desktop")
    for name in ("mobile.js", "mobile.css"):
        shutil.copy(root / "mobile" / name, out / "desktop" / name)
    head = "".join(f'<link rel="stylesheet" href="desktop/{n}.css">\n' for n in ("desktop", "studio", "guide", "mobile"))
    body = "".join(f'<script src="desktop/{n}.js"></script>\n' for n in ("mobile", "desktop", "studio", "guide", "config", "sync"))
head += ('<link rel="manifest" href="app.webmanifest">\n<link rel="apple-touch-icon" href="icon.png">\n'
         '<meta name="apple-mobile-web-app-capable" content="yes">\n')
body += "<script>if ('serviceWorker' in navigator && !window.MjAndroid) navigator.serviceWorker.register('sw.js').catch(() => {});</script>\n"
page = (out / "index.html").read_text(encoding="utf-8")
assert "</head>" in page and "</body>" in page
page = page.replace("</head>", head + "</head>", 1)
i = page.rindex("</body>")
(out / "index.html").write_text(page[:i] + body + page[i:], encoding="utf-8")

(out / "app.webmanifest").write_text(json.dumps({
    "name": "Majora Casa" if casa else "Majora Pro", "short_name": "Majora", "start_url": "./", "display": "standalone",
    "background_color": "#181a1e", "theme_color": "#181a1e",
    "icons": [{"src": "icon.png", "sizes": "256x256", "type": "image/png"}]}), encoding="utf-8")
files = ["./"] + sorted(p.relative_to(out).as_posix() for p in out.rglob("*") if p.is_file())
(out / "sw.js").write_text(
    "const C = 'majora-2.0.0', F = " + json.dumps(files) + ";\n"
    "self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F))));\n"
    "self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n))))));\n"
    "self.addEventListener('fetch', e => e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))));\n",
    encoding="utf-8")
# icona dell'app Android
res = root / "android/app/src/main/res/drawable-nodpi"
res.mkdir(parents=True, exist_ok=True)
shutil.copy(root / "packaging/majora.png", res / "icona.png")
print("pronto:", out)
