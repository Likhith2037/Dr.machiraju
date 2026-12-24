(() => {
  const selector = '.art-card[data-collection="ganapathi"],' +
                   '.art-card[data-category="ganapathi"]';

  function fixCards() {
    document.querySelectorAll(selector).forEach(card => {
      const heading = card.querySelector('h3, h2, .art-card-title');
      if (!heading) return;

      const title = heading.textContent.trim();
      if (/^(?:IMG|DSC)[_\s-]*\d+(?:[_\s-]*copy)?$/i.test(title)) {
        card.dataset.originalTitle = title;
        heading.textContent = 'Untitled — Ganapathi';
        const image = card.querySelector('img');
        if (image) image.alt = 'Untitled Ganapathi painting — ' + title;
      }
    });
  }

  function start() {
    fixCards();
    const main = document.querySelector('main');
    if (!main) return;
    new MutationObserver(records => {
      if (records.some(record =>
        [...record.addedNodes].some(node => node.nodeType === 1)
      )) fixCards();
    }).observe(main, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else start();
})();