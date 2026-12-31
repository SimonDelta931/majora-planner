/* Telefono e tablet: fa da "programma" al posto di Java (archivio, file, stampa) e aggiunge i gesti. */
(function () {
  const native = window.MjAndroid; // presente solo nell'app Android
  document.body.classList.add('mj-touch');
  const realOpen = window.open.bind(window);

  // ---------- archivio ----------
  const read = n => (native ? native.read(n) : localStorage.getItem('mj.db.' + n)) || 'null';
  const write = (n, v) => native ? native.write(n, v) : (localStorage.setItem('mj.db.' + n, v), true);
  const reply = (body, ok = true) => new Response(body, { status: ok ? 200 : 500, headers: { 'Content-Type': 'application/json' } });
  const base64 = blob => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result.split(',')[1] || ''); r.readAsDataURL(blob); });
  const netFetch = window.fetch.bind(window);
  window.fetch = async (url, o = {}) => {
    const u = String(url);
    if (!u.startsWith('/desk/')) return netFetch(url, o);
    const [path, query] = u.slice(6).split('?');
    if (path.startsWith('db/')) {
      const n = path.slice(3);
      try { if (o.method === 'PUT' && !write(n, o.body)) return reply('{}', false); } catch (e) { return reply('{}', false); }
      return reply(read(n));
    }
    if (path === 'save') {
      const name = new URLSearchParams(query).get('name') || 'majora';
      const blob = o.body instanceof Blob ? o.body : new Blob([o.body]);
      if (native) native.save(name, await base64(blob));
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.setAttribute('download', name); document.body.append(a); a.dispatchEvent(new MouseEvent('click')); a.remove(); }
    } else if (path === 'open') native ? native.open(String(o.body)) : realOpen(String(o.body), '_blank', 'noopener');
    return reply('{}');
  };
  if (native) window.print = () => native.print();

  // ---------- due dita ----------
  const fingers = new Map();
  let last = null, pinching = false;
  const middle = () => { const [a, b] = [...fingers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
  const stop = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  window.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || state.view !== '2d' || !e.target.closest('#plannerStage, #plannerCanvasWrap, #mjCad') || e.target.closest('.mj-ui')) return;
    if (e.isPrimary) { fingers.clear(); pinching = false; }
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2 && window.mjStudio) { stop(e); pinching = true; last = middle(); window.dispatchEvent(new PointerEvent('pointerup')); window.mjStudio.cancelTouch(); }
  }, true);
  window.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!pinching) return;
    stop(e);
    if (fingers.size < 2) return;
    const m = middle();
    window.mjStudio.gesture(m.x, m.y, m.x - last.x, m.y - last.y, m.d / last.d);
    last = m;
  }, true);
  window.addEventListener('pointerup', e => { fingers.delete(e.pointerId); }, true);
  window.addEventListener('pointercancel', e => { fingers.delete(e.pointerId); window.dispatchEvent(new PointerEvent('pointerup')); }, true);

  // ---------- menu a comparsa per il telefono ----------
  const $ = s => document.querySelector(s);
  const SHEETS = ['mj-tools', 'mj-add', 'mj-cams', 'mj-menu'];
  const closeSheets = () => { const was = SHEETS.some(c => document.body.classList.contains(c)); document.body.classList.remove(...SHEETS); return was; };
  const toggle = c => { const open = !document.body.classList.contains(c); closeSheets(); document.body.classList.toggle(c, open); };
  const make = (tag, id, html, cls) => { const e = document.createElement(tag); e.id = id; e.innerHTML = html || ''; if (cls) e.className = cls; document.body.append(e); return e; };
  const narrow = matchMedia('(max-width: 820px), (max-height: 500px)');
  function setup() {
    if (!document.documentElement.dataset.mjSync) return setTimeout(setup, 100);
    const studio = window.mjStudio, shade = make('div', 'mjShade'), sheet = make('div', 'mjSheet', '', 'mj-ui');
    const dock = make('nav', 'mjDock', '<button data-d="tools"><i>✏</i>Strumenti</button><button data-d="add"><i>＋</i>Arredi e altro</button><button data-d="measure"><i>⌨</i>Misure</button><button data-d="views"><i>◫</i>Viste</button>');
    const tool = make('div', 'mjTool', '<span></span><button id="mjDone">✓ Fine</button><button id="mjStop">✕ Annulla</button>', 'mj-ui');
    const closer = make('button', 'mjDrawerClose', '✓ Fatto');
    const menu = document.createElement('button'); menu.id = 'mjMenu'; menu.textContent = '☰'; menu.setAttribute('aria-label', 'Menu'); $('#mjBar').append(menu);
    $('#mjCmd').placeholder = 'Comando o misura';

    // il menu riusa i pulsanti veri, che sul telefono restano nascosti
    function fillMenu() {
      const items = [];
      const add = (text, run, main) => items.push({ text, run, main });
      const click = sel => () => $(sel).click();
      add('Disegno', click('#mjBar [data-t=planner]'));
      [['clienti', 'Clienti e progetti'], ['preventivo', 'Preventivo'], ['catalogo', 'Catalogo'], ['impostazioni', 'Impostazioni']].forEach(([k, n]) => add(n, click(`#mjBar [data-t=${k}]`)));
      add(document.body.classList.contains('mj-rooms') ? 'Nascondi ambienti' : 'Ambienti', () => { click('#mjBar [data-t=planner]')(); document.body.classList.toggle('mj-rooms'); });
      add('Angoli curvi e colonne', () => { click('#mjBar [data-t=planner]')(); $('#mjExtra [data-a=shapes]').click(); });
      add(window.mjNight.on ? 'Modalità giorno' : 'Modalità notte', () => window.mjNight.toggle());
      add('Aiuto', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F1' })));
      sheet.innerHTML = '';
      items.forEach(x => { const b = document.createElement('button'); b.textContent = x.text; if (x.main) b.className = 'main'; b.onclick = () => { closeSheets(); x.run(); }; sheet.append(b); });
    }
    menu.onclick = () => { fillMenu(); toggle('mj-menu'); };
    shade.onclick = closeSheets;
    dock.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset.d;
      if (d === 'measure') { closeSheets(); b.classList.toggle('on', document.body.classList.toggle('mj-measure')); }
      else toggle({ tools: 'mj-tools', add: 'mj-add', views: 'mj-cams' }[d]);
    };
    $('#mjRail').addEventListener('click', e => { if (e.target.closest('button')) closeSheets(); });
    $('#mjSide').addEventListener('click', e => { if (e.target.closest('button')) closeSheets(); });
    $('#mj3d').addEventListener('click', e => { if (e.target.closest('button')) closeSheets(); });
    tool.querySelector('#mjDone').onclick = () => studio.command('');
    tool.querySelector('#mjStop').onclick = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    closer.onclick = () => { const b = $('#mjSide button.on'); if (b) b.click(); };

    const sync = () => {
      const on = $('#mjRail button.on'), name = on && on.dataset.tool;
      document.body.classList.toggle('mj-drawing', !!name && name !== 'select');
      tool.querySelector('span').textContent = name ? studio.TOOLS[name].name : '';
      document.body.classList.toggle('mj-panel', $('#mjPanel').style.display === 'block');
    };
    new MutationObserver(sync).observe($('#mjRail'), { subtree: true, attributes: true, attributeFilter: ['class'] });
    new MutationObserver(sync).observe($('#mjPanel'), { attributes: true, attributeFilter: ['style'] });
    // scelto o aggiunto un mobile, la tendina si chiude da sola
    let chosen = null;
    const draw = window.renderItems;
    window.renderItems = function () {
      const r = draw.apply(this, arguments);
      if (state.selected !== chosen) {
        chosen = state.selected;
        if (chosen != null && document.body.classList.contains('mj-compact')) setTimeout(() => { const b = $('#mjSide button.on'); if (b && b.dataset.s === 'arredi') b.click(); });
      }
      return r;
    };
    const layout = () => { closeSheets(); document.body.classList.toggle('mj-compact', narrow.matches); layoutRoom(); renderItems(); studio.applyPrefs(); sync(); };
    narrow.addEventListener('change', layout);
    // con la tastiera aperta lo schermo si accorcia: in quel caso il disegno deve restare fermo
    let size = [innerWidth, innerHeight], wait;
    const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    window.addEventListener('resize', () => {
      clearTimeout(wait);
      wait = setTimeout(() => {
        const [w, h] = size;
        if (typing() && innerWidth === w) return;
        if (innerWidth === w && Math.abs(innerHeight - h) < 80) return; // barra del browser
        size = [innerWidth, innerHeight]; layout();
        if (innerWidth !== w && state.view === '2d') studio.fit();
      }, 250);
    });
    // tasto indietro di Android: chiude ciò che è aperto; false = esci dall'app
    window.mjBack = () => {
      if (closeSheets()) return true;
      const help = $('#mjHelp.open');
      if (help) { help.classList.remove('open'); return true; }
      if ($('#mjView.open')) { $('#mjBar [data-t=planner]').click(); return true; }
      const drawer = $('#mjSide button.on');
      if (drawer) { drawer.click(); return true; }
      return false;
    };
    layout();
    document.documentElement.dataset.mjPhone = '1';
  }
  setup();
})();
