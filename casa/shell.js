/* Tutto ciò che arriva da un file o dalla rete passa di qui: niente testi che possano diventare codice nella pagina. */
window.mjParse = text => JSON.parse(text, (k, v) => {
  if (k === '__proto__' || k === 'constructor' || k === 'prototype') return undefined;
  return typeof v === 'string' ? v.replace(/[<>`]/g, '').replace(/"/g, '\u201d').replace(/'/g, '\u2019') : v;
});
/* Guscio delle app: si vede solo il planner, apertura animata, gesti a due dita in 3D. */
(function () {
  // il sito resta fuori: il planner non si può chiudere
  closePlannerPage = () => {};
  const splash = document.getElementById('mjSplash'), born = performance.now();
  const ready = () => ['mjCasa', 'mjGuide'].some(k => document.documentElement.dataset[k]);
  (function wait() {
    if (!splash) return;
    const t = performance.now() - born;
    if ((ready() && t > 1300) || t > 20000) { splash.classList.add('out'); setTimeout(() => splash.remove(), 500); } else setTimeout(wait, 80);
  })();
  // iPhone: il pizzico non deve ingrandire la pagina
  ['gesturestart', 'gesturechange'].forEach(n => document.addEventListener(n, e => e.preventDefault(), { passive: false }));

  // 3D: se il primo dito ha preso un mobile, al secondo lo si lascia e si passa a zoom e spostamento
  let before = null;
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || typeof three === 'undefined' || !three.inited || e.target !== three.renderer.domElement) return;
    if (e.isPrimary) { before = JSON.stringify([state.items, state.markers, state.walls]); return; }
    e.stopImmediatePropagation();
    if (three.dragging && before) {
      const [items, markers, walls] = JSON.parse(before);
      Object.assign(state, { items, markers, walls, selected: null });
      three.dragging = null; build3DScene();
    }
    three.controls.enabled = true;
  }, true);
})();
