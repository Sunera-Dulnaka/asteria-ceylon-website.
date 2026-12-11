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
    const pastHero = y > 40;
    header.classList.toggle('is-solid', pastHero);
    const menuOpen = header.classList.contains('is-menu-open');
    header.classList.toggle('is-hidden', !menuOpen && y > lastY + 4 && y > hero.offsetHeight);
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
    hero.style.setProperty('--hero-shift', `${Math.min(60, scrollY * .08).toFixed(1)}px`);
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
  $$('.btn, .cta-primary').forEach(btn => btn.addEventListener('pointermove', e => {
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
