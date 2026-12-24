/* machiraju-recognition-links-v1: saved records, image and article links */
(() => {
  'use strict';
  const section = document.getElementById('saved-recognition');
  if (!section) return;
  const grid = section.querySelector('.lw-record-grid');
  if (!grid) return;
  let snapshot = null, pending = false;
  function webUrl(value, absoluteOnly = false) {
    if (!value || typeof value !== 'string') return null;
    try {
      if (absoluteOnly && !/^https?:\/\//i.test(value)) return null;
      const url = new URL(value, document.baseURI);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
    } catch { return null; }
  }
  function add(parent, tag, content, className) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content) el.textContent = content;
    parent.appendChild(el);
    return el;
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
        if (!record || !record.title) continue;
        const card = add(fragment, 'article', '', 'lw-record-open');
        const article = webUrl(record.url, true);
        const image = webUrl(record.image);
        if (image) {
          const link = add(card, 'a');
          link.href = article || image;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.setAttribute('aria-label', article ? 'Read article: ' + record.title : 'View image: ' + record.title);
          const picture = add(link, 'img', '', 'lw-record-image');
          picture.src = image;
          picture.alt = record.title;
          picture.loading = 'lazy';
        }
        const copy = add(card, 'div', '', 'lw-record-copy');
        add(copy, 'span', [record.type, record.source, record.year].filter(Boolean).join(' · '), 'lw-record-meta');
        const heading = add(copy, 'h3');
        if (article) {
          const link = add(heading, 'a', record.title);
          link.href = article;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.style.textDecoration = 'underline';
          add(copy, 'a', 'Read article ↗').setAttribute('href', article);
          const read = copy.lastElementChild;
          read.target = '_blank';
          read.rel = 'noopener noreferrer';
        } else heading.textContent = record.title;
      }
      section.hidden = fragment.childNodes.length === 0;
      grid.replaceChildren(fragment);
      snapshot = next;
    } catch (error) { console.warn('Unable to load Recognition records.', error); }
    finally { pending = false; }
  }
  refresh();
  if (['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) setInterval(() => {
    if (!document.hidden) refresh();
  }, 4000);
})();
