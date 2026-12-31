/* Sfondo animato dell'hero (shader WebGL leggero, senza librerie esterne).
   - Onde di colore morbide nei toni Majora (crema + rosso tenue), molto discrete.
   - Si ferma fuori schermo e a scheda nascosta; con "riduci animazioni" disegna un solo fotogramma.
   - Se WebGL non c'è, resta il gradiente CSS già presente: nessun errore, nessun salto. */
(function () {
  function init(hero) {
    if (hero.querySelector('.hero-shader')) return true;
    const cv = document.createElement('canvas');
    cv.className = 'hero-shader';
    cv.setAttribute('aria-hidden', 'true');
    let gl;
    try { gl = cv.getContext('webgl', { antialias: false, alpha: true, powerPreference: 'low-power' }); } catch (e) { gl = null; }
    if (!gl) return true;
    const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    const fs = `precision mediump float;
uniform vec2 r;uniform float t;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p*=2.02;a*=.5;}return v;}
void main(){
 vec2 uv=gl_FragCoord.xy/r;uv.x*=r.x/r.y;
 float s=t*.045;
 vec2 q=vec2(fbm(uv*1.4+s),fbm(uv*1.4-s+4.3));
 float f=fbm(uv*1.2+q*1.6+vec2(s*.7,-s*.5));
 vec3 cream=vec3(.949,.925,.898);
 vec3 white=vec3(1.);
 vec3 wash=vec3(.965,.894,.886);
 vec3 red=vec3(.80,.36,.38);
 vec3 c=mix(white,cream,smoothstep(.15,.7,f));
 c=mix(c,wash,smoothstep(.45,.85,q.x)*.8);
 c=mix(c,red,smoothstep(.72,.98,f*q.y*1.6)*.18);
 gl_FragColor=vec4(c,1.);
}`;
    function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return true;
    const pg = gl.createProgram(); gl.attachShader(pg, v); gl.attachShader(pg, f); gl.linkProgram(pg);
    if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) return true;
    gl.useProgram(pg);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pg, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(pg, 'r'), uT = gl.getUniformLocation(pg, 't');
    hero.insertBefore(cv, hero.firstChild);
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let vis = true, raf = 0, t0 = performance.now();
    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25) * .5; // risoluzione ridotta: lo sfondo è sfumato
      const w = Math.max(2, Math.round(hero.clientWidth * dpr)), hh = Math.max(2, Math.round(hero.clientHeight * dpr));
      if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; gl.viewport(0, 0, w, hh); }
    }
    function draw(now) {
      size();
      gl.uniform2f(uR, cv.width, cv.height);
      gl.uniform1f(uT, ((now || performance.now()) - t0) / 1000 + 20);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function loop(now) { raf = 0; if (!vis || document.hidden) return; draw(now); raf = requestAnimationFrame(loop); }
    function start() { if (!raf && !reduce) raf = requestAnimationFrame(loop); }
    draw();
    cv.classList.add('on');
    if (!reduce) {
      if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) start(); }, { threshold: 0 }).observe(hero);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
      start();
    }
    window.addEventListener('resize', () => { if (reduce || !raf) draw(); });
    return true;
  }
  let tries = 0;
  (function wait() {
    const hero = document.querySelector('.hero');
    if (hero && init(hero)) return;
    if (++tries < 40) setTimeout(wait, 150);
  })();
})();
