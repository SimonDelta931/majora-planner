#!/usr/bin/env python3
"""Fotografa i modelli 3D con le stesse inquadrature dei fotografi e li affianca alla foto del prodotto.

    python3 modelli-lavoro/foto.py [nomi delle viste] [--campioni 128] [--uscita /tmp/foto]

Compila e avvia da solo il server di prova, poi lo chiude. Per un mobile nuovo basta aggiungere una voce a VISTE.
"""
import argparse, base64, math, subprocess, tempfile, time
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent

# camera: (di lato, in alto, di fronte, altezza del punto guardato); fov piccolo = teleobiettivo, come nelle foto
# foto: (file in web/assets, ritaglio); modello: ritaglio del render 1000x680
VISTE = {
    'divano-fronte': dict(id='rel-malika', camera=(.04, .12, 1.4, .44), fov=20, foto=('023.webp', (975, 105, 1800, 515)), modello=(288, 182, 852, 468)),
    'divano-lato': dict(id='rel-malika', camera=(-1.35, .3, .72, .40), fov=24, foto=('023.webp', (110, 100, 880, 650)), modello=(298, 182, 725, 472)),
    # prove della base divano: stessa costruzione, schede diverse (non sono mobili del catalogo)
    'prova-3posti': dict(id='rel-malika', larghezza=250, scheda={'posti': 3, 'rivestimento': 'velluto', 'colore': '#8a9a8e'}, camera=(-.55, .34, 1.1, .36), fov=24, foto=None, modello=None),
    'prova-poltrona': dict(id='rel-malika', larghezza=110, scheda={'posti': 1, 'rivestimento': 'tela', 'colore': '#b9a48c'}, camera=(-.75, .45, 1.15, .36), fov=24, foto=None, modello=None),
    'prova-basso': dict(id='rel-malika', larghezza=200, scheda={'bracciolo': {'alto': 40}, 'piedi': {'alto': 12}, 'schienale': {'centro': 62, 'alto': 44}, 'colore': '#6f7d8c'}, camera=(-.75, .42, 1.1, .36), fov=24, foto=None, modello=None),
    'letto': dict(id='cam-jupiter-letto', camera=(-.74, .36, 1.05, .36), fov=34, foto=None, modello=None),
    'armadio': dict(id='cam-jupiter-armadio', camera=(.5, .66, 1.42, .46), fov=34, foto=None, modello=None),
}

METTI = """([id, w, scheda]) => { state.wallH = 270; state.items = []; state.markers = []; addItem(catalog.find(x => x.id === id));
  const it = state.items[0]; if (w) it.w = w; if (scheda) mjBase.MODELS[id] = mjBase.divano(scheda); it.x = +roomWInput.value / 2; it.y = +roomDInput.value / 2; it.rot = 0; state.selected = null; build3DScene(); }"""
INQUADRA = """([a, e, c, t, fov]) => { const it = state.items[0]; wake3D(2000); const h = it.h || furnitureHeight(it.name), r = Math.max(it.w, it.d, h);
  three.camera.fov = fov; three.camera.updateProjectionMatrix(); const m = Math.tan(17 * Math.PI / 180) / Math.tan(fov / 2 * Math.PI / 180);
  three.controls.target.set(it.x, h * t, it.y); three.camera.position.set(it.x + r * a * m * 1.35, h * t + r * e * m * .75, it.y + r * c * m * 1.35); three.controls.update(); }"""


def etichetta(im, testo):
    f = ImageFont.load_default(size=28)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([14, 14, 46 + d.textlength(testo, font=f), 60], 10, fill='#17181b')
    d.text((30, 21), testo, font=f, fill='white')
    return im


def alta(im, h):
    return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('viste', nargs='*', default=[], help='tra: ' + ', '.join(VISTE))
    ap.add_argument('--campioni', type=int, default=128)
    ap.add_argument('--uscita', default='/tmp/foto')
    a = ap.parse_args()
    out = Path(a.uscita)
    out.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp())
    java = ROOT / 'src/main/java/it/majora/planner'
    subprocess.run(['cp', '-r', str(ROOT / 'src/main/resources/desktop'), str(work)], check=True)
    subprocess.run(['javac', '-d', str(work), str(java / 'Store.java'), str(java / 'AppServer.java'), str(ROOT / 'modelli-lavoro/Server.java')], check=True)
    server = subprocess.Popen(['java', '-cp', str(work), 'Server', str(ROOT / 'web'), str(work / 'dati')], stdout=subprocess.PIPE, text=True)
    try:
        url = server.stdout.readline().strip()
        if not url.startswith('http'):
            raise SystemExit('il server non parte (porta 47615 già occupata?)')
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
            g = b.new_page(viewport={'width': 1000, 'height': 680}, service_workers='block')
            g.set_default_timeout(0)
            errori = []
            g.on('pageerror', lambda e: errori.append(str(e)))
            g.goto(url)
            g.wait_for_timeout(5000)
            g.evaluate((ROOT / 'src/main/resources/desktop/hero.js').read_text())
            g.evaluate("document.querySelector('#view3d').click()")
            g.wait_for_timeout(2500)
            for nome in a.viste or [n for n in VISTE if not n.startswith('prova-')]:
                g.evaluate('() => { mjBase.MODELS["rel-malika"] = mjBase.divano(); }')
                v = VISTE[nome]
                g.evaluate(METTI, [v['id'], v.get('larghezza'), v.get('scheda')])
                g.wait_for_timeout(1500)
                g.evaluate(INQUADRA, [*v['camera'], v['fov']])
                g.wait_for_timeout(2500)
                data = g.evaluate(f'mjPhoto({a.campioni})')
                png = out / f'{nome}.png'
                png.write_bytes(base64.b64decode(data.split(',')[1]))
                if v['foto']:
                    nome_file, ritaglio = v['foto']
                    x = etichetta(alta(Image.open(ROOT / 'web/assets' / nome_file).convert('RGB').crop(ritaglio), 520), 'LA TUA FOTO')
                    y = etichetta(alta(Image.open(png).convert('RGB').crop(v['modello']), 520), 'MODELLO 3D')
                    c = Image.new('RGB', (x.width + y.width + 12, 520), 'white')
                    c.paste(x, (0, 0))
                    c.paste(y, (x.width + 12, 0))
                    c.save(out / f'{nome}-confronto.jpg', quality=93)
                print('fatto', nome, flush=True)
            print('errori:', errori[:3])
    finally:
        server.terminate()


if __name__ == '__main__':
    main()
