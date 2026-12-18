
(() => {
  function start() {
    const button = document.getElementById('nav-toggle') ||
      document.querySelector('.nav-toggle');
    const nav = document.getElementById('site-nav') ||
      document.getElementById('primary-nav');
    if (!button || !nav) return;

    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      button.classList.toggle('is-open', open);
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }

    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(button.getAttribute('aria-expanded') !== 'true');
    }, true);

    document.addEventListener('click', event => {
      if (!nav.contains(event.target) && !button.contains(event.target)) setOpen(false);
      if (nav.contains(event.target) && event.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        const wasOpen = button.getAttribute('aria-expanded') === 'true';
        setOpen(false);
        if (wasOpen) button.focus();
      }
    });

    const current = location.pathname.split('/').pop() || 'index.html';
    nav.querySelectorAll('a[href]').forEach(link => {
      const target = new URL(link.href, location.href).pathname.split('/').pop();
      const active = target === current ||
        (['index.html', 'home.html'].includes(current) &&
         ['index.html', 'home.html'].includes(target)) ||
        (current === 'work.html' && target === 'gallery.html');
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    // Recount after filtering, without relying on hard-coded totals.
    const cards = [...document.querySelectorAll('.art-card')];
    if (cards.length) {
      const total = document.getElementById('artworks-count');
      if (total) total.textContent = cards.length + ' artworks';
      const count = document.getElementById('archive-count');
      if (count) count.textContent =
        cards.filter(card => !card.hidden && getComputedStyle(card).display !== 'none').length +
        ' of ' + cards.length + ' works shown';
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else start();
})();
