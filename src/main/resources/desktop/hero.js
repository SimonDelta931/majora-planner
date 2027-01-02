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
    const seg = (a) => clamp(Math.round(a / (o.res || 1.8)), 6, o.max || 72);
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
  // Trame pronte: il colore si sceglie nel modello
  const TRAME = {
    nabuk: { grain: true, k: .2, rough: .8, calm: .6 },
    velluto: { calm: .55, k: .45, rough: .96, tile: 30 },
    tela: { k: .35, tile: 30 },
    cotone: { calm: .35, k: .22, tile: 24 },
    lana: { calm: .5, k: .75, stripes: true, tile: 34 },
  };

  // grinze vere: solchi lungo un tratto, con il labbro di stoffa accanto. [x1,y1,x2,y2,larghezza,profondità]
  function creases(list, x, y) {
    let h = 0;
    for (const [x1, y1, x2, y2, w, k] of list) {
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), t = ((x - x1) * dx + (y - y1) * dy) / (len * len);
      if (t <= 0 || t >= 1) continue;
      const bend = 1.1 * Math.sin(t * 5 + x1), d = ((x - x1) * dy - (y - y1) * dx) / len + bend * Math.sin(Math.PI * t), taper = Math.pow(Math.sin(Math.PI * t), .7);
      h += taper * k * (-ridge(d, w) + .55 * ridge(d - 2 * w, 1.4 * w));
    }
    return h;
  }

  /* ---------- DIVANO BASE: si costruisce a pezzi, e ogni modello cambia solo la sua scheda ---------- */
  // Le misure sono in cm. La scheda qui sotto è quella di partenza; un modello scrive solo ciò che è diverso.
  const DIVANO = {
    rivestimento: 'nabuk', colore: '#ded4ce', cucitura: null, ombra: null, colorePiedi: '#2a1b16',
    posti: 2, // sedute e schienali
    bracciolo: { largo: 28, alto: 50, curva: 13, svasatura: 4.6, cuscino: { largo: 38, alto: 15, gonfio: 1, lingua: true } }, // cuscino: null = bracciolo liscio
    seduta: { da: 22.35, alta: 23.5, gonfia: 1 },
    schienale: { alto: 49, centro: 66, spesso: 22, inclinato: .13, piega: -3, punte: 1, allarga: 6.5, grinze: 1 }, // piega: null = cuscino liscio
    piedi: { largo: 16, alto: 5.6, fondo: 9 },
    etichetta: true,
  };
  const unisci = (a, b) => {
    if (b === undefined) return a;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return b;
    const out = { ...a };
    Object.keys(b).forEach((k) => { out[k] = unisci(a[k], b[k]); });
    return out;
  };
  const scurisci = (hex, f) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');

  function divano(scheda = {}) {
    const S = unisci(DIVANO, scheda), trama = TRAME[S.rivestimento];
    return (g, W, D) => {
      const cuci = S.cucitura || scurisci(S.colore, .9), buio = S.ombra || scurisci(S.colore, .65), key = S.rivestimento + S.colore;
      const C = {
        W, D, front: D / 2, S,
        stoffa: mottled(key, S.colore, trama), filo: mottled(key + 'filo' + cuci, cuci, { ...trama, k: .3, rough: .9, calm: .5 }),
        buio: mottled(key + 'buio' + buio, buio, { grain: trama.grain }), piede: mat('piede' + S.colorePiedi, S.colorePiedi, 'wood'),
        arm: S.bracciolo.largo, inner: W - S.bracciolo.largo * 2,
        y0: S.piedi.alto - .2, // sotto del mobile
        cimaFianco: S.piedi.alto - .2 + S.bracciolo.alto,
      };
      basamento(g, C);
      sedute(g, C);
      schienali(g, C);
      [-1, 1].forEach((s) => { bracciolo(g, C, s); piedi(g, C, s); });
      if (S.etichetta) solid(g, new T.BoxGeometry(.3, 5.5, 2), mat('targhetta', '#8f9092', 'wood'), -W / 2 + 1, C.cimaFianco + 7.6, -D / 2 + 10);
      contactShadow(g, W, D);
    };
  }

  function basamento(g, { W, D, inner, stoffa, y0, S }) { // zoccolo davanti e telaio dietro
    const h = S.seduta.da + .05 - y0, cima = S.schienale.centro + 8.5;
    soft(g, inner + 4, h, D - 3, stoffa, 0, y0 + h / 2, -.2, { r: 2.6, wr: .08, ao: .32 });
    soft(g, W - 22, cima - y0 - .1, 13, stoffa, 0, (cima + y0 + .1) / 2, -D / 2 + 7, { r: 5.5, ao: .3, wr: .14 });
  }

  function sedute(g, { D, front, inner, stoffa, filo, S }) {
    const n = S.posti, gap = .5, usable = inner - 10.3, sw = (usable - (n - 1) * gap) / n, sd = D - 29, h = S.seduta.alta, k = S.seduta.gonfia;
    for (let i = 0; i < n; i++) {
      const s = i < n / 2 ? -1 : 1;
      const seat = soft(g, sw, h, sd, stoffa, -usable / 2 + sw / 2 + i * (sw + gap), S.seduta.da + h / 2, front - sd / 2 - .6, { r: 5.2, res: 1, max: 100, puff: [.3 * k, 2 * k, 1.1 * k], wr: .2, ao: .26,
        shape: (v, norm) => {
          if (norm.y > .5) v.y -= 1.3 * ridge(v.x, 20) * ridge(v.z + 4, 17);
          if (norm.z < .5) return 0;
          const c = creases([[s * 20, 11, s * 9, -8, .8, .6], [s * 27, 10, s * 22, -4, .7, .45], [-s * 24, -10, -s * 8, -7, .8, .35]], v.x, v.y);
          v.z += c; return -.06 * Math.min(0, c);
        } });
      tube(seat, ring(sw, h, sd, 5.2, 2), .2, filo, true);
    }
  }

  // poggiatesta largo che passa sopra il bracciolo, reni più stretti, piega in mezzo
  function schienali(g, { W, D, stoffa, filo, S }) {
    const B = S.schienale, n = S.posti, span = W - 25, bw = span / n, bh = B.alto, hw = bw / 2, liscio = B.piega === null;
    for (let i = 0; i < n; i++) {
      const s = i < n / 2 ? -1 : 1, fuori = i === 0 || i === n - 1 ? 1 : 0; // solo i cuscini alle estremità sporgono
      const crease = (x) => B.piega + 1.2 * noise(x / 17, s * 3 + i - (s < 0 ? 0 : n - 1), 1) - 2.2 * (x / hw) ** 2;
      // grinze: accanto alla fessura centrale, sopra il bracciolo, arricciature in basso (x positivo = verso l'esterno)
      const folds = [[3 - hw, -4, 20 - hw, 7, .9, 1.5], [2 - hw, -8, 14 - hw, -2, .7, .9], [9 - hw, 3, 16 - hw, 15, .8, .7],
        [hw - 24, 9, hw - 7, -3, 1, 1.5], [hw - 15, 14, hw - 3, 7, .8, .9], [hw - 30, -2, hw - 15, -8, .7, .8],
        [-9, -26, -6, -13, .9, 1.1], [-3, -27, -2, -15, .8, .9], [4, -26, 2, -16, .8, .8], [-15, -25, -11, -16, .8, .7], [12, -6, 24, 4, .8, .5]];
      const back = soft(g, bw - .5, bh, B.spesso, stoffa, -span / 2 + hw + i * bw, B.centro, -D / 2 + 25, { res: .75, max: 140, r: 8, puff: [1.1, 1.3, 3], wr: .22, rx: -B.inclinato, ao: .22,
        shape: (v, norm) => {
          const out = s * v.x, edge = out / hw, up = clamp((v.y - 10) / 14, 0, 1), low = clamp((crease(v.x) - v.y) / 7, 0, 1);
          if (fuori) {
            if (edge > .68) { v.x += s * 2.4 * B.punte * up * clamp((edge - .68) / .32, 0, 1); v.y += B.punte * (3.2 * up * ridge(out - (hw - 3), 5.5) - 1.1 * up * ridge(out - (hw - 16), 7)); }
            v.x += s * B.allarga * clamp((edge - .35) / .65, 0, 1) * (1 - low) * (.55 + .45 * up);
            if (edge > .45) v.x -= s * 9 * low * clamp((edge - .45) / .55, 0, 1);
          }
          if (v.y > 0) v.y -= 2.4 * ridge(out + hw, 9) * up; // avvallamento vicino alla fessura
          if (norm.z < .25 || liscio) return 0;
          const d = v.y - crease(v.x), fade = clamp((hw - Math.abs(v.x)) / 9, 0, 1), k = ridge(d, 1.7) * fade, c = creases(folds, out, v.y) * fade * .52 * B.grinze;
          v.z += .7 * ridge(d - 10, 9) + .45 * ridge(d + 10, 8) - 2 * k + c;
          return .22 * k - .07 * Math.min(0, c);
        } });
      tube(back, line([-hw + 6, bh / 2, 2], [hw - 6, bh / 2, 2]), .24, filo);
      tube(back, line([s * (hw - 19), bh / 2, 11], [s * (hw - 20), 2, 11]), .16, filo);
    }
  }

  // s = -1 sinistro, 1 destro
  function bracciolo(g, C, s) {
    const { W, D, front, arm, stoffa, filo, buio, y0, cimaFianco, S } = C, B = S.bracciolo, c = B.cuscino;
    // fianco: pannello piatto, spigolo verso la seduta molto arrotondato, si stringe in basso
    const ax = s * (W / 2 - arm / 2), ah = B.alto, sideD = D - 2, hx = arm / 2, hy = ah / 2;
    const side = soft(g, arm, ah, sideD, stoffa, ax, y0 + hy, -.4, { r: 3.2, res: 1.2, max: 90, puff: [.5, 0, .35], wr: .07, ao: .34,
      shape: (v) => {
        const inn = clamp((-s * v.x - (hx - B.curva - 4)) / (B.curva + 4), 0, 1), nose = clamp((v.z - (sideD / 2 - 13)) / 13, 0, 1);
        const drop = B.curva * (1 - Math.sqrt(1 - inn * inn * .96)) + 6 * nose * nose;
        v.x -= s * B.svasatura * clamp(s * v.x / (hx * .9), 0, 1) * Math.pow(clamp((hy * .45 - v.y) / (hy * 1.45), 0, 1), 2);
        if (v.y > -hy * .3) v.y -= drop * (v.y + hy * .3) / (hy * 1.3);
        return 0;
      } });
    tube(side, [[s * (hx - 5), hy, sideD / 2], [s * 4, hy, sideD / 2], [-s * 3, hy, sideD / 2], [-s * 9, hy, sideD / 2], [-s * (hx - 1.2), hy - 3, sideD / 2],
      [-s * (hx - 1.2), 2, sideD / 2], [-s * (hx - 1.2), -hy + 19, sideD / 2]], .42, buio);
    tube(side, line([s * (hx - 1), hy, sideD / 2 - 3], [s * (hx - 1), -hy + 2, sideD / 2 - 3]), .18, filo);
    // il fianco in fondo sale a reggere lo schienale
    soft(g, 11, 31, 28, stoffa, s * (W / 2 - 5.8), cimaFianco + 4.6, -D / 2 + 15, { r: 4.2, puff: [.4, 0, .3], wr: .12, ao: .06,
      shape: (v) => { const t = clamp((v.y + 10) / 27, 0, 1); if (v.z > -4) v.z -= (v.z + 4) * .72 * t; return 0; } });
    if (!c) return;
    // cuscino del bracciolo: lungo, appoggiato sul fianco, davanti scende
    const pw = c.largo, pd = D - 20, k = c.gonfio, padX = s * (W / 2 - pw / 2 + .6);
    const pf = [[-12, 20, 10, 33, .8, 1.1], [-4, 17, 13, 24, .7, .8], [2, 30, 15, 36, .6, .7], [-10, -14, 6, -4, .9, .6]];
    const pad = soft(g, pw, c.alto, pd, stoffa, padX, cimaFianco + 4.1, front + .6 - pd / 2, { r: 7.3, res: .9, max: 100, puff: [1.6 * k, 2.5 * k, 2 * k], wr: .34, ao: .26,
      shape: (v, norm) => {
        const inn = clamp((-s * v.x - (pw / 2 - 19)) / 19, 0, 1), nose = clamp((v.z - (pd / 2 - 17)) / 17, 0, 1);
        if (v.y > -2) v.y -= 9.5 * (1 - Math.sqrt(1 - inn * inn * .94)) * (v.y + 2) / 9;
        v.y -= 5.5 * nose * nose + 6 * inn * inn * nose;
        const sopra = clamp((-s * (padX + v.x - ax) - (hx - B.curva - 4)) / (B.curva + 4), 0, 1); // quanto il fianco è sceso sotto questo punto
        if (v.y < 0) v.y -= B.curva * (1 - Math.sqrt(1 - sopra * sopra * .96)) * clamp(-v.y / 4, 0, 1);
        const f = creases(pf, s * v.x, v.z); v.addScaledVector(norm, f); return -.07 * Math.min(0, f);
      } });
    tube(pad, [[s * (pw / 2 - 3), -5, pd / 2], [0, -5, pd / 2], [-s * (pw / 2 - 5), -4, pd / 2]], .22, filo);
    if (!c.lingua) return;
    // lingua del cuscino che scende tra fianco e seduta
    const lingua = cimaFianco + 1.6 - (S.seduta.da - .35);
    soft(g, 7.4, lingua, 10, stoffa, s * (W / 2 - arm - 2.9), S.seduta.da - .35 + lingua / 2, front - 5, { r: 3.4, res: .9, wr: .2, ao: .18,
      shape: (v, norm) => {
        const t = clamp((v.y - 4) / 13.5, 0, 1); v.x += s * 5 * t * t; v.z -= 1.5 * t * t;
        const f = creases([[-4, 10, 4, 5, .8, .8], [-4, 5, 3, 2, .6, .5]], v.x, v.y); if (norm.z > .4) v.z += f; return -.08 * Math.min(0, f);
      } });
  }

  function piedi(g, { W, D, front, piede, S }, s) {
    const P = S.piedi;
    [front - 8.5, -D / 2 + 9].forEach((z) => solid(g, new T.BoxGeometry(P.largo, P.alto, P.fondo), piede, s * (W / 2 - 14), P.alto / 2, z));
  }

  // Divano Malika: è la scheda di partenza così com'è
  MODELS['rel-malika'] = divano();

  /* ---------- letto Jupiter (dalla foto: testiera arrotondata con bottoni, giroletto alto, gambe tonde, piumone rimboccato, plaid a frange) ---------- */
  MODELS['cam-jupiter-letto'] = (g, W, D, H) => {
    const velvet = mottled('salvia', '#7b8e80', TRAME.velluto), white = mottled('lenzuolo', '#e8e6e1', TRAME.cotone),
      grey = mottled('piumone', '#615d5a', TRAME.tela), plaid = mottled('plaid', '#8d8a87', TRAME.lana), leg = mat('gamba', '#66786b', 'wood');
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

  window.mjBase = { MODELS, DIVANO, TRAME, divano };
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
