(() => {
  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  const progress = document.querySelector('.reading-progress span');
  const toggle = document.querySelector('.menu-toggle');
  const motionButton = document.querySelector('.motion-toggle');
  const systemMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let stored = null;
  try { stored = localStorage.getItem('asteria-reduced-motion'); } catch {}
  let reduceMotion = stored === null ? systemMotion.matches : stored === 'true';
  let revealObserver;
  const groups = [
    ['.story > div', 110], ['.founder > *', 110], ['.section-heading > *', 100],
    ['.gem-list > article', 100], ['.route-layout > *', 120], ['.exhibition > *', 100],
    ['.source-grid > figure', 90], ['.steps > article', 100], ['.documentation > div', 100],
    ['.contact-grid > *', 100]
  ];
  const targets = [];
  groups.forEach(([selector, delay]) => document.querySelectorAll(selector).forEach((el, i) => {
    el.classList.add('reveal-target');
    el.style.setProperty('--reveal-delay', `${(i % 4) * delay}ms`);
    targets.push(el);
  }));
  function applyMotion() {
    root.classList.toggle('motion-disabled', reduceMotion);
    root.classList.toggle('motion-ready', !reduceMotion);
    motionButton.setAttribute('aria-pressed', String(reduceMotion));
    motionButton.textContent = reduceMotion ? 'Enable motion' : 'Reduce motion';
    revealObserver?.disconnect();
    if (reduceMotion || !('IntersectionObserver' in window)) {
      targets.forEach(el => el.classList.add('is-visible'));
      return;
    }
    revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    }), {threshold: 0.08, rootMargin: '0px 0px -20px 0px'});
    targets.forEach(el => revealObserver.observe(el));
  }
  applyMotion();
  motionButton.addEventListener('click', () => {
    reduceMotion = !reduceMotion;
    try { localStorage.setItem('asteria-reduced-motion', String(reduceMotion)); } catch {}
    applyMotion();
  });
  systemMotion.addEventListener('change', event => {
    reduceMotion = event.matches;
    applyMotion();
  });
  function closeMenu() {
    toggle.setAttribute('aria-expanded', 'false');
    header.classList.remove('is-menu-open');
  }
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open));
    header.classList.toggle('is-menu-open', open);
  });
  document.querySelectorAll('#site-navigation a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.classList.contains('is-menu-open')) {
      closeMenu(); toggle.focus();
    }
  });
  let ticking = false;
  function updateScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    header.classList.toggle('is-scrolled', window.scrollY > 20);
    ticking = false;
  }
  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(updateScroll); ticking = true; }
  }, {passive:true});
  window.addEventListener('resize', updateScroll, {passive:true});
  updateScroll();
  const navigation = [...document.querySelectorAll('#site-navigation a')];
  const tracked = navigation.map(link => document.querySelector(link.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const activeObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        navigation.forEach(link => {
          if (link.getAttribute('href') === `#${entry.target.id}`) link.setAttribute('aria-current','location');
          else link.removeAttribute('aria-current');
        });
      });
    }, {rootMargin:'-20% 0px -55% 0px',threshold:0});
    tracked.forEach(section => activeObserver.observe(section));
  }
  const heroImage = document.querySelector('.hero-image');
  heroImage.addEventListener('animationend', () => heroImage.classList.add('is-introduced'), {once:true});
  if (window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
    heroImage.addEventListener('pointermove', event => {
      if (reduceMotion) return;
      const rect=heroImage.getBoundingClientRect();
      heroImage.style.setProperty('--tilt-x',`${-(event.clientY-rect.top-rect.height/2)/rect.height*2}deg`);
      heroImage.style.setProperty('--tilt-y',`${(event.clientX-rect.left-rect.width/2)/rect.width*2}deg`);
    });
    heroImage.addEventListener('pointerleave',()=>{
      heroImage.style.setProperty('--tilt-x','0deg'); heroImage.style.setProperty('--tilt-y','0deg');
    });
  }
})();
