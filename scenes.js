(() => {
  const root = document.documentElement;
  const ring = document.querySelector('.ring-scene');
  const flight = document.querySelector('.connection.scroll-scene');
  const flightMap = flight.querySelector('.flight-map');
  const trail = flight.querySelector('.flight-trail');
  const plane = flight.querySelector('.flight-plane');
  const trailLength = trail.getTotalLength();
  const hero = document.querySelector('.hero');
  const collection = document.getElementById('collection');
  const pinScenes = matchMedia('(min-width: 1001px) and (min-height: 750px)');
  const clamp = (value) => Math.max(0, Math.min(1, value));
  let frame = 0;

  function viewportProgress(rect, height) {
    return clamp((height * .84 - rect.top) / (rect.height + height * .36));
  }

  function sceneProgress(section, stage, focus, height) {
    if (!pinScenes.matches) return viewportProgress(focus.getBoundingClientRect(), height);
    const bounds = section.getBoundingClientRect();
    const stageBounds = stage.getBoundingClientRect();
    const start = Math.min(height * .65, 470);
    const end = 114 - Math.max(0, bounds.height - stageBounds.height - 114);
    return clamp((start - bounds.top) / Math.max(1, start - end));
  }

  function positionPlane(progress) {
    const distance = progress * trailLength;
    const current = trail.getPointAtLength(distance);
    const before = trail.getPointAtLength(Math.max(0, distance - 3));
    const after = trail.getPointAtLength(Math.min(trailLength, distance + 3));
    const angle = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI;
    plane.setAttribute('transform', `translate(${current.x} ${current.y}) rotate(${angle})`);
    plane.setAttribute('data-positioned', '');
  }

  function update() {
    frame = 0;
    if (!root.classList.contains('motion-ready')) return;
    const height = window.innerHeight;
    const ringProgress = sceneProgress(ring, ring.querySelector('.ring-stage'), ring.querySelector('.ring-visual'), height);
    const flightProgress = sceneProgress(flight, flight.querySelector('.flight-stage'), flightMap, height);
    const heroDrift = clamp(-hero.getBoundingClientRect().top / height) * 84;
    const collectionProgress = viewportProgress(collection.getBoundingClientRect(), height);
    ring.style.setProperty('--scene-progress', ringProgress);
    flight.style.setProperty('--scene-progress', flightProgress);
    positionPlane(flightProgress);
    hero.style.setProperty('--hero-drift', `${heroDrift}px`);
    collection.style.setProperty('--collection-scale', 1.065 - collectionProgress * .065);
  }

  function queueUpdate() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  window.addEventListener('scroll', queueUpdate, { passive: true });
  window.addEventListener('resize', queueUpdate, { passive: true });
  window.addEventListener('load', queueUpdate, { once: true });
  new MutationObserver(queueUpdate).observe(root, { attributes: true, attributeFilter: ['class'] });
  queueUpdate();

  const options = document.querySelector('.stone-options');
  const buttons = [...options.querySelectorAll('button')];
  const views = [...document.querySelectorAll('[data-stone-view]')];
  options.hidden = false;
  buttons.forEach(button => button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    buttons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    views.forEach(view => {
      const selected = view.dataset.stoneView === button.dataset.stone;
      view.hidden = !selected;
      view.classList.toggle('gallery-enter', selected);
    });
  }));
})();
