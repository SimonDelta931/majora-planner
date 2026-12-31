/* Majora Casa: l'app per i clienti. Usa il motore del planner con un'interfaccia tutta sua, pensata per il telefono. */
(function () {
  const native = window.MjAndroid;
  const SHOP = { name: 'Majora', phone: '393279813640' };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const el = (tag, id, html) => { const e = document.createElement(tag); if (id) e.id = id; e.innerHTML = html || ''; document.body.append(e); return e; };
  const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const I = {
    room: icon('<path d="M4 4h16v16H4z"/><path d="M4 14h6v6"/>'),
    sofa: icon('<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/><path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z"/>'),
    paint: icon('<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16" cy="10" r="1"/><path d="M12 21c-2-2 0-5 3-4 3 0 5-1 6-4"/>'),
    send: icon('<path d="M21 3 10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>'),
    undo: icon('<path d="M9 7 4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6"/>'),
    fit: icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
    rot: icon('<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 3v5h-5"/>'),
    copy: icon('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>'),
    size: icon('<path d="M3 17 17 3l4 4L7 21z"/><path d="m7 13 2 2m1-5 2 2m1-5 2 2"/>'),
    trash: icon('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    moon: icon('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'),
    x: icon('<path d="M6 6l12 12M18 6 6 18"/>')
  };

  // ---------- archivio sul dispositivo ----------
  const store = {
    get() { try { return JSON.parse((native ? native.read('casa') : localStorage.getItem('mj.casa')) || 'null'); } catch (e) { return null; } },
    set(v) { const s = JSON.stringify(v); try { native ? native.write('casa', s) : localStorage.setItem('mj.casa', s); } catch (e) { console.error(e); } }
  };
  const saved = Object.assign({ name: '', note: '', data: null, seen: false, queue: [] }, store.get() || {});
  let last = '';
  function autosave() {
    const data = projectData(), s = JSON.stringify(data) + saved.name + saved.note;
    if (s === last) return;
    last = s; saved.data = data; store.set(saved);
  }

  // ---------- file e collegamenti ----------
  const base64 = blob => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result.split(',')[1] || ''); r.readAsDataURL(blob); });
  async function saveFile(name, blob, share) {
    if (native) { share ? native.share(name, await base64(blob), blob.type || 'application/octet-stream') : native.save(name, await base64(blob)); return; }
    const file = new File([blob], name, { type: blob.type });
    if (share && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.setAttribute('download', name); document.body.append(a); click.call(a); a.remove();
  }
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { // il PDF del planner passa dall'app
    if (native && this.download && /^(blob|data):/.test(this.href)) { const n = this.download; fetch(this.href).then(r => r.blob()).then(b => saveFile(n, b)); } else click.call(this);
  };
  const realOpen = window.open.bind(window);
  const openLink = u => native ? native.open(u) : realOpen(u, '_blank', 'noopener');
  if (native) window.print = () => native.print();

  function start() {
    if (typeof openPlannerPage !== 'function' || typeof catalog === 'undefined' || !$('#room')) return setTimeout(start, 80);
    document.body.classList.add('casa');
    openPlannerPage();
    const stage = $('#plannerStage');

    // ---------- struttura ----------
    el('header', 'cTop', `<img src="icon.png" alt="Majora"><div class="seg"><button data-v="2d" class="on">Pianta</button><button data-v="3d">3D</button></div>
      <button class="ico" data-night aria-label="Modalità notte">${I.moon}</button>
      <button class="ico" data-t="undo" aria-label="Annulla">${I.undo}</button><button class="ico" data-t="fit" aria-label="Centra">${I.fit}</button>`);
    el('nav', 'cTabs', [['room', I.room, 'Stanza'], ['items', I.sofa, 'Arredi'], ['style', I.paint, 'Colori'], ['project', I.send, 'Preventivo']].map(([k, i, t]) => `<button data-s="${k}">${i}<span>${t}</span></button>`).join(''));
    const shade = el('div', 'cShade'), sheet = el('section', 'cSheet', '<div class="grab"></div><header><h2></h2><button class="ico" data-close aria-label="Chiudi">' + I.x + '</button></header><div class="c-body"></div>');
    const pill = el('div', 'cPill'), toast = el('div', 'cToast'), body = $('.c-body', sheet);
    let current = null, toastTimer;
    const say = t => { toast.textContent = t; toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('on'), 2600); };

    function close() { current = null; document.body.classList.remove('c-open'); $$('#cTabs button').forEach(b => b.classList.remove('on')); document.activeElement?.blur(); setTimeout(sync, 0); }
    function open(name) {
      if (current === name) return close();
      current = name;
      if (state.selected != null) { state.selected = null; renderItems(); }
      $('h2', sheet).textContent = { room: 'La tua stanza', items: 'Arredi', style: 'Colori e finiture', project: 'Il tuo progetto' }[name];
      body.className = 'c-body t-' + name; body.scrollTop = 0;
      panels[name]();
      document.body.classList.add('c-open');
      $$('#cTabs button').forEach(b => b.classList.toggle('on', b.dataset.s === name));
    }
    $('#cTabs').onclick = e => { const b = e.target.closest('button'); if (b) open(b.dataset.s); };
    shade.onclick = close; $('[data-close]', sheet).onclick = close;
    let down = null; // trascinare in basso la maniglia chiude
    $('.grab', sheet).onpointerdown = e => { down = e.clientY; };
    addEventListener('pointerup', e => { if (down != null && e.clientY - down > 30) close(); down = null; }, true);

    // ---------- stanza ----------
    const W = $('#roomW'), D = $('#roomD');
    const setSize = (input, v) => { v = Math.max(150, Math.min(2000, Math.round(+v) || 0)); checkpoint(); input.value = v; layoutRoom(); renderItems(); return v; };
    const panels = {};
    panels.room = () => {
      const step = (k, label, v) => `<div class="stepper" data-k="${k}"><label>${label}</label><div><button data-d="-10" aria-label="meno">−</button><input inputmode="numeric" value="${v}"><i>cm</i><button data-d="10" aria-label="più">+</button></div></div>`;
      body.innerHTML = `<div class="chips">${[['Camera', 300, 300], ['Camera grande', 400, 350], ['Soggiorno', 500, 400], ['Cucina', 350, 350], ['Cameretta', 300, 250]].map(([n, w, d]) => `<button data-p="${w},${d}">${n}<small>${w}×${d}</small></button>`).join('')}</div>
        ${step('w', 'Larghezza', W.value)}${step('d', 'Profondità', D.value)}
        <div class="two"><button class="soft" data-m="door">+ Porta</button><button class="soft" data-m="window">+ Finestra</button></div><div id="cShapes"></div>`;
      mjShapes.controls($('#cShapes'));
      $$('[data-p]', body).forEach(b => b.onclick = () => { const [w, d] = b.dataset.p.split(','); setSize(W, w); setSize(D, d); panels.room(); });
      $$('.stepper', body).forEach(s => {
        const input = $('input', s), target = s.dataset.k === 'w' ? W : D;
        $$('[data-d]', s).forEach(b => b.onclick = () => { input.value = setSize(target, +target.value + +b.dataset.d); });
        input.onchange = () => { input.value = setSize(target, input.value); };
        input.onfocus = () => input.select();
      });
      $$('[data-m]', body).forEach(b => b.onclick = () => { close(); addMarker(b.dataset.m); });
    };

    // ---------- arredi ----------
    let cat = 'tutti', query = '';
    const NAMES = { cucina: 'Cucine', soggiorno: 'Soggiorno', camera: 'Camera', cameretta: 'Camerette', ingresso: 'Ingresso', tavoli: 'Tavoli', relax: 'Relax' };
    const TYPES = { letti: 'Letti', armadi: 'Armadi', madie: 'Madie e TV', vetrine: 'Librerie', comodini: 'Comodini', cassettoni: 'Cassettiere', scarpiere: 'Scarpiere', specchiere: 'Specchi' };
    const picture = c => c.img && PRODUCT_IMAGES[c.img]
      ? `<img src="${imgSize(PRODUCT_IMAGES[c.img], 'sm')}" data-full="${PRODUCT_IMAGES[c.img]}" onerror="this.onerror=null;this.src=this.dataset.full" loading="lazy" alt="">`
      : `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">${furnitureTopSVG(furnitureCategory(c.name))}</svg>`;
    panels.items = () => {
      body.innerHTML = `<div class="stick"><input type="search" class="field" placeholder="Cerca letto, armadio, divano…" value="${esc(query)}">
        <div class="chips line">${[['tutti', 'Tutti'], ...Object.entries(NAMES), ...Object.entries(TYPES)].map(([k, n]) => `<button data-c="${k}" class="${k === cat ? 'on' : ''}">${n}</button>`).join('')}</div></div><div class="grid"></div>`;
      const grid = $('.grid', body);
      let shown = 0, list = [];
      const more = () => {
        const chunk = list.slice(shown, shown + 24); shown += chunk.length;
        chunk.forEach(c => { const b = document.createElement('button'); b.className = 'card'; b.innerHTML = `<figure>${picture(c)}</figure><b>${esc(c.name)}</b><small>${c.w}×${c.d} cm</small>`; b.onclick = () => { close(); addItem(c); say(c.name + ' aggiunto: trascinalo al suo posto'); }; grid.append(b); });
      };
      const filter = () => {
        const q = query.trim().toLowerCase();
        list = catalog.filter(c => (cat === 'tutti' || c.cat === cat || c.type === cat) && (!q || (c.name + ' ' + c.cat + ' ' + (c.type || '')).toLowerCase().includes(q)));
        grid.innerHTML = ''; shown = 0; more();
        if (!list.length) grid.innerHTML = '<p class="empty">Nessun mobile trovato.</p>';
      };
      body.onscroll = () => { if (current === 'items' && body.scrollTop + body.clientHeight > body.scrollHeight - 200) more(); };
      $('input', body).oninput = e => { query = e.target.value; filter(); };
      $$('[data-c]', body).forEach(b => b.onclick = () => { cat = b.dataset.c; $$('[data-c]', body).forEach(x => x.classList.toggle('on', x === b)); body.scrollTop = 0; filter(); });
      filter();
    };

    // ---------- colori e materiali ----------
    let surface = 'wall', family = null;
    const thumbs = new IntersectionObserver(list => list.forEach(x => { // le texture si disegnano solo quando si vedono
      if (!x.isIntersecting) return;
      const i = x.target.querySelector('i'), [key, n] = x.target.dataset.m.split(':'), url = materialDataURL(key, +n, 96);
      if (url) i.style.backgroundImage = `url(${url})`;
      thumbs.unobserve(x.target);
    }), { root: body, rootMargin: '120px' });
    panels.style = () => {
      thumbs.disconnect();
      const list = surface === 'floor' ? FLOOR_MATERIALS : WALL_MATERIALS, families = [...new Set(list.map(m => m.group))];
      if (!families.includes(family)) family = list[state[surface]]?.group || families[0];
      body.innerHTML = `<div class="stick"><div class="seg two-way">${[['wall', 'Pareti'], ['floor', 'Pavimento']].map(([k, n]) => `<button data-k="${k}" class="${k === surface ? 'on' : ''}">${n}</button>`).join('')}</div>
        <div class="chips line">${families.map(f => `<button data-g="${esc(f)}" class="${f === family ? 'on' : ''}">${esc(f)}</button>`).join('')}</div></div>
        <div class="mats">${list.map((m, i) => m.group !== family ? '' : `<button data-m="${surface}:${i}" class="${i === state[surface] ? 'on' : ''}"><i style="background-color:${esc(m.color)}"></i><span>${esc(m.name)}</span></button>`).join('')}</div>`;
      $$('[data-k]', body).forEach(b => b.onclick = () => { surface = b.dataset.k; family = null; body.scrollTop = 0; panels.style(); });
      $$('[data-g]', body).forEach(b => b.onclick = () => { family = b.dataset.g; body.scrollTop = 0; const x = $('.chips', body).scrollLeft; panels.style(); $('.chips', body).scrollLeft = x; });
      $$('[data-m]', body).forEach(b => {
        thumbs.observe(b);
        b.onclick = () => { checkpoint(); state[surface] = +b.dataset.m.split(':')[1]; renderItems(); $$('.mats button', body).forEach(o => o.classList.toggle('on', o === b)); };
      });
    };

    // ---------- progetto e preventivo ----------
    const rooms = () => (projectData().rooms || []).map(r => r.data || r);
    const counted = () => { const n = {}; rooms().forEach(r => (r.items || []).filter(x => !mjShapes.isColumn(x)).forEach(x => { const k = `${x.name} (${x.w}×${x.d} cm)`; n[k] = (n[k] || 0) + 1; })); return Object.entries(n); };
    function message() {
      const list = counted();
      return [`Buongiorno ${SHOP.name}, vorrei un preventivo${saved.name ? ' (sono ' + saved.name + ')' : ''}.`, '', `Stanza ${W.value}×${D.value} cm`, ...list.map(([k, n]) => `• ${n}× ${k}`), ...(saved.note ? ['', 'Note: ' + saved.note] : [])].join('\n');
    }
    const fileName = ext => `progetto-${(saved.name || 'majora').normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'majora'}.${ext}`;
    function projectFile() { return new Blob([JSON.stringify({ majoraProject: 1, client: saved.name, note: saved.note, created: new Date().toISOString(), data: projectData() })], { type: 'application/octet-stream' }); }
    async function lead() { // quando il sito sarà collegato la richiesta arriva anche al negozio
      const url = (window.mjConfig && window.mjConfig.sito || '').replace(/\/+$/, '');
      if (!url.startsWith('https://')) return;
      saved.queue = [...saved.queue, { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), created: new Date().toISOString(), name: saved.name, note: saved.note, rooms: counted() }].slice(-30);
      store.set(saved);
      try { while (saved.queue.length) { const r = await fetch(url + '/v1/richieste', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(saved.queue[0]) }); if (!r.ok) break; saved.queue.shift(); store.set(saved); } } catch (e) { /* riproverà al prossimo invio */ }
    }
    function load(text) {
      // il file arriva da fuori: testi ripuliti
      const f = mjParse(text);
      if (f.majoraProject !== 1 || !f.data || !f.data.state) throw new Error('formato');
      checkpoint(); applyProjectData(f.data); saved.name = f.client || saved.name; saved.note = f.note || ''; close(); fit();
    }
    panels.project = () => {
      const list = counted();
      body.innerHTML = `<div class="summary">${list.length ? list.map(([k, n]) => `<p><b>${n}×</b> ${esc(k)}</p>`).join('') : '<p class="empty">Aggiungi qualche mobile con <b>Arredi</b>.</p>'}</div>
        <input class="field" id="cName" placeholder="Il tuo nome" autocomplete="name" value="${esc(saved.name)}">
        <input class="field" id="cNote" placeholder="Note (facoltative)" value="${esc(saved.note)}">
        ${window.mjConfig && window.mjConfig.sito ? '<p class="hint">Inviando, nome, note ed elenco dei mobili vengono registrati anche dal negozio.</p>' : ''}
        <button class="cta" data-a="wa" ${list.length ? '' : 'disabled'}>Chiedi il preventivo su WhatsApp</button>
        <div class="two"><button class="soft" data-a="pdf">Salva PDF</button><button class="soft" data-a="share">Invia a un progettista</button></div>
        <div class="two"><button class="link" data-a="open">Apri un progetto</button><button class="link danger" data-a="new">Ricomincia</button></div>
        <input type="file" id="cFile" hidden>`;
      $('#cName').oninput = e => { saved.name = e.target.value.trim(); };
      $('#cNote').oninput = e => { saved.note = e.target.value.trim(); };
      $('#cFile').onchange = async e => { try { load(await e.target.files[0].text()); say('Progetto aperto'); } catch (err) { say('Questo file non è un progetto Majora'); } };
      const act = {
        wa: () => { lead(); openLink(`https://wa.me/${SHOP.phone}?text=${encodeURIComponent(message())}`); },
        pdf: () => $('#panelPdf').click(),
        share: () => saveFile(fileName('majora'), projectFile(), true),
        open: () => $('#cFile').click(),
        new: () => { if (!confirm('Ricominciare con una stanza vuota?')) return; checkpoint(); applyProjectData({ roomW: 400, roomD: 350, state: { items: [], markers: [], walls: [], selected: null } }); close(); fit(); }
      };
      $$('[data-a]', body).forEach(b => b.onclick = () => act[b.dataset.a]());
    };

    // ---------- elemento selezionato ----------
    let sizing = false, shownSel = null;
    function sync() {
      const e = selectedEntity();
      if (e && current) return close(); // scelto un mobile: la tendina si chiude da sola
      if ((e && e.uid) !== shownSel) { sizing = false; shownSel = e && e.uid; }
      document.body.classList.toggle('c-sel', !!e);
      if (!e) return;
      if (pill.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
      const name = e.name || (e.type === 'door' ? 'Porta' : e.type === 'window' ? 'Finestra' : 'Muro');
      pill.innerHTML = `<p><b>${esc(name)}</b><small>${e.w}×${e.d} cm</small></p>
        ${sizing ? `<div class="sizes">${[['w', 'Largh.'], ['d', 'Prof.']].map(([k, n]) => `<label>${n}<input data-k="${k}" inputmode="numeric" value="${e[k]}"></label>`).join('')}</div>` : ''}
        <div class="acts"><button data-a="rot">${I.rot}<span>Ruota</span></button><button data-a="dup">${I.copy}<span>Copia</span></button><button data-a="size" class="${sizing ? 'on' : ''}">${I.size}<span>Misure</span></button><button data-a="del" class="danger">${I.trash}<span>Togli</span></button></div>`;
      $$('[data-a]', pill).forEach(b => b.onclick = () => {
        const a = b.dataset.a;
        if (a === 'rot') rotateSelected2D(); else if (a === 'dup') duplicateSelected2D(); else if (a === 'del') deleteSelected2D(); else { sizing = !sizing; sync(); }
        if (state.view === '3d') render3D();
      });
      $$('input', pill).forEach(i => i.onchange = () => { const v = Math.round(+i.value); if (v > 0) { $('#selW').value = e.w; $('#selD').value = e.d; $('#selH').value = e.h || ''; $(i.dataset.k === 'w' ? '#selW' : '#selD').value = v; applySelectionDims(); } });
    }
    const draw = window.renderItems;
    window.renderItems = function () { const r = draw.apply(this, arguments); queueMicrotask(sync); return r; };

    // ---------- vista, zoom e gesti ----------
    // il 3D prende tutto lo schermo (il sito lo dimensiona per stare in pagina)
    const draw3d = render3D;
    render3D = function () { draw3d.apply(this, arguments); if (three.inited) resizeThree(innerWidth, innerHeight); };
    const pan = { x: 0, y: 0 };
    function applyPan() {
      pan.x = Math.max(-innerWidth, Math.min(innerWidth, pan.x)); pan.y = Math.max(-innerHeight, Math.min(innerHeight, pan.y));
      stage.style.setProperty('--px', pan.x + 'px'); stage.style.setProperty('--py', pan.y + 'px');
      if (state.view === '2d') drawDimensions2D(+W.value, +D.value);
    }
    function fit() { pan.x = pan.y = 0; state.zoom = 1; layoutRoom(); renderItems(); applyPan(); }
    function view(v) {
      close(); $(v === '3d' ? '#view3d' : '#view2d').click();
      document.body.classList.toggle('c-3d', state.view === '3d');
      $$('#cTop [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === state.view));
      if (v === '2d') setTimeout(() => { layoutRoom(); renderItems(); applyPan(); }, 80); else { set3DCamera('orbit'); say('Trascina per girare la stanza'); }
    }
    $('#cTop').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-night')) mjNight.toggle();
      else if (b.dataset.v) view(b.dataset.v);
      else if (b.dataset.t === 'undo') { undo2D(); if (state.view === '3d') render3D(); sync(); }
      else if (state.view === '3d') view('3d'); else fit();
    };
    const fingers = new Map(); let pinch = null, held = null;
    const mid = () => { const [a, b] = [...fingers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
    const onStage = e => state.view === '2d' && e.target.closest && e.target.closest('#plannerStage, #plannerCanvasWrap');
    addEventListener('pointerdown', e => {
      if (!onStage(e)) return;
      if (e.isPrimary) { fingers.clear(); pinch = null; held = JSON.stringify([state.items, state.markers, state.walls]); }
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) { // il primo dito poteva stare trascinando un mobile: lo rimettiamo dov'era
        e.stopImmediatePropagation(); e.preventDefault();
        dispatchEvent(new PointerEvent('pointerup'));
        const [items, markers, walls] = JSON.parse(held); Object.assign(state, { items, markers, walls, selected: null }); renderItems();
        pinch = mid();
      } else if (e.target === stage || e.target === $('#room') || e.target === $('#plannerCanvasWrap')) { if (state.selected != null) { state.selected = null; renderItems(); } }
    }, true);
    addEventListener('pointermove', e => {
      if (!fingers.has(e.pointerId)) return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!pinch) return;
      e.stopImmediatePropagation();
      if (fingers.size < 2) return;
      const m = mid(), r = $('#room').getBoundingClientRect(), fx = (pinch.x - r.left) / r.width, fy = (pinch.y - r.top) / r.height;
      zoom2D(m.d / pinch.d);
      const n = $('#room').getBoundingClientRect();
      pan.x += m.x - (n.left + fx * n.width); pan.y += m.y - (n.top + fy * n.height); applyPan();
      pinch = m;
    }, true);
    addEventListener('pointerup', e => { fingers.delete(e.pointerId); if (state.view === '3d') setTimeout(sync, 0); }, true);
    // se Android interrompe il tocco, il planner deve comunque lasciare il mobile
    addEventListener('pointercancel', e => { fingers.delete(e.pointerId); dispatchEvent(new PointerEvent('pointerup')); }, true);
    let size = [innerWidth, innerHeight], timer;
    addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => {
      if (document.activeElement?.tagName === 'INPUT' && innerWidth === size[0]) return;
      if (innerWidth !== size[0] || Math.abs(innerHeight - size[1]) >= 80) { size = [innerWidth, innerHeight]; if (state.view === '2d') fit(); }
    }, 300); });

    window.mjBack = () => { if (current) { close(); return true; } if (state.selected != null) { state.selected = null; renderItems(); return true; } if (state.view === '3d') { view('2d'); return true; } return false; };

    if (saved.data) { try { applyProjectData(saved.data); } catch (e) { console.error(e); } }
    fit();
    setInterval(autosave, 3000); addEventListener('pointerup', () => setTimeout(autosave, 400)); addEventListener('pagehide', autosave);
    document.addEventListener('visibilitychange', autosave);
    if (!saved.seen) { saved.seen = true; store.set(saved); open('room'); }
    mjNight.set(mjNight.on);
    window.mjCasa = { open, close, view, fit };
    document.documentElement.dataset.mjCasa = '1';
  }
  start();
})();
