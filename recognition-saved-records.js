(() => {
  'use strict';
  const section = document.getElementById('saved-recognition');
  if (!section) return;
  const grid = section.querySelector('.lw-record-grid');
  let snapshot;
  let pending = false;
  function add(parent, tag, label, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label) node.textContent = label;
    parent.append(node);
    return node;
  }
  function imageUrl(value) {
    if (!value) return null;
    try {
      const url = new URL(value, location.href);
      return ['http:', 'https:'].includes(url.protocol) ? url : null;
    } catch { return null; }
  }
  async function refresh() {
    if (pending) return;
    pending = true;
    try {
      const response = await fetch('content/recognition.json', {cache: 'no-store'});
      if (!response.ok) return;
      const data = await response.json();
      if (!Array.isArray(data.records)) return;
      const next = JSON.stringify(data.records);
      if (snapshot === next) return;
      const fragment = document.createDocumentFragment();
      for (const record of data.records) {
        if (!record?.title) continue;
        const card = add(fragment, 'article', '', 'lw-record-open');
        const url = imageUrl(record.image);
        if (url) {
          const link = add(card, 'a');
          link.href = url.href;
          const image = add(link, 'img', '', 'lw-record-image');
          image.src = url.href;
          image.alt = record.title;
          image.loading = 'lazy';
        }
        const copy = add(card, 'div', '', 'lw-record-copy');
        add(copy, 'span', [record.type, record.source, record.year].filter(Boolean).join(' · '), 'lw-record-meta');
        add(copy, 'h3', record.title);
      }
      section.hidden = !fragment.childNodes.length;
      grid.replaceChildren(fragment);
      snapshot = next;
    } catch (error) {
      console.warn('Could not read saved recognition records.', error);
    } finally { pending = false; }
  }
  refresh();
  if (['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) setInterval(() => {
    if (!document.hidden) refresh();
  }, 4000);
})();
