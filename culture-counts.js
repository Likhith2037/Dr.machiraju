
(() => {
  function start() {
    let queued = false;

    function setText(id, value) {
      const element = document.getElementById(id);
      if (element && element.textContent !== value) {
        element.textContent = value;
      }
    }

    function update() {
      queued = false;
      const cards = [...document.querySelectorAll('.art-card')];
      if (!cards.length) return;

      const culture = cards.filter(card =>
        card.dataset.collection === 'culture' ||
        card.dataset.category === 'culture'
      );
      const visible = cards.filter(card =>
        !card.hidden && getComputedStyle(card).display !== 'none'
      );
      const selected = new URLSearchParams(location.search)
        .get('collection');

      setText('artworks-count',
        cards.length + (cards.length === 1 ? ' artwork' : ' artworks'));

      setText('archive-count',
        visible.length + ' of ' + cards.length + ' works shown');

      if (selected === 'culture') {
        setText('gallery-count',
          culture.length + (culture.length === 1 ? ' work' : ' works'));
      }
    }

    function schedule() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    }

    update();
    const main = document.querySelector('main');
    if (main) {
      new MutationObserver(schedule).observe(main, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['hidden', 'style', 'class']
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else start();
})();
