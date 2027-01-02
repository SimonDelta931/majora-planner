/* PROVA modelli realistici (divano Malika, letto e armadio Jupiter). Non è collegata all'app finché non viene approvata. */
(function () {
  const T = window.THREE, MODELS = {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (t) => t * t * (3 - 2 * t);
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = smooth(x - i), v = smooth(y - j), w = smooth(z - k);
    const L = (a, b, t) => a + (b - a) * t, h = (a, b, c) => hash(i + a, j + b, k + c);
    return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w) * 2 - 1;
  }

  /* ---------- trame ---------- */
  function texture(n, paint) {
    const c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d'), img = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = clamp(paint(x / n, y / n, x, y), 0, 255), o = (y * n + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = v; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0); return c;
  }
  const wrap = (t) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
  let grainC, weaveC;
  function grain() { // grana della pelle: cellette irregolari
    if (grainC) return grainC;
    const K = 40;
    return (grainC = texture(512, (u, v) => {
      let a = 9, b = 9; const x = u * K, y = v * K;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const cx = Math.floor(x) + i, cy = Math.floor(y) + j, mx = (cx + K) % K, my = (cy + K) % K;
        const d = Math.hypot(cx + hash(mx, my, 1) - x, cy + hash(mx, my, 2) - y);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      return 90 + Math.min(1, (b - a) * 3) * 140 + hash(u * 512, v * 512, 3) * 25;
    }));
  }
  function weave() {
    if (weaveC) return weaveC;
    return (weaveC = texture(256, (u, v, x, y) => 128 + ((x >> 1) % 2 ^ (y >> 1) % 2 ? 40 : -40) + (hash(x, y, 5) - .5) * 110));
  }
  const cache = {};
  function mat(key, color, kind) {
    if (cache[key]) return cache[key];
    const p = { color: finColor(color), metalness: 0, vertexColors: true };
    const bump = (canvas, k) => { p.normalMap = wrap(canvasToNormalMap(canvas, k)); };
    let m;
    if (kind === 'leather') { bump(grain(), 1.4); p.normalScale = new T.Vector2(.45, .45); p.roughness = .55; p.clearcoat = .08; p.clearcoatRoughness = .6; m = new T.MeshPhysicalMaterial(p); m.userData.tile = 22; }
    else if (kind === 'fabric') { bump(weave(), 1.1); p.normalScale = new T.Vector2(.55, .55); p.roughness = .93; m = new T.MeshStandardMaterial(p); m.userData.tile = 11; }
    else { p.vertexColors = false; p.roughness = kind === 'wood' ? .42 : .62; m = new T.MeshStandardMaterial(p); m.userData.tile = 60; }
    return (cache[key] = m);
  }

  /* ---------- volumi morbidi ---------- */
  function weld(geo) { // stessa normale sui punti che coincidono: niente cuciture di luce sugli spigoli
    geo.computeVertexNormals();
    const p = geo.attributes.position, n = geo.attributes.normal, sum = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 20)).join();
    for (let i = 0; i < p.count; i++) { const k = key(i); let s = sum.get(k); if (!s) sum.set(k, (s = new T.Vector3())); s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i); }
    for (let i = 0; i < p.count; i++) { const s = sum.get(key(i)).clone().normalize(); n.setXYZ(i, s.x, s.y, s.z); }
  }
  // o: r raggio, puff [x,y,z] bombatura, wr increspature, shape(v, dir) ritocco libero (torna l'ombra 0..1), ao ombra alla base
  function shaper(w, h, d, o) {
    const hx = w / 2, hy = h / 2, hz = d / 2, r = Math.min(o.r ?? 5, hx - .1, hy - .1, hz - .1), puff = o.puff || [0, 0, 0], seed = w + h * 3 + d * 7;
    return (x, y, z) => {
      const c = new T.Vector3(clamp(x, -hx + r, hx - r), clamp(y, -hy + r, hy - r), clamp(z, -hz + r, hz - r));
      const n = new T.Vector3(x - c.x, y - c.y, z - c.z).normalize(), v = c.addScaledVector(n, r);
      const u = clamp(x / hx, -1, 1), s = clamp(y / hy, -1, 1), t = clamp(z / hz, -1, 1), q = (a) => Math.pow(Math.max(0, 1 - a * a), .65);
      let off = puff[0] * q(s) * q(t) * Math.abs(n.x) + puff[1] * q(u) * q(t) * Math.abs(n.y) + puff[2] * q(u) * q(s) * Math.abs(n.z);
      if (o.wr) off += o.wr * (noise(x / 13 + seed, y / 13, z / 13) + .45 * noise(x / 5, y / 5 + seed, z / 5));
      v.addScaledVector(n, off);
      let shade = o.shape ? o.shape(v, n) || 0 : 0;
      const ao = o.ao ?? .22;
      shade += ao * Math.pow(clamp((-s + .1) / 1.1, 0, 1), 2);
      return { v, n, shade };
    };
  }
  function soft(group, w, h, d, material, x, y, z, o = {}) {
    const seg = (a) => clamp(Math.round(a / (o.res || 1.8)), 6, 72);
    const geo = new T.BoxGeometry(w, h, d, seg(w), seg(h), seg(d)), p = geo.attributes.position, uv = geo.attributes.uv, f = shaper(w, h, d, o);
    const col = new Float32Array(p.count * 3), nrm = geo.attributes.normal, tile = material.userData.tile || 30;
    for (let i = 0; i < p.count; i++) {
      const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i));
      const uw = nx > .5 ? d : w, uh = ny > .5 ? d : h;
      uv.setXY(i, uv.getX(i) * uw / tile, uv.getY(i) * uh / tile);
      const q = f(p.getX(i), p.getY(i), p.getZ(i));
      p.setXYZ(i, q.v.x, q.v.y, q.v.z);
      col.fill(1 - clamp(q.shade, 0, .7), i * 3, i * 3 + 3);
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    weld(geo);
    const m = new T.Mesh(geo, material); m.position.set(x, y, z); if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry;
    group.add(m); m.userData.f = f; return m;
  }
  function tube(mesh, points, radius, material, closed) { // cordoncino di cucitura, segue la forma del volume
    const pts = points.map((p) => { const q = mesh.userData.f(...p); return q.v.addScaledVector(q.n, radius * .35); });
    const geo = new T.TubeGeometry(new T.CatmullRomCurve3(pts, !!closed), pts.length * 3, radius, 6, !!closed);
    geo.setAttribute('color', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(.93), 3));
    mesh.add(new T.Mesh(geo, material));
  }
  const line = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => a.map((v, k) => v + (b[k] - v) * i / n));
  // anello sul bordo di una faccia arrotondata (axis 1 = faccia superiore, 2 = frontale)
  function ring(w, h, d, r, axis) {
    const dims = [w / 2, h / 2, d / 2], others = [0, 1, 2].filter((k) => k !== axis), in_ = r * .3;
    const a = dims[others[0]] - in_, b = dims[others[1]] - in_, out = [];
    const put = (u, v) => { const p = [0, 0, 0]; p[axis] = dims[axis]; p[others[0]] = u; p[others[1]] = v; out.push(p); };
    for (let i = 0; i < 20; i++) put(-a + 2 * a * i / 20, -b);
    for (let i = 0; i < 20; i++) put(a, -b + 2 * b * i / 20);
    for (let i = 0; i < 20; i++) put(a - 2 * a * i / 20, b);
    for (let i = 0; i < 20; i++) put(-a, b - 2 * b * i / 20);
    return out;
  }
  function solid(group, geo, material, x, y, z) { const m = new T.Mesh(geo, material); m.position.set(x, y, z); group.add(m); return m; }
  function contactShadow(group, w, d) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 34; g.shadowOffsetX = 512; g.fillRect(-512 + 42, 42, 172, 172);
    const m = solid(group, new T.PlaneGeometry(w * 1.36, d * 1.36), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }), 0, .4, 0);
    m.rotation.x = -Math.PI / 2; m.raycast = () => {}; m.userData.noShadow = true;
  }

  /* ---------- divano Malika (dalla foto: due sedute, schienali con piega, braccioli imbottiti, piedi scuri) ---------- */
  function mottled(key, color, opts = {}) { // tessuto/nabuk con sfumature irregolari, come fatto a mano
    if (cache[key]) return cache[key];
    const n = 512;
    const tone = wrap(new T.CanvasTexture(texture(n, (u, v, x, y) => {
      const f = (k, z) => { const X = u * k, Y = v * k, i = Math.floor(X), j = Math.floor(Y), a = smooth(X - i), b = smooth(Y - j), h = (p, q) => hash((i + p) % k, (j + q) % k, z);
        return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b; };
      const c = opts.calm ?? 1;
      let val = 232 + ((f(5, 1) - .5) * 20 + (f(17, 2) - .5) * 14 + (f(61, 3) - .5) * 10) * c + (hash(x, y, 4) - .5) * 14;
      if (opts.stripes) val += (Math.floor(v * 96) % 4 < 2 ? 12 : -14) + (hash(Math.floor(v * 96), 0, 9) - .5) * 18;
      return val;
    })));
    if (parseInt(T.REVISION, 10) >= 152) tone.colorSpace = T.SRGBColorSpace; else tone.encoding = T.sRGBEncoding;
    const col = finColor(color); col.multiplyScalar(1.22);
    const m = new T.MeshStandardMaterial({ color: col, map: tone, roughness: opts.rough ?? .9, metalness: 0, vertexColors: true,
      normalMap: wrap(canvasToNormalMap(opts.grain ? grain() : weave(), opts.grain ? .9 : 1)), normalScale: new T.Vector2(opts.k ?? .3, opts.k ?? .3) });
    m.userData.tile = opts.tile || 38;
    return (cache[key] = m);
  }
  const ridge = (d, w) => Math.exp(-((d / w) ** 2));

  MODELS['rel-malika'] = (g, W, D) => {
    const skin = mottled('malika', '#cbc4b9', { grain: true, k: .22, rough: .82 }), seam = mottled('malikaS', '#b9b2a7', { grain: true }), foot = mat('piede', '#2a1b16', 'wood');
    const arm = 28, inner = W - arm * 2, front = D / 2;
    soft(g, inner + 6, 18.5, D - 3, skin, 0, 14.75, 0, { r: 3.5, wr: .14, ao: .3 });
    soft(g, W - 10, 62, 15, skin, 0, 37, -D / 2 + 8, { r: 6.5, ao: .3, wr: .2 });
    [-1, 1].forEach((s) => {
      // seduta
      const sw = inner / 2 - .5, sd = D - 30;
      const seat = soft(g, sw, 22, sd, skin, s * inner / 4, 33.5, front - sd / 2 - 1.5, { r: 7.5, puff: [.5, 2.4, 2], wr: .28, ao: .3,
        shape: (v, n) => {
          let sh = 0;
          if (n.y > .5) v.y -= 1.5 * ridge(v.x, 22) * ridge(v.z + 3, 18);
          if (n.z > .6) { // pieghe morbide sul frontale
            const k = .55 * Math.sin(v.x * .55 + 3 * noise(v.x / 17, v.y / 9, s)) * ridge(v.x - s * 6, 16) * clamp((v.y + 4) / 10, 0, 1); v.z += k; sh -= k * .05; }
          return sh;
        } });
      tube(seat, ring(sw, 22, sd, 7.5, 2), .28, seam, true);
      // schienale unico con la piega a metà
      const bw = (W - 4) / 2, bh = 55, crease = (x) => -3.5 + 1.5 * noise(x / 15, s * 3, 1) - 1.6 * (x / (bw / 2)) ** 2;
      const back = soft(g, bw - .4, bh, 23, skin, s * bw / 2, 67, -D / 2 + 25, { r: 10.5, res: 1.35, puff: [1.4, 2.2, 4.5], wr: .3, rx: -.14, ao: .26,
        shape: (v, n) => {
          const edge = s * v.x / (bw / 2), up = clamp((v.y - 8) / 16, 0, 1);
          if (edge > .6) v.x += s * 2.2 * up * clamp((edge - .6) / .4, 0, 1); // angolo esterno che sporge
          if (n.z < .25) return 0;
          const d = v.y - crease(v.x), k = ridge(d, 2.1), nearEnd = ridge(Math.abs(v.x) - bw * .42, 9);
          v.z += 2.6 * ridge(d - 11, 8) + 1.7 * ridge(d + 10, 6.5) - 3.6 * k;
          const pleat = .75 * Math.sin((v.x * .9 + v.y * 1.5 * Math.sign(v.x)) + 4 * noise(v.x / 9, v.y / 9, 5)) * nearEnd * ridge(d, 9);
          v.z += pleat; return .2 * k - .05 * pleat;
        } });
      tube(back, line([-bw / 2 + 7, bh / 2, 1], [bw / 2 - 7, bh / 2, 1]), .3, seam);
      // fianco del bracciolo
      const ax = s * (W / 2 - arm / 2);
      const side = soft(g, arm - 1, 51, D - 2, skin, ax, 31, -.5, { r: 9.5, puff: [1.3, 0, .8], wr: .18, ao: .3,
        shape: (v) => { const top = clamp((v.y - 8) / 17, 0, 1); v.x += s * 1.4 * Math.sin(top * Math.PI) ; if (v.x * s < 0) v.x += s * 2.5 * top; return 0; } });
      tube(side, [[-arm / 2 + 3, -25], [-arm / 2 + 3, -2], [-arm / 2 + 5, 11], [-arm / 2 + 11, 19.5], [1, 22], [arm / 2 - 6, 18], [arm / 2 - 2.5, 7]]
        .map(([x, y]) => [s * x, y, (D - 2) / 2]), .3, seam);
      // imbottitura del bracciolo: avvolge l'alto, scende davanti e verso la seduta
      const pw = arm + 3, pd = D - 14;
      soft(g, pw, 14.5, pd, skin, ax - s * 2, 60, .5, { r: 8.2, res: 1.35, puff: [1.4, 2.2, 1.6], wr: .34, ao: .3,
        shape: (v, n) => {
          const inside = clamp((-s * v.x + 2) / (pw / 2), 0, 1), nose = clamp((v.z - (pd / 2 - 26)) / 26, 0, 1);
          v.y -= 14 * nose * nose + 11 * inside * inside * clamp((-v.y + 5) / 12, 0, 1);
          const fold = Math.sin(v.z * .75 - v.y * .5 + 5 * noise(v.z / 8, v.x / 8, s * 2)) * ridge(v.z - (pd / 2 - 14), 11) * clamp(.3 + inside, 0, 1);
          v.addScaledVector(n, .8 * fold); return .06 * Math.max(0, -fold);
        } });
      [front - 8.5, -D / 2 + 9].forEach((z) => solid(g, new T.BoxGeometry(16, 5.6, 9), foot, ax + s * 2, 2.8, z));
    });
    contactShadow(g, W, D);
  };

  /* ---------- letto Jupiter (dalla foto: testiera arrotondata con bottoni, giroletto alto, gambe tonde, piumone rimboccato, plaid a frange) ---------- */
  MODELS['cam-jupiter-letto'] = (g, W, D, H) => {
    const velvet = mottled('salvia', '#7b8e80', { calm: .55, k: .45, rough: .96, tile: 30 }), white = mottled('lenzuolo', '#e8e6e1', { calm: .35, k: .22, tile: 24 }),
      grey = mottled('piumone', '#615d5a', { k: .35, tile: 30 }), plaid = mottled('plaid', '#8d8a87', { calm: .5, k: .75, stripes: true, tile: 34 }), leg = mat('gamba', '#66786b', 'wood');
    const head = 10, z0 = -D / 2 + head, len = D - head, mid = z0 + len / 2, rail = 7, base = 12, top = 40;
    // testiera
    const hh = H - base, R = 23, buttons = [];
    [H - 24, H - 40].forEach((y) => { for (let i = 0; i < 5; i++) buttons.push([(i - 2) * W * .17 + 1.2 * noise(i, y, 1), y - base - hh / 2]); });
    soft(g, W + 2, hh, head, velvet, 0, base + hh / 2, -D / 2 + head / 2, { r: 4.2, res: 1.4, ao: .2, puff: [0, .4, 1.4],
      shape: (v, n) => {
        const dx = Math.abs(v.x) - ((W + 2) / 2 - R), dy = v.y - (hh / 2 - R);
        if (dx > 0 && dy > 0) { const a = Math.min(1, dx / R), b = Math.min(1, dy / R); v.x = Math.sign(v.x) * ((W + 2) / 2 - R + R * a * Math.sqrt(1 - b * b / 2)); v.y = hh / 2 - R + R * b * Math.sqrt(1 - a * a / 2); }
        if (n.z < .5) return 0;
        let sh = 0;
        buttons.forEach(([bx, by]) => {
          const k = Math.exp(-((v.x - bx) ** 2 + (v.y - by) ** 2) / 13); v.z -= 1.9 * k; sh += .16 * k;
          v.z -= .45 * ridge(v.x - bx, 1.6) * ridge(v.y - by, 9); // piegoline sopra e sotto il bottone
        });
        v.z += .3 * noise(v.x / 11, v.y / 11, 2);
        return sh;
      } });
    buttons.forEach(([bx, by]) => { const b = solid(g, new T.SphereGeometry(1.25, 16, 10), leg, bx, base + hh / 2 + by, -D / 2 + head - .3); b.scale.z = .5; });
    // giroletto: sponde che racchiudono il materasso
    [-1, 1].forEach((s) => {
      const side = soft(g, rail, top - base, len, velvet, s * (W / 2 - rail / 2), (top + base) / 2, mid, { r: 2.2, wr: .08, ao: .25, res: 2 });
      tube(side, line([0, (top - base) / 2, -len / 2 + 3], [0, (top - base) / 2, len / 2 - 3]), .22, velvet);
    });
    soft(g, W - rail * 2, top - base, rail, velvet, 0, (top + base) / 2, D / 2 - rail / 2, { r: 2.2, wr: .08, ao: .25, res: 2 });
    [-1, 1].forEach((s) => [z0 + 5, D / 2 - 5].forEach((z) => solid(g, new T.CylinderGeometry(3.6, 3.6, base, 28), leg, s * (W / 2 - 4.4), base / 2, z)));
    soft(g, W - rail * 2 - 1, 18, len - rail - 1, white, 0, 41.5, mid - rail / 2, { r: 5, wr: .18, ao: .3 });
    // piumone rimboccato dentro le sponde
    const dz0 = z0 + 54, dz1 = D / 2 - rail - .5, dl = dz1 - dz0;
    const fold = (x, z) => 1.1 * noise(x / 27, z / 33, 4) + .55 * noise(x / 11, z / 15, 7) + .18 * noise(x / 4.5, z / 4.5, 9);
    soft(g, W - rail * 2 + 3, 16, dl, grey, 0, 48, dz0 + dl / 2, { r: 7, res: 1.8, puff: [.8, 1.6, .8], ao: .25,
      shape: (v, n) => { if (n.y > .35) v.y += fold(v.x, v.z); return n.y > .35 ? Math.max(0, -fold(v.x, v.z)) * .08 : .06; } });
    soft(g, W - rail * 2 + 2, 5, 13, white, 0, 55.6, dz0 + 3, { r: 2.4, wr: .45, ao: .05 });
    [-1, 1].forEach((s) => {
      const pw = W * .43, pd = 37;
      soft(g, pw, 13, pd, white, s * W * .225, 59.5, z0 + 21, { r: 6, res: 1.4, puff: [2.5, 3.4, 1.5], wr: .55, rx: .34, ry: s * .035, ao: .22,
        shape: (v) => { const u = Math.abs(v.x) / (pw / 2), t = Math.abs(v.z) / (pd / 2); v.y *= 1 - .72 * clamp(u * u * u * u + t * t * t * t - .25, 0, 1); } });
    });
    // plaid: attraversa il letto e ricade sul lato sinistro, con le frange
    const half = W / 2 + 1.3, right = W / 2 - 20, drop = 30, edge = W / 2 - 3;
    const cloth = (u, b) => { // u 0..1 dal fondo delle frange al lato opposto, b 0..1 larghezza
      const total = drop + edge + right, q = u * total - drop - edge; // q: posizione stesa, 0 = mezzeria
      const over = Math.max(0, -edge - q), z = -D * .08 + b * 60 + q * .13 + 2.4 * noise(q / 30, b * 2, 5) - over * .12 * (b - .5);
      const pleat = Math.sin(b * 23 + 4 * noise(b * 3, q / 25, 2)) * Math.min(1, over / 12);
      const x = over ? -half - .6 - 1.5 * pleat - over * .03 : Math.max(q, -edge);
      const y = over ? 58 - over : 58.6 + fold(x, z) + .9 * Math.abs(noise(q / 9, b * 7, 8)) - 2 * clamp((-q - edge + 12) / 12, 0, 1) * 0;
      return new T.Vector3(x, y, z);
    };
    const pg = new T.PlaneGeometry(1, 1, 120, 44), pp = pg.attributes.position, puv = pg.attributes.uv;
    for (let i = 0; i < pp.count; i++) { const u = puv.getX(i), v = puv.getY(i), q = cloth(u, v); pp.setXYZ(i, q.x, q.y, q.z); puv.setXY(i, u * 4.2, v * 1.5); }
    pg.setAttribute('color', new T.BufferAttribute(new Float32Array(pp.count * 3).fill(1), 3)); pg.computeVertexNormals();
    const pm = plaid.clone(); pm.side = T.DoubleSide; solid(g, pg, pm, 0, 0, 0);
    const yarn = mat('frangia', '#86837f', 'wood');
    for (let i = 0; i <= 74; i++) for (let k = 0; k < 2; k++) {
      const q = cloth(0, (i + k * .45) / 74.5), l = 11 + 3.5 * hash(i, k, 1);
      const f = solid(g, new T.CylinderGeometry(.3, .16, l, 5), yarn, q.x + (k - .5) * .5, q.y - l / 2 + .3, q.z);
      f.rotation.x = .22 * noise(i * 1.7, k, 4); f.rotation.z = .12 * noise(i * 2.3, k, 6);
    }
    contactShadow(g, W, D);
  };

  /* ---------- armadio Jupiter ---------- */
  MODELS['cam-jupiter-armadio'] = (g, W, D, H) => {
    const lac = mat('grigio', '#858381', 'lacquer'), dark = mat('scuro', '#383736', 'lacquer'), side = mat('fianco', '#787674', 'lacquer');
    const slab = (w, h, d, m, x, y, z, b = .35) => { // pannello con spigoli smussati
      const s = new T.Shape(); s.moveTo(-w / 2 + b, -h / 2 + b); s.lineTo(w / 2 - b, -h / 2 + b); s.lineTo(w / 2 - b, h / 2 - b); s.lineTo(-w / 2 + b, h / 2 - b); s.closePath();
      const geo = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3 });
      geo.translate(0, 0, -(d - 2 * b) / 2); return solid(g, geo, m, x, y, z);
    };
    const plinth = 6, top = 2.4, front = D / 2;
    slab(W - 3, plinth, D - 8, dark, 0, plinth / 2, -3);
    slab(2.4, H - plinth, D - 2.5, side, -W / 2 + 1.2, plinth + (H - plinth) / 2, -1.25);
    slab(2.4, H - plinth, D - 2.5, side, W / 2 - 1.2, plinth + (H - plinth) / 2, -1.25);
    slab(W, top, D - 2.5, side, 0, H - top / 2, -1.25);
    slab(W - 4.8, H - plinth - top, D - 6, dark, 0, plinth + (H - plinth - top) / 2, -3);
    const inner = W - 4.8, dw = inner / 6, dh = H - plinth - top - .6;
    for (let i = 0; i < 6; i++) {
      const grip = i % 2 ? -1 : 1, x = -inner / 2 + dw * (i + .5);
      slab(dw - 1.8, dh, 2.2, lac, x - grip * .65, plinth + .3 + dh / 2, front - 1.1);
      slab(1.5, dh, .8, dark, x + grip * (dw / 2 - .8), plinth + .3 + dh / 2, front - 2.4, .15); // gola della maniglia
      slab(.22, dh - 1, 1.7, mat('profilo', '#8a8886', 'wood'), x + grip * (dw / 2 - 1.6), plinth + .3 + dh / 2, front - 1.2, .15);
    }
    contactShadow(g, W, D);
  };

  /* ---------- "Foto": tante esposizioni con luce e cielo che cambiano, sommate: ombre morbide e angoli scuri veri ---------- */
  window.mjPhoto = function (samples = 96) {
    const r = three.renderer, cam = three.camera, scene = three.scene, cv = r.domElement, W = cv.width, H = cv.height;
    const lights = []; scene.traverse((o) => { if (o.isLight) lights.push([o, o.intensity, o.visible]); });
    const hidden = []; scene.traverse((o) => { if (o.visible && (o.isSprite || o.isLine || o.renderOrder >= 998)) { o.visible = false; hidden.push(o); } });
    lights.forEach(([l]) => { if (l.isHemisphereLight) l.intensity = .2; else if (l !== three.dirLight) l.visible = false; });
    const key = three.dirLight, keyPos = key.position.clone(), keyCol = key.color.clone(), target = key.target.position.clone(), sc = key.shadow.camera;
    const box = [sc.left, sc.right, sc.top, sc.bottom], bias = [key.shadow.bias, key.shadow.normalBias];
    sc.left = sc.bottom = -330; sc.right = sc.top = 330; sc.updateProjectionMatrix(); key.shadow.bias = -.0004; key.shadow.normalBias = .7;
    const acc = new Float32Array(W * H * 4), tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
    const ctx = tmp.getContext('2d', { willReadFrequently: true });
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < samples; i++) {
      const sky = i % 2, a = rnd() * Math.PI * 2;
      if (sky) { // un punto del cielo, più spesso verso lo zenit
        const u = rnd(), el = Math.sqrt(1 - u), h = Math.sqrt(u);
        key.position.set(target.x + Math.cos(a) * h * 600, el * 600 + 40, target.z + Math.sin(a) * h * 600);
        key.color.set(0xe6edf7); key.intensity = .74;
      } else { // la finestra: luce calda da un lato, larga
        const q = Math.sqrt(rnd()) * 130;
        key.position.set(target.x - 260 + Math.cos(a) * q, 420 + Math.sin(a) * q, target.z + 330 + (rnd() - .5) * 160);
        key.color.set(0xfff0dc); key.intensity = .86;
      }
      cam.setViewOffset(W, H, rnd() - .5, rnd() - .5, W, H); // bordi lisci
      r.shadowMap.needsUpdate = true; r.render(scene, cam);
      ctx.drawImage(cv, 0, 0);
      const d = ctx.getImageData(0, 0, W, H).data;
      for (let k = 0; k < d.length; k++) acc[k] += d[k];
    }
    const img = ctx.createImageData(W, H);
    for (let k = 0; k < acc.length; k++) img.data[k] = acc[k] / samples;
    ctx.putImageData(img, 0, 0);
    cam.clearViewOffset(); key.position.copy(keyPos); key.color.copy(keyCol);
    [sc.left, sc.right, sc.top, sc.bottom] = box; sc.updateProjectionMatrix(); [key.shadow.bias, key.shadow.normalBias] = bias;
    lights.forEach(([l, i, v]) => { l.intensity = i; l.visible = v; }); hidden.forEach((o) => { o.visible = true; });
    r.render(scene, cam);
    return tmp.toDataURL('image/png');
  };

  const original = window.buildFurnitureModel;
  window.buildFurnitureModel = function (item) {
    const built = original(item), group = built.group, entry = catalog.find((c) => c.name === item.name), make = MODELS[entry && entry.id];
    if (!make) return built;
    while (group.children.length) group.remove(group.children[0]);
    make(group, item.w, item.d, item.h || furnitureHeight(item.name));
    group.traverse((m) => { if (m.isMesh && !m.userData.noShadow) { m.castShadow = true; m.receiveShadow = true; } });
    return built;
  };
})();
