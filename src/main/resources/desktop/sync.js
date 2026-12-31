/* Agganci verso database e sito. Spenti finché non si indica un indirizzo. Contratto in backend/README.md. */
(function () {
  const start = () => {
    const desk = window.mjDesk;
    const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let link = { url: '', token: '', auto: false, device: '' }, queue = { sent: {}, leads: [] }, running = false;
    const safe = u => /^https:\/\//.test(u) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(u);
    const base = () => (link.url || window.mjConfig.sito || '').replace(/\/+$/, '');
    const store = () => desk.put('coda', queue);
    async function call(path, body) {
      if (!safe(base())) throw new Error('Serve un indirizzo che inizi con https://');
      const headers = { 'Content-Type': 'application/json' };
      if (link.token) headers.Authorization = 'Bearer ' + link.token;
      const r = await fetch(base() + path, { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body) });
      if (!r.ok) throw new Error('Il servizio ha risposto ' + r.status);
      return r.json();
    }
    const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + '.' + s.length; };

    /* Solo ciò che è cambiato dall'ultimo invio, record per record; le cancellazioni restano segnate. */
    async function changes() {
      const out = [], next = {}, now = new Date().toISOString();
      for (const collection of ['progetti', 'preventivi', 'catalogo']) {
        const data = await desk.get(collection);
        const records = collection === 'catalogo' ? (data ? [{ ...data, id: 'catalogo' }] : []) : data || [];
        const before = queue.sent[collection] || {}, after = next[collection] = {};
        records.forEach(rec => {
          const id = String(rec.id), h = hash(JSON.stringify(rec));
          after[id] = h;
          if (before[id] !== h) out.push({ collection, id, updated: rec.updated || now, deleted: false, data: rec });
        });
        Object.keys(before).forEach(id => { if (!(id in after)) out.push({ collection, id, updated: now, deleted: true, data: null }); });
      }
      return { out, next };
    }
    async function flushLeads() {
      while (queue.leads.length) { await call('/v1/richieste', queue.leads[0]); queue.leads.shift(); await store(); }
    }
    async function push() {
      if (running || !base()) return 0;
      running = true;
      try {
        await flushLeads();
        if (!link.token) return 0;
        const { out, next } = await changes();
        if (out.length) { await call('/v1/sync', { device: link.device, changes: out }); queue.sent = next; await store(); }
        return out.length;
      } finally { running = false; }
    }

    window.mjSync = {
      push, changes,
      leadsOn: () => safe(base()),
      async lead(data) { // richiesta di preventivo di un cliente: se manca la rete resta in coda
        if (!safe(base())) return;
        queue.leads.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), created: new Date().toISOString(), ...data });
        queue.leads = queue.leads.slice(-50);
        await store();
        flushLeads().catch(() => {});
      }
    };

    const page = desk.pages.impostazioni;
    desk.pages.impostazioni = function () {
      page.apply(this, arguments);
      const box = document.createElement('div');
      box.innerHTML = `<h3>Collegamento al sito (predisposizione)</h3>
        <p>Da usare quando il servizio online sarà attivo. Finché è vuoto, nulla esce da questo dispositivo.</p>
        <div class="row"><label>Indirizzo del servizio<input data-l="url" type="url" size="34" placeholder="https://…" value="${esc(link.url)}"></label>
        <label>Chiave del negozio<input data-l="token" type="password" autocomplete="off" value="${esc(link.token)}"></label>
        <label class="chk"><input type="checkbox" data-l="auto" ${link.auto ? 'checked' : ''}> Invia in automatico</label></div>
        <div class="row"><button data-x="test">Prova collegamento</button><button data-x="push">Invia ora</button><button data-x="catalog">Scarica catalogo dal sito</button></div><p class="hint" id="mjLinkMsg"></p>`;
      document.getElementById('mjView').append(box);
      const msg = t => { box.querySelector('#mjLinkMsg').textContent = t; };
      box.querySelectorAll('[data-l]').forEach(i => i.onchange = () => {
        const k = i.dataset.l, v = i.type === 'checkbox' ? i.checked : i.value.trim();
        if (k === 'url' && v !== link.url) queue = { sent: {}, leads: queue.leads };
        link[k] = v; desk.put('collegamento', link); store();
      });
      const act = {
        test: async () => { await call('/v1/stato'); return 'Collegamento riuscito.'; },
        push: async () => { if (!link.token) return 'Scrivi prima la chiave del negozio.'; return `Inviati ${await push()} elementi.`; },
        catalog: async () => {
          const c = mjParse(JSON.stringify(await call('/v1/catalogo')));
          if (!c || !c.edits || !Array.isArray(c.added) || !Array.isArray(c.walls)) return 'Sul sito non c’è ancora un catalogo.';
          if (!confirm('Sostituire il catalogo di questo dispositivo con quello del sito?')) return '';
          await desk.put('catalogo', { edits: c.edits, added: c.added, walls: c.walls });
          location.reload(); return '';
        }
      };
      box.querySelectorAll('[data-x]').forEach(b => b.onclick = async () => {
        if (!base()) return msg('Scrivi prima l’indirizzo del servizio.');
        msg('Attendi…');
        try { msg(await act[b.dataset.x]()); } catch (e) { msg('Non riuscito: ' + e.message); }
      });
    };

    (async () => {
      link = Object.assign(link, await desk.get('collegamento') || {});
      queue = Object.assign(queue, await desk.get('coda') || {});
      if (!link.device) { link.device = Math.random().toString(36).slice(2, 10); await desk.put('collegamento', link); }
      const auto = () => { if (link.auto) push().catch(() => {}); else if (queue.leads.length) flushLeads().catch(() => {}); };
      setInterval(auto, 60000); window.addEventListener('online', auto); auto();
      document.documentElement.dataset.mjSync = '1';
    })();
  };
  const wait = () => document.documentElement.dataset.mjGuide ? start() : setTimeout(wait, 50);
  wait();
})();
