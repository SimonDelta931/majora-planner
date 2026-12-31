#!/usr/bin/env python3
"""Mette insieme il planner per telefono: finisce nell'app Android e vale anche come web app."""
import base64
import hashlib
import json
import re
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
desk = root / "src/main/resources/desktop"
if casa:
    (out / "casa").mkdir()
    for f in ("casa.js", "casa.css"):
        shutil.copy(root / "client" / f, out / "casa" / f)
    for f in ("config.js", "shell.js", "materials.js", "shapes.js", "night.js", "extra.css", "update.js"):
        shutil.copy(desk / f, out / "casa" / f)
    head = '<link rel="stylesheet" href="casa/extra.css">\n<link rel="stylesheet" href="casa/casa.css">\n'
    body = "".join(f'<script src="casa/{n}.js"></script>\n' for n in ("shell", "materials", "shapes", "night", "config", "casa", "update"))
else:
    shutil.copytree(root / "src/main/resources/desktop", out / "desktop")
    for name in ("mobile.js", "mobile.css"):
        shutil.copy(root / "mobile" / name, out / "desktop" / name)
    head = "".join(f'<link rel="stylesheet" href="desktop/{n}.css">\n' for n in ("extra", "desktop", "studio", "guide", "mobile"))
    body = "".join(f'<script src="desktop/{n}.js"></script>\n' for n in ("shell", "materials", "shapes", "night", "mobile", "desktop", "studio", "guide", "config", "sync", "pro", "update"))
head += ('<link rel="manifest" href="app.webmanifest">\n<link rel="apple-touch-icon" href="icon.png">\n'
         '<meta name="apple-mobile-web-app-capable" content="yes">\n'
         '<meta name="apple-mobile-web-app-status-bar-style" content="black">\n'
         f'<meta name="apple-mobile-web-app-title" content="{"Majora Casa" if casa else "Majora Pro"}">\n')
register = "if ('serviceWorker' in navigator && !window.MjAndroid) navigator.serviceWorker.register('sw.js').catch(() => {});"
body += f"<script>{register}</script>\n"
# Sicurezza: girano solo gli script dell'app (più i due scritti qui nella pagina, riconosciuti dall'impronta)
sha = lambda s: "'sha256-" + base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() + "'"
csp = ("script-src 'self' 'unsafe-hashes' " + sha(register) + " " + sha("this.onerror=null;this.src=this.dataset.full")
       + "; object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'")
page = (out / "index.html").read_text(encoding="utf-8")
assert "</head>" in page and "</body>" in page
page = page.replace("</head>", head + "</head>", 1)
page, n = re.subn(r"<head[^>]*>", lambda m: m.group(0) + f'<meta http-equiv="Content-Security-Policy" content="{csp}">', page, count=1)
assert n == 1
splash = (desk / "splash.html").read_text(encoding="utf-8")
page, n = re.subn(r"<body[^>]*>", lambda m: m.group(0) + splash, page, count=1)
assert n == 1
# iPhone: la pagina arriva sotto la tacca, i menu lasciano il margine
page = page.replace('content="width=device-width, initial-scale=1.0"', 'content="width=device-width, initial-scale=1.0, viewport-fit=cover"', 1)
i = page.rindex("</body>")
(out / "index.html").write_text(page[:i] + body + page[i:], encoding="utf-8")

(out / "app.webmanifest").write_text(json.dumps({
    "name": "Majora Casa" if casa else "Majora Pro", "short_name": "Majora", "start_url": "./", "display": "standalone",
    "background_color": "#181a1e", "theme_color": "#181a1e",
    "icons": [{"src": "icon.png", "sizes": "256x256", "type": "image/png"}]}), encoding="utf-8")
files = ["./"] + sorted(p.relative_to(out).as_posix() for p in out.rglob("*") if p.is_file())
# Subito in memoria solo il programma; le foto dei mobili si aggiungono man mano che si guardano
core = [f for f in files if not f.startswith("assets/") or f.startswith("assets/fonts/")]
stamp = hashlib.sha256()
for p in sorted(out.rglob("*")):
    if p.is_file():
        stamp.update(p.read_bytes())
(out / "sw.js").write_text(
    f"const C = 'majora-{stamp.hexdigest()[:12]}', F = " + json.dumps(core) + ";\n"
    "self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' }))))); });\n"
    "self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('majora-') && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));\n"
    "self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;\n"
    "  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(n => { if (n.ok) { const copy = n.clone(); caches.open(C).then(c => c.put(e.request, copy)); } return n; }))); });\n",
    encoding="utf-8")
# icona dell'app Android
res = root / "android/app/src/main/res/drawable-nodpi"
res.mkdir(parents=True, exist_ok=True)
shutil.copy(root / "packaging/majora.png", res / "icona.png")
print("pronto:", out)
