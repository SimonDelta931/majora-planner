/* Catalogo esteso di pavimenti, pareti, colori e materiali, con texture disegnate a mano.
   Si aggiunge in coda a quello del planner: gli indici già salvati restano validi. */
(function () {
  const BASE_WALLS = WALL_MATERIALS.length, BASE_FLOORS = FLOOR_MATERIALS.length;
  const spec = new Map(); // "floor:nome" -> descrizione
  const hex = c => txRGB(c);
  const css = (c, extra) => (extra ? extra + ',' : '') + c;
  function add(kind, group, name, color, p, o) {
    const list = kind === 'floor' ? FLOOR_MATERIALS : WALL_MATERIALS;
    if (list.some(m => m.name === name)) return;
    list.push({ name, color, bg: css(color), group });
    spec.set(kind + ':' + name.toLowerCase(), Object.assign({ p, color }, o));
  }
  const F = (...a) => add('floor', ...a), W = (...a) => add('wall', ...a);

  // ---------- pavimenti ----------
  [['Rovere sbiancato', '#e4d9c4'], ['Rovere grigio', '#a9a197'], ['Rovere fumé', '#7d6a56'], ['Rovere antico', '#9b7449'], ['Frassino', '#d9c29c'], ['Acero', '#e3c795'], ['Ciliegio', '#a5603a'], ['Teak', '#94663a'], ['Castagno', '#8d6238'], ['Olmo', '#b08a5e'], ['Wengé', '#453128']]
    .forEach(([n, c]) => F('Parquet', n, c, 'listoni'));
  [['Spina di pesce rovere', '#c79f6b'], ['Spina di pesce noce', '#7a5236'], ['Spina di pesce grigia', '#a59c91']].forEach(([n, c]) => F('Parquet', n, c, 'spina'));
  [['Spina ungherese chiara', '#d3b486'], ['Spina ungherese miele', '#b98a52'], ['Spina ungherese scura', '#6e4a31']].forEach(([n, c]) => F('Parquet', n, c, 'chevron'));
  [['Marmo Carrara', '#e9e9e7', '#8b9097'], ['Marmo Calacatta oro', '#f2efe8', '#b08d55'], ['Marmo Statuario', '#f4f4f2', '#5f646b'], ['Nero Marquinia', '#1d1e21', '#e8e8e8'], ['Verde Guatemala', '#24463a', '#cfe0d4'], ['Emperador', '#5c3f2e', '#d9bfa0'], ['Travertino', '#d8c4a2', '#f3e9d6'], ['Onice miele', '#d9a55c', '#fff0d0'], ['Botticino', '#dfcfb0', '#a08a68']]
    .forEach(([n, c, v]) => F('Marmo', n, c, 'marmo', { vein: v, n: 2 }));
  [['Gres sabbia', '#cdbb9c'], ['Gres tortora', '#a99c8c'], ['Gres grigio', '#9a9b99'], ['Gres antracite', '#4a4c4f'], ['Pietra serena', '#8c9196'], ['Pietra di Modica', '#cfae7d'], ['Basalto lavico', '#34363a']]
    .forEach(([n, c]) => F('Gres e pietra', n, c, 'pietra', { n: 2 }));
  F('Gres e pietra', 'Cotto fiorentino', '#b9623f', 'mattonelle', { nx: 4, ny: 4, grout: '#d6c4ac', vary: .26 });
  F('Gres e pietra', 'Cotto a spina', '#ad5b3a', 'chevron');
  F('Gres e pietra', 'Esagonali bianche', '#e9e6df', 'esagoni', { grout: '#a9a49b' });
  F('Gres e pietra', 'Esagonali antracite', '#45474a', 'esagoni', { grout: '#8e8e8a' });
  F('Gres e pietra', 'Graniglia chiara', '#e3ddd0', 'graniglia', { chips: ['#8d6f52', '#3f3d3a', '#b9a88a', '#a4503a'] });
  F('Gres e pietra', 'Graniglia scura', '#46443f', 'graniglia', { chips: ['#d8d0bd', '#8e7a5c', '#a7533b', '#1f1e1c'] });
  F('Maioliche', 'Maiolica blu', '#eee9dc', 'maiolica', { ink: ['#1f4e8c', '#7aa5d2'] });
  F('Maioliche', 'Maiolica di Caltagirone', '#efe6cc', 'maiolica', { ink: ['#1d5a8a', '#d9a021', '#3d7a45'] });
  F('Maioliche', 'Cementina grigia', '#dedbd3', 'maiolica', { ink: ['#55585a', '#a7a9a6'] });
  F('Maioliche', 'Cementina terracotta', '#ecdcc8', 'maiolica', { ink: ['#a8492f', '#2f3a40'] });
  [['Resina bianca', '#e6e4df'], ['Resina tortora', '#b3a797'], ['Microcemento grigio', '#9d9c97'], ['Microcemento sabbia', '#c3b39a']].forEach(([n, c]) => F('Resine e altro', n, c, 'spatolato', { k: .1 }));
  [['Moquette beige', '#b9a68b'], ['Moquette grigia', '#83848a'], ['Moquette blu', '#3c4f6e']].forEach(([n, c]) => F('Resine e altro', n, c, 'moquette', { rough: .98 }));
  F('Resine e altro', 'Sughero', '#b58a5a', 'graniglia', { chips: ['#8a6038', '#d0a873', '#6f4a2b'], fine: 34, rough: .95 });

  // ---------- pareti: tinte ----------
  [['Bianco gesso', '#f1efea'], ['Avorio', '#efe6d0'], ['Panna', '#f4ecda'], ['Champagne', '#e6d5b8'], ['Cipria chiara', '#ecd9d2'], ['Rosa antico', '#c4918a'], ['Pesca', '#efc3a4'], ['Albicocca', '#e6a878'], ['Corallo', '#d8735f'], ['Rosso pompeiano', '#8e3326'], ['Bordeaux', '#612431'], ['Prugna', '#5d3b55'], ['Lilla', '#b9a7c4'], ['Lavanda', '#9f9cc4'], ['Carta da zucchero', '#8ea9bd'], ['Celeste', '#bfd8e3'], ['Ottanio', '#1f5c66'], ['Petrolio', '#17404c'], ['Blu avio', '#56748f'], ['Blu cobalto', '#254a96'], ['Acqua marina', '#8fc6bd'], ['Menta', '#c5dfce'], ['Verde bosco', '#2f4a39'], ['Verde smeraldo', '#1f6b52'], ['Pistacchio', '#c3cf9a'], ['Senape', '#c8982c'], ['Giallo limone', '#eeda7a'], ['Zafferano', '#dd8f2b'], ['Terra di Siena', '#a35d35'], ['Cannella', '#8b5a3c'], ['Cioccolato', '#4c352a'], ['Grigio seta', '#c7c6c3'], ['Grigio fumo', '#85878a'], ['Grafite', '#34363a'], ['Nero opaco', '#222325']]
    .forEach(([n, c]) => W('Tinte', n, c, 'tinta'));
  [['Spatolato bianco', '#ece9e2', .12], ['Spatolato sabbia', '#d6c2a0', .16], ['Stucco veneziano grigio', '#a6a39d', .24], ['Stucco veneziano blu', '#40586f', .24], ['Calce terracotta', '#c07a5a', .2], ['Calce salvia', '#a3b19a', .18], ['Microcemento parete', '#a9a7a1', .11], ['Effetto cemento grezzo', '#8f8e89', .28], ['Tadelakt ocra', '#c29a5f', .15], ['Effetto ruggine', '#8a4f2f', .5]]
    .forEach(([n, c, k]) => W('Intonaci', n, c, 'spatolato', { k }));
  W('Carta da parati', 'Righe classiche', '#e9e1cf', 'righe', { ink: '#b9a47c', n: 14 });
  W('Carta da parati', 'Righe marinare', '#f0efea', 'righe', { ink: '#2c4a70', n: 10 });
  W('Carta da parati', 'Gessato antracite', '#3f4247', 'righe', { ink: '#aeb0b3', n: 22, thin: .08 });
  W('Carta da parati', 'Damascato avorio', '#ece3cd', 'damasco', { ink: '#c9b585' });
  W('Carta da parati', 'Damascato blu', '#1f3556', 'damasco', { ink: '#8fa7c9' });
  W('Carta da parati', 'Damascato bordeaux', '#5e2431', 'damasco', { ink: '#c99a7d' });
  W('Carta da parati', 'Botanica chiara', '#eeeadd', 'foglie', { ink: ['#6f8a62', '#a9bd92', '#47644a'] });
  W('Carta da parati', 'Botanica notturna', '#14261f', 'foglie', { ink: ['#3f7a58', '#7ea873', '#b98f4a'] });
  W('Carta da parati', 'Geometrica oro', '#2b2d33', 'rombi', { ink: '#c9a45c' });
  W('Carta da parati', 'Geometrica tortora', '#d9d0c2', 'rombi', { ink: '#8f8372' });
  W('Carta da parati', 'Archi déco', '#d8c6ad', 'archi', { ink: '#9a5a41' });
  W('Carta da parati', 'Stelline cameretta', '#c9dbe6', 'pois', { ink: '#ffffff' });
  W('Carta da parati', 'Pois cameretta', '#f1ddd6', 'pois', { ink: '#c97f74' });
  W('Legno', 'Listelli rovere', '#c39a66', 'listelli');
  W('Legno', 'Listelli noce', '#7b5137', 'listelli');
  W('Legno', 'Listelli neri', '#2a2826', 'listelli');
  W('Legno', 'Listelli frassino', '#dcc7a1', 'listelli');
  W('Legno', 'Perlinato bianco', '#e8e5dd', 'listelli', { n: 10, gap: .03 });
  W('Legno', 'Doghe larice', '#b98d5c', 'doghe');
  W('Legno', 'Doghe decapate', '#cfc6b6', 'doghe');
  W('Pietra e mattoni', 'Mattone rosso a vista', '#a5503a', 'mattoni', { grout: '#cfc3b0' });
  W('Pietra e mattoni', 'Mattone antico', '#a8724f', 'mattoni', { grout: '#d8ccb6', vary: .5 });
  W('Pietra e mattoni', 'Mattone bianco', '#e4e0d8', 'mattoni', { grout: '#c6c1b6', vary: .12 });
  W('Pietra e mattoni', 'Mattone grigio', '#8c8a86', 'mattoni', { grout: '#c4c1ba' });
  W('Pietra e mattoni', 'Pietra a spacco chiara', '#cbbb9e', 'spacco');
  W('Pietra e mattoni', 'Pietra a spacco grigia', '#8d8c88', 'spacco');
  W('Pietra e mattoni', 'Pietra lavica', '#3b3c3f', 'spacco');
  W('Pietra e mattoni', 'Blocchi di tufo', '#d3ad72', 'mattoni', { grout: '#e6d3ae', rows: 6, cols: 2, vary: .18 });
  W('Piastrelle', 'Metro bianca', '#f0eee9', 'mattonelle', { nx: 4, ny: 10, stagger: .5, grout: '#b9b6ae', gloss: true });
  W('Piastrelle', 'Metro verde', '#2f5d4a', 'mattonelle', { nx: 4, ny: 10, stagger: .5, grout: '#d5d2c8', gloss: true });
  W('Piastrelle', 'Zellige bianco', '#e9e5da', 'mattonelle', { nx: 12, ny: 12, grout: '#c9c3b4', vary: .2, gloss: true });
  W('Piastrelle', 'Zellige ottanio', '#1d6670', 'mattonelle', { nx: 12, ny: 12, grout: '#bfc4bd', vary: .34, gloss: true });
  W('Piastrelle', 'Zellige terracotta', '#b65f3e', 'mattonelle', { nx: 12, ny: 12, grout: '#dccab2', vary: .3, gloss: true });
  W('Piastrelle', 'Maiolica parete blu', '#eee9dc', 'maiolica', { ink: ['#1f4e8c', '#7aa5d2'], n: 6 });
  W('Piastrelle', 'Maiolica parete gialla', '#f3ead0', 'maiolica', { ink: ['#d9a021', '#2f6b4f'], n: 6 });
  [['Parete Carrara', '#e9e9e7', '#8b9097'], ['Parete Calacatta', '#f2efe8', '#b08d55'], ['Parete Marquinia', '#1d1e21', '#e8e8e8'], ['Parete travertino', '#d8c4a2', '#f3e9d6']]
    .forEach(([n, c, v]) => W('Marmo', n, c, 'marmo', { vein: v, n: 1 }));

  // ---------- pittori: ognuno colora il punto (u,v) di una piastrella che si ripete ----------
  const original = txPainter;
  const put = (out, c, k) => { out[0] = c[0] * k; out[1] = c[1] * k; out[2] = c[2] * k; };
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const frac = x => x - Math.floor(x);
  const grain = (u, v, px, seed, a) => (txHash(Math.floor(u * px), Math.floor(v * px), seed) - .5) * a;
  const PAINT = {
    tinta: (s, c, seed) => (u, v, o, px) => put(o, c, 1 + .035 * (txFbm(5 * u, 5 * v, 5, 4, seed) - .5) + .03 * (txFbm(90 * u, 90 * v, 90, 2, seed + 3) - .5) + grain(u, v, px, seed, .015)),
    spatolato: (s, c, seed) => (u, v, o, px) => {
      const w = txFbm(4 * u, 4 * v, 4, 4, seed), cloud = txFbm(5 * u + 2.5 * w, 5 * v + 2.5 * w, 5, 5, seed + 9);
      put(o, c, 1 + s.k * 2.2 * (cloud - .5) + s.k * .8 * (txFbm(14 * u, 6 * v, 2, 3, seed + 2) - .5) + grain(u, v, px, seed, .035));
    },
    moquette: (s, c, seed) => (u, v, o, px) => put(o, c, 1 + .3 * (txFbm(70 * u, 70 * v, 70, 2, seed) - .5) + grain(u, v, px, seed, .16)),
    marmo: (s, c, seed) => { const vein = hex(s.vein), n = s.n; return (u, v, o) => {
      const tx = Math.floor(u * n), ty = Math.floor(v * n), id = tx + n * ty, fu = frac(u * n), fv = frac(v * n);
      const m = txMarble(frac(fu * .9 + txHash(id, 1, seed)), frac(fv * .9 + txHash(id, 2, seed)), 3, seed + id);
      const col = lerp(c, vein, m * .75), edge = n > 1 ? Math.min(fu, 1 - fu, fv, 1 - fv) : 1;
      put(o, col, (1 + .09 * (txFbm(6 * u, 6 * v, 6, 4, seed + 5) - .5)) * (edge < .004 ? .8 : 1));
    }; },
    pietra: (s, c, seed) => (u, v, o, px) => {
      const n = s.n, fu = frac(u * n), fv = frac(v * n), id = Math.floor(u * n) + n * Math.floor(v * n);
      const k = 1 + .07 * (txHash(id, 3, seed) - .5) + .2 * (txFbm(5 * u, 5 * v, 5, 5, seed + id) - .5) + .1 * (txFbm(48 * u, 48 * v, 48, 2, seed + 4) - .5) + grain(u, v, px, seed, .05);
      put(o, c, k * (Math.min(fu, 1 - fu, fv, 1 - fv) * px / n < 1.3 ? .72 : 1));
    },
    mattonelle: (s, c, seed) => { const g = hex(s.grout), { nx, ny } = s, vary = s.vary == null ? .05 : s.vary; return (u, v, o, px) => {
      const y = v * ny, row = Math.floor(y), x = ((u * nx + (s.stagger || 0) * (row % 2)) % nx + nx) % nx, col = Math.floor(x), id = col + nx * row;
      const fx = x - col, fy = y - row, d = Math.min(Math.min(fx, 1 - fx) * px / nx, Math.min(fy, 1 - fy) * px / ny);
      if (d < Math.max(1, px / 340)) return put(o, g, 1 + grain(u, v, px, seed, .12));
      let k = 1 + vary * (txHash(id, 5, seed) - .5) + vary * .6 * (txFbm(10 * u, 10 * v, 10, 3, seed) - .5) + grain(u, v, px, seed, .02);
      if (s.gloss) k *= 1.04 + .12 * Math.max(0, 1 - fy * 2.4) - .08 * Math.max(0, fy * 3 - 2) - (d < px / 110 ? .08 : 0);
      put(o, c, k);
    }; },
    mattoni: (s, c, seed) => { const g = hex(s.grout), rows = s.rows || 14, cols = s.cols || 5, vary = s.vary == null ? .3 : s.vary; return (u, v, o, px) => {
      const y = v * rows, row = Math.floor(y), x = ((u * cols + .5 * (row % 2)) % cols + cols) % cols, col = Math.floor(x), id = col + cols * row;
      const rough = (txFbm(24 * u, 24 * v, 24, 3, seed + 2) - .5) * .09, fx = x - col, fy = y - row;
      const d = Math.min(Math.min(fx, 1 - fx) * px / cols, Math.min(fy, 1 - fy) * px / rows) + rough * px / 20;
      if (d < px / 260) return put(o, g, .92 + .2 * txFbm(60 * u, 60 * v, 60, 2, seed));
      const k = 1 + vary * (txHash(id, 5, seed) - .5) + .28 * (txFbm(16 * u, 16 * v, 16, 4, seed + id) - .5) + grain(u, v, px, seed, .09);
      put(o, c, k * (fy < .12 ? 1.08 : fy > .86 ? .86 : 1));
    }; },
    spacco: (s, c, seed) => (u, v, o, px) => {
      const rows = 9, y = v * rows, row = Math.floor(y), n = 3 + Math.floor(txHash(row, 1, seed) * 3);
      const x = frac(u + txHash(row, 2, seed)) * n, id = Math.floor(x), fx = x - id, fy = y - row;
      const d = Math.min(Math.min(fx, 1 - fx) / n, Math.min(fy, 1 - fy) / rows) * px;
      const k = 1 + .34 * (txHash(row, 10 + id, seed) - .5) + .42 * (txFbm(14 * u, 30 * v, 2, 4, seed + 7) - .5) + .12 * (txFbm(20 * u, 20 * v, 20, 3, seed) - .5) + grain(u, v, px, seed, .07);
      put(o, c, k * (d < px / 300 ? .42 : d < px / 130 ? .75 : fy < .25 ? 1.07 : 1));
    },
    listelli: (s, c, seed) => { const n = s.n || 18, gap = s.gap || .2; return (u, v, o, px) => {
      const x = u * n, id = Math.floor(x), fx = x - id;
      if (fx < gap) return put(o, c, .26 + .1 * fx / gap);
      const t = (fx - gap) / (1 - gap), g = txFbm(30 * u + 40 * txHash(id, 3, seed), 2 * v, 2, 4, seed + id);
      put(o, c, (1 + .2 * (g - .5) + .1 * Math.sin((t * 3 + g * 5) * 6.2832) * .5 + grain(u, v, px, seed, .04)) * (t < .08 ? 1.14 : t > .9 ? .8 : 1) * (1 + .08 * (txHash(id, 1, seed) - .5)));
    }; },
    doghe: (s, c, seed) => (u, v, o, px) => {
      const rows = 9, row = Math.floor(v * rows), fy = v * rows - row, x = frac(u + txHash(row, 2, seed)), len = Math.floor(x * 2);
      const g = txFbm(3 * u + txHash(row, len, seed) * 9, 40 * v, 3, 4, seed + 1);
      put(o, c, (1 + .2 * (txHash(row, len + 5, seed) - .5) + .3 * (g - .5) + grain(u, v, px, seed, .05)) * (fy < .035 || Math.abs(frac(x * 2)) < .006 ? .55 : 1));
    },
    chevron: (s, c, seed) => { const wood = original('floor', 'parquet', c, seed); return (u, v, o, px) => {
      const x = u * 4, col = Math.floor(x), fx = x - col, y = v * 12 + (col % 2 ? 1 - fx : fx) * 3, row = Math.floor(y), fy = y - row, id = col * 31 + ((row % 12) + 12) % 12;
      const g = txFbm(3 * fx + txHash(id, 1, seed) * 7, 2.2 * fy, 4096, 4, seed);
      put(o, c, (1 + .2 * (txHash(id, 2, seed) - .5) + .34 * (g - .5) + grain(u, v, px, seed, .05)) * (fy < .05 || Math.min(fx, 1 - fx) < .012 ? .66 : 1));
    }; },
    esagoni: (s, c, seed) => { const g = hex(s.grout), cols = 6, rows = 8; return (u, v, o, px) => {
      const x = u * cols, y = v * rows; let best = 9, next = 9, id = 0;
      for (let r = Math.floor(y) - 1; r <= Math.floor(y) + 2; r++) for (let k = Math.floor(x) - 1; k <= Math.floor(x) + 1; k++) {
        const d = Math.hypot(x - (k + .5 + (((r % 2) + 2) % 2) * .5), (y - (r + .5)) * .75 * (cols / rows) / .75 * 1.0);
        if (d < best) { next = best; best = d; id = ((k % cols) + cols) % cols + cols * (((r % rows) + rows) % rows); } else if (d < next) next = d;
      }
      if (next - best < .07) return put(o, g, 1);
      put(o, c, 1 + .06 * (txHash(id, 4, seed) - .5) + .06 * (txFbm(9 * u, 9 * v, 9, 3, seed) - .5) + grain(u, v, px, seed, .02));
    }; },
    graniglia: (s, c, seed) => { const chips = s.chips.map(hex), n = s.fine || 18; return (u, v, o, px) => {
      const x = u * n, y = v * n, cx = Math.floor(x), cy = Math.floor(y);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const a = ((cx + i) % n + n) % n, b = ((cy + j) % n + n) % n;
        if (txHash(a, b, seed) < .25) continue;
        const dx = x - (cx + i + txHash(a, b, seed + 1)), dy = y - (cy + j + txHash(a, b, seed + 2)), t = txHash(a, b, seed + 3) * 6.28;
        const p = dx * Math.cos(t) + dy * Math.sin(t), q = -dx * Math.sin(t) + dy * Math.cos(t), r = .18 + .34 * txHash(a, b, seed + 4);
        if (Math.abs(p) / r + Math.abs(q) / (r * .65) < 1.15) return put(o, chips[Math.floor(txHash(a, b, seed + 5) * chips.length)], 1 + grain(u, v, px, seed, .1));
      }
      put(o, c, 1 + .05 * (txFbm(8 * u, 8 * v, 8, 3, seed) - .5) + grain(u, v, px, seed, .07));
    }; },
    maiolica: (s, c, seed) => { const ink = s.ink.map(hex), n = s.n || 4; return (u, v, o, px) => {
      const x = frac(u * n), y = frac(v * n), a = Math.abs(x - .5) * 2, b = Math.abs(y - .5) * 2, r = Math.hypot(a, b), corner = Math.hypot(1 - a, 1 - b), petal = Math.hypot(a, b) * (1 + .35 * Math.cos(4 * Math.atan2(b, a)));
      let col = c;
      if (petal < .5) col = ink[0];
      if (r < .17) col = ink[ink.length > 2 ? 1 : ink.length - 1];
      if (r < .07) col = c;
      if (Math.abs(a + b - 1) < .06) col = ink[ink.length - 1];
      if (corner < .42) col = ink[ink.length > 2 ? 2 : 0];
      if (corner < .24) col = c;
      if (corner < .12) col = ink[0];
      const joint = Math.min(x, 1 - x, y, 1 - y) * px / n < 1;
      put(o, col, (1 + .09 * (txFbm(14 * u, 14 * v, 14, 3, seed) - .5) + grain(u, v, px, seed, .04)) * (joint ? .78 : 1));
    }; },
    righe: (s, c, seed) => { const ink = hex(s.ink), thin = s.thin || .5; return (u, v, o, px) => put(o, frac(u * s.n) < thin ? ink : c, 1 + .05 * (txFbm(60 * u, 8 * v, 4, 2, seed) - .5) + grain(u, v, px, seed, .03)); },
    damasco: (s, c, seed) => { const ink = hex(s.ink); return (u, v, o, px) => {
      const y = v * 3, row = Math.floor(y), a = Math.abs(frac(u * 4 + (row % 2) * .5) - .5) * 2, b = frac(y) * 2 - 1;
      const t = Math.atan2(b, a), r = Math.hypot(a, b), shape = .62 + .2 * Math.cos(6 * t) + .09 * Math.cos(12 * t + 1);
      const on = (r < shape && (r > shape - .17 || r < shape * .42 && r > .1)) || Math.hypot(a, Math.abs(b) - .92) < .13 || Math.hypot(a - .92, b) < .09;
      put(o, on ? ink : c, 1 + .06 * (txFbm(50 * u, 50 * v, 50, 2, seed) - .5) + grain(u, v, px, seed, .025));
    }; },
    foglie: (s, c, seed) => { const ink = s.ink.map(hex), n = 6; return (u, v, o, px) => {
      const x = u * n, y = v * n, cx = Math.floor(x), cy = Math.floor(y); let col = c, k = 1;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (let l = 0; l < 2; l++) {
        const a = ((cx + i) % n + n) % n, b = ((cy + j) % n + n) % n, z = seed + l * 17;
        const dx = x - (cx + i + txHash(a, b, z)), dy = y - (cy + j + txHash(a, b, z + 1)), t = txHash(a, b, z + 2) * 6.28;
        const p = dx * Math.cos(t) + dy * Math.sin(t), q = -dx * Math.sin(t) + dy * Math.cos(t), r = .42 + .25 * txHash(a, b, z + 3), w = r * .42 * (1 - (p / r) * (p / r));
        if (Math.abs(p) < r && Math.abs(q) < w) { col = ink[Math.floor(txHash(a, b, z + 4) * ink.length)]; k = Math.abs(q) < .012 ? 1.3 : q > 0 ? .9 : 1.06; }
      }
      put(o, col, k + grain(u, v, px, seed, .04));
    }; },
    rombi: (s, c, seed) => { const ink = hex(s.ink); return (u, v, o, px) => {
      const a = Math.abs(frac(u * 7) - .5), b = Math.abs(frac(v * 5) - .5), d = a + b;
      put(o, Math.abs(d - .5) < .025 || Math.abs(d - .27) < .012 ? ink : c, 1 + grain(u, v, px, seed, .035));
    }; },
    archi: (s, c, seed) => { const ink = hex(s.ink); return (u, v, o, px) => {
      const y = v * 8, row = Math.floor(y), x = frac(u * 6 + (row % 2) * .5) - .5;
      let r = Math.hypot(x, 1 - frac(y)); if (r > .5) r = Math.hypot(.5 - Math.abs(x), 2 - frac(y));
      put(o, frac(r * 7) < .22 && r < .52 ? ink : c, 1 + grain(u, v, px, seed, .035));
    }; },
    pois: (s, c, seed) => { const ink = hex(s.ink); return (u, v, o, px) => {
      const y = v * 9, row = Math.floor(y), x = frac(u * 9 + (row % 2) * .5) - .5, d = Math.hypot(x, frac(y) - .5);
      put(o, d < .15 ? ink : c, 1 + grain(u, v, px, seed, .025));
    }; }
  };
  txPainter = function (kind, name, rgb, seed) {
    const s = spec.get(kind + ':' + name);
    if (!s) return original(kind, name, rgb, seed);
    if (s.p === 'listoni') return original('floor', 'parquet', rgb, seed);
    if (s.p === 'spina') return original('floor', 'spina', rgb, seed);
    return PAINT[s.p](s, rgb, seed);
  };
  const rough = materialRoughness;
  materialRoughness = function (name) {
    const s = spec.get('floor:' + name.toLowerCase()) || spec.get('wall:' + name.toLowerCase());
    if (!s) return rough(name);
    return s.rough || (s.gloss || s.p === 'marmo' ? .24 : s.p === 'listoni' || s.p === 'chevron' || s.p === 'spina' ? .48 : .82);
  };

  FLOOR_MATERIALS.forEach((m, i) => { if (i < BASE_FLOORS) m.group = 'Classici'; });
  WALL_MATERIALS.forEach((m, i) => { if (i < BASE_WALLS) m.group = 'Classici'; });
  const sync = () => {
    FLOOR_COLORS.splice(0, FLOOR_COLORS.length, ...FLOOR_MATERIALS.map(m => m.color));
    WALL_COLORS.splice(0, WALL_COLORS.length, ...WALL_MATERIALS.map(m => m.color));
  };
  sync();

  // nel pannello del planner: un titolo per ogni famiglia
  const pickers = renderFinishPickers;
  renderFinishPickers = function () {
    pickers.apply(this, arguments);
    [['#floorPicker', 'floor', FLOOR_MATERIALS], ['#wallPicker', 'wall', WALL_MATERIALS]].forEach(([sel, key, list]) => {
      let last = null;
      document.querySelectorAll(sel + ' .finish-swatch').forEach(b => {
        const g = (list[+b.dataset[key]] || {}).group || 'I miei';
        if (g !== last) { last = g; const h = document.createElement('h5'); h.className = 'mj-group'; h.textContent = g; b.before(h); }
      });
    });
  };
  window.mjMaterials = { baseWalls: BASE_WALLS, addedWalls: WALL_MATERIALS.length - BASE_WALLS };
  renderFinishPickers();
})();
