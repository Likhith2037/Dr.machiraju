/* Layout helpers only. No catalogue, contact or artwork data is rewritten. */
(() => {
  'use strict';
  if (window.__machirajuLuxuryLayout) return;
  window.__machirajuLuxuryLayout = true;
  function init() {
    const main = document.querySelector('main');
    const header = document.querySelector('.site-header');
    const toggle = document.getElementById('nav-toggle');
    const nav = document.getElementById('site-nav');
    const desktop = matchMedia('(min-width:1201px)');
    function setMenu(open, focus = false) {
      if (!toggle || !nav) return;
      nav.classList.toggle('is-open',open);
      toggle.classList.toggle('is-open',open);
      toggle.setAttribute('aria-expanded',String(open));
      toggle.setAttribute('aria-label',open ? 'Close menu' : 'Open menu');
      if (focus) toggle.focus();
    }
    if (toggle && nav) {
      // Target-capture avoids double toggles from older page-specific handlers.
      toggle.addEventListener('click',event => {
        event.preventDefault(); event.stopImmediatePropagation();
        setMenu(toggle.getAttribute('aria-expanded') !== 'true');
      },true);
      nav.addEventListener('click',event => { if (event.target.closest('a')) setMenu(false); });
      document.addEventListener('pointerdown',event => {
        if (!header?.contains(event.target)) setMenu(false);
      });
      document.addEventListener('keydown',event => {
        if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') setMenu(false,true);
      });
      desktop.addEventListener('change',() => { if (desktop.matches) setMenu(false); });
    }
    const progress = document.createElement('div');
    progress.id = 'lux-scroll-progress'; progress.setAttribute('aria-hidden','true');
    if (!document.getElementById(progress.id)) document.body.append(progress);
    let scheduled = false;
    function progressUpdate() {
      scheduled = false;
      const length = document.documentElement.scrollHeight - innerHeight;
      const fraction = length > 0 ? Math.min(1,Math.max(0,scrollY / length)) : 0;
      const bar = document.getElementById('lux-scroll-progress');
      if (bar) bar.style.transform = `scaleX(${fraction})`;
      header?.classList.toggle('is-scrolled',scrollY > 16);
    }
    function scheduleProgress() {
      if (!scheduled) { scheduled = true; requestAnimationFrame(progressUpdate); }
    }
    addEventListener('scroll',scheduleProgress,{passive:true});
    addEventListener('resize',scheduleProgress);
    addEventListener('load',scheduleProgress);
    if ('ResizeObserver' in window) new ResizeObserver(scheduleProgress).observe(document.body);
    progressUpdate();
    if (!main) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const pending = new Set(), seen = new WeakSet(), siblingCounts = new WeakMap();
    const selector = [
      '[data-reveal]','[data-art-reveal]','.reveal','.art-reveal',
      '.art-card','.work-card','.featured-work','.collection-card','.curator-local-card',
      '.home-hero-grid > div','.home-hero-figure','.section-head','.section-header',
      '.gallery-intro-copy','.gallery-slider','.guide-card','.practice-card','.step',
      '.form-card','.timeline-item','.split__media','.split__body',
      '.artist-profile__portrait','.artist-profile__copy','.work-media-col','.work-detail-col'
    ].join(',');
    function show(element) {
      element.classList.remove('lux-pending');
      element.classList.add('is-visible'); pending.delete(element);
    }
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { show(entry.target); observer.unobserve(entry.target); }
      });
    },{threshold:0}) : null;
    const cardSelector = '.art-card,.work-card,.featured-work,.collection-card';
    function register(root) {
      const nodes = [];
      if (root instanceof Element && root.matches(selector)) nodes.push(root);
      nodes.push(...root.querySelectorAll(selector));
      nodes.forEach(element => {
        if (seen.has(element)) return;
        seen.add(element);
        if (element.matches(cardSelector)) {
          const parent = element.parentElement;
          // Only wrap homogeneous card groups; leave image viewers/carousels alone.
          if (parent && !parent.closest('.gallery-slider,.hero-carousel,.artist-track') &&
              Array.from(parent.children).filter(child => child.matches(cardSelector)).length >= 2) {
            parent.classList.add('lux-card-grid');
          }
        }
        const ancestor = element.parentElement?.closest(selector);
        if (ancestor && main.contains(ancestor)) { show(element); return; }
        element.classList.add('lux-reveal');
        const parent = element.parentElement;
        const count = siblingCounts.get(parent) || 0;
        siblingCounts.set(parent,count + 1);
        element.style.setProperty('--lux-delay',`${(count % 4) * 55}ms`);
        if (!observer || reduced.matches) { show(element); return; }
        element.classList.add('lux-pending'); pending.add(element);
        observer.observe(element);
      });
    }
    register(main);
    if ('MutationObserver' in window) new MutationObserver(records => {
      records.forEach(record => record.addedNodes.forEach(node => {
        if (node instanceof Element) register(node);
      }));
      pending.forEach(element => {
        if (!element.isConnected) { observer?.unobserve(element); pending.delete(element); }
      });
      scheduleProgress();
    }).observe(main,{childList:true,subtree:true});
    main.addEventListener('focusin',event => {
      let element = event.target;
      while (element && element !== main) {
        if (pending.has(element)) { show(element); observer?.unobserve(element); }
        element = element.parentElement;
      }
    });
    reduced.addEventListener('change',() => { if (reduced.matches) pending.forEach(show); });
    addEventListener('beforeprint',() => pending.forEach(show));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
