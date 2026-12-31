/* Pro: pulsanti per Notte, angoli curvi e colonne. */
(function () {
  function setup() {
    if (!document.documentElement.dataset.mjGuide) return setTimeout(setup, 150);
    const bar = document.createElement('div'); bar.id = 'mjExtra'; bar.className = 'mj-ui';
    bar.innerHTML = '<button type="button" data-a="shapes">◠ Angoli e colonne</button><button type="button" data-night>☾ Notte</button>';
    document.body.append(bar);
    bar.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-night')) return mjNight.toggle();
      if (document.getElementById('mjShapesBox')) return document.getElementById('mjShapesBox').remove();
      const box = document.createElement('div'); box.id = 'mjShapesBox'; box.className = 'mj-ui';
      const inner = document.createElement('div'), x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Chiudi'); x.onclick = () => box.remove();
      box.append(x, inner); document.body.append(box); mjShapes.controls(inner);
    };
    mjNight.set(mjNight.on);
    const view = document.getElementById('mjView'); // nelle pagine del gestionale la barra sparisce
    new MutationObserver(() => { bar.hidden = view.classList.contains('open'); if (bar.hidden) document.getElementById('mjShapesBox')?.remove(); }).observe(view, { attributes: true, attributeFilter: ['class'] });
  }
  setup();
})();
