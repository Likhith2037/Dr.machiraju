(() => {
  if (window.__referenceThemeLoaded) return;
  window.__referenceThemeLoaded = true;

  const main = document.querySelector('main');
  const header = document.querySelector('.site-header');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  let progress = document.getElementById('reference-progress');
  if (!progress) {
    progress = document.createElement('div');
    progress.id = 'reference-progress';
    progress.setAttribute('aria-hidden', 'true');
    document.body.append(progress);
  }

  let scrollFrame = 0;

  function updateScroll() {
    scrollFrame = 0;
    const total = document.documentElement.scrollHeight - innerHeight;
    const ratio = total > 0
      ? Math.max(0, Math.min(1, scrollY / total))
      : 0;

    progress.style.transform = `scaleX(${ratio})`;
    header?.classList.toggle('reference-scrolled', scrollY > 20);
  }

  function queueScroll() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
  }

  addEventListener('scroll', queueScroll, { passive: true });
  addEventListener('resize', queueScroll);
  addEventListener('load', queueScroll);

  if ('ResizeObserver' in window) {
    new ResizeObserver(queueScroll).observe(document.body);
  }

  updateScroll();
  if (!main) return;

  const selector = [
    '[data-reveal]', '[data-art-reveal]',
    '.reveal', '.art-reveal',
    '.art-card', '.work-card', '.collection-card',
    '.featured-work', '.press-card', '.timeline-item',
    '.guide-card', '.practice-card', '.step',
    '.section-head', '.section-header',
    '.home-hero-grid > div', '.home-hero-figure',
    '.artist-profile__portrait', '.artist-profile__copy'
  ].join(',');

  const registered = new WeakSet();
  const pending = new Set();

  function show(element) {
    element.classList.remove('reference-pending');
    element.classList.add('is-visible');
    pending.delete(element);
  }

  const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          show(entry.target);
          observer.unobserve(entry.target);
        });
      }, { threshold: 0 })
    : null;

  function register(root) {
    const nodes = [];
    if (root instanceof Element && root.matches(selector)) {
      nodes.push(root);
    }
    nodes.push(...root.querySelectorAll(selector));

    nodes.forEach(element => {
      if (registered.has(element)) return;
      registered.add(element);

      // Keep the previously installed reveal system in charge of its targets.
      if (element.matches('.motion-ready,.motion-pending')) return;

      const parent = element.parentElement?.closest(selector);
      if (parent && main.contains(parent)) {
        show(element);
        return;
      }

      element.classList.add('reference-reveal');

      if (!observer || reduced.matches) {
        show(element);
        return;
      }

      element.classList.add('reference-pending');
      pending.add(element);
      observer.observe(element);
    });
  }

  register(main);

  new MutationObserver(records => {
    records.forEach(record => {
      record.addedNodes.forEach(node => {
        if (node instanceof Element) register(node);
      });
    });

    pending.forEach(element => {
      if (!element.isConnected) {
        observer?.unobserve(element);
        pending.delete(element);
      }
    });

    queueScroll();
  }).observe(main, { childList: true, subtree: true });

  main.addEventListener('focusin', event => {
    let element = event.target;
    while (element && element !== main) {
      if (pending.has(element)) {
        show(element);
        observer?.unobserve(element);
      }
      element = element.parentElement;
    }
  });

  reduced.addEventListener('change', () => {
    if (reduced.matches) pending.forEach(show);
  });

  addEventListener('beforeprint', () => pending.forEach(show));

  // Reuse the earlier tilt installation if present.
  if (window.__dmCardTiltLoaded) return;

  const pointer = matchMedia(
    '(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)'
  );

  const mediaSelector = [
    '.art-card-media', '.work-media', '.collection-media',
    '.featured-work-media', '.press-card-media',
    '.work-media-box', '.collection-thumb-wrap'
  ].join(',');

  let activeSurface = null;
  let tiltFrame = 0;

  function clearTilt() {
    cancelAnimationFrame(tiltFrame);
    if (!activeSurface) return;
    activeSurface.style.removeProperty('--reference-rx');
    activeSurface.style.removeProperty('--reference-ry');
    activeSurface = null;
  }

  main.addEventListener('pointermove', event => {
    if (!pointer.matches || event.pointerType !== 'mouse') {
      clearTilt();
      return;
    }

    const surface = event.target.closest(mediaSelector);
    if (!surface) {
      clearTilt();
      return;
    }

    if (activeSurface !== surface) clearTilt();
    activeSurface = surface;
    surface.classList.add('reference-tilt');

    cancelAnimationFrame(tiltFrame);
    tiltFrame = requestAnimationFrame(() => {
      if (activeSurface !== surface) return;
      const rect = surface.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const x = Math.max(0, Math.min(1,
        (event.clientX - rect.left) / rect.width
      )) - .5;
      const y = Math.max(0, Math.min(1,
        (event.clientY - rect.top) / rect.height
      )) - .5;

      surface.style.setProperty('--reference-rx', `${-y * 8}deg`);
      surface.style.setProperty('--reference-ry', `${x * 8}deg`);
    });
  });

  main.addEventListener('pointerout', event => {
    if (activeSurface &&
        !activeSurface.contains(event.relatedTarget)) clearTilt();
  });

  main.addEventListener('pointerleave', clearTilt);
  main.addEventListener('pointercancel', clearTilt);
  pointer.addEventListener('change', clearTilt);
})();