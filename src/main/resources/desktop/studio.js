/* Studio: interfaccia a tutto schermo e strumenti CAD sopra il planner. */
(function () {
  const start = () => {
  const $ = s => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const stage = $('#plannerStage'), wrap = $('#plannerCanvasWrap'), app = $('.planner-app');
  const D = Math.PI / 180;
  const r1 = v => Math.round(v * 10) / 10;
  const prefs = window.mjPrefs;
  const UNIT = () => ({ mm: 10, cm: 1, m: .01 })[prefs.unit] || 1;
  const fmt = cm => String(Math.round(cm * UNIT() * 1000) / 1000 === 0 ? 0 : +(cm * UNIT()).toFixed(prefs.unit === 'm' ? 3 : 1));
  const withUnit = cm => fmt(cm) + ' ' + prefs.unit;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rw = () => +$('#roomW').value, rd = () => +$('#roomD').value;
  document.body.classList.add('mj-studio');

  // ---------- dati CAD: salvati con ogni ambiente e nella cronologia ----------
  const empty = () => ({ ents: [], nextId: 1, layer: 'Disegno', layers: [
    { name: 'Disegno', color: '#1f6feb', on: true, lock: false }, { name: 'Quote', color: '#c62828', on: true, lock: false },
    { name: 'Impianti', color: '#2e7d32', on: true, lock: false }, { name: 'Note', color: '#6a1b9a', on: true, lock: false }] });
  const cad = () => state.cad || (state.cad = empty());
  const layerOf = e => cad().layers.find(l => l.name === e.layer) || cad().layers[0];
  const clone = v => JSON.parse(JSON.stringify(v));
  const capture = roomCapture, load = roomLoad, apply = applyProjectData;
  roomCapture = () => Object.assign(capture(), { cad: clone(cad()) });
  roomLoad = d => { state.cad = d.cad ? clone(d.cad) : empty(); sel.clear(); cancel(); load(d); };
  applyProjectData = d => { state.cad = null; sel.clear(); cancel(); apply(d); };

  // ---------- geometria ----------
  const P = (x, y) => ({ x, y });
  const add = (a, b) => P(a.x + b.x, a.y + b.y), sub = (a, b) => P(a.x - b.x, a.y - b.y), mul = (a, k) => P(a.x * k, a.y * k);
  const len = a => Math.hypot(a.x, a.y), dist = (a, b) => len(sub(a, b)), unit = a => mul(a, 1 / (len(a) || 1));
  const mid = (a, b) => mul(add(a, b), .5), dot = (a, b) => a.x * b.x + a.y * b.y, cross = (a, b) => a.x * b.y - a.y * b.x;
  const rot = (p, c, a) => { const v = sub(p, c), co = Math.cos(a), si = Math.sin(a); return P(c.x + v.x * co - v.y * si, c.y + v.x * si + v.y * co); };
  const reflect = (p, a, b) => { const u = unit(sub(b, a)), v = sub(p, a); return add(a, sub(mul(u, 2 * dot(v, u)), v)); };
  function meet(a, b, c, d) { // punto d'incontro delle due rette, con i parametri su ciascuna
    const r = sub(b, a), s = sub(d, c), k = cross(r, s);
    if (Math.abs(k) < 1e-9) return null;
    const t = cross(sub(c, a), s) / k, u = cross(sub(c, a), r) / k;
    return { p: add(a, mul(r, t)), t, u };
  }
  function circumcircle(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (Math.abs(d) < 1e-6) return null;
    const q = p => p.x * p.x + p.y * p.y;
    const o = P((q(a) * (b.y - c.y) + q(b) * (c.y - a.y) + q(c) * (a.y - b.y)) / d, (q(a) * (c.x - b.x) + q(b) * (a.x - c.x) + q(c) * (b.x - a.x)) / d);
    return { c: o, r: dist(o, a) };
  }
  function arcPoints([a, b, c], n = 48) {
    const k = circumcircle(a, b, c);
    if (!k) return [a, c];
    const ang = p => Math.atan2(p.y - k.c.y, p.x - k.c.x), norm = v => (v % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    const a0 = ang(a), sb = norm(ang(b) - a0), sc = norm(ang(c) - a0), sweep = sb < sc ? sc : sc - 2 * Math.PI;
    return Array.from({ length: n + 1 }, (_, i) => P(k.c.x + k.r * Math.cos(a0 + sweep * i / n), k.c.y + k.r * Math.sin(a0 + sweep * i / n)));
  }
  const circlePoints = (c, r, n = 72) => Array.from({ length: n + 1 }, (_, i) => P(c.x + r * Math.cos(i * 2 * Math.PI / n), c.y + r * Math.sin(i * 2 * Math.PI / n)));
  const area = pts => Math.abs(pts.reduce((s, p, i) => s + cross(p, pts[(i + 1) % pts.length]), 0)) / 2;
  // segmenti di un'entità (per disegno, selezione, snap, 3D)
  function path(e) {
    if (e.t === 'line') return e.pts;
    if (e.t === 'pline') return e.closed ? [...e.pts, e.pts[0]] : e.pts;
    if (e.t === 'circle') return circlePoints(e.pts[0], dist(e.pts[0], e.pts[1]));
    if (e.t === 'arc') return arcPoints(e.pts);
    return [];
  }
  function dimParts(e) {
    const [a, b, c] = e.pts;
    if (e.t === 'dim') {
      const u = unit(sub(b, a)), n = P(-u.y, u.x), off = mul(n, dot(sub(c, a), n)), a2 = add(a, off), b2 = add(b, off);
      return { lines: [[a, a2], [b, b2], [a2, b2]], at: mid(a2, b2), text: withUnit(dist(a, b)) };
    }
    if (e.t === 'dimrad') return { lines: [[a, b]], at: mid(a, b), text: 'R ' + withUnit(dist(a, b)) };
    // angolo: a = vertice, b e c = lati
    const r = Math.min(dist(a, b), dist(a, c)) * .6, u = unit(sub(b, a)), v = unit(sub(c, a));
    const th = Math.atan2(cross(u, v), dot(u, v)), pts = Array.from({ length: 25 }, (_, i) => rot(add(a, mul(u, r)), a, th * i / 24));
    return { lines: [[a, b], [a, c], pts], at: pts[12], text: r1(Math.abs(th) / D) + '°' };
  }
  const isDim = e => e.t.startsWith('dim');
  const segments = e => (isDim(e) ? dimParts(e).lines : [path(e)]).flatMap(l => l.slice(1).map((p, i) => [l[i], p]));
  function segDist(p, [a, b]) { const v = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), v) / (dot(v, v) || 1))); return dist(p, add(a, mul(v, t))); }
  const hitDist = (e, p) => e.t === 'text' ? (p.x > e.pts[0].x - 4 && p.x < e.pts[0].x + e.s.length * e.h * .6 && Math.abs(p.y - e.pts[0].y + e.h / 3) < e.h ? 0 : 1e9)
    : Math.min(1e9, ...segments(e).map(s => segDist(p, s)));

  // pezzi, porte, finestre e muri del planner come rettangoli (per snap, stampa e DXF)
  const boxes = () => [...state.items, ...state.markers, ...(state.walls || [])].map(i => {
    const c = P(i.x, i.y), a = (i.rot || 0) * D;
    return { item: i, pts: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => rot(P(i.x + x * i.w / 2, i.y + y * i.d / 2), c, a)) };
  });
  const roomPts = () => [P(0, 0), P(rw(), 0), P(rw(), rd()), P(0, rd())];

  // ---------- schermo <-> centimetri ----------
  const svg = document.createElementNS(NS, 'svg'); svg.id = 'mjCad';
  document.body.append(svg);
  const origin = () => { const r = $('#room'), b = r.getBoundingClientRect(); return P(b.left + r.clientLeft, b.top + r.clientTop); };
  const toScreen = p => add(origin(), mul(p, scale));
  const toCm = ev => mul(sub(P(ev.clientX, ev.clientY), origin()), 1 / scale);
  const pan = P(0, 0);
  const applyPan = () => { // la tavola non può uscire del tutto dallo schermo, e le quote la seguono
    const limit = (v, size) => Math.max(-size, Math.min(size, v)), z = Math.max(1, state.zoom);
    pan.x = limit(pan.x, innerWidth * .6 * z); pan.y = limit(pan.y, innerHeight * .6 * z);
    stage.style.setProperty('--px', pan.x + 'px'); stage.style.setProperty('--py', pan.y + 'px');
    if (state.view === '2d') drawDimensions2D(rw(), rd());
    draw();
  };
  function fit() { // zoom 1 e stanza al centro, senza far scorrere la pagina
    pan.x = pan.y = 0; state.zoom = 1;
    wrap.scrollLeft = wrap.scrollTop = stage.scrollLeft = stage.scrollTop = 0;
    layoutRoom(); renderItems(); applyPan();
  }

  // ---------- stato degli strumenti ----------
  const sel = new Set();
  let tool = null, pts = [], cursor = P(0, 0), snapMark = null, ortho = false, osnap = true, drag = null, last = null, copyBuf = null;
  const opts = { sides: 6, off: 20, fillet: 15, rows: 2, cols: 3, dx: 100, dy: 100, count: 6, angle: 360, text: 'Testo', h: 12 };
  const selected = () => cad().ents.filter(e => sel.has(e.id));
  const editable = e => { const l = layerOf(e); return l.on && !l.lock; };
  const push = o => { const e = Object.assign({ id: cad().nextId++, layer: cad().layer }, o); cad().ents.push(e); return e; };
  const make = o => { checkpoint(); return push(o); };
  const drop = list => { const ids = new Set(list.map(e => e.id)); cad().ents = cad().ents.filter(e => !ids.has(e.id)); ids.forEach(i => sel.delete(i)); };
  const transform = (list, f) => list.forEach(e => { e.pts = e.pts.map(f); });
  const copies = (list, f) => list.map(e => { const c = clone(e); c.id = cad().nextId++; c.pts = c.pts.map(f); cad().ents.push(c); return c; });
  const pick = p => [...cad().ents].reverse().filter(editable).map(e => [e, hitDist(e, p)]).filter(x => x[1] < 7 / scale).sort((a, b) => a[1] - b[1])[0]?.[0];

  // ---------- snap ----------
  function snapPoint(p, ref) {
    snapMark = null;
    if (ortho && ref) p = Math.abs(p.x - ref.x) > Math.abs(p.y - ref.y) ? P(p.x, ref.y) : P(ref.x, p.y);
    if (osnap) {
      const c = [];
      const corners = (list) => list.forEach((q, i) => { const n = list[(i + 1) % list.length]; c.push([q, 'fine'], [mid(q, n), 'medio']); });
      corners(roomPts());
      boxes().forEach(b => corners(b.pts));
      const segs = [];
      cad().ents.filter(e => layerOf(e).on).forEach(e => {
        if (e.t === 'line' || e.t === 'pline') { e.pts.forEach(q => c.push([q, 'fine'])); segments(e).forEach(s => { c.push([mid(...s), 'medio']); segs.push(s); }); }
        else if (e.t === 'circle') { const r = dist(...e.pts), o = e.pts[0]; c.push([o, 'centro']); [[r, 0], [-r, 0], [0, r], [0, -r]].forEach(([x, y]) => c.push([P(o.x + x, o.y + y), 'quadrante'])); }
        else if (e.t === 'arc') { const k = circumcircle(...e.pts); c.push([e.pts[0], 'fine'], [e.pts[2], 'fine']); if (k) c.push([k.c, 'centro']); }
      });
      const near = segs.filter(s => segDist(p, s) < 10 / scale);
      near.forEach((s, i) => near.slice(i + 1).forEach(t => { const m = meet(...s, ...t); if (m && m.t >= 0 && m.t <= 1 && m.u >= 0 && m.u <= 1) c.push([m.p, 'intersezione']); }));
      let best = 10 / scale;
      c.filter(x => prefs.kinds[x[1]]).forEach(([q, kind]) => { const d = dist(p, q); if (d < best) { best = d; snapMark = { p: q, kind }; } });
      if (snapMark) return snapMark.p;
    }
    const step = state.snap && state.snapStep !== 'off' ? (+state.snapStep || 20) : 0;
    return step ? P(Math.round(p.x / step) * step, Math.round(p.y / step) * step) : p;
  }

  // ---------- strumenti: ogni punto avanza il comando ----------
  const done = () => { pts = []; refresh(); };
  const needSel = () => { if (!selected().length) { say('Prima seleziona qualcosa del disegno.'); return false; } return true; };
  const ask = (label, key, length) => ({ label, key, length });
  const TOOLS = {
    select: { name: 'Seleziona', key: 'S', icon: '➤', hint: 'Clic per selezionare (Maiusc per aggiungere). Trascina per spostare.' },
    line: { name: 'Linea', key: 'L', icon: '╱', hint: 'Primo punto, poi i successivi. Invio o Esc per finire.', point() { if (pts.length > 1) { make({ t: 'line', pts: pts.slice(-2) }); pts = [pts[pts.length - 1]]; } } },
    pline: { name: 'Polilinea', key: 'PL', icon: '⌇', hint: 'Punti in sequenza. Invio per finire, C per chiudere.', point() {}, end(closed) { if (pts.length > 1) make({ t: 'pline', pts: pts.slice(), closed: !!closed }); done(); } },
    rect: { name: 'Rettang.', key: 'REC', icon: '▭', hint: 'Due angoli opposti (o @larghezza,altezza).', point() { if (pts.length === 2) { const [a, b] = pts; make({ t: 'pline', closed: true, pts: [a, P(b.x, a.y), b, P(a.x, b.y)] }); done(); } } },
    circle: { name: 'Cerchio', key: 'C', icon: '◯', hint: 'Centro, poi raggio (clic o numero).', point() { if (pts.length === 2) { make({ t: 'circle', pts: pts.slice() }); done(); } } },
    arc: { name: 'Arco', key: 'A', icon: '◠', hint: 'Tre punti: inizio, passaggio, fine.', point() { if (pts.length === 3) { make({ t: 'arc', pts: pts.slice() }); done(); } } },
    ellipse: { name: 'Ellisse', key: 'EL', icon: '⬭', hint: 'Centro, poi angolo del rettangolo che la contiene.', point() { if (pts.length === 2) { const [c, q] = pts; make({ t: 'pline', closed: true, pts: circlePoints(c, 1).slice(1).map(p => P(c.x + (p.x - c.x) * Math.abs(q.x - c.x), c.y + (p.y - c.y) * Math.abs(q.y - c.y))) }); done(); } } },
    polygon: { name: 'Poligono', key: 'POL', icon: '⬡', opts: [ask('Lati', 'sides')], hint: 'Centro, poi un vertice.', point() { if (pts.length === 2) { const [c, v] = pts, n = Math.max(3, Math.min(64, Math.round(opts.sides))); make({ t: 'pline', closed: true, pts: Array.from({ length: n }, (_, i) => rot(v, c, i * 2 * Math.PI / n)) }); done(); } } },
    text: { name: 'Testo', key: 'T', icon: 'T', opts: [ask('Testo', 'text'), ask('Altezza', 'h', 1)], hint: 'Scrivi il testo qui sopra, poi clicca dove metterlo.', point() { make({ t: 'text', pts: [pts[0]], s: String(opts.text), h: +opts.h || 12 }); done(); } },
    dim: { name: 'Quota', key: 'DIM', icon: '↔', hint: 'Due punti, poi la posizione della quota.', point() { if (pts.length === 3) { make({ t: 'dim', pts: pts.slice(), layer: 'Quote' }); done(); } } },
    dimrad: { name: 'Raggio', key: 'DRA', icon: 'R', hint: 'Clic su un cerchio o un arco.', pick(e, p) { const k = e.t === 'circle' ? { c: e.pts[0], r: dist(...e.pts) } : e.t === 'arc' ? circumcircle(...e.pts) : null; if (!k) return say('Serve un cerchio o un arco.'); make({ t: 'dimrad', pts: [k.c, add(k.c, mul(unit(sub(p, k.c)), k.r))], layer: 'Quote' }); refresh(); } },
    dimang: { name: 'Angolo', key: 'DAN', icon: '∠', hint: 'Vertice, poi un punto su ciascun lato.', point() { if (pts.length === 3) { make({ t: 'dimang', pts: pts.slice(), layer: 'Quote' }); done(); } } },
    area: { name: 'Area', key: 'AA', icon: '▨', hint: 'Clicca gli angoli, Invio per il risultato.', point() {}, end() { if (pts.length > 2) { const per = pts.reduce((s, p, i) => s + dist(p, pts[(i + 1) % pts.length]), 0); say(`Area ${(area(pts) / 10000).toFixed(2)} m² · perimetro ${(per / 100).toFixed(2)} m`); } done(); } },
    move: { name: 'Sposta', key: 'M', icon: '✥', mod: true, hint: 'Punto base, poi destinazione.', point() { if (pts.length === 2) { checkpoint(); const v = sub(pts[1], pts[0]); transform(selected(), p => add(p, v)); setTool('select'); } } },
    copy: { name: 'Copia', key: 'CO', icon: '⧉', mod: true, hint: 'Punto base, poi ogni destinazione. Esc per finire.', point() { if (pts.length === 2) { checkpoint(); const v = sub(pts[1], pts[0]); copies(selected(), p => add(p, v)); pts.pop(); refresh(); } } },
    rotate: { name: 'Ruota', key: 'RO', icon: '⟳', mod: true, hint: 'Centro, poi direzione (o scrivi i gradi).', point() { if (pts.length === 2) rotateBy(Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x)); } },
    scale: { name: 'Scala', key: 'SC', icon: '⤡', mod: true, hint: 'Punto base, poi scrivi il fattore (es. 1.5).', point() {} },
    mirror: { name: 'Specchia', key: 'MI', icon: '⇋', mod: true, hint: 'Due punti dell’asse di simmetria.', point() { if (pts.length === 2) { checkpoint(); copies(selected(), p => reflect(p, pts[0], pts[1])); setTool('select'); } } },
    offset: { name: 'Offset', key: 'O', icon: '⫽', opts: [ask('Distanza', 'off', 1)], hint: 'Clic vicino a una linea, polilinea o cerchio, dal lato voluto.', pick(e, p) { offset(e, p); } },
    trim: { name: 'Taglia', key: 'TR', icon: '✂', hint: 'Clic sul tratto di linea da eliminare.', pick(e, p) { trim(e, p); } },
    extend: { name: 'Estendi', key: 'EX', icon: '⇥', hint: 'Clic vicino all’estremo di linea da prolungare.', pick(e, p) { extend(e, p); } },
    fillet: { name: 'Raccordo', key: 'F', icon: '╭', opts: [ask('Raggio', 'fillet', 1)], hint: 'Clic su due linee, sul tratto da tenere.', two(a, pa, b, pb) { corner(a, pa, b, pb, false); } },
    chamfer: { name: 'Smusso', key: 'CHA', icon: '◣', opts: [ask('Distanza', 'fillet', 1)], hint: 'Clic su due linee, sul tratto da tenere.', two(a, pa, b, pb) { corner(a, pa, b, pb, true); } }
  };
  const ACTIONS = {
    array: { name: 'Serie', key: 'AR', icon: '▦', opts: [ask('Righe', 'rows'), ask('Colonne', 'cols'), ask('Passo X', 'dx', 1), ask('Passo Y', 'dy', 1)], run() {
      if (!needSel()) return; checkpoint(); const list = selected();
      for (let r = 0; r < Math.min(50, opts.rows); r++) for (let c = 0; c < Math.min(50, opts.cols); c++) if (r || c) copies(list, p => add(p, P(c * opts.dx, -r * opts.dy)));
    } },
    polar: { name: 'Polare', key: 'ARP', icon: '✺', opts: [ask('Copie', 'count'), ask('Angolo °', 'angle')], run() {
      if (!needSel()) return; checkpoint(); const list = selected(), all = list.flatMap(path).concat(list.flatMap(e => e.pts));
      const c = P(rw() / 2, rd() / 2), n = Math.max(2, Math.min(72, Math.round(opts.count))), step = opts.angle * D / (Math.abs(opts.angle) >= 360 ? n : n - 1);
      if (all.length) for (let i = 1; i < n; i++) copies(list, p => rot(p, c, step * i));
      say('Serie attorno al centro della stanza.');
    } },
    join: { name: 'Unisci', key: 'J', icon: '⛓', run() { join(); } },
    explode: { name: 'Esplodi', key: 'X', icon: '✱', run() { if (!needSel()) return; checkpoint(); selected().filter(e => e.t === 'pline').forEach(e => { segments(e).forEach(s => push({ t: 'line', pts: s, layer: e.layer })); drop([e]); }); } },
    erase: { name: 'Cancella', key: 'E', icon: '⌫', run() { if (sel.size) { checkpoint(); drop(selected()); } else deleteSelected2D(); } }
  };
  function rotateBy(a) { checkpoint(); transform(selected(), p => rot(p, pts[0], a)); setTool('select'); }
  function offset(e, p) {
    const d = Math.abs(+opts.off) || 0;
    if (!d) return;
    if (e.t === 'circle') { const [c, q] = e.pts, r = dist(c, q), nr = dist(c, p) > r ? r + d : r - d; if (nr > 0) make({ t: 'circle', pts: [c, add(c, P(nr, 0))], layer: e.layer }); return refresh(); }
    if (e.t !== 'line' && e.t !== 'pline') return say('Offset: linee, polilinee e cerchi.');
    const segs = segments(e), near = segs.reduce((a, b) => segDist(p, b) < segDist(p, a) ? b : a);
    const side = Math.sign(cross(sub(near[1], near[0]), sub(p, near[0]))) || 1;
    const moved = segs.map(([a, b]) => { const u = unit(sub(b, a)), n = mul(P(-u.y, u.x), side * d); return [add(a, n), add(b, n)]; });
    const joint = (s, t) => meet(...s, ...t)?.p || s[1];
    const closed = e.t === 'pline' && e.closed;
    const out = closed ? moved.map((s, i) => joint(moved[(i + moved.length - 1) % moved.length], s))
      : [moved[0][0], ...moved.slice(1).map((s, i) => joint(moved[i], s)), moved[moved.length - 1][1]];
    make(e.t === 'line' ? { t: 'line', pts: out, layer: e.layer } : { t: 'pline', pts: out, closed, layer: e.layer });
    refresh();
  }
  // parametri, lungo la linea, in cui incontra il resto del disegno e i muri della stanza
  function cuts(e, infinite) {
    const [a, b] = e.pts, room = roomPts();
    const others = cad().ents.filter(o => o !== e && !isDim(o) && o.t !== 'text' && layerOf(o).on).flatMap(segments).concat(room.map((q, i) => [q, room[(i + 1) % 4]]));
    return others.map(s => meet(a, b, ...s)).filter(m => m && m.u >= -1e-6 && m.u <= 1 + 1e-6 && (infinite || (m.t > 1e-6 && m.t < 1 - 1e-6))).map(m => m.t).sort((x, y) => x - y);
  }
  function trim(e, p) {
    if (e.t !== 'line') return say('Taglia lavora sulle linee (usa Esplodi sulle polilinee).');
    const [a, b] = e.pts, v = sub(b, a), t = dot(sub(p, a), v) / dot(v, v), all = cuts(e);
    if (!all.length) return say('Questa linea non incrocia nulla.');
    const lo = Math.max(0, ...all.filter(x => x < t)), hi = Math.min(1, ...all.filter(x => x > t));
    checkpoint(); drop([e]);
    if (lo > 1e-4) push({ t: 'line', pts: [a, add(a, mul(v, lo))], layer: e.layer });
    if (hi < 1 - 1e-4) push({ t: 'line', pts: [add(a, mul(v, hi)), b], layer: e.layer });
    refresh();
  }
  function extend(e, p) {
    if (e.t !== 'line') return say('Estendi lavora sulle linee.');
    const [a, b] = e.pts, end = dist(p, b) < dist(p, a), all = cuts(e, true);
    const t = end ? all.find(x => x > 1 + 1e-6) : [...all].reverse().find(x => x < -1e-6);
    if (t === undefined) return say('Non c’è niente da raggiungere in quella direzione.');
    checkpoint(); e.pts = end ? [a, add(a, mul(sub(b, a), t))] : [add(a, mul(sub(b, a), t)), b]; refresh();
  }
  function corner(a, pa, b, pb, chamfer) {
    if (a === b || a.t !== 'line' || b.t !== 'line') return say('Servono due linee diverse.');
    const m = meet(...a.pts, ...b.pts);
    if (!m) return say('Le linee sono parallele.');
    const side = (e, p) => { const u = unit(sub(e.pts[1], e.pts[0])), s = Math.sign(dot(sub(p, m.p), u)) || 1, dir = mul(u, s); return { dir, far: dot(sub(e.pts[0], m.p), dir) > dot(sub(e.pts[1], m.p), dir) ? e.pts[0] : e.pts[1] }; };
    const A = side(a, pa), B = side(b, pb), r = Math.max(0, +opts.fillet || 0), th = Math.acos(Math.max(-1, Math.min(1, dot(A.dir, B.dir))));
    const d = chamfer ? r : r / Math.tan(th / 2);
    const ta = add(m.p, mul(A.dir, d)), tb = add(m.p, mul(B.dir, d));
    checkpoint();
    a.pts = [A.far, ta]; b.pts = [tb, B.far];
    if (r && chamfer) push({ t: 'line', pts: [ta, tb], layer: a.layer });
    else if (r) { const bis = unit(add(A.dir, B.dir)), c = add(m.p, mul(bis, r / Math.sin(th / 2))); push({ t: 'arc', pts: [ta, sub(c, mul(bis, r)), tb], layer: a.layer }); }
    refresh();
  }
  function join() {
    const list = selected().filter(e => e.t === 'line' || (e.t === 'pline' && !e.closed));
    if (list.length < 2) return say('Seleziona almeno due linee che si toccano.');
    const chain = list.shift().pts.slice(), near = (p, q) => dist(p, q) < .5;
    let grew = true;
    while (grew && list.length) {
      grew = false;
      for (let i = 0; i < list.length; i++) {
        const q = list[i].pts, rev = q.slice().reverse(), end = chain[chain.length - 1];
        if (near(end, q[0])) chain.push(...q.slice(1)); else if (near(end, rev[0])) chain.push(...rev.slice(1));
        else if (near(chain[0], rev[rev.length - 1])) chain.unshift(...q.slice(0, -1)); else if (near(chain[0], q[0])) chain.unshift(...rev.slice(0, -1)); else continue;
        list.splice(i, 1); grew = true; break;
      }
    }
    if (list.length) return say('Alcune linee non si toccano: non ho unito nulla.');
    checkpoint();
    const closed = chain.length > 3 && near(chain[0], chain[chain.length - 1]);
    if (closed) chain.pop();
    drop(selected()); sel.add(push({ t: 'pline', pts: chain, closed }).id);
  }

  // ---------- disegno ----------
  const el = (name, a, parent = svg) => { const n = document.createElementNS(NS, name); for (const k in a) n.setAttribute(k, a[k]); parent.append(n); return n; };
  const d = list => list.map((p, i) => { const q = toScreen(p); return (i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); }).join('');
  function paint(e, color, width, dash) {
    const style = { stroke: color, 'stroke-width': width, fill: 'none', 'stroke-dasharray': dash || '' };
    if (e.t === 'text') { const q = toScreen(e.pts[0]); el('text', { x: q.x, y: q.y, fill: color, 'font-size': e.h * scale, class: 't' }).textContent = e.s; return; }
    if (isDim(e)) {
      const k = dimParts(e), q = toScreen(k.at);
      k.lines.forEach(l => el('path', { d: d(l), ...style, 'stroke-width': 1 }));
      el('text', { x: q.x, y: q.y - 4, fill: color, class: 'dim' }).textContent = k.text;
      return;
    }
    el('path', { d: d(path(e)), ...style });
  }
  function preview() {
    if (!tool || !pts.length || !TOOLS[tool].point) return;
    const all = [...pts, cursor], last2 = [pts[pts.length - 1], cursor];
    let e = { t: 'line', pts: last2 };
    if (tool === 'rect') e = { t: 'pline', closed: true, pts: [pts[0], P(cursor.x, pts[0].y), cursor, P(pts[0].x, cursor.y)] };
    else if (tool === 'circle' || tool === 'polygon') e = { t: 'circle', pts: [pts[0], cursor] };
    else if (tool === 'arc' && pts.length === 2) e = { t: 'arc', pts: all };
    else if (tool === 'dim' && pts.length === 2) e = { t: 'dim', pts: all };
    else if (tool === 'pline' || tool === 'area') e = { t: 'pline', pts: all, closed: tool === 'area' };
    else if ((tool === 'move' || tool === 'copy') && selected().length) selected().forEach(s => paint({ ...s, pts: s.pts.map(p => add(p, sub(cursor, pts[0]))) }, '#e8590c', 1, '4 3'));
    paint(e, '#e8590c', 1.2, '6 4');
    const q = toScreen(cursor), v = sub(cursor, pts[pts.length - 1]);
    el('text', { x: q.x + 14, y: q.y - 10, class: 'live' }).textContent = `${withUnit(len(v))}  ∠${r1((-Math.atan2(v.y, v.x) / D + 360) % 360)}°`;
  }
  function draw() {
    svg.textContent = '';
    const on = state.view === '2d' && !$('#mjView.open');
    svg.style.display = on ? '' : 'none';
    if (!on || !$('#room')) return;
    cad().ents.forEach(e => { const l = layerOf(e); if (l.on) paint(e, sel.has(e.id) ? '#ff8c00' : l.color, (sel.has(e.id) ? 1.6 : 1) * prefs.lineWidth, sel.has(e.id) ? '7 3' : ''); });
    preview();
    if (drag && drag.box) { const a = toScreen(drag.box), b = toScreen(drag.to), cross_ = b.x < a.x; el('rect', { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y), class: cross_ ? 'selbox crossing' : 'selbox' }); }
    if (tool !== 'select' && tool) {
      const q = toScreen(cursor);
      if (prefs.crosshair) el('path', { d: `M0 ${q.y}H${innerWidth}M${q.x} 0V${innerHeight}`, class: 'cross' });
      if (snapMark) { el('rect', { x: q.x - 6, y: q.y - 6, width: 12, height: 12, class: 'osnap' }); el('text', { x: q.x + 10, y: q.y + 20, class: 'live' }).textContent = snapMark.kind; }
    }
  }

  // ---------- puntatore ----------
  const inside = (p, poly) => poly.reduce((c, a, i) => { const b = poly[(i + 1) % poly.length]; return (a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x ? !c : c; }, false);
  function boxSelect(a, b) { // da sinistra a destra: solo ciò che è dentro; al contrario: anche ciò che tocca
    if (dist(a, b) * scale < 5) return;
    const lo = P(Math.min(a.x, b.x), Math.min(a.y, b.y)), hi = P(Math.max(a.x, b.x), Math.max(a.y, b.y));
    const within = p => p.x >= lo.x && p.x <= hi.x && p.y >= lo.y && p.y <= hi.y, c = [lo, P(hi.x, lo.y), hi, P(lo.x, hi.y)];
    const touches = s => s.some(within) || c.some((q, i) => { const m = meet(...s, q, c[(i + 1) % 4]); return m && m.t >= 0 && m.t <= 1 && m.u >= 0 && m.u <= 1; });
    cad().ents.filter(editable).forEach(e => {
      const all = e.t === 'text' ? e.pts : segments(e).flat();
      if (b.x < a.x ? (e.t === 'text' ? within(e.pts[0]) : segments(e).some(touches)) : all.every(within)) sel.add(e.id);
    });
    refresh();
  }
  function feed(p) {
    const t = TOOLS[tool];
    if (!t || !t.point) return;
    pts.push(p); last = p; t.point(); refresh();
  }
  let first = null, mark = null;
  // tocco: il primo dito di un pizzico non deve lasciare segni
  function cancelTouch() {
    drag = null;
    if (mark) { if (cad().nextId !== mark.id) undo2D(); if (pts.length > mark.pts) pts.length = mark.pts; first = mark.first; mark = null; }
    refresh();
  }
  function gesture(x, y, dx, dy, k) { // due dita: sposta e ingrandisce
    const before = toCm({ clientX: x - dx, clientY: y - dy });
    zoom2D(k);
    const after = toScreen(before);
    pan.x += x - after.x; pan.y += y - after.y; applyPan();
  }
  wrap.parentElement.addEventListener('contextmenu', ev => ev.preventDefault());
  window.addEventListener('pointerdown', ev => {
    if (state.view !== '2d' || ev.target.closest('.mj-ui, #mjBar, #mjView, .planner-sidebar, #selectionEditor, .room-tabs, .modal, [role=dialog]')) return;
    if (!ev.target.closest('#plannerStage, #plannerCanvasWrap, #mjCad')) return;
    if (ev.button === 1 || ev.button === 2) { drag = { pan: true, from: P(ev.clientX, ev.clientY) }; ev.preventDefault(); ev.stopPropagation(); return; }
    const raw = toCm(ev), t = TOOLS[tool];
    if (prefs.mode === 'basic') { // versione semplice: sui mobili agisce il planner, sul vuoto si sposta la tavola
      if ([$('#room'), stage, wrap].includes(ev.target) && !boxes().some(b => inside(raw, b.pts))) {
        ev.preventDefault(); ev.stopPropagation(); // un dito sul vuoto non sposta nulla: per muovere la tavola ce ne vogliono due
        if (state.selected != null) { state.selected = null; renderItems(); }
      }
      return;
    }
    mark = { pts: pts.length, first, id: cad().nextId };
    if (tool === 'select') {
      const e = pick(raw);
      if (!e) {
        if (!ev.shiftKey) { sel.clear(); refresh(); }
        // sul vuoto: finestra di selezione; sui mobili il clic resta al planner
        const free = [$('#room'), stage, wrap].includes(ev.target) && !boxes().some(b => inside(raw, b.pts));
        if (free) { ev.preventDefault(); ev.stopPropagation(); if (state.selected != null) { state.selected = null; renderItems(); } drag = { box: raw, to: raw }; }
        return;
      }
      ev.preventDefault(); ev.stopPropagation();
      if (!ev.shiftKey && !sel.has(e.id)) sel.clear();
      sel.has(e.id) && ev.shiftKey ? sel.delete(e.id) : sel.add(e.id);
      state.selected = null; drag = { from: raw, moved: false }; refresh();
      return;
    }
    ev.preventDefault(); ev.stopPropagation();
    if (t.pick || t.two) {
      const e = pick(raw);
      if (!e) return say('Clicca su una linea del disegno.');
      if (t.pick) return t.pick(e, raw);
      if (!first) { first = [e, raw]; sel.clear(); sel.add(e.id); say('Ora clicca la seconda linea.'); return draw(); }
      t.two(first[0], first[1], e, raw); first = null; sel.clear(); return draw();
    }
    feed(snapPoint(raw, pts[pts.length - 1]));
  }, true);
  window.addEventListener('pointermove', ev => {
    if (state.view !== '2d') return;
    if (drag && drag.pan) { pan.x += ev.clientX - drag.from.x; pan.y += ev.clientY - drag.from.y; drag.from = P(ev.clientX, ev.clientY); return applyPan(); }
    if (!$('#room')) return;
    if (drag && drag.box) { drag.to = toCm(ev); return draw(); }
    cursor = snapPoint(toCm(ev), pts[pts.length - 1]);
    coords.textContent = `X ${fmt(cursor.x)}   Y ${withUnit(rd() - cursor.y)}`;
    if (drag && sel.size) {
      const v = sub(toCm(ev), drag.from);
      if (!drag.moved && len(v) * scale < 4) return;
      if (!drag.moved) checkpoint();
      drag.moved = true; transform(selected().filter(editable), p => add(p, v)); drag.from = toCm(ev);
    }
    draw();
  });
  window.addEventListener('pointerup', () => { const box = drag && drag.box && drag; drag = null; if (box) boxSelect(box.box, box.to); setTimeout(draw, 30); });
  window.addEventListener('wheel', ev => {
    if (state.view !== '2d' || !ev.target.closest('#plannerStage, #plannerCanvasWrap')) return;
    ev.preventDefault(); ev.stopPropagation();
    const before = toCm(ev);
    zoom2D(ev.deltaY < 0 ? 1.12 : 1 / 1.12);
    const after = toScreen(before);
    pan.x += ev.clientX - after.x; pan.y += ev.clientY - after.y; applyPan();
  }, { passive: false, capture: true });

  // ---------- comandi ----------
  function cancel() { pts = []; first = null; snapMark = null; }
  function setTool(name) {
    const t = TOOLS[name];
    if (t.mod && !needSel()) return;
    cancel(); tool = name;
    if (name !== 'select') { state.selected = null; if (state.view !== '2d') view('2d'); renderItems(); }
    document.body.classList.toggle('mj-drawing', name !== 'select');
    showOpts(t); say(t.hint); refresh();
  }
  function run(name) {
    const a = ACTIONS[name];
    if (a.opts && optsFor !== a) { showOpts(a); return say('Imposta i valori e premi Applica (o Invio).'); }
    a.run(); refresh();
  }
  let optsFor = null;
  function showOpts(t) {
    optsFor = t;
    optsBox.innerHTML = (t.opts || []).map(o => `<label>${o.label}${o.length ? ' ' + prefs.unit : ''}<input data-o="${o.key}" ${o.length ? 'data-len="1"' : ''} value="${esc(o.length ? fmt(opts[o.key]) : opts[o.key])}" ${o.key === 'text' ? 'size="24"' : 'size="6"'}></label>`).join('') + (t.run ? '<button>Applica</button>' : '');
    optsBox.style.display = t.opts ? 'flex' : 'none';
    optsBox.querySelectorAll('input').forEach(i => i.oninput = () => { opts[i.dataset.o] = i.dataset.o === 'text' ? i.value : (parseFloat(i.value.replace(',', '.')) || 0) / (i.dataset.len ? UNIT() : 1); });
    const b = optsBox.querySelector('button'); if (b) b.onclick = () => { t.run(); refresh(); };
  }
  // riga di comando: sigle (L, REC, TR…), coordinate "x,y", "@dx,dy", "@lunghezza<angolo" o una misura
  function command(text) {
    const s = text.trim().toUpperCase().replace(/\s+/g, '');
    if (!s) { const t = TOOLS[tool]; if (t.end) t.end(); else if (pts.length) done(); else if (optsFor && optsFor.run) { optsFor.run(); refresh(); } else setTool('select'); return; }
    if (s === 'C' && tool === 'pline' && pts.length > 2) return TOOLS.pline.end(true);
    const tl = Object.keys(TOOLS).find(k => TOOLS[k].key === s), ac = Object.keys(ACTIONS).find(k => ACTIONS[k].key === s);
    if (tl) return setTool(tl);
    if (ac) return run(ac);
    if (s === 'U') return undo2D(), refresh();
    const num = v => parseFloat(v) / UNIT(), raw = v => parseFloat(v), base = pts[pts.length - 1] || last || P(0, rd());
    let m;
    if ((m = s.match(/^@(-?[\d.]+)<(-?[\d.]+)$/))) return feed(add(base, P(num(m[1]) * Math.cos(raw(m[2]) * D), -num(m[1]) * Math.sin(raw(m[2]) * D))));
    if ((m = s.match(/^@(-?[\d.]+)[,;](-?[\d.]+)$/))) return feed(add(base, P(num(m[1]), -num(m[2]))));
    if ((m = s.match(/^(-?[\d.]+)[,;](-?[\d.]+)$/))) return feed(P(num(m[1]), rd() - num(m[2])));
    if (/^-?[\d.]+$/.test(s) && pts.length) {
      const v = tool === 'rotate' || tool === 'scale' ? raw(s) : num(s);
      if (tool === 'rotate') return rotateBy(-v * D);
      if (tool === 'scale') { if (v > 0) { checkpoint(); transform(selected(), p => add(pts[0], mul(sub(p, pts[0]), v))); selected().forEach(e => { if (e.h) e.h *= v; }); setTool('select'); } return; }
      return feed(add(base, mul(unit(sub(cursor, base)), v))); // distanza nella direzione del mouse
    }
    say('Comando sconosciuto: ' + text);
  }

  // ---------- DXF (R12, unità = cm) ----------
  function dxfOut() {
    const out = ['0', 'SECTION', '2', 'ENTITIES'];
    const g = (...a) => out.push(...a.map(String));
    const poly = (list, closed, layer) => { g(0, 'POLYLINE', 8, layer, 66, 1, 70, closed ? 1 : 0); list.forEach(p => g(0, 'VERTEX', 8, layer, 10, p.x.toFixed(3), 20, (rd() - p.y).toFixed(3))); g(0, 'SEQEND'); };
    const line = (a, b, layer) => g(0, 'LINE', 8, layer, 10, a.x.toFixed(3), 20, (rd() - a.y).toFixed(3), 11, b.x.toFixed(3), 21, (rd() - b.y).toFixed(3));
    const text = (p, h, s, layer) => g(0, 'TEXT', 8, layer, 10, p.x.toFixed(3), 20, (rd() - p.y).toFixed(3), 40, h, 1, s.replace(/°/g, '%%d'));
    poly(roomPts(), true, 'Stanza');
    boxes().forEach(b => poly(b.pts, true, state.items.includes(b.item) ? 'Arredi' : 'Aperture_Muri'));
    cad().ents.forEach(e => {
      if (e.t === 'line') line(...e.pts, e.layer);
      else if (e.t === 'pline') poly(e.pts, e.closed, e.layer);
      else if (e.t === 'circle') g(0, 'CIRCLE', 8, e.layer, 10, e.pts[0].x.toFixed(3), 20, (rd() - e.pts[0].y).toFixed(3), 40, dist(...e.pts).toFixed(3));
      else if (e.t === 'arc') poly(path(e), false, e.layer);
      else if (e.t === 'text') text(e.pts[0], e.h, e.s, e.layer);
      else { const k = dimParts(e); k.lines.forEach(l => poly(l, false, e.layer)); text(k.at, 8, k.text, e.layer); }
    });
    g(0, 'ENDSEC', 0, 'EOF');
    downloadBlob(new Blob([out.join('\r\n')], { type: 'application/dxf' }), 'majora-disegno.dxf');
  }
  function dxfIn(textFile) {
    const raw = textFile.split(/\r?\n/), rows = [];
    for (let i = 0; i + 1 < raw.length; i += 2) rows.push([+raw[i], raw[i + 1].trim()]);
    const list = []; let cur = null, inside = false, poly = null;
    rows.forEach(([code, v]) => {
      if (code === 2 && v === 'ENTITIES') inside = true;
      else if (inside && code === 0) { if (v === 'ENDSEC') inside = false; cur = { type: v, v: {}, xy: [] }; list.push(cur); }
      else if (cur) { if (code === 10) cur.xy.push([+v, 0]); else if (code === 20 && cur.xy.length) cur.xy[cur.xy.length - 1][1] = +v; else cur.v[code] = v; }
    });
    const q = ([x, y]) => P(x, rd() - y);
    checkpoint();
    let n = 0;
    list.forEach(e => {
      const o = e.xy[0] && q(e.xy[0]);
      let made = null;
      if (e.type === 'LINE') made = { t: 'line', pts: [o, q([+e.v[11], +e.v[21]])] };
      else if (e.type === 'CIRCLE') made = { t: 'circle', pts: [o, add(o, P(+e.v[40], 0))] };
      else if (e.type === 'ARC') { const r = +e.v[40], a0 = +e.v[50] * D; let a1 = +e.v[51] * D; if (a1 < a0) a1 += 2 * Math.PI; made = { t: 'arc', pts: [a0, (a0 + a1) / 2, a1].map(a => add(o, P(r * Math.cos(a), -r * Math.sin(a)))) }; }
      else if (e.type === 'LWPOLYLINE') made = { t: 'pline', pts: e.xy.map(q), closed: !!(+e.v[70] & 1) };
      else if (e.type === 'TEXT') made = { t: 'text', pts: [o], s: e.v[1] || '', h: +e.v[40] || 10 };
      else if (e.type === 'POLYLINE') poly = { t: 'pline', pts: [], closed: !!(+e.v[70] & 1) };
      else if (e.type === 'VERTEX' && poly) poly.pts.push(o);
      else if (e.type === 'SEQEND') { made = poly; poly = null; }
      if (made && made.pts.length && made.pts.every(p => isFinite(p.x) && isFinite(p.y))) { push(made); n++; }
    });
    refresh(); say(n ? `Importati ${n} elementi.` : 'Nel file non ho trovato elementi leggibili.');
  }

  // ---------- tavola in scala ----------
  function plot(ratio) {
    const k = 10 / ratio; // mm di carta per cm reale
    const line = (l, color = '#000', w = .25) => `<path d="${l.map((p, i) => (i ? 'L' : 'M') + (p.x * k).toFixed(2) + ' ' + (p.y * k).toFixed(2)).join('')}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
    const txt = (p, s, h, color = '#000') => `<text x="${p.x * k}" y="${p.y * k}" font-size="${h}" fill="${color}">${esc(s)}</text>`;
    let body = line([...roomPts(), P(0, 0)], '#000', .8);
    boxes().forEach(b => { body += line([...b.pts, b.pts[0]], '#000', .3); if (state.items.includes(b.item)) body += txt(P(b.item.x - b.item.w / 3, b.item.y), b.item.name, 2.2); });
    cad().ents.filter(e => layerOf(e).on).forEach(e => {
      const c = layerOf(e).color;
      if (e.t === 'text') body += txt(e.pts[0], e.s, e.h * k, c);
      else if (isDim(e)) { const q = dimParts(e); body += q.lines.map(l => line(l, c, .18)).join('') + txt(q.at, q.text, 2.5, c); }
      else body += line(path(e), c);
    });
    body += txt(P(0, -28), `${rw()} cm`, 3) + txt(P(rw() + 8, rd() / 2), `${rd()} cm`, 3);
    const m = 20 / k, W = (rw() + m * 2) * k, H = (rd() + m * 2) * k;
    let sheet = $('#mjPrint');
    sheet.innerHTML = `<h2>Majora · Pianta in scala 1:${ratio}</h2><svg xmlns="${NS}" width="${W}mm" height="${H}mm" viewBox="${-m * k} ${-m * k} ${W} ${H}">${body}</svg><p>Stampare al 100% (senza adattare alla pagina). ${new Date().toLocaleDateString('it-IT')}</p>`;
    document.body.classList.add('mj-quote');
    addEventListener('afterprint', () => document.body.classList.remove('mj-quote'), { once: true });
    print();
  }

  // ---------- 3D: stili di visualizzazione, sezione, disegno a terra ----------
  let mode3d = 'ombreggiato', section = 100;
  function decorate() {
    if (!three.inited) return;
    if (three.cadGroup) three.scene.remove(three.cadGroup);
    three.cadGroup = new THREE.Group(); three.scene.add(three.cadGroup);
    cad().ents.filter(e => layerOf(e).on && e.t !== 'text').forEach(e => {
      (isDim(e) ? dimParts(e).lines : [path(e)]).forEach(l => three.cadGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(l.map(p => new THREE.Vector3(p.x, 1.5, p.y))), new THREE.LineBasicMaterial({ color: layerOf(e).color }))));
    });
    const meshes = [];
    three.group.traverse(o => { if (o.isMesh) meshes.push(o); });
    meshes.forEach(o => {
      [].concat(o.material).forEach(m => { m.wireframe = mode3d === 'filo'; });
      o.children.filter(c => c.userData.mjEdge).forEach(c => o.remove(c));
      if (mode3d === 'spigoli') { const l = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 30), new THREE.LineBasicMaterial({ color: 0x1b1b1b })); l.userData.mjEdge = true; l.raycast = () => {}; o.add(l); }
    });
    three.renderer.clippingPlanes = section >= 100 ? [] : [new THREE.Plane(new THREE.Vector3(0, 0, -1), rd() * section / 100)];
    wake3D();
  }
  const build = build3DScene, r3 = render3D;
  build3DScene = function () { build.apply(this, arguments); decorate(); };
  render3D = function () { r3.apply(this, arguments); if (three.inited && wrap.clientWidth) resizeThree(wrap.clientWidth, wrap.clientHeight); };
  function camera3d(dir) {
    if (!three.inited) return;
    const t = new THREE.Vector3(rw() / 2, 70, rd() / 2), span = Math.max(rw(), rd()) * 1.7;
    three.controls.target.copy(t);
    three.camera.position.copy(t).addScaledVector(new THREE.Vector3(...dir).normalize(), span);
    three.controls.update(); wake3D();
  }

  // ---------- interfaccia ----------
  const ui = (id, html) => { const n = document.createElement('div'); n.id = id; n.className = 'mj-ui'; n.innerHTML = html; document.body.append(n); return n; };
  const btn = (k, t, kind) => `<button data-${kind}="${k}" title="${t.name} (${t.key})"><i>${t.icon}</i><span>${t.name}</span><kbd>${t.key}</kbd></button>`;
  const group = (title, tools, actions = []) => `<h6>${title}</h6>` + tools.map(k => btn(k, TOOLS[k], 'tool')).join('') + actions.map(k => btn(k, ACTIONS[k], 'action')).join('');
  const rail = ui('mjRail', group('Disegna', ['select', 'line', 'pline', 'rect', 'circle', 'arc', 'ellipse', 'polygon', 'text']) + group('Quote', ['dim', 'dimrad', 'dimang', 'area'])
    + group('Modifica', ['move', 'copy', 'rotate', 'scale', 'mirror', 'offset', 'trim', 'extend', 'fillet', 'chamfer'], ['array', 'polar', 'join', 'explode', 'erase']));
  const side = ui('mjSide', `<button data-s="arredi">🛋 Arredi</button><button data-s="stanza">⌂ Stanza</button><button data-s="finiture">🎨 Finiture</button><button data-s="strumenti">🛠 Planner</button><button data-s="layers">☰ Livelli</button><button data-s="file">⇩ File</button>`);
  const viewSeg = ui('mjViews', `<button data-v="2d" class="on">2D</button><button data-v="3d">3D</button><button data-z="fit" title="Inquadra">⤢</button><button data-z="undo" title="Annulla">↶</button><button data-z="redo" title="Ripristina">↷</button><button data-z="full" title="Schermo intero (F11)">⛶</button>`);
  const bar3d = ui('mj3d', `<h6>Vista</h6>${[['Iso', '.62,.6,.95'], ['Alto', '0,1,.001'], ['Fronte', '0,.12,1'], ['Retro', '0,.12,-1'], ['Sinistra', '-1,.12,0'], ['Destra', '1,.12,0']].map(v => `<button data-cam="${v[1]}">${v[0]}</button>`).join('')}
    <h6>Stile</h6>${['ombreggiato', 'spigoli', 'filo'].map(m => `<button data-mode="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}<h6>Sezione</h6><input type="range" min="5" max="100" value="100" id="mjSection"><h6>Scena</h6><button data-pro="1">Luci, muri, export</button>`);
  const bottom = ui('mjBottom', `<div id="mjOpts"></div><div id="mjHint"></div><div class="line"><input id="mjCmd" placeholder="Comando o misura  (L, REC, TR…  100,50  @200<90)" autocomplete="off" spellcheck="false"><button id="mjOrtho" title="F8">Orto</button><button id="mjSnap" class="on" title="F3">Snap oggetti</button><button id="mjGrid" class="on" title="F7">Griglia</button><span id="mjXY">X 0   Y 0 cm</span></div>`);
  const panel = ui('mjPanel', '');
  ui('mjProps', '');
  const optsBox = $('#mjOpts'), coords = $('#mjXY'), cmd = $('#mjCmd'), hint = $('#mjHint');
  function say(s) { hint.textContent = s; }
  function refresh() {
    rail.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tool === tool));
    if (state.view === '3d') decorate();
    draw();
    properties();
  }
  const NAMES = { line: 'Linea', pline: 'Polilinea', circle: 'Cerchio', arc: 'Arco', text: 'Testo', dim: 'Quota', dimrad: 'Quota raggio', dimang: 'Quota angolo' };
  function properties() {
    const list = selected(), box = $('#mjProps');
    box.style.display = list.length && state.view === '2d' ? 'block' : 'none';
    if (!list.length) return;
    const e = list[0], one = list.length === 1;
    const total = list.filter(x => !isDim(x) && x.t !== 'text').flatMap(segments).reduce((s, [a, b]) => s + dist(a, b), 0);
    const field = (label, k, v) => `<label>${label}<input data-p="${k}" value="${esc(v)}"></label>`;
    box.innerHTML = `<h4>${one ? NAMES[e.t] : list.length + ' elementi'}</h4>`
      + (one && e.t === 'line' ? field('Lunghezza ' + prefs.unit, 'len', fmt(dist(...e.pts))) : '')
      + (one && e.t === 'circle' ? field('Raggio ' + prefs.unit, 'r', fmt(dist(...e.pts))) : '')
      + (one && e.t === 'text' ? field('Testo', 's', e.s) + field('Altezza ' + prefs.unit, 'h', fmt(e.h)) : '')
      + (total && !(one && e.t === 'line') ? `<p>Lunghezza totale: ${withUnit(total)}</p>` : '')
      + (one && (e.t === 'circle' || e.closed) ? `<p>Area: ${(area(path(e).slice(0, -1)) / 10000).toFixed(2)} m²</p>` : '')
      + `<label>Livello<select data-p="layer">${cad().layers.map(l => `<option ${l.name === e.layer ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label><button data-del="1">Cancella</button>`;
    box.querySelectorAll('[data-p]').forEach(i => i.onchange = () => {
      const k = i.dataset.p, n = parseFloat(i.value.replace(',', '.')) / UNIT();
      if (k === 'layer') { checkpoint(); list.forEach(x => x.layer = i.value); }
      else if (k === 's') { checkpoint(); e.s = i.value; }
      else if (n > 0) { checkpoint(); if (k === 'h') e.h = n; else e.pts[1] = add(e.pts[0], mul(unit(sub(e.pts[1], e.pts[0])), n)); }
      refresh();
    });
    box.querySelector('[data-del]').onclick = () => run('erase');
  }
  function view(v) {
    if (v === '3d') { setTool('select'); $('#view3d').click(); } else $('#view2d').click();
    if (v === '2d') setTimeout(() => { if (state.view === '2d') { layoutRoom(); renderItems(); refresh(); } }, 80); // rimette a posto le quote della stanza
    document.body.classList.toggle('mj-3d', state.view === '3d');
    viewSeg.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === state.view));
    bar3d.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === mode3d));
    refresh();
  }
  let drawer = null;
  function open(name) {
    drawer = drawer === name ? null : name;
    const planner = drawer && !['layers', 'file'].includes(drawer);
    app.classList.toggle('mj-drawer', !!planner);
    panel.style.display = drawer && !planner ? 'block' : 'none';
    if (planner) document.querySelectorAll('.planner-sidebar .tab-panel').forEach(p => p.classList.toggle('active', p.dataset.panel === drawer));
    side.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.s === drawer));
    if (drawer === 'layers') layersPanel();
    if (drawer === 'file') filePanel();
  }
  function layersPanel() {
    const c = cad();
    panel.innerHTML = `<h4>Livelli</h4>${c.layers.map((l, i) => `<div class="layer"><input type="radio" name="cur" data-i="${i}" ${l.name === c.layer ? 'checked' : ''} title="Livello attivo"><input type="color" data-c="${i}" value="${l.color}"><span>${esc(l.name)}</span><button data-on="${i}" title="Visibile">${l.on ? '👁' : '—'}</button><button data-lock="${i}" title="Blocca">${l.lock ? '🔒' : '🔓'}</button></div>`).join('')}
      <div class="layer"><input id="mjNewLayer" placeholder="Nuovo livello"><button id="mjAddLayer">Aggiungi</button></div><button id="mjToLayer">Sposta selezione sul livello attivo</button>`;
    panel.querySelectorAll('[data-i]').forEach(x => x.onchange = () => { c.layer = c.layers[x.dataset.i].name; });
    panel.querySelectorAll('[data-c]').forEach(x => x.onchange = () => { c.layers[x.dataset.c].color = x.value; refresh(); });
    panel.querySelectorAll('[data-on],[data-lock]').forEach(x => x.onclick = () => { const k = x.dataset.on !== undefined ? 'on' : 'lock', l = c.layers[x.dataset.on ?? x.dataset.lock]; l[k] = !l[k]; sel.clear(); layersPanel(); refresh(); });
    $('#mjAddLayer').onclick = () => { const n = $('#mjNewLayer').value.trim(); if (n && !c.layers.some(l => l.name === n)) { c.layers.push({ name: n, color: '#00838f', on: true, lock: false }); c.layer = n; layersPanel(); } };
    $('#mjToLayer').onclick = () => { if (needSel()) { checkpoint(); selected().forEach(e => e.layer = c.layer); refresh(); } };
  }
  function filePanel() {
    panel.innerHTML = `<h4>File</h4><button data-f="pdf">PDF del progetto</button><button data-f="plot">Stampa pianta in scala</button><label>Scala 1:<select id="mjRatio">${[20, 25, 50, 100].map(n => `<option ${n == prefs.ratio ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <button data-f="dxfout">Esporta DXF (AutoCAD)</button><button data-f="dxfin">Importa DXF</button><input type="file" id="mjDxf" accept=".dxf" hidden><button data-f="glb">Esporta modello 3D (.glb)</button><button data-f="png">Immagine 3D (.png)</button>`;
    const f = { pdf: () => $('#panelPdf').click(), plot: () => plot(+$('#mjRatio').value), dxfout: dxfOut, dxfin: () => $('#mjDxf').click(), glb: () => { view('3d'); $('#export3dGLB').click(); }, png: () => { view('3d'); $('#export3dPNG').click(); } };
    panel.querySelectorAll('[data-f]').forEach(b => b.onclick = () => f[b.dataset.f]());
    $('#mjDxf').onchange = async e => { if (e.target.files[0]) dxfIn(await e.target.files[0].text()); };
  }
  rail.onclick = e => { const b = e.target.closest('button'); if (b) b.dataset.tool ? setTool(b.dataset.tool) : run(b.dataset.action); };
  side.onclick = e => { if (e.target.dataset.s) open(e.target.dataset.s); };
  viewSeg.onclick = e => {
    const b = e.target.dataset;
    if (b.v) view(b.v);
    else if (b.z === 'fit') { if (state.view === '3d') camera3d([.62, .6, .95]); else fit(); }
    else if (b.z === 'undo') { undo2D(); refresh(); } else if (b.z === 'redo') { redo2D(); refresh(); }
    else if (b.z === 'full') fullscreen();
  };
  bar3d.onclick = e => {
    const b = e.target.dataset;
    if (b.cam) camera3d(b.cam.split(',').map(Number));
    else if (b.mode) { mode3d = b.mode; view('3d'); }
    else if (b.pro) document.body.classList.toggle('mj-scene');
  };
  $('#mjSection').oninput = e => { section = +e.target.value; decorate(); };
  const fullscreen = () => fetch('/desk/fullscreen', { method: 'POST', headers: { 'x-mj-desk': '1' } });
  const toggle = (id, get, set) => { const b = $(id); b.onclick = () => { set(!get()); b.classList.toggle('on', get()); draw(); }; };
  toggle('#mjOrtho', () => ortho, v => { ortho = v; });
  toggle('#mjSnap', () => osnap, v => { osnap = v; });
  toggle('#mjGrid', () => state.grid, v => { $('#gridToggle').checked = state.grid = v; renderItems(); });
  cmd.onkeydown = e => {
    if (e.key === 'Enter' || (e.key === ' ' && cmd.value)) { e.preventDefault(); const v = cmd.value; cmd.value = ''; command(v); }
  };
  window.addEventListener('keydown', ev => {
    if (ev.key === 'F11') { ev.preventDefault(); return fullscreen(); }
    if ($('#mjView.open')) return;
    const F = { F3: '#mjSnap', F7: '#mjGrid', F8: '#mjOrtho' };
    if (F[ev.key]) { ev.preventDefault(); return $(F[ev.key]).click(); }
    if (ev.key === 'Escape') { cmd.value = ''; cmd.blur(); if (tool !== 'select') setTool('select'); else { sel.clear(); open(drawer); refresh(); } return; }
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if (typing || state.view !== '2d') return;
    const ctrl = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
    if (ctrl) {
      if (prefs.mode === 'basic' && !['z', 'y'].includes(k)) return;
      if (k === 'z') { ev.preventDefault(); ev.shiftKey ? redo2D() : undo2D(); refresh(); }
      else if (k === 'y') { ev.preventDefault(); redo2D(); refresh(); }
      else if (k === 'a') { ev.preventDefault(); cad().ents.filter(editable).forEach(e => sel.add(e.id)); refresh(); }
      else if (k === 'c') copyBuf = clone(selected());
      else if (k === 'v' && copyBuf && copyBuf.length) { ev.preventDefault(); checkpoint(); sel.clear(); copies(copyBuf, p => add(p, P(20, 20))).forEach(e => sel.add(e.id)); refresh(); }
      return;
    }
    if (state.selected != null) return; // mobile selezionato: restano le scorciatoie del planner (R, D, Canc, frecce)
    if ((ev.key === 'Delete' || ev.key === 'Backspace') && sel.size) { ev.preventDefault(); run('erase'); }
    else if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); command(''); }
    else if (ev.key.length === 1 && /[\w@\-.]/.test(ev.key)) cmd.focus();
  }, true);
  const ro = new MutationObserver(() => requestAnimationFrame(draw));
  ro.observe($('#room'), { childList: true, attributes: true, attributeFilter: ['style'] });
  window.addEventListener('resize', () => { layoutRoom(); draw(); });
  $('#mjBar').addEventListener('click', () => { const planner = !$('#mjView.open'); document.body.classList.toggle('mj-away', !planner); if (planner) layoutRoom(); draw(); });

  function applyPrefs() {
    state.snap = prefs.step > 0; state.snapStep = prefs.step > 0 ? prefs.step : 'off';
    opts.h = prefs.textHeight;
    document.body.classList.toggle('mj-light', prefs.theme === 'light');
    document.body.style.setProperty('--ui', prefs.uiScale);
    refresh();
  }
  setTool('select');
  ortho = prefs.ortho; osnap = prefs.osnap;
  $('#mjOrtho').classList.toggle('on', ortho); $('#mjSnap').classList.toggle('on', osnap);
  layoutRoom();
  applyPrefs();
  window.mjStudio = { command, cad, plot, dxfOut, dxfIn, view, applyPrefs, cancelTouch, gesture, fit, setTool, selection: sel, TOOLS, ACTIONS };
  document.documentElement.dataset.mjStudio = '1';
  };
  // parte dopo che il gestionale è pronto
  const wait = () => document.documentElement.dataset.mjReady ? start() : setTimeout(wait, 50);
  wait();
})();
