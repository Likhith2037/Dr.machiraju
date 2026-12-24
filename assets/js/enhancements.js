/* Automatically registers existing and dynamically inserted page content. */
(() => {
  'use strict';
  if (window.__siteEnhancementsLoaded) return;
  window.__siteEnhancementsLoaded = true;

  const main = document.querySelector('main');
  if (!main) return;
  const selectors = [
    '[data-reveal]', '[data-art-reveal]', '.reveal', '.art-reveal',
    '.home-hero-grid > div', '.home-hero-figure', '.section-header',
    '.section-head', '.page-hero .container', '.gallery-intro-copy',
    '.art-card', '.work-card', '.featured-work', '.collection-card',
    '.artist-profile__portrait', '.artist-profile__copy', '.practice-card',
    '.timeline-item', '.guide-card', '.step', '.form-card',
    '.work-media-col', '.work-detail-col', '.home-cta > *'
  ].join(',');
  const registered = new WeakSet();
  const pending = new Set();
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function reveal(element) {
    element.classList.remove('motion-pending');
    element.classList.add('is-visible');
    pending.delete(element);
  }
  const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            reveal(entry.target);
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0 })
    : null;

  function register(root) {
    const candidates = [];
    if (root instanceof Element && root.matches(selectors)) candidates.push(root);
    candidates.push(...root.querySelectorAll(selectors));
    candidates.forEach(element => {
      if (registered.has(element)) return;
      registered.add(element);
      // Animate the outer section/card once; avoid nested slide effects.
      const ancestor = element.parentElement?.closest(selectors);
      if (ancestor && main.contains(ancestor)) {
        reveal(element);
        return;
      }
      if (!observer || reduceMotion.matches) {
        reveal(element);
        return;
      }
      const siblings = Array.from(element.parentElement.children)
        .filter(child => child.matches(selectors));
      element.style.setProperty('--motion-delay', `${(siblings.indexOf(element) % 4) * 60}ms`);
      element.classList.add('motion-ready', 'motion-pending');
      pending.add(element);
      requestAnimationFrame(() => {
        if (element.isConnected) observer.observe(element);
        else pending.delete(element);
      });
    });
  }
  register(main);

  // Gallery and Recognition add cards after fetch; register only added subtrees.
  if ('MutationObserver' in window) {
    new MutationObserver(records => {
      records.forEach(record => record.addedNodes.forEach(node => {
        if (node instanceof Element) register(node);
      }));
      pending.forEach(element => {
        if (!element.isConnected) {
          observer?.unobserve(element);
          pending.delete(element);
        }
      });
    }).observe(main, { childList: true, subtree: true });
  }
  // Keyboard users should never focus an invisible control.
  main.addEventListener('focusin', event => {
    let element = event.target;
    while (element && element !== main) {
      if (pending.has(element)) {
        reveal(element);
        observer?.unobserve(element);
      }
      element = element.parentElement;
    }
  });
  function disableMotion() {
    if (!reduceMotion.matches) return;
    pending.forEach(reveal);
    observer?.disconnect();
  }
  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', disableMotion);
  // Make print output complete, including sections not yet scrolled into view.
  window.addEventListener('beforeprint', () => pending.forEach(reveal));
})();
