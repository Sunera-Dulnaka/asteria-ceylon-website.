/* Asteria Ceylon — site behaviour */
(() => {
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- Motion preference ---------- */
  const systemReduce = matchMedia('(prefers-reduced-motion: reduce)');
  let stored = null;
  try { stored = localStorage.getItem('asteria-reduced-motion'); } catch {}
  let reduce = stored === null ? systemReduce.matches : stored === 'true';
  const motionButton = $('.motion-toggle');
  const motionListeners = [];
  function applyMotion() {
    root.classList.toggle('motion-off', reduce);
    motionButton.setAttribute('aria-pressed', String(reduce));
    motionButton.textContent = reduce ? 'Turn motion on' : 'Reduce motion';
    motionListeners.forEach(fn => fn());
  }
  motionButton.addEventListener('click', () => {
    reduce = !reduce;
    try { localStorage.setItem('asteria-reduced-motion', String(reduce)); } catch {}
    applyMotion();
  });
  systemReduce.addEventListener('change', e => { if (stored === null) { reduce = e.matches; applyMotion(); } });

  /* ---------- Header ---------- */
  const header = $('.site-header');
  const hero = $('.hero');
  const toggle = $('.menu-toggle');
  let lastY = scrollY;
  function updateHeader() {
    const y = scrollY;
    const pastHero = y > hero.offsetHeight - header.offsetHeight - 10;
    header.classList.toggle('is-solid', pastHero);
    const menuOpen = header.classList.contains('is-menu-open');
    header.classList.toggle('is-hidden', !menuOpen && pastHero && y > lastY + 4 && y > 600);
    if (y < lastY - 4) header.classList.remove('is-hidden');
    lastY = y;
  }
  function setMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    header.classList.toggle('is-menu-open', open);
    $('.menu-label').textContent = open ? 'Close' : 'Menu';
    document.body.style.overflow = open ? 'hidden' : '';
  }
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  $$('#site-nav a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && header.classList.contains('is-menu-open')) { setMenu(false); toggle.focus(); } });

  // Highlight the section in view
  const navLinks = $$('#site-nav a:not(.nav-cta)');
  const io = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    navLinks.forEach(l => l.getAttribute('href') === '#' + entry.target.id ? l.setAttribute('aria-current', 'location') : l.removeAttribute('aria-current'));
  }), { rootMargin: '-45% 0px -50% 0px' });
  navLinks.forEach(l => { const t = $(l.getAttribute('href')); if (t) io.observe(t); });

  /* ---------- Hero sapphire ---------- */
  const stage = $('.gem-stage');
  let canvas = $('.gem-canvas', stage);
  const colourGroup = $('.gem-colours');
  const palettes = { blue: [0.12, 0.38, 0.91], pink: [0.91, 0.25, 0.54], yellow: [1.0, 0.64, 0.15] };
  const glow = { blue: '47,111,214', pink: '214,64,128', yellow: '232,152,40' };
  let tint = palettes.blue.slice(), target = palettes.blue.slice();
  let spin = 0.35, tilt = -0.2, dragX = 0, dragY = 0, pointerX = 0, pointerY = 0, velocity = 0;
  let draw = null, running = false, heroVisible = true, lastT = 0;

  function ovalMesh() {
    const n = 12, out = [];
    const ring = (r, z, off = 0) => Array.from({ length: n }, (_, i) => {
      const a = (i + off) * Math.PI * 2 / n;
      return [Math.cos(a) * r * .9, Math.sin(a) * r * 1.06, z];
    });
    const table = ring(.51, .34), crown = ring(.82, .2, .5), girdle = ring(1, 0), pav = ring(.62, -.38, .5);
    function face(a, b, c, polish) {
      const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]);
      const nn = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
      const len = Math.hypot(...nn), norm = nn.map(x => x / len);
      for (const p of [a, b, c]) out.push(...p, ...norm, polish);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      face([0, 0, .34], table[i], table[j], .14 + .16 * (.5 + .5 * Math.sin(i * 2.1)));
      face(table[i], crown[i], table[j], .62);
      face(table[j], crown[i], crown[j], .36);
      face(crown[i], girdle[i], girdle[j], .85);
      face(crown[i], girdle[j], crown[j], .48);
      face(girdle[i], pav[i], girdle[j], .68);
      face(girdle[j], pav[i], pav[j], .44);
      face(pav[i], [0, 0, -.83], pav[j], .8);
    }
    return new Float32Array(out);
  }

  function sizeCanvas() {
    const size = Math.max(1, Math.min(1400, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio))));
    if (canvas.width !== size) { canvas.width = size; canvas.height = size; }
    return size;
  }

  function webglRenderer() {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, `
      attribute vec3 point; attribute vec3 normal; attribute float polish;
      uniform vec2 turn; varying vec3 facing; varying vec3 position; varying float facet;
      vec3 rotate(vec3 p){float a=cos(turn.x),b=sin(turn.x),c=cos(turn.y),d=sin(turn.y);
        vec3 v=vec3(a*p.x+b*p.z,p.y,-b*p.x+a*p.z);return vec3(v.x,c*v.y-d*v.z,d*v.y+c*v.z);}
      void main(){position=rotate(point);facing=rotate(normal);facet=polish;
        gl_Position=vec4(position.xy*.6,-position.z*.36,1.0-position.z*.12);}`));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `
      precision mediump float; uniform vec3 tint; uniform float time;
      varying vec3 facing; varying vec3 position; varying float facet;
      void main(){vec3 n=normalize(facing);vec3 view=normalize(vec3(-position.xy*.15,3.0));
        vec3 r=reflect(-view,n);
        float key=pow(max(0.0,dot(r,normalize(vec3(-.6,.72,.9)))),14.0);
        float strip=pow(max(0.0,dot(r,normalize(vec3(.78,-.26,.5)))),7.0);
        float rim=pow(1.0-abs(dot(n,view)),2.1);
        float caustic=.5+.5*sin(r.x*11.0+r.y*8.0+facet*20.0+time*.6);
        float g=.12+.4*caustic+.19*facet;
        vec3 c=tint*g+tint*(.68*strip+.34*rim);
        c+=vec3(.75,.87,1.0)*(key*.95+strip*.17+rim*.14);
        gl_FragColor=vec4(c,1.0);}`));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const mesh = ovalMesh();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    [['point', 3, 0], ['normal', 3, 12], ['polish', 1, 24]].forEach(([name, size, off]) => {
      const loc = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 28, off);
    });
    const uTurn = gl.getUniformLocation(prog, 'turn'), uTint = gl.getUniformLocation(prog, 'tint'), uTime = gl.getUniformLocation(prog, 'time');
    gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
    return (y, x, rgb, t) => {
      const s = sizeCanvas(); gl.viewport(0, 0, s, s);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(uTurn, y, x); gl.uniform3fv(uTint, rgb); gl.uniform1f(uTime, t);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 7);
    };
  }

  function canvasRenderer() {
    const fresh = canvas.cloneNode(false); canvas.replaceWith(fresh); canvas = fresh;
    const ctx = canvas.getContext('2d'); if (!ctx) return null;
    const mesh = ovalMesh(), faces = [];
    for (let i = 0; i < mesh.length; i += 21) faces.push({ pts: [0, 7, 14].map(o => Array.from(mesh.slice(i + o, i + o + 3))), n: Array.from(mesh.slice(i + 3, i + 6)), polish: mesh[i + 6] });
    const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
    const key = norm([-.6, .72, .9]), strip = norm([.78, -.26, .5]);
    const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
    return (y, x, rgb) => {
      const s = sizeCanvas(); ctx.clearRect(0, 0, s, s);
      const a = Math.cos(y), b = Math.sin(y), c = Math.cos(x), d = Math.sin(x);
      const rot = ([px, py, pz]) => { const z = -b*px + a*pz; return [a*px + b*pz, c*py - d*z, d*py + c*z]; };
      faces.map(f => { const pts = f.pts.map(rot); return { pts, n: rot(f.n), polish: f.polish, depth: pts[0][2] + pts[1][2] + pts[2][2] }; })
        .sort((p, q) => p.depth - q.depth)
        .forEach(f => {
          const n = f.n, r = [2*n[2]*n[0], 2*n[2]*n[1], 2*n[2]*n[2] - 1];
          const k = Math.max(0, dot(r, key)) ** 14, st = Math.max(0, dot(r, strip)) ** 7, rim = (1 - Math.abs(n[2])) ** 2.1;
          const caus = .5 + .5 * Math.sin(r[0]*11 + r[1]*8 + f.polish*20);
          const I = .12 + .4*caus + .19*f.polish + .68*st + .34*rim, sp = k*.95 + st*.17 + rim*.14;
          const col = rgb.map((v, i) => Math.min(255, Math.round(255 * (v * I + [.75, .87, 1][i] * sp))));
          ctx.beginPath();
          f.pts.forEach(([px, py, pz]) => { const p = .3 / (1 - pz * .12); ctx.lineTo(s * (.5 + px * p), s * (.5 - py * p)); });
          ctx.closePath(); ctx.fillStyle = ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = 1; ctx.stroke(); ctx.fill();
        });
    };
  }

  const sway = t => .15 + Math.sin(t / 2600) * .62 + Math.sin(t / 1100) * .1;
  function frame(t) {
    const dt = Math.min(.05, (t - lastT) / 1000 || 0); lastT = t;
    if (!dragging) { velocity *= .94; spin += velocity * dt * 6; spin += (sway(t) - spin) * .02; }
    tint = tint.map((v, i) => v + (target[i] - v) * .08);
    const yaw = spin + pointerX * .5, pitch = tilt + pointerY * .35;
    draw(yaw, pitch, tint, t / 1000);
    if (running) requestAnimationFrame(frame);
  }
  function startLoop() {
    const shouldRun = draw && heroVisible && !reduce && !document.hidden;
    if (shouldRun && !running) { running = true; lastT = performance.now(); requestAnimationFrame(frame); }
    if (!shouldRun) { running = false; if (draw) { tint = target.slice(); draw(spin + pointerX * .5, tilt + pointerY * .35, tint, 0); } }
  }

  try { draw = webglRenderer(); } catch { draw = null; }
  if (!draw) { try { draw = canvasRenderer(); } catch { draw = null; } }
  if (draw) {
    stage.classList.add('is-live');
    colourGroup.hidden = false;
    canvas.addEventListener('webglcontextlost', () => { running = false; draw = null; stage.classList.remove('is-live'); colourGroup.hidden = true; });
  }

  $$('button', colourGroup).forEach(btn => btn.addEventListener('click', () => {
    const name = btn.dataset.colour;
    target = palettes[name].slice();
    $$('button', colourGroup).forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    root.style.setProperty('--gem', glow[name]);
    if (!running) startLoop();
  }));

  // Drag to turn (mouse and touch), hover to tilt (mouse)
  let dragging = false, startX = 0, startSpin = 0, lastMoveX = 0;
  stage.addEventListener('pointerdown', e => {
    if (!draw || e.target.closest('button')) return;
    dragging = true; startX = lastMoveX = e.clientX; startSpin = spin; stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();
    if (dragging) {
      spin = startSpin + (e.clientX - startX) / r.width * 4;
      velocity = (e.clientX - lastMoveX) * .08; lastMoveX = e.clientX;
      if (!running) draw(spin, tilt, tint, 0);
    } else if (e.pointerType === 'mouse') {
      pointerX = ((e.clientX - r.left) / r.width - .5);
      pointerY = ((e.clientY - r.top) / r.height - .5);
    }
  });
  const endDrag = () => { dragging = false; };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('pointerleave', () => { pointerX = pointerY = 0; });

  // Glow follows the pointer across the hero
  const heroGlow = $('.hero-glow');
  hero.addEventListener('pointermove', e => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = hero.getBoundingClientRect();
    heroGlow.style.setProperty('--gx', `${((e.clientX - r.left) / r.width - .6) * 8}%`);
    heroGlow.style.setProperty('--gy', `${((e.clientY - r.top) / r.height - .4) * 8}%`);
  });

  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; startLoop(); }).observe(hero);
  document.addEventListener('visibilitychange', startLoop);
  motionListeners.push(startLoop);

  /* ---------- Scroll scenes ---------- */
  const ring = $('.ring-scene');
  const journey = $('.journey');
  const trail = $('.flight-trail');
  const plane = $('.flight-plane');
  const trailLen = trail.getTotalLength();
  const craft = $('.craft');
  const pinned = matchMedia('(min-width: 1001px) and (min-height: 720px)');

  function progress(section) {
    const r = section.getBoundingClientRect(), h = innerHeight;
    if (pinned.matches && !reduce) return clamp(-r.top / Math.max(1, r.height - h));
    return clamp((h - r.top) / (r.height + h));
  }
  function placePlane(p) {
    const d = p * trailLen;
    const pt = trail.getPointAtLength(d);
    const a = trail.getPointAtLength(Math.max(0, d - 4)), b = trail.getPointAtLength(Math.min(trailLen, d + 4));
    plane.setAttribute('transform', `translate(${pt.x} ${pt.y}) rotate(${Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI})`);
  }
  let ticking = false;
  function onScroll() {
    ticking = false;
    updateHeader();
    if (reduce) { journey.style.setProperty('--p', 1); placePlane(1); ring.style.setProperty('--p', 1); craft.style.setProperty('--craft', 1); return; }
    ring.style.setProperty('--p', progress(ring).toFixed(4));
    const jp = clamp(progress(journey) * 1.15);
    journey.style.setProperty('--p', jp.toFixed(4)); placePlane(jp);
    const cr = craft.getBoundingClientRect();
    craft.style.setProperty('--craft', clamp((innerHeight * .9 - cr.top) / (cr.height * .7)).toFixed(4));
  }
  const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue, { passive: true });
  motionListeners.push(queue);

  /* ---------- Films play while in view ---------- */
  const films = $$('video.autoplay');
  const filmIO = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
    target.dataset.inView = isIntersecting ? '1' : '';
    syncFilm(target);
  }), { threshold: .35 });
  function syncFilm(v) {
    v.controls = reduce;
    if (reduce) { v.pause(); return; }
    if (v.dataset.inView) { v.preload = 'auto'; v.play().catch(() => {}); } else v.pause();
  }
  films.forEach(v => filmIO.observe(v));
  motionListeners.push(() => films.forEach(syncFilm));

  /* ---------- Button light follows the cursor ---------- */
  $$('.btn').forEach(btn => btn.addEventListener('pointermove', e => {
    const r = btn.getBoundingClientRect();
    btn.style.setProperty('--mx', `${e.clientX - r.left}px`);
    btn.style.setProperty('--my', `${e.clientY - r.top}px`);
  }));

  /* ---------- Lightbox ---------- */
  const box = $('.lightbox');
  $$('.photo-open').forEach(b => b.addEventListener('click', () => {
    const img = $('img', box);
    img.src = b.dataset.full; img.alt = b.dataset.caption;
    $('figcaption', box).textContent = b.dataset.caption;
    box.showModal();
  }));
  $('.lightbox-close').addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target === box) box.close(); });

  $('#year').textContent = new Date().getFullYear();
  applyMotion();
  onScroll();
})();
