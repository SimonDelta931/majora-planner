/* Modalità notte: menu scuri e, in 3D, luce serale con lampadario acceso. */
(function () {
  let on = false;
  try { on = localStorage.getItem('mj.night') === '1'; } catch (e) { /* parte di giorno */ }
  let lamp = null;
  function light() {
    if (typeof three === 'undefined' || !three.inited) return;
    const scene = three.scene;
    scene.children.filter(c => c.isLight && c !== lamp).forEach(l => {
      if (l.userData.day == null) l.userData.day = l.intensity;
      l.intensity = l.userData.day * (on ? .16 : 1);
    });
    three.renderer.toneMappingExposure = on ? .72 : 1.08;
    scene.background.set(on ? 0x101520 : 0xc4bbb1);
    if (scene.fog) scene.fog.color.copy(scene.background);
    if (!lamp) { lamp = new THREE.PointLight(0xffc27a, 1.15, 900, 1.6); scene.add(lamp); }
    lamp.visible = on;
    lamp.position.set(+roomWInput.value / 2, (state.wallH || 270) - 35, +roomDInput.value / 2);
    wake3D();
  }
  const build = build3DScene;
  build3DScene = function () { const out = build.apply(this, arguments); light(); return out; };
  function set(v) {
    on = !!v;
    try { localStorage.setItem('mj.night', on ? '1' : '0'); } catch (e) { /* vale fino alla chiusura */ }
    document.body.classList.toggle('mj-night', on);
    document.querySelectorAll('[data-night]').forEach(b => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    light();
  }
  window.mjNight = { set, toggle: () => set(!on), get on() { return on; } };
  document.body.classList.toggle('mj-night', on);
})();
