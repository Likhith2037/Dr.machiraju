(() => {
  'use strict';
  const CMS_KEY = 'machiraju_studio_cms_v1';
  let cms = null;
  try {
    cms = JSON.parse(localStorage.getItem(CMS_KEY) || 'null');
  } catch {
    return;
  }
  if (!cms || typeof cms !== 'object') return;

  function applyPages() {
    const pages = cms.pages || {};
    if (pages.headline) {
      const h1 = document.querySelector('.home-hero h1');
      if (h1) h1.textContent = pages.headline;
    }
    if (pages.subheadline) {
      const sub = document.querySelector('.home-hero p, .home-hero .lead');
      if (sub) sub.textContent = pages.subheadline;
    }
    if (pages.bio) {
      const bioEl = document.querySelector('[data-cms="bio"], .about-statement, .about-bio');
      if (bioEl) bioEl.textContent = pages.bio;
    }
  }

  function applyContact() {
    const c = cms.contact || {};
    if (c.email) {
      document.querySelectorAll('a[href^="mailto:"]').forEach(a => {
        a.href = 'mailto:' + c.email;
        a.textContent = c.email;
      });
    }
    if (c.phone) {
      const firstTel = document.querySelector('footer a[href^="tel:"]');
      if (firstTel) {
        firstTel.href = 'tel:' + c.phone.replace(/\s+/g, '');
        firstTel.textContent = c.phone;
      }
    }
    if (c.instagram) {
      const ig = document.querySelector('a[href*="instagram.com"]');
      if (ig) ig.href = c.instagram;
    }
    if (c.copyright) {
      const copyEl = document.querySelector('.footer-bottom span:first-child');
      if (copyEl) copyEl.textContent = c.copyright;
    }
  }

  function applyArtworkDetail() {
    const artworks = Array.isArray(cms.artworks) ? cms.artworks : [];
    if (!artworks.length) return;
    const h1 = document.querySelector('main h1');
    if (!h1) return;
    const pageTitle = h1.textContent.trim().toLowerCase();
    const archiveBtn = document.querySelector('[data-copy]');
    const pageArchiveId = archiveBtn ? archiveBtn.textContent.trim().toLowerCase() : '';

    const match = artworks.find(a =>
      (pageArchiveId && String(a.archiveId || '').trim().toLowerCase() === pageArchiveId) ||
      (pageTitle && String(a.title || '').trim().toLowerCase() === pageTitle)
    );
    if (!match) return;

    if (match.title) h1.textContent = match.title;
    if (match.image) {
      const img = document.querySelector('main figure img, .artwork-media img');
      if (img) img.src = match.image;
    }
    document.querySelectorAll('dl > div').forEach(row => {
      const dt = row.querySelector('dt');
      const dd = row.querySelector('dd');
      if (!dt || !dd) return;
      const key = dt.textContent.trim().toLowerCase();
      if (key === 'year' && match.year) dd.textContent = match.year;
      if (key === 'medium' && match.medium) dd.textContent = match.medium;
      if (key === 'dimensions' && match.dimensions) dd.textContent = match.dimensions;
      if (key === 'availability' && match.status) dd.textContent = match.status;
    });
    if (match.story) {
      const storyEl = document.querySelector('[data-cms="story"], .artwork-story');
      if (storyEl) storyEl.textContent = match.story;
    }
  }

  function run() {
    applyPages();
    applyContact();
    // Artwork details come exclusively from the main catalogue.
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run, { once: true });
  } else {
    run();
  }
})();
