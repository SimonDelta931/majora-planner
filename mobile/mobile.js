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
    if (fingers.size === 2 && window.mjStudio) { stop(e); pinching = true; last = middle(); window.mjStudio.cancelTouch(); }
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
  ['pointerup', 'pointercancel'].forEach(n => window.addEventListener(n, e => { if (fingers.delete(e.pointerId) && pinching) stop(e); }, true));

  // ---------- Fine e Annulla al posto di Invio ed Esc ----------
  const add = () => {
    const line = document.querySelector('#mjBottom .line');
    if (!line) return setTimeout(add, 100);
    const btn = (id, text, fn) => { const b = document.createElement('button'); b.id = id; b.textContent = text; b.onclick = fn; line.append(b); };
    btn('mjDone', '✓ Fine', () => window.mjStudio.command(''));
    btn('mjStop', '✕ Annulla', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    document.getElementById('mjCmd').placeholder = 'Comando o misura';
  };
  add();
  // tasto indietro di Android: chiude ciò che è aperto; false = esci dall'app
  window.mjBack = () => {
    const help = document.querySelector('#mjHelp.open');
    if (help) { help.classList.remove('open'); return true; }
    if (document.querySelector('#mjView.open')) { document.querySelector('#mjBar [data-t=planner]').click(); return true; }
    const drawer = document.querySelector('#mjSide button.on');
    if (drawer) { drawer.click(); return true; }
    return false;
  };
})();
