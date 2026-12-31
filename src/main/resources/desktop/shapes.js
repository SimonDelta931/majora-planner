/* Forme della stanza: angoli curvi e colonne, in pianta e in 3D. */
(function () {
  const NONE = () => [0, 0, 0, 0]; // alto-sinistra, alto-destra, basso-destra, basso-sinistra (cm)
  const SIDES = { north: [0, 1], south: [3, 2], west: [0, 3], east: [1, 2] };
  if (!Array.isArray(state.corners)) state.corners = NONE();
  const size = () => [+roomWInput.value, +roomDInput.value];
  const radii = () => { const [a, t] = size(), max = Math.min(a, t) / 2; return (state.corners || NONE()).map(r => Math.max(0, Math.min(max, +r || 0))); };
  const curved = () => radii().some(r => r > 0);

  // ---------- salvataggio insieme all'ambiente ----------
  const capture = roomCapture, load = roomLoad, apply = applyProjectData;
  roomCapture = () => Object.assign(capture(), { corners: [...(state.corners || NONE())] });
  roomLoad = d => { state.corners = Array.isArray(d.corners) ? d.corners.map(Number) : NONE(); load(d); };
  applyProjectData = d => { state.corners = NONE(); apply(d); };

  // ---------- pianta ----------
  const draw = renderItems;
  renderItems = function () {
    const out = draw.apply(this, arguments);
    if (state.view === '2d') roomEl.style.borderRadius = curved() ? radii().map(r => r * scale + 'px').join(' ') : '';
    else roomEl.style.borderRadius = '';
    // la colonna è piccola: il nome scritto sopra darebbe solo fastidio
    roomEl.querySelectorAll('.furn').forEach((el, i) => { if (isColumn(state.items[i])) el.classList.add('mj-column'); });
    return out;
  };
  // i mobili non escono dalla curva
  const clamp = clampPos;
  clampPos = function (item, a, t) {
    clamp(item, a, t);
    const turn = (item.rot || 0) * Math.PI / 180, c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn));
    const hw = (c * item.w + s * item.d) / 2, hd = (s * item.w + c * item.d) / 2;
    radii().forEach((r, i) => {
      if (!r) return;
      const left = i === 0 || i === 3, top = i < 2, cx = left ? r : a - r, cy = top ? r : t - r;
      const px = item.x + (left ? -hw : hw), py = item.y + (top ? -hd : hd), dx = px - cx, dy = py - cy;
      if ((left ? dx >= 0 : dx <= 0) || (top ? dy >= 0 : dy <= 0)) return;
      const d = Math.hypot(dx, dy);
      if (d > r) { item.x -= dx * (1 - r / d); item.y -= dy * (1 - r / d); }
    });
  };
  // porte e finestre restano sul tratto dritto
  const clampM = clampMarker;
  clampMarker = function (m, a, t) {
    const out = clampM.apply(this, arguments);
    if (!curved()) return out;
    const side = markerWallSide(m, a, t), pair = SIDES[side];
    if (!pair) return out;
    const along = side === 'north' || side === 'south' ? 'x' : 'y', len = along === 'x' ? a : t, r = radii();
    const lo = r[pair[0]] + m.w / 2, hi = len - r[pair[1]] - m.w / 2;
    if (lo <= hi) m[along] = Math.max(lo, Math.min(hi, m[along]));
    return out;
  };

  // ---------- 3D ----------
  const wallBox = addWallBox;
  addWallBox = function (side, a, t, thick, from, to, y0, y1, mat) {
    if (curved()) {
      const r = radii(), [s, e] = SIDES[side], len = side === 'north' || side === 'south' ? a : t;
      if (r[s]) from = Math.max(from, r[s]);
      if (r[e]) to = Math.min(to, len - r[e]);
      if (to - from <= .5) return;
    }
    return wallBox(side, a, t, thick, from, to, y0, y1, mat);
  };
  const skirting = addSkirting;
  addSkirting = function (side, a, t, len, openings) {
    if (!curved()) return skirting.apply(this, arguments);
    const r = radii(), [s, e] = SIDES[side], mats = wallSharedMats(), flat = side === 'north' || side === 'south';
    const piece = (from, to) => {
      const l = to - from; if (l < 1) return;
      const m = new THREE.Mesh(new THREE.BoxGeometry(flat ? l : 1.6, 9, flat ? 1.6 : l), mats.skirt), c = from + l / 2;
      m.position.set(flat ? c : side === 'west' ? .8 : a - .8, 4.5, flat ? (side === 'north' ? .8 : t - .8) : c);
      (three.wallGroups[side] || three.group).add(m);
    };
    let at = r[s]; const end = len - r[e];
    openings.filter(o => o.type === 'door').forEach(o => { piece(at, Math.min(o.start, end)); at = Math.max(at, o.end); });
    piece(at, end);
  };
  const body = build3DRoomBody;
  build3DRoomBody = function (other) {
    const before = three.group.children.length;
    body.apply(this, arguments);
    if (!curved()) return;
    const [a, t] = size(), r = radii(), H = state.wallH, T = 10;
    const floor = three.group.children.slice(before).find(m => m.geometry && m.geometry.type === 'PlaneGeometry' && m.geometry.parameters.width === a && m.geometry.parameters.height === t);
    if (floor) {
      const s = new THREE.Shape(), X = x => x - a / 2, Y = z => t / 2 - z;
      s.moveTo(X(r[0]), Y(0)); s.lineTo(X(a - r[1]), Y(0)); s.quadraticCurveTo(X(a), Y(0), X(a), Y(r[1]));
      s.lineTo(X(a), Y(t - r[2])); s.quadraticCurveTo(X(a), Y(t), X(a - r[2]), Y(t)); s.lineTo(X(r[3]), Y(t));
      s.quadraticCurveTo(X(0), Y(t), X(0), Y(t - r[3])); s.lineTo(X(0), Y(r[0])); s.quadraticCurveTo(X(0), Y(0), X(r[0]), Y(0));
      const g = new THREE.ShapeGeometry(s, 24), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / a + .5, p.getY(i) / t + .5);
      floor.geometry.dispose(); floor.geometry = g;
    }
    const paint = material3D('wall', state.wall), mats = wallSharedMats(), unit = TEXTURE_UNIT_CM.wall, N = 20;
    r.forEach((radius, i) => {
      if (!radius) return;
      // stessa curva del pavimento, divisa in tratti dritti corti
      const corner = new THREE.Vector2(i === 0 || i === 3 ? 0 : a, i < 2 ? 0 : t), sx = corner.x ? -1 : 1, sz = corner.y ? -1 : 1;
      const curve = new THREE.QuadraticBezierCurve(new THREE.Vector2(corner.x + sx * radius, corner.y), corner, new THREE.Vector2(corner.x, corner.y + sz * radius));
      const pts = curve.getPoints(N), group = (three.wallGroups && three.wallGroups[i < 2 ? 'north' : 'south']) || three.group;
      let run = 0;
      for (let k = 0; k < N; k++) {
        const p = pts[k], q = pts[k + 1], len = p.distanceTo(q), mx = (p.x + q.x) / 2, mz = (p.y + q.y) / 2;
        let nx = -(q.y - p.y) / len, nz = (q.x - p.x) / len;
        if (nx * (mx - a / 2) + nz * (mz - t / 2) < 0) { nx = -nx; nz = -nz; } // verso l'esterno
        const turn = -Math.atan2(q.y - p.y, q.x - p.x);
        const g = new THREE.BoxGeometry(len + 1.2, H, T), uv = g.attributes.uv, pos = g.attributes.position;
        for (let v = 16; v < 24; v++) uv.setXY(v, (run + pos.getX(v)) / unit, (pos.getY(v) + H / 2) / unit);
        const inner = (Math.sin(turn) * -nx + Math.cos(turn) * -nz) > 0 ? 4 : 5; // faccia rivolta nella stanza
        const faces = [mats.outer, mats.outer, mats.cap, mats.outer, mats.outer, mats.outer]; faces[inner] = paint;
        const wall = new THREE.Mesh(g, faces);
        wall.position.set(mx + nx * T / 2, H / 2, mz + nz * T / 2); wall.rotation.y = turn;
        wall.castShadow = true; wall.receiveShadow = true; group.add(wall);
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(len + .4, 9, 1.6), mats.skirt);
        skirt.position.set(mx - nx * .8, 4.5, mz - nz * .8); skirt.rotation.y = turn; group.add(skirt);
        run += len;
      }
    });
  };

  // ---------- colonne ----------
  const isColumn = i => String(i && i.id).startsWith('colonna-');
  const model = buildFurnitureModel;
  buildFurnitureModel = function (item) {
    if (!isColumn(item)) return model.apply(this, arguments);
    const group = new THREE.Group(), h = state.wallH, mat = material3D('wall', state.wall), trim = wallSharedMats().skirt;
    const round = item.id === 'colonna-tonda';
    const shaft = new THREE.Mesh(round ? new THREE.CylinderGeometry(item.w / 2, item.w / 2, h, 32) : new THREE.BoxGeometry(item.w, h, item.d), mat);
    shaft.position.y = h / 2; group.add(shaft);
    [4, h - 4].forEach(y => {
      const ring = new THREE.Mesh(round ? new THREE.CylinderGeometry(item.w / 2 + 2, item.w / 2 + 2, 8, 32) : new THREE.BoxGeometry(item.w + 4, 8, item.d + 4), trim);
      ring.position.y = y; group.add(ring);
    });
    if (round) group.children.forEach(m => m.scale.set(1, 1, item.d / item.w));
    group.position.set(item.x, 0, item.y);
    group.rotation.y = -(item.rot || 0) * Math.PI / 180;
    return { group, height: h };
  };
  function addColumn(round) {
    addItem({ id: round ? 'colonna-tonda' : 'colonna-quadrata', name: round ? 'Colonna tonda' : 'Colonna quadrata', w: 30, d: 30, h: state.wallH || 270, price: 0, shape: round ? 'circle' : 'rect' });
    if (state.view === '3d') render3D();
  }

  // ---------- comandi, usati sia in Casa sia in Pro ----------
  const redraw = () => { state.items.forEach(i => clampPos(i, ...size())); renderItems(); };
  function controls(box) {
    const names = ['Alto sinistra', 'Alto destra', 'Basso destra', 'Basso sinistra'], order = [0, 1, 3, 2];
    const now = () => Math.max(0, ...radii()) || 80;
    box.innerHTML = `<div class="mj-shapes"><h3>Angoli curvi</h3><div class="corners">${order.map(i => `<button type="button" data-c="${i}" class="${radii()[i] ? 'on' : ''}" aria-pressed="${!!radii()[i]}">${names[i]}</button>`).join('')}</div>
      <label class="radius">Curvatura <input type="range" min="30" max="200" step="10" value="${now()}"><output>${now()} cm</output></label>
      <h3>Colonne</h3><div class="corners"><button type="button" data-col="1">+ Tonda</button><button type="button" data-col="0">+ Quadrata</button></div></div>`;
    const range = box.querySelector('input');
    box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      const i = +b.dataset.c; checkpoint();
      state.corners = radii(); state.corners[i] = state.corners[i] ? 0 : +range.value;
      redraw(); controls(box);
    });
    range.onpointerdown = () => checkpoint();
    range.oninput = () => { box.querySelector('output').textContent = range.value + ' cm'; state.corners = radii().map(r => r ? +range.value : 0); redraw(); };
    box.querySelectorAll('[data-col]').forEach(b => b.onclick = () => { if (window.mjCasa) mjCasa.close(); document.querySelector('#mjShapesBox')?.remove(); addColumn(b.dataset.col === '1'); });
  }
  window.mjShapes = { controls, addColumn, isColumn };
})();
