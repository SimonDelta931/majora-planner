/* Due versioni nello stesso programma: Semplice (per i clienti) e Avanzata (per il negozio). */
(function () {
  const start = () => {
    const $ = s => document.querySelector(s);
    const desk = window.mjDesk, studio = window.mjStudio, prefs = window.mjPrefs;
    const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const save = () => desk.put('impostazioni', desk.settings);
    const el = (tag, id, html) => { const e = document.createElement(tag); e.id = id; e.innerHTML = html || ''; document.body.append(e); return e; };

    // ---------- finestrella ----------
    const modal = el('div', 'mjModal');
    function dialog(html, closable = true) {
      modal.innerHTML = `<div class="card">${closable ? '<button class="x" aria-label="Chiudi">×</button>' : ''}${html}</div>`;
      modal.classList.add('open');
      const x = modal.querySelector('.x');
      if (x) x.onclick = close;
      modal.dataset.closable = closable ? '1' : '';
      return modal.firstChild;
    }
    const close = () => modal.classList.remove('open');
    modal.onclick = e => { if (e.target === modal && modal.dataset.closable) close(); };

    // ---------- barra della versione semplice ----------
    const bar = el('nav', 'mjBasic', [['stanza', '⌂', 'Stanza'], ['arredi', '🛋', 'Mobili'], ['finiture', '🎨', 'Colori'], ['3d', '🧊', 'Guarda in 3D']]
      .map(([k, i, t], n) => `<button data-b="${k}"><i>${i}</i><span><small>${n + 1}</small> ${t}</span></button>`).join('')
      + '<button data-b="quote" class="main"><i>✉</i><span>Preventivo</span></button>');
    const extra = el('div', 'mjBasicExtra', '<button data-b="pdf">Salva in PDF</button><button data-b="new">Ricomincia</button>');
    const done = el('button', 'mjClose', '✓ Chiudi pannello');
    const sideButton = () => $('#mjSide button.on');
    const closeDrawer = () => { const b = sideButton(); if (b) b.click(); };
    const sync = () => {
      const open = sideButton();
      bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.b === (state.view === '3d' && !open ? '3d' : open && open.dataset.s)));
      done.classList.toggle('open', !!open);
    };
    done.onclick = () => { closeDrawer(); sync(); };
    function act(k) {
      if (k === 'quote') return quote();
      if (k === 'pdf') return $('#panelPdf').click();
      if (k === 'new') {
        if (!confirm('Ricominciare con una stanza vuota?')) return;
        closeDrawer(); desk.current = null;
        applyProjectData({ roomW: 400, roomD: 350, state: { items: [], markers: [], walls: [], selected: null } });
        studio.applyPrefs(); return sync();
      }
      if (k === '3d') { closeDrawer(); studio.view(state.view === '3d' ? '2d' : '3d'); }
      else { if (state.view === '3d') studio.view('2d'); $(`#mjSide [data-s=${k}]`).click(); }
      sync();
    }
    [bar, extra].forEach(x => x.onclick = e => { const b = e.target.closest('button'); if (b) act(b.dataset.b); });
    $('#mjViews').addEventListener('click', () => setTimeout(sync));

    // ---------- richiesta di preventivo ----------
    function summary() {
      const d = projectData(), rooms = d.rooms && d.rooms.length ? d.rooms : [d];
      return rooms.map((r, i) => {
        const x0 = r.data || r, items = (x0.state && x0.state.items) || x0.items || [], count = {};
        items.forEach(x => { const k = `${x.name} (${x.w}×${x.d} cm)`; count[k] = (count[k] || 0) + 1; });
        const size = `${x0.roomW || d.roomW}×${x0.roomD || d.roomD} cm`;
        return { title: `${r.name || 'Ambiente ' + (i + 1)} — ${size}`, lines: Object.entries(count).map(([k, n]) => `• ${n}× ${k}`) };
      }).filter(r => r.lines.length);
    }
    function quote() {
      closeDrawer(); sync();
      const rooms = summary();
      if (!rooms.length) return dialog('<h2>Preventivo</h2><p>Aggiungi prima qualche mobile alla stanza, con il pulsante <b>Mobili</b>.</p>');
      const card = dialog(`<h2>Chiedi un preventivo</h2>${rooms.map(r => `<h4>${esc(r.title)}</h4><p>${r.lines.map(esc).join('<br>')}</p>`).join('')}
        <label>Il tuo nome<input id="qName" autocomplete="name"></label><label>Note (facoltative)<input id="qNote"></label>
        ${window.mjSync && window.mjSync.leadsOn() ? '<p class="hint">Inviando, nome, note ed elenco dei mobili vengono registrati anche dal negozio.</p>' : ''}
        <button id="qSend" class="main">Invia su WhatsApp</button><button id="qPdf">Salva il progetto in PDF</button>
        <p class="hint">Si apre WhatsApp con il messaggio pronto per ${esc(desk.settings.shop)}: lo controlli e lo invii tu. Se vuoi, allega il PDF.</p>`);
      card.querySelector('#qPdf').onclick = () => $('#panelPdf').click();
      card.querySelector('#qSend').onclick = () => {
        const name = card.querySelector('#qName').value.trim(), note = card.querySelector('#qNote').value.trim();
        let phone = String(desk.settings.phone).replace(/\D/g, '').replace(/^00/, '');
        if (phone.length <= 10) phone = '39' + phone;
        const text = [`Buongiorno, vorrei un preventivo${name ? ' (sono ' + name + ')' : ''}.`, ...rooms.flatMap(r => ['', r.title, ...r.lines]), note ? '\nNote: ' + note : ''].join('\n').trim();
        if (window.mjSync) window.mjSync.lead({ name, note, rooms });
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`);
      };
    }

    // ---------- aiuto semplice ----------
    window.mjBasicHelp = () => dialog(`<h2>Come si usa</h2><ol>
      <li><b>Stanza</b>: scrivi quanto è larga e profonda; aggiungi porte e finestre.</li>
      <li><b>Mobili</b>: tocca un mobile per metterlo nella stanza, poi trascinalo al suo posto.</li>
      <li>Tocca un mobile nella stanza per girarlo, cambiarne le misure o toglierlo.</li>
      <li><b>Colori</b>: scegli pavimento, pareti e finiture.</li>
      <li><b>3D</b>: gira la stanza trascinando.</li>
      <li><b>Preventivo</b>: invialo al negozio su WhatsApp.</li></ol>
      <p>Per spostare o ingrandire la tavola usa due dita (al computer tasto destro e rotella). ⤢ la rimette al centro, ↶ annulla l’ultima cosa fatta.</p>`);

    // ---------- cambio versione ----------
    const top = document.createElement('button'); top.id = 'mjMode'; $('#mjBar').append(top);
    const simpleHelp = document.createElement('button'); simpleHelp.id = 'mjHelpBasic'; simpleHelp.textContent = '?'; simpleHelp.title = 'Aiuto'; simpleHelp.onclick = () => window.mjBasicHelp();
    $('#mjBar').append(simpleHelp);
    function setMode(mode) {
      closeDrawer(); studio.setTool('select'); studio.selection.clear();
      if (state.view === '3d') studio.view('2d');
      prefs.mode = mode;
      const basic = mode === 'basic';
      if (basic) desk.current = null; // un cliente non deve sovrascrivere il progetto aperto
      document.body.classList.toggle('mj-basic', basic);
      document.body.classList.remove('mj-scene');
      top.textContent = basic ? 'Avanzata' : 'Semplice';
      top.title = basic ? 'Passa alla versione avanzata' : 'Passa alla versione semplice, per il cliente';
      desk.go('planner');
      studio.applyPrefs(); layoutRoom(); renderItems(); sync(); save();
      if (!basic) window.mjWelcome();
    }
    function askPin() {
      const card = dialog('<h2>Versione avanzata</h2><label>PIN<input id="pin" type="password" inputmode="numeric" autocomplete="off"></label><button id="pinOk" class="main">Entra</button><p id="pinNo" class="hint"></p>');
      const input = card.querySelector('#pin');
      const check = () => { if (input.value === prefs.pin) { close(); setMode('advanced'); } else { card.querySelector('#pinNo').textContent = 'PIN sbagliato.'; input.value = ''; } };
      card.querySelector('#pinOk').onclick = check;
      input.onkeydown = e => { if (e.key === 'Enter') check(); };
      input.focus();
    }
    top.onclick = () => prefs.mode !== 'basic' ? setMode('basic') : prefs.pin ? askPin() : setMode('advanced');

    // PIN nelle impostazioni
    const settingsPage = desk.pages.impostazioni;
    desk.pages.impostazioni = function () {
      settingsPage.apply(this, arguments);
      const box = document.createElement('div');
      box.innerHTML = `<h3>Versione semplice per i clienti</h3><div class="row"><label>PIN per tornare alla avanzata (vuoto = nessuno)<input id="mjPin" type="password" inputmode="numeric" maxlength="8" autocomplete="off" value="${esc(prefs.pin)}"></label></div><p>Annotalo: se lo dimentichi non si può recuperare dall’app.</p>`;
      $('#mjView').append(box);
      box.querySelector('input').onchange = e => { prefs.pin = e.target.value.trim(); save(); };
    };

    window.mjBack = () => { if (modal.classList.contains('open') && modal.dataset.closable) { close(); return true; } return false; };
    window.addEventListener('keydown', e => { if (e.key === 'Escape') { if (modal.classList.contains('open') && modal.dataset.closable) close(); setTimeout(sync); } });

    if (prefs.mode) setMode(prefs.mode);
    else {
      const card = dialog(`<h2>Come vuoi usare il planner?</h2>
        <button class="choice main" data-m="basic"><b>Semplice</b><span>Arredo la mia stanza e chiedo un preventivo.</span></button>
        <button class="choice" data-m="advanced"><b>Avanzata</b><span>Per il negozio e gli esperti: disegno tecnico, clienti, preventivi, catalogo.</span></button>
        <p class="hint">Puoi cambiare quando vuoi dal pulsante in alto.</p>`, false);
      card.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { close(); setMode(b.dataset.m); if (b.dataset.m === 'basic') window.mjBasicHelp(); });
    }
    document.documentElement.dataset.mjModes = '1';
  };
  const wait = () => document.documentElement.dataset.mjGuide ? start() : setTimeout(wait, 50);
  wait();
})();
