/* Guide d'uso, impostazioni del programma e salvataggio automatico. */
(function () {
  const start = () => {
  const $ = s => document.querySelector(s);
  const desk = window.mjDesk, studio = window.mjStudio, prefs = window.mjPrefs;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const savePrefs = () => desk.put('impostazioni', desk.settings);

  // ---------- testi ----------
  const TOOL = {
    select: 'Clic su un elemento per selezionarlo, Maiusc per aggiungerne. Trascina sul vuoto: verso destra prende solo ciò che è tutto dentro, verso sinistra anche ciò che tocca.',
    line: 'Clic sul primo punto e poi sui successivi. Per una misura esatta punta il mouse nella direzione voluta, scrivi il numero e premi Invio.',
    pline: 'Come la linea, ma resta un oggetto unico. Invio per finire, C e Invio per chiudere la figura.',
    rect: 'Due angoli opposti. Dopo il primo puoi scrivere @larghezza,altezza.',
    circle: 'Clic sul centro, poi clic oppure scrivi il raggio.',
    arc: 'Tre clic: inizio, un punto di passaggio, fine.',
    ellipse: 'Centro, poi un angolo del rettangolo che la contiene.',
    polygon: 'Scegli il numero di lati in basso, clicca il centro e poi un vertice.',
    text: 'Scrivi testo e altezza in basso, poi clicca dove metterlo.',
    dim: 'Clic sui due punti da misurare, poi dove vuoi la linea di quota.',
    dimrad: 'Clic su un cerchio o un arco, dal lato in cui vuoi la quota.',
    dimang: 'Clic sul vertice e poi su un punto di ciascun lato.',
    area: 'Clic sugli angoli della zona e Invio: compaiono metri quadri e perimetro.',
    move: 'Seleziona, poi punto di partenza e punto di arrivo.',
    copy: 'Seleziona, punto di partenza, poi ogni posizione delle copie. Esc per finire.',
    rotate: 'Seleziona, clic sul centro, poi scrivi i gradi o indica la direzione.',
    scale: 'Seleziona, clic sul punto fisso, poi scrivi il fattore: 2 raddoppia, 0.5 dimezza.',
    mirror: 'Seleziona, poi due punti dell’asse di simmetria. L’originale resta.',
    offset: 'Imposta la distanza, poi clicca vicino alla linea dal lato in cui vuoi la parallela.',
    trim: 'Clic sul pezzo di linea da togliere, fino all’incrocio più vicino.',
    extend: 'Clic vicino all’estremo da allungare: arriva al primo elemento che incontra.',
    fillet: 'Imposta il raggio, poi clicca le due linee sulla parte da tenere. Raggio 0 chiude l’angolo vivo.',
    chamfer: 'Come il raccordo, ma con un taglio dritto alla distanza impostata.',
    array: 'Seleziona, scegli righe, colonne e passo, poi Applica.',
    polar: 'Seleziona, scegli quante copie e su che angolo: girano attorno al centro della stanza.',
    join: 'Seleziona linee che si toccano: diventano un’unica polilinea.',
    explode: 'Divide una polilinea nelle sue linee, per poterle tagliare o raccordare.',
    erase: 'Elimina la selezione (anche con il tasto Canc).'
  };
  const SECTION = {
    planner: ['Il disegno', ['Rotella: ingrandisci. Tasto centrale o destro trascinato: sposta la tavola.', 'I mobili si trascinano con il mouse. Con un mobile selezionato: R ruota, D duplica, Canc elimina, frecce spostano.', 'In basso puoi scrivere sigle (L, REC, TR…) e misure. F8 orto, F3 snap, F7 griglia, F11 schermo intero.']],
    view3d: ['La vista 3D', ['Trascina per girare, rotella per avvicinarti.', 'A sinistra: viste fisse, stile (ombreggiato, spigoli, filo) e sezione per tagliare la stanza e guardare dentro.', 'Da File esporti l’immagine o il modello 3D.']],
    arredi: ['Arredi', ['Scegli stile e ambiente, poi clicca il mobile per metterlo nella stanza.', 'La stella salva i preferiti.', 'Le composizioni hanno il prezzo sul pezzo principale: controllalo nel preventivo.']],
    stanza: ['Stanza', ['Imposta prima larghezza, profondità e altezza reali.', 'Aggiungi porte, finestre e muri, poi trascinali al loro posto.']],
    finiture: ['Finiture', ['Scegli pavimento, pareti e finiture dei mobili.', 'Nuovi colori parete si aggiungono dalla pagina Catalogo.']],
    strumenti: ['Planner', ['Qui ci sono gli strumenti del planner: metro, distanze, allineamento e opzioni della stanza.']],
    layers: ['Livelli', ['Il pallino indica il livello su cui disegni.', 'L’occhio nasconde, il lucchetto protegge dalle modifiche.', 'Puoi spostare la selezione sul livello attivo.']],
    file: ['File', ['PDF del progetto: documento da consegnare al cliente.', 'Pianta in scala: stampa al 100%, senza “adatta alla pagina”.', 'DXF: scambio disegni con AutoCAD e programmi simili (unità: cm).']],
    clienti: ['Clienti e progetti', ['Disegna la stanza, poi scrivi il cliente e premi “Salva come nuovo progetto”.', 'Più tardi: Apri, modifica e “Aggiorna questo progetto” (oppure Ctrl+S).', 'La ricerca trova nome, telefono, progetto e note.']],
    preventivo: ['Preventivo', ['“Prendi i mobili dal planner” riempie le righe; puoi correggerle o aggiungerne.', 'Controlla le righe a 0 € e se i prezzi sono IVA inclusa o esclusa.', '“Salva e stampa” assegna il numero; dalla finestra di stampa puoi salvare in PDF.']],
    catalogo: ['Catalogo', ['Cambia nome, misure e prezzo direttamente in tabella: il salvataggio è immediato.', 'Un mobile nuovo usa il disegno 3D di uno esistente.', '“Nascondi” toglie un mobile dal planner senza cancellarlo.']],
    impostazioni: ['Impostazioni', ['I dati del negozio compaiono sui preventivi.', 'Le preferenze del programma valgono subito.', 'Esporta ogni tanto una copia di sicurezza su una chiavetta.']]
  };
  const touch = document.body.classList.contains('mj-touch');
  if (touch) SECTION.planner = ['Il disegno', ['Un dito disegna, seleziona e trascina i mobili. Due dita spostano e ingrandiscono.', '“Strumenti” apre il disegno tecnico; durante un comando compaiono ✓ Fine e ✕ Annulla.', '“Misure” apre il campo dove scrivere un valore esatto. Il tasto ☰ in alto porta a pagine e opzioni.']];
  // consigli per ogni categoria di mobili (misure indicative di passaggio e uso)
  const CATEGORY = {
    'Tutti': 'Parti dai mobili grandi (cucina, letto, armadio), poi aggiungi il resto lasciando almeno 70 cm per passare.',
    'Cucina': 'Lascia 90–120 cm davanti a basi ed elettrodomestici. Tieni vicini lavello, piano cottura e frigorifero, con un piano di appoggio tra loro.',
    'Soggiorno': 'Divano e TV uno di fronte all’altro; circa 80 cm per i passaggi principali.',
    'Camera': 'Circa 60 cm ai lati e ai piedi del letto; davanti all’armadio considera l’apertura delle ante.',
    'Cameretta': 'Lascia libera una zona per giocare o studiare; scrivania vicino alla finestra.',
    'Ingresso': 'Mobili poco profondi: controlla che la porta si apra del tutto.',
    'Tavoli': 'Calcola circa 60 cm di larghezza a persona e 75–90 cm liberi attorno per le sedie.',
    'Relax': 'Poltrone e chaise longue: controlla l’ingombro da reclinate.',
    'Specchiere': 'Di fronte o di lato a una finestra danno più luce.',
    'Scarpiere': 'Ideali in ingresso: considera lo spazio per aprire le ribalte.',
    'Comò e cassettiere': 'Davanti lascia spazio per cassetto aperto e persona: circa 80–90 cm.',
    'Comodini': 'Altezza simile al materasso.',
    'Madie e porta TV': 'Il centro dello schermo va più o meno all’altezza degli occhi da seduti.',
    'Vetrine e librerie': 'Mobili alti: vanno fissati al muro.',
    'Letti': 'Misura rete e giroletto: l’ingombro supera quello del materasso.',
    'Armadi': 'Con poco spazio davanti scegli le ante scorrevoli. Controlla l’altezza della stanza.',
    'Complementi': 'Aggiungili per ultimi, senza chiudere i passaggi.'
  };
  const KEYS = [['F1', 'Guida'], ['Ctrl+S', 'Salva il progetto'], ['Ctrl+Z / Ctrl+Y', 'Annulla / ripristina'], ['Ctrl+A', 'Seleziona tutto il disegno'], ['Ctrl+C / Ctrl+V', 'Copia / incolla'], ['Canc', 'Elimina'], ['Esc', 'Interrompe il comando'], ['F3 · F7 · F8', 'Snap · griglia · orto'], ['F11', 'Schermo intero']];
  const list = a => '<ul>' + a.map(s => `<li>${esc(s)}</li>`).join('') + '</ul>';
  const toolInfo = k => studio.TOOLS[k] || studio.ACTIONS[k];

  // ---------- centro guida ----------
  const help = document.createElement('div'); help.id = 'mjHelp';
  document.body.append(help);
  function showHelp(welcome) {
    const tools = Object.keys(TOOL).map(k => [toolInfo(k).name + ' (' + toolInfo(k).key + ')', TOOL[k]]);
    const all = [...Object.values(SECTION).map(s => [s[0], s[1].join(' ')]), ...Object.entries(CATEGORY).map(([k, v]) => ['Arredi: ' + k, v]), ...tools.map(t => ['Strumento ' + t[0], t[1]]), ...KEYS.map(k => ['Tasto ' + k[0], k[1]])];
    help.innerHTML = `<div class="card"><button class="x">×</button><h2>${welcome ? 'Benvenuto in Majora Planner' : 'Guida'}</h2>
      ${welcome ? '<p>Si comincia così:</p><ol><li>Apri <b>Stanza</b> e inserisci le misure.</li><li>Apri <b>Arredi</b> e posiziona i mobili.</li><li>Guarda il risultato in <b>3D</b>.</li><li>Salva in <b>Clienti e progetti</b> e prepara il <b>Preventivo</b>.</li></ol><p>Il tasto <b>?</b> in alto (o F1) riapre la guida.</p>'
    : '<input type="search" placeholder="Cerca nella guida (es. quota, stampa, cucina)"><div class="res"></div>'}</div>`;
    help.classList.add('open');
    help.querySelector('.x').onclick = () => help.classList.remove('open');
    const input = help.querySelector('input');
    if (!input) return;
    const find = () => { const q = input.value.toLowerCase(); help.querySelector('.res').innerHTML = all.filter(a => (a[0] + ' ' + a[1]).toLowerCase().includes(q)).map(a => `<h4>${esc(a[0])}</h4><p>${esc(a[1])}</p>`).join('') || '<p>Nessun risultato.</p>'; };
    input.oninput = find; find(); input.focus();
  }
  help.onclick = e => { if (e.target === help) help.classList.remove('open'); };
  const q = document.createElement('button'); q.textContent = '?'; q.title = 'Guida (F1)'; q.onclick = () => showHelp();
  $('#mjBar').append(q);
  const status = document.createElement('small'); status.id = 'mjSaved'; $('#mjBar').append(status);

  // ---------- suggerimento al passaggio sugli strumenti ----------
  const tip = document.createElement('div'); tip.id = 'mjTip'; document.body.append(tip);
  document.querySelectorAll('#mjRail button').forEach(b => {
    const k = b.dataset.tool || b.dataset.action, t = toolInfo(k);
    b.removeAttribute('title');
    b.onmouseenter = () => {
      if (!prefs.tips || touch) return;
      tip.innerHTML = `<b>${esc(t.name)}</b> <kbd>${t.key}</kbd><br>${esc(TOOL[k])}`;
      tip.style.display = 'block';
      tip.style.top = Math.min(innerHeight - tip.offsetHeight - 8, b.getBoundingClientRect().top) + 'px';
      tip.style.left = $('#mjRail').getBoundingClientRect().right + 8 + 'px';
    };
    b.onmouseleave = () => { tip.style.display = 'none'; };
  });

  // ---------- informazioni in ogni pannello e pagina ----------
  const note = (name, open) => { const d = document.createElement('details'); d.className = 'mj-info'; d.open = open; d.innerHTML = `<summary>Come si usa: ${esc(SECTION[name][0])}</summary>${list(SECTION[name][1])}`; return d; };
  ['arredi', 'stanza', 'finiture', 'strumenti'].forEach(n => { const p = document.querySelector(`.planner-sidebar .tab-panel[data-panel=${n}]`); if (p) (p.querySelector('.panel-head') ? p.querySelector('.panel-head').after(note(n, false)) : p.prepend(note(n, false))); });
  const arredi = document.querySelector('.planner-sidebar .tab-panel[data-panel=arredi]');
  if (arredi) {
    const card = document.createElement('p'); card.className = 'mj-cat';
    arredi.querySelector('.mj-info').after(card);
    const show = name => { card.innerHTML = `<b>${esc(name)}</b> — ${esc(CATEGORY[name])}`; };
    show('Tutti');
    arredi.addEventListener('click', e => { const b = e.target.closest('button'); if (b && CATEGORY[b.textContent.trim()]) show(b.textContent.trim()); }, true);
  }
  // Livelli e File vengono ridisegnati a ogni apertura
  new MutationObserver(() => {
    const p = $('#mjPanel'), h = p.querySelector('h4');
    if (h && !p.querySelector('.mj-info')) h.after(note(h.textContent === 'Livelli' ? 'layers' : 'file', false));
  }).observe($('#mjPanel'), { childList: true });
  const helpCard = document.createElement('div'); helpCard.id = 'mjViewHelp'; helpCard.className = 'mj-ui'; document.body.append(helpCard);
  const viewHelp = v => { helpCard.innerHTML = ''; helpCard.append(note(v, false)); };
  viewHelp('planner');
  $('#mjViews').addEventListener('click', () => setTimeout(() => viewHelp(state.view === '3d' ? 'view3d' : 'planner')));

  // ---------- pagine: riquadro d'uso e preferenze ----------
  const view = $('#mjView');
  Object.keys(desk.pages).forEach(name => {
    const render = desk.pages[name];
    desk.pages[name] = function () {
      render.apply(this, arguments);
      view.querySelector('h2').after(note(name, prefs.tips));
      if (name === 'impostazioni') preferences();
    };
  });
  function preferences() {
    const sel = (k, label, items) => `<label>${label}<select data-pref="${k}">${items.map(([v, t]) => `<option value="${v}" ${String(prefs[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
    const chk = (k, label, obj = prefs, attr = 'pref') => `<label class="chk"><input type="checkbox" data-${attr}="${k}" ${obj[k] ? 'checked' : ''}> ${label}</label>`;
    const box = document.createElement('div');
    box.innerHTML = `<h3>Aspetto</h3><div class="row">${sel('theme', 'Tema dei menù', [['dark', 'Scuro'], ['light', 'Chiaro']])}${sel('uiScale', 'Grandezza menù', [[.9, 'Piccoli'], [1, 'Normali'], [1.15, 'Grandi']])}${chk('tips', 'Mostra suggerimenti')}</div>
      <h3>Disegno</h3><div class="row">${sel('unit', 'Unità di misura', [['mm', 'Millimetri'], ['cm', 'Centimetri'], ['m', 'Metri']])}${sel('step', 'Passo del cursore', [[0, 'Libero'], [1, '1 cm'], [5, '5 cm'], [10, '10 cm'], [20, '20 cm']])}${sel('lineWidth', 'Spessore linee', [[1, 'Sottile'], [1.6, 'Medio'], [2.6, 'Spesso']])}
      <label>Altezza testo (cm)<input type="number" min="4" max="80" data-pref="textHeight" value="${prefs.textHeight}"></label>${sel('ratio', 'Scala di stampa', [20, 25, 50, 100].map(n => [n, '1:' + n]))}${chk('crosshair', 'Mirino a tutto schermo')}</div>
      <h3>Snap e orto</h3><div class="row">${chk('osnap', 'Snap agli oggetti')}${Object.keys(prefs.kinds).map(k => chk(k, k[0].toUpperCase() + k.slice(1), prefs.kinds, 'kind')).join('')}${chk('ortho', 'Orto attivo all’avvio')}</div>
      <h3>Salvataggio</h3><div class="row">${chk('autosave', 'Salvataggio automatico del lavoro')}${sel('every', 'Ogni', [[5, '5 secondi'], [10, '10 secondi'], [30, '30 secondi'], [60, '1 minuto']])}${chk('reopen', 'All’avvio riapri l’ultimo lavoro')}</div>
      <div class="row"><button id="mjDefaults">Ripristina preferenze predefinite</button></div>
      <h3>Tasti rapidi</h3><table>${KEYS.map(k => `<tr><td><b>${k[0]}</b></td><td>${k[1]}</td></tr>`).join('')}</table>
      <h3>Informazioni</h3><p>Majora Planner 1.4.0 · I dati restano su questo dispositivo.</p>`;
    view.append(box);
    const apply = () => { studio.applyPrefs(); savePrefs(); schedule(); };
    box.querySelectorAll('[data-pref]').forEach(i => i.onchange = () => {
      const k = i.dataset.pref;
      prefs[k] = i.type === 'checkbox' ? i.checked : ['theme', 'unit'].includes(k) ? i.value : Number(i.value) || window.mjPrefsDefault[k] * (k === 'step' ? 0 : 1);
      if (k === 'osnap' && $('#mjSnap').classList.contains('on') !== i.checked) $('#mjSnap').click();
      apply();
    });
    box.querySelectorAll('[data-kind]').forEach(i => i.onchange = () => { prefs.kinds[i.dataset.kind] = i.checked; apply(); });
    $('#mjDefaults').onclick = () => { if (!confirm('Tornare alle preferenze predefinite?')) return; Object.assign(prefs, JSON.parse(JSON.stringify(window.mjPrefsDefault)), { seen: true, mode: prefs.mode, pin: prefs.pin }); apply(); desk.pages.impostazioni(); };
  }

  // ---------- salvataggio automatico e Ctrl+S ----------
  const snapshotData = () => JSON.stringify(projectData());
  const time = () => new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  let lastSaved = null, timer = null, busy = false;
  async function autosave() {
    if (busy || !prefs.autosave) return;
    const now = snapshotData();
    if (now === lastSaved) return;
    busy = true;
    try { await desk.put('bozza', { current: desk.current, data: JSON.parse(now) }); lastSaved = now; status.textContent = 'Salvato ' + time(); }
    finally { busy = false; }
  }
  function schedule() { clearInterval(timer); timer = setInterval(autosave, Math.max(5, prefs.every) * 1000); }
  // salva anche poco dopo ogni modifica, così chiudendo non si perde nulla
  let soon = null;
  ['pointerup', 'keyup', 'change'].forEach(n => window.addEventListener(n, () => { if (lastSaved === null) return; clearTimeout(soon); soon = setTimeout(autosave, 800); }, true));
  window.addEventListener('keydown', async e => {
    if (e.key === 'F1') { e.preventDefault(); prefs.mode === 'basic' ? window.mjBasicHelp() : showHelp(); return; }
    if (e.key === 'Escape' && help.classList.contains('open')) { help.classList.remove('open'); e.stopImmediatePropagation(); return; }
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (prefs.mode === 'basic') return;
    const p = desk.projects.find(x => x.id === desk.current);
    if (!p) { $('#mjBar [data-t=clienti]').click(); return alert('Scrivi il nome del cliente e premi “Salva come nuovo progetto”.'); }
    Object.assign(p, { data: projectData(), updated: new Date().toISOString() });
    await desk.put('progetti', desk.projects); status.textContent = 'Progetto salvato ' + time();
  }, true);

  (async () => {
    const draft = prefs.reopen && await desk.get('bozza');
    if (draft && draft.data) {
      try { applyProjectData(draft.data); desk.current = draft.current || null; studio.applyPrefs(); status.textContent = 'Lavoro ripreso'; }
      catch (e) { console.error(e); }
    }
    lastSaved = snapshotData();
    schedule();
    window.mjWelcome = () => { if (!prefs.seen) { prefs.seen = true; savePrefs(); showHelp(true); } };
    document.documentElement.dataset.mjGuide = '1';
  })();
  };
  const wait = () => document.documentElement.dataset.mjStudio ? start() : setTimeout(wait, 50);
  wait();
})();
