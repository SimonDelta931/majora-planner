/* Programma installato: gestionale (clienti, preventivi, catalogo) attorno al planner. */
(async function () {
  const H = { 'x-mj-desk': '1' };
  const get = async n => (await (await fetch('/desk/db/' + n)).json());
  const put = async (n, v) => {
    const r = await fetch('/desk/db/' + n, { method: 'PUT', headers: H, body: JSON.stringify(v) });
    if (!r.ok) { alert('Salvataggio non riuscito: controlla lo spazio sul disco.'); throw new Error('save'); }
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const euro = n => (Number(n) || 0).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
  const today = () => new Date().toLocaleDateString('sv-SE');
  const itDate = d => String(d || '').split('-').reverse().join('/');
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  const projects = await get('progetti') || [];
  const quotes = await get('preventivi') || [];
  const custom = Object.assign({ edits: {}, added: [], walls: [] }, await get('catalogo') || {});
  const settings = Object.assign({ shop: 'Majora', address: 'Via San Giovanni Bosco 37, Canicattì', phone: '327 981 3640', vatId: '', vat: 22, validity: 30, terms: '' }, await get('impostazioni') || {});

  // le pareti "mie" vengono dopo quelle di serie: con i nuovi materiali i vecchi numeri vanno spostati
  if (settings.matv !== 2) {
    const shift = o => { if (o && o.wall >= mjMaterials.baseWalls) o.wall += mjMaterials.addedWalls; };
    projects.forEach(p => { const d = p.data || {}; shift(d.state); (d.rooms || []).forEach(r => shift(r.data)); });
    settings.matv = 2;
    if (projects.length) await put('progetti', projects);
    await put('impostazioni', settings);
  }

  // ---------- file e collegamenti esterni passano da Java ----------
  const nativeClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download && /^(blob|data):/.test(this.href)) {
      const name = this.download;
      fetch(this.href).then(r => r.blob()).then(b => fetch('/desk/save?name=' + encodeURIComponent(name), { method: 'POST', headers: H, body: b }));
    } else nativeClick.call(this);
  };
  const external = u => fetch('/desk/open', { method: 'POST', headers: H, body: u });
  window.open = u => { if (u && /^https?:/.test(u)) external(u); return null; };
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="http"]');
    if (a && a.origin !== location.origin) { e.preventDefault(); external(a.href); }
  }, true);

  // ---------- catalogo personalizzato ----------
  const originals = new Map(catalog.map(p => [p.id, { ...p }]));
  let wallBase = WALL_MATERIALS.length;
  function applyCatalog() {
    const list = [...originals.values()].map(p => ({ ...p, ...(custom.edits[p.id] || {}) })).filter(p => !p.hidden);
    custom.added.forEach(a => { const base = originals.get(a.base); if (base) list.push({ ...base, ...a }); });
    catalog.splice(0, catalog.length, ...list);
    WALL_MATERIALS.length = wallBase;
    custom.walls.forEach(w => WALL_MATERIALS.push({ name: w.name, color: w.color, bg: w.color }));
    WALL_COLORS.splice(0, WALL_COLORS.length, ...WALL_MATERIALS.map(m => m.color));
    renderPalette();
    renderFinishPickers();
  }
  applyCatalog();

  // ---------- barra e pagine ----------
  const bar = document.createElement('nav'); bar.id = 'mjBar';
  const view = document.createElement('div'); view.id = 'mjView';
  const sheet = document.createElement('div'); sheet.id = 'mjPrint';
  const tabs = [['planner', 'Planner'], ['clienti', 'Clienti e progetti'], ['preventivo', 'Preventivo'], ['catalogo', 'Catalogo'], ['impostazioni', 'Impostazioni']];
  bar.innerHTML = '<img src="/desktop/logo.png" alt=""><b>Majora Planner</b>' + tabs.map(t => `<button data-t="${t[0]}">${t[1]}</button>`).join('');
  document.body.append(bar, view, sheet);
  const pages = {};
  let tab = 'planner';
  function go(t) {
    tab = t;
    bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    view.classList.toggle('open', t !== 'planner');
    if (t !== 'planner') pages[t](); else setTimeout(layoutRoom, 50);
  }
  bar.onclick = e => { if (e.target.dataset.t) go(e.target.dataset.t); };
  // le scorciatoie del planner (Canc, R, D…) non devono agire mentre si scrive nel gestionale
  window.addEventListener('keydown', e => { if (tab !== 'planner') e.stopImmediatePropagation(); }, true);
  const $ = s => view.querySelector(s);
  const act = handlers => view.querySelectorAll('[data-a]').forEach(b => b.onclick = () => handlers[b.dataset.a](b.dataset.id));

  // ---------- clienti e progetti ----------
  let openProject = null, filter = '';
  pages.clienti = function () {
    const cur = projects.find(p => p.id === openProject) || {};
    view.innerHTML = `<h2>Clienti e progetti</h2>
      <div class="row"><label>Cliente<input id="pc" value="${esc(cur.client)}"></label><label>Telefono<input id="pt" value="${esc(cur.phone)}"></label>
      <label>Nome progetto<input id="pn" value="${esc(cur.name)}"></label><label>Note<input id="po" size="40" value="${esc(cur.notes)}"></label>
      ${cur.id ? '<button class="main" data-a="update">Aggiorna questo progetto</button>' : ''}
      <button class="${cur.id ? '' : 'main'}" data-a="create">Salva come nuovo progetto</button><button data-a="blank">Stanza nuova</button><button data-a="import">Apri progetto di un cliente</button><input type="file" id="pimp" accept=".majora,.json" hidden></div>
      <div class="row"><input id="ps" type="search" placeholder="Cerca cliente, telefono o progetto" size="40" value="${esc(filter)}"></div><div id="pl"></div>`;
    const list = () => {
      const q = filter.toLowerCase();
      const rows = projects.filter(p => [p.client, p.phone, p.name, p.notes].join(' ').toLowerCase().includes(q)).sort((a, b) => b.updated.localeCompare(a.updated));
      $('#pl').innerHTML = rows.length ? `<table><tr><th>Cliente</th><th>Telefono</th><th>Progetto</th><th>Aggiornato</th><th></th></tr>` + rows.map(p =>
        `<tr><td>${esc(p.client)}</td><td>${esc(p.phone)}</td><td>${esc(p.name)}</td><td>${itDate(p.updated.slice(0, 10))}</td><td><button data-a="open" data-id="${p.id}">Apri</button> <button data-a="remove" data-id="${p.id}">Elimina</button></td></tr>`).join('') + '</table>' : '<p>Nessun progetto.</p>';
      act(actions);
    };
    const fields = () => ({ client: $('#pc').value.trim(), phone: $('#pt').value.trim(), name: $('#pn').value.trim(), notes: $('#po').value.trim(), updated: new Date().toISOString(), data: projectData() });
    const actions = {
      async create() { const f = fields(); if (!f.client) return alert('Scrivi il nome del cliente.'); const p = { id: newId(), ...f }; projects.push(p); await put('progetti', projects); openProject = p.id; pages.clienti(); },
      async update() { Object.assign(projects.find(p => p.id === openProject), fields()); await put('progetti', projects); pages.clienti(); },
      import() {
        $('#pimp').onchange = async e => {
          try {
            // il file arriva da fuori: testi ripuliti
            const f = mjParse(await e.target.files[0].text());
            if (f.majoraProject !== 1 || !f.data || !f.data.state) throw new Error('formato');
            const p = { id: newId(), client: f.client || 'Cliente', phone: '', name: 'Da Majora Casa', notes: f.note || '', updated: new Date().toISOString(), data: f.data };
            projects.push(p); await put('progetti', projects); openProject = p.id;
            applyProjectData(JSON.parse(JSON.stringify(f.data))); go('planner');
          } catch (err) { alert('Questo file non è un progetto Majora.'); }
        };
        $('#pimp').click();
      },
      blank() {
        if (!confirm('Aprire una stanza vuota? Le modifiche non salvate andranno perse.')) return;
        openProject = null;
        applyProjectData({ roomW: 400, roomD: 350, state: { items: [], markers: [], walls: [], selected: null } });
        go('planner');
      },
      open(id) {
        if (!confirm('Aprire questo progetto? Le modifiche non salvate andranno perse.')) return;
        openProject = id;
        applyProjectData(JSON.parse(JSON.stringify(projects.find(p => p.id === id).data)));
        go('planner');
      },
      async remove(id) {
        if (!confirm('Eliminare definitivamente il progetto?')) return;
        projects.splice(projects.findIndex(p => p.id === id), 1);
        if (openProject === id) openProject = null;
        await put('progetti', projects); pages.clienti();
      }
    };
    $('#ps').oninput = e => { filter = e.target.value; list(); };
    list();
  };

  // ---------- preventivo ----------
  let quote = null;
  const blankQuote = () => {
    const p = projects.find(x => x.id === openProject) || {};
    return { id: newId(), number: '', date: today(), client: p.client || '', phone: p.phone || '', lines: [], discount: 0, vatIncluded: true, vat: settings.vat, notes: '' };
  };
  function linesFromProject() {
    const out = new Map();
    projectData().rooms.forEach(r => ((r.data && r.data.items) || []).filter(i => !mjShapes.isColumn(i)).forEach(i => {
      const c = catalog.find(p => p.id === i.id);
      const dims = `${i.w}×${i.d}×${i.h} cm`, price = Number((c && c.price) || i.price) || 0, key = i.id + dims;
      if (out.has(key)) out.get(key).qty++; else out.set(key, { desc: i.name, dims, qty: 1, price });
    }));
    return [...out.values()];
  }
  function totals(q) {
    const gross = q.lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
    const off = gross * Math.min(100, Math.max(0, Number(q.discount) || 0)) / 100;
    const net = gross - off, rate = Math.max(0, Number(q.vat) || 0) / 100;
    const total = Math.round((q.vatIncluded ? net : net * (1 + rate)) * 100) / 100;
    const taxable = Math.round(total / (1 + rate) * 100) / 100;
    return { gross, off, taxable, tax: total - taxable, total };
  }
  const totalsHtml = q => { const t = totals(q); return `<p>Importo merce: ${euro(t.gross)}${t.off ? `<br>Sconto ${esc(q.discount)}%: − ${euro(t.off)}` : ''}<br>Imponibile: ${euro(t.taxable)}<br>IVA ${esc(q.vat)}%: ${euro(t.tax)}<br><b style="font-size:18px">Totale: ${euro(t.total)}</b></p>`; };
  async function saveQuote() {
    if (!quote.number) {
      const y = quote.date.slice(0, 4);
      quote.number = y + '/' + (1 + quotes.reduce((m, x) => x.number.startsWith(y + '/') ? Math.max(m, +x.number.split('/')[1]) : m, 0));
    }
    const k = quotes.findIndex(x => x.id === quote.id), copy = JSON.parse(JSON.stringify(quote));
    if (k < 0) quotes.push(copy); else quotes[k] = copy;
    await put('preventivi', quotes);
  }
  function printQuote() {
    sheet.innerHTML = `<h1>${esc(settings.shop)}</h1><p>${esc(settings.address)} · Tel. ${esc(settings.phone)}${settings.vatId ? ' · P. IVA ' + esc(settings.vatId) : ''}</p>
      <h2>Preventivo ${esc(quote.number)} del ${itDate(quote.date)}</h2><p>Cliente: <b>${esc(quote.client)}</b> ${esc(quote.phone)}</p>
      <table><tr><th>Articolo</th><th>Misure</th><th class="n">Q.tà</th><th class="n">Prezzo</th><th class="n">Importo</th></tr>${quote.lines.map(l => `<tr><td>${esc(l.desc)}</td><td>${esc(l.dims)}</td><td class="n">${esc(l.qty)}</td><td class="n">${euro(l.price)}</td><td class="n">${euro(l.qty * l.price)}</td></tr>`).join('')}</table>
      <div class="n">${totalsHtml(quote)}</div><p>${quote.vatIncluded ? 'Prezzi IVA inclusa.' : 'Prezzi IVA esclusa.'} Validità ${esc(settings.validity)} giorni.</p>
      <p>${esc(quote.notes)}</p><p>${esc(settings.terms)}</p><p style="margin-top:50px">Firma cliente ______________________</p>`;
    document.body.classList.add('mj-quote');
    window.addEventListener('afterprint', () => document.body.classList.remove('mj-quote'), { once: true });
    window.print();
  }
  pages.preventivo = function () {
    if (!quote) quote = blankQuote();
    view.innerHTML = `<h2>Preventivo ${esc(quote.number) || '(nuovo)'}</h2>
      <div class="row"><label>Cliente<input data-q="client" value="${esc(quote.client)}"></label><label>Telefono<input data-q="phone" value="${esc(quote.phone)}"></label><label>Data<input type="date" data-q="date" value="${esc(quote.date)}"></label>
      <button data-a="import">Prendi i mobili dal planner</button><button data-a="line">Aggiungi riga</button><button data-a="fresh">Nuovo preventivo</button></div>
      <table><tr><th style="width:40%">Articolo</th><th>Misure</th><th>Q.tà</th><th>Prezzo €</th><th>Importo</th><th></th></tr>${quote.lines.map((l, i) => `<tr data-l="${i}"><td><input data-k="desc" value="${esc(l.desc)}"></td><td><input data-k="dims" value="${esc(l.dims)}"></td><td><input data-k="qty" type="number" min="0" value="${esc(l.qty)}"></td><td><input data-k="price" type="number" min="0" step="0.01" value="${esc(l.price)}"></td><td class="amt">${euro(l.qty * l.price)}</td><td><button data-a="del" data-id="${i}">×</button></td></tr>`).join('')}</table>
      <p style="color:#9C1D24">Controlla le righe a 0 €: nelle composizioni il prezzo è indicato solo sul pezzo principale, altri articoli non hanno prezzo a listino.</p>
      <div class="row"><label>Sconto %<input type="number" data-q="discount" min="0" max="100" value="${esc(quote.discount)}"></label><label>IVA %<input type="number" data-q="vat" min="0" value="${esc(quote.vat)}"></label>
      <label>I prezzi sono<select data-q="vatIncluded"><option value="1">IVA inclusa</option><option value="" ${quote.vatIncluded ? '' : 'selected'}>IVA esclusa</option></select></label><label>Note<input data-q="notes" size="50" value="${esc(quote.notes)}"></label></div>
      <div id="tot">${totalsHtml(quote)}</div><div class="row"><button class="main" data-a="save">Salva</button><button data-a="print">Salva e stampa / PDF</button></div>
      <h3>Preventivi salvati</h3><table>${quotes.slice().reverse().map(q => `<tr><td>${esc(q.number)}</td><td>${itDate(q.date)}</td><td>${esc(q.client)}</td><td>${euro(totals(q).total)}</td><td><button data-a="load" data-id="${q.id}">Apri</button></td></tr>`).join('')}</table>`;
    view.querySelectorAll('[data-q],[data-k]').forEach(el => el.oninput = () => {
      if (el.dataset.q) quote[el.dataset.q] = el.dataset.q === 'vatIncluded' ? !!el.value : el.value;
      else {
        const tr = el.closest('tr'), l = quote.lines[tr.dataset.l];
        l[el.dataset.k] = el.value;
        tr.querySelector('.amt').textContent = euro(l.qty * l.price);
      }
      $('#tot').innerHTML = totalsHtml(quote);
    });
    act({
      import() { if (quote.lines.length && !confirm('Sostituire le righe attuali con i mobili del planner?')) return; quote.lines = linesFromProject(); if (!quote.lines.length) alert('Nel planner non ci sono mobili.'); pages.preventivo(); },
      line() { quote.lines.push({ desc: '', dims: '', qty: 1, price: 0 }); pages.preventivo(); },
      del(i) { quote.lines.splice(i, 1); pages.preventivo(); },
      fresh() { quote = blankQuote(); pages.preventivo(); },
      load(id) { quote = JSON.parse(JSON.stringify(quotes.find(q => q.id === id))); pages.preventivo(); },
      async save() { await saveQuote(); pages.preventivo(); },
      async print() { await saveQuote(); pages.preventivo(); printQuote(); }
    });
  };

  // ---------- catalogo ----------
  let catFilter = '';
  pages.catalogo = function () {
    const opts = [...originals.values()].map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
    view.innerHTML = `<h2>Catalogo</h2><h3>Nuovo mobile</h3><div class="row"><label>Copia il disegno 3D di<select id="nb">${opts}</select></label><label>Nome<input id="nn"></label><label>Larghezza cm<input id="nw" type="number"></label><label>Profondità cm<input id="nd" type="number"></label><label>Altezza cm<input id="nh" type="number"></label><label>Prezzo €<input id="np" type="number"></label><button class="main" data-a="add">Aggiungi</button></div>
      <h3>Colori pareti aggiunti</h3><div class="row"><label>Nome<input id="cn"></label><label>Colore<input id="cc" type="color" value="#b7c4b0"></label><button data-a="color">Aggiungi colore</button><span>${custom.walls.map(w => `<span style="display:inline-block;width:14px;height:14px;background:${esc(w.color)}"></span> ${esc(w.name)} &nbsp;`).join('')}</span></div>
      <h3>Mobili</h3><div class="row"><input id="cs" type="search" placeholder="Cerca" size="40" value="${esc(catFilter)}"></div><div id="cl"></div>`;
    const commit = async () => { await put('catalogo', custom); applyCatalog(); pages.catalogo(); };
    const list = () => {
      const all = [...[...originals.values()].map(p => ({ ...p, ...(custom.edits[p.id] || {}) })), ...custom.added];
      $('#cl').innerHTML = '<table><tr><th style="width:35%">Nome</th><th>Largh.</th><th>Prof.</th><th>Alt.</th><th>Prezzo €</th><th></th></tr>' + all.filter(p => p.name.toLowerCase().includes(catFilter.toLowerCase())).map(p =>
        `<tr data-id="${esc(p.id)}" style="${p.hidden ? 'opacity:.45' : ''}">${['name', 'w', 'd', 'h', 'price'].map(k => `<td><input data-k="${k}" type="${k === 'name' ? 'text' : 'number'}" value="${esc(p[k])}"></td>`).join('')}<td><button data-a="hide" data-id="${esc(p.id)}">${p.base ? 'Elimina' : p.hidden ? 'Mostra' : 'Nascondi'}</button></td></tr>`).join('') + '</table>';
      $('#cl').querySelectorAll('input').forEach(el => el.onchange = async () => {
        const id = el.closest('tr').dataset.id, k = el.dataset.k;
        const v = k === 'name' ? el.value.trim() : Number(el.value);
        if (k === 'name' ? !v : !(v > 0) && !(k === 'price' && v === 0)) return alert('Valore non valido.');
        const own = custom.added.find(a => a.id === id);
        if (own) own[k] = v; else (custom.edits[id] = custom.edits[id] || {})[k] = v;
        await put('catalogo', custom); applyCatalog();
      });
      act(actions);
    };
    const actions = {
      async add() {
        const base = originals.get($('#nb').value), name = $('#nn').value.trim();
        if (!name) return alert('Scrivi il nome del mobile.');
        const n = (s, d) => Number($(s).value) > 0 ? Number($(s).value) : d;
        custom.added.push({ id: base.id + '-u' + newId(), base: base.id, name, w: n('#nw', base.w), d: n('#nd', base.d), h: n('#nh', base.h), price: n('#np', 0) });
        await commit();
      },
      async color() { const name = $('#cn').value.trim(); if (!name) return alert('Dai un nome al colore.'); custom.walls.push({ name, color: $('#cc').value }); await commit(); },
      async hide(id) {
        const k = custom.added.findIndex(a => a.id === id);
        if (k >= 0) { if (!confirm('Eliminare questo mobile?')) return; custom.added.splice(k, 1); }
        else { const e = custom.edits[id] = custom.edits[id] || {}; e.hidden = !e.hidden; }
        await commit();
      }
    };
    $('#cs').oninput = e => { catFilter = e.target.value; list(); };
    list();
  };

  // ---------- impostazioni e copia di sicurezza ----------
  pages.impostazioni = function () {
    const f = [['shop', 'Nome negozio'], ['address', 'Indirizzo'], ['phone', 'Telefono'], ['vatId', 'Partita IVA'], ['vat', 'IVA %'], ['validity', 'Validità preventivo (giorni)'], ['terms', 'Condizioni da stampare']];
    view.innerHTML = `<h2>Impostazioni</h2><div class="row">${f.map(([k, l]) => `<label>${l}<input data-s="${k}" size="${k === 'terms' ? 70 : 28}" value="${esc(settings[k])}"></label>`).join('')}</div><button class="main" data-a="save">Salva</button>
      <h3>Copia di sicurezza</h3><p>Un solo file con clienti, progetti, preventivi, catalogo e impostazioni.</p><div class="row"><button data-a="backup">Esporta copia</button><label>Ripristina da copia<input id="rf" type="file" accept=".json"></label></div>`;
    act({
      async save() { view.querySelectorAll('[data-s]').forEach(el => settings[el.dataset.s] = el.value.trim()); await put('impostazioni', settings); alert('Salvato.'); },
      backup() {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify({ majora: 1, progetti: projects, preventivi: quotes, catalogo: custom, impostazioni: settings })], { type: 'application/json' }));
        a.download = 'majora-copia-' + today() + '.json'; a.click();
      }
    });
    $('#rf').onchange = async e => {
      let d;
      try { d = mjParse(await e.target.files[0].text()); } catch (x) { d = null; }
      if (!d || d.majora !== 1) return alert('Questo file non è una copia di Majora Planner.');
      if (!confirm('Sostituire tutti i dati attuali con quelli della copia?')) return;
      for (const k of ['progetti', 'preventivi', 'catalogo', 'impostazioni']) await put(k, d[k]);
      location.reload();
    };
  };

  window.mjDesk = { settings, projects, pages, put, get, go, get current() { return openProject; }, set current(v) { openProject = v; } };
  // preferenze del programma (le usa lo studio, le modifica la pagina Impostazioni)
  window.mjPrefsDefault = { unit: 'cm', theme: 'dark', uiScale: 1, lineWidth: 1.6, crosshair: true, step: 0, textHeight: 12, ratio: 50, ortho: false, osnap: true,
    kinds: { fine: true, medio: true, centro: true, quadrante: true, intersezione: true }, autosave: true, every: 10, reopen: true, tips: true, seen: false };
  const ui = settings.ui || {};
  window.mjPrefs = settings.ui = Object.assign({}, window.mjPrefsDefault, ui, { kinds: Object.assign({}, window.mjPrefsDefault.kinds, ui.kinds) });
  openPlannerPage();
  go('planner');
  document.documentElement.dataset.mjReady = '1';
})();
