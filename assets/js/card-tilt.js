(() => {
  if (window.__dmCardTiltLoaded) return;
  window.__dmCardTiltLoaded = true;

  const enabled = window.matchMedia(
    '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
  );

  const selector = [
    '.art-card-media',
    '.art-card-image',
    '.dm-hero-canvas',
    '.work-media',
    '.featured-work-media',
    '.collection-media',
    '.press-card-media',
    '.timeline-media'
  ].join(',');

  const attached = new WeakSet();

  function attach(surface) {
    if (attached.has(surface)) return;
    attached.add(surface);
    surface.classList.add('dm-tilt-surface');

    let frame = 0;

    function reset() {
      cancelAnimationFrame(frame);
      ['--dm-rx', '--dm-ry', '--dm-lift', '--dm-glow']
        .forEach(name => surface.style.removeProperty(name));
    }

    surface.addEventListener('pointermove', event => {
      if (!enabled.matches || event.pointerType !== 'mouse') {
        reset();
        return;
      }

      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = surface.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        const x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
        const y = Math.max(0, Math.min(rect.height, event.clientY - rect.top));

        surface.style.setProperty('--dm-mx', `${x}px`);
        surface.style.setProperty('--dm-my', `${y}px`);
        surface.style.setProperty('--dm-rx', `${-(y / rect.height - .5) * 8}deg`);
        surface.style.setProperty('--dm-ry', `${(x / rect.width - .5) * 8}deg`);
        surface.style.setProperty('--dm-lift', '-3px');
        surface.style.setProperty('--dm-glow', '1');
      });
    });

    surface.addEventListener('pointerleave', reset);
    surface.addEventListener('pointercancel', reset);

    enabled.addEventListener('change', () => {
      if (!enabled.matches) reset();
    });
  }

  function register(root) {
    if (root instanceof Element && root.matches(selector)) attach(root);
    root.querySelectorAll(selector).forEach(attach);
  }

  function start() {
    const main = document.querySelector('main');
    if (!main) return;

    register(main);

    new MutationObserver(records => {
      records.forEach(record => {
        record.addedNodes.forEach(node => {
          if (node instanceof Element) register(node);
        });
      });
    }).observe(main, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();