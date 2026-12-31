/* Aggiornamenti: le app installate chiedono a GitHub se è uscita una versione nuova; la versione web si ricarica. */
(function () {
  const VERSION = '2.2.0';
  const RELEASES = 'https://github.com/SimonDelta931/majora-planner/releases/latest';
  const native = window.MjAndroid;
  const installed = !!native || location.hostname === '127.0.0.1';

  const newer = (a, b) => {
    const x = a.split('.').map(Number), y = b.split('.').map(Number);
    for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  };

  function banner(text, action, run) {
    if (document.getElementById('mjUpdate')) return;
    const box = document.createElement('div'); box.id = 'mjUpdate'; box.setAttribute('role', 'status');
    const label = document.createElement('span'); label.textContent = text;
    const yes = document.createElement('button'); yes.type = 'button'; yes.textContent = action;
    const no = document.createElement('button'); no.type = 'button'; no.textContent = '✕'; no.setAttribute('aria-label', 'Più tardi');
    yes.addEventListener('click', () => { box.remove(); run(); });
    no.addEventListener('click', () => box.remove());
    box.append(label, yes, no); document.body.append(box);
  }

  function download() {
    const casa = !!document.documentElement.dataset.mjCasa;
    if (native) return native.open(RELEASES + '/download/' + (casa ? 'MajoraCasa.apk' : 'MajoraPro.apk'));
    const file = /Win/.test(navigator.platform) ? '/download/MajoraPlanner-Windows.exe' : /Linux/.test(navigator.platform) ? '/download/MajoraPlanner-Linux.deb' : '';
    window.open(RELEASES + file);
  }

  let last = 0;
  async function check() {
    if (Date.now() - last < 36e5) return;
    last = Date.now();
    try {
      const r = await fetch('https://api.github.com/repos/SimonDelta931/majora-planner/releases/latest', { cache: 'no-store' });
      if (!r.ok) return;
      const v = String((await r.json()).tag_name || '').replace(/^v/, '');
      if (/^\d+\.\d+\.\d+$/.test(v) && newer(v, VERSION)) banner('C’è la versione ' + v, 'Scarica', download);
    } catch (e) { /* senza internet si riprova la prossima volta */ }
  }

  if (installed) {
    setTimeout(check, 3000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  } else if ('serviceWorker' in navigator) {
    const had = !!navigator.serviceWorker.controller; // alla prima visita non c'è nulla da aggiornare
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) banner('Nuova versione pronta', 'Ricarica', () => location.reload()); });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
    });
  }
})();
