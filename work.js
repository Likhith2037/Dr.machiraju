/* Artwork detail page */
(function () {
  'use strict';
  var D = window.SITE_DATA;
  function qs(s, c) { return (c || document).querySelector(s); }
  function qsa(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }

  var params = new URLSearchParams(window.location.search);
  var collectionId = params.get('collection') || '';
  var workId = params.get('work') || '0';

  var layout = qs('#work-layout');
  var notFound = qs('#work-not-found');
  var notFoundMsg = qs('#work-not-found-msg');
  var notFoundBack = qs('#work-not-found-back');
  var img = qs('#work-image');
  var imgWrap = qs('#work-image-wrap');
  var fallback = qs('#work-image-fallback');
  var fallbackTitle = qs('#work-fallback-title');
  var titleEl = qs('#work-title');
  var collectionEl = qs('#work-collection');
  var breadcrumbCollection = qs('#breadcrumb-collection');
  var detailList = qs('#detail-list');
  var noteEl = qs('#work-note');
  var counterEl = qs('#work-counter');
  var openOriginal = qs('#work-open-original');
  var enquireEl = qs('#work-enquire');
  var backLink = qs('#back-to-collection');
  var prevBtn = qs('#work-prev');
  var nextBtn = qs('#work-next');
  var shareBtn = qs('#share-btn');
  var shareBtnLabel = qs('#share-btn-label');
  var shareUrlWrap = qs('#share-url-wrap');
  var shareUrlInput = qs('#share-url-input');
  var shareCopyIcon = qs('#share-copy-icon');
  var shareFeedback = qs('#share-feedback');
  var nativeShareBtn = qs('#native-share-btn');
  var shareBottom = qs('#work-share-bottom');

  var current = { col: null, work: null, works: [], index: -1, globalOrder: null };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function setShareFeedback(message) {
    if (shareFeedback) shareFeedback.textContent = message || '';
  }

  function showShareUrl(url) {
    if (shareUrlWrap) {
      shareUrlWrap.hidden = false;
      shareUrlWrap.style.display = 'flex';
    }
    if (shareUrlInput) shareUrlInput.value = url;
  }

  function getPublicArtworkUrl() {
    var url = new URL(window.location.href);
    url.hash = '';
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.toString();
  }

  function getShareUrlForAction() {
    var publicUrl = getPublicArtworkUrl();
    if (publicUrl) return { url: publicUrl, isPublic: true };
    return { url: window.location.href.split('#')[0], isPublic: false };
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'absolute';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try {
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (err) {
        document.body.removeChild(ta);
        reject(err);
      }
    });
  }

  function copyShareLink() {
    var share = getShareUrlForAction();
    copyText(share.url).then(function () {
      if (share.isPublic) {
        setShareFeedback('Link copied.');
        if (shareUrlWrap) { shareUrlWrap.hidden = true; shareUrlWrap.style.display = 'none'; }
      } else {
        showShareUrl(share.url);
        setShareFeedback('This is a local file link, so it will not work for other people. Use the hosted public artwork URL when available.');
        if (shareUrlInput) { shareUrlInput.focus(); shareUrlInput.select(); }
      }
    }).catch(function () {
      showShareUrl(share.url);
      setShareFeedback(share.isPublic ? 'Could not copy automatically. The link is ready to copy below.' : 'This is a local file link, so it will not work for other people. The link is shown below for manual copy.');
      if (shareUrlInput) { shareUrlInput.focus(); shareUrlInput.select(); }
    });
  }

  function nativeShare() {
    var share = getShareUrlForAction();
    if (!share.isPublic) {
      showShareUrl(share.url);
      setShareFeedback('Sharing needs a public hosted URL. This local file link is shown for manual copy.');
      if (shareUrlInput) { shareUrlInput.focus(); shareUrlInput.select(); }
      return;
    }
    if (navigator.share) {
      navigator.share({
        title: (current.work ? current.work.title : 'Artwork') + ' — Dr. Machiraju',
        text: current.work ? (current.work.title + ' by Dr. Machiraju Rama Chandra Rao') : 'Artwork by Dr. Machiraju Rama Chandra Rao',
        url: share.url
      }).catch(function () { /* user cancelled */ });
      return;
    }
    copyShareLink();
  }

  function findGlobalOrder(work) {
    try {
      var all = [];
      D.COLLECTIONS.forEach(function (c) {
        (D.getSoundaryaLegacyOrderWorks || D.getAllWorks || D.getWorks)(c.id).forEach(function (w) { /* imported-order-preservation */
          if (["art-82f85358-426b-4568-af9f-1da639945874","art-8deb5f6e-5960-4c80-add0-453c7a72b698"].indexOf(String(w.id)) === -1) all.push({ collectionId: c.id, id: w.id });
        });
      });
      for (var i = 0; i < all.length; i++) {
        if (all[i].collectionId === work.collectionId && String(all[i].id) === String(work.id)) return i + 1;
      }
    } catch (e) {}
    return null;
  }

  function buildDescription(col, work) {
    const catalogueStory = work.description !== undefined ? work.description : work.notes; if (catalogueStory) return String(catalogueStory); /* canonical-description-v1 */
    var parts = [];
    parts.push('From the ' + col.name + ' collection by Dr. Machiraju Rama Chandra Rao.');
    if (work.medium) parts.push('Medium: ' + work.medium + '.');
    if (work.dimensions || D.formatDims(work.size)) parts.push('Dimensions: ' + (work.dimensions || D.formatDims(work.size)) + '.');
    if (work.numberOnArtwork !== undefined && work.numberOnArtwork !== null && work.numberOnArtwork !== '') {
      parts.push('Artwork number on record: ' + work.numberOnArtwork + '.');
    }
    parts.push('For availability, pricing, or closer details, use the enquiry button on this page.');
    return parts.join(' ');
  }

  function showNotFound() {
    if (layout) { layout.hidden = true; layout.style.display = 'none'; }
    if (shareBottom) shareBottom.style.display = 'none';
    if (notFound) { notFound.hidden = false; notFound.style.display = ''; }
    document.title = 'Artwork not found — Dr. Machiraju';
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', 'The requested artwork could not be found.');
    var msg = 'The link may be incomplete, or the artwork ID may be incorrect.';
    if (collectionId && !D.collectionById(collectionId)) {
      msg = 'The collection "' + collectionId + '" was not found. Use the collections page to browse available artworks.';
    } else if (collectionId && workId) {
      msg = 'No artwork was found for collection "' + collectionId + '" and artwork ID "' + workId + '". Please check the link or browse the collection.';
    }
    if (notFoundMsg) notFoundMsg.textContent = msg;
    if (notFoundBack) {
      if (collectionId && D.collectionById(collectionId)) {
        notFoundBack.href = 'gallery.html?collection=' + encodeURIComponent(collectionId);
        notFoundBack.textContent = 'Back to collection';
      } else {
        notFoundBack.href = 'gallery.html';
        notFoundBack.textContent = 'Browse collections';
      }
    }
  }

    function render() {
    var col = D.collectionById(collectionId);
    var result = D.workById(collectionId, workId);
    var work = result.work;
    var works = (result.works || []).slice(); // copy array so we don't mutate original unexpectedly

    if (!col || !work) { showNotFound(); return; }

    // Sort ascending by printed Artwork ID (items without a number go to the end)
    if (window.MachirajuArtworkNumbers && typeof window.MachirajuArtworkNumbers.resolve === 'function') {
      works.sort(function (a, b) {
        var numA = window.MachirajuArtworkNumbers.resolve(a);
        var numB = window.MachirajuArtworkNumbers.resolve(b);
        var valA = (numA !== null && numA !== undefined) ? Number(numA) : Infinity;
        var valB = (numB !== null && numB !== undefined) ? Number(numB) : Infinity;
        return valA - valB;
      });
    }

    // Recalculate the current artwork's index in the newly sorted array
    var index = works.findIndex(function (w) {
      return String(w.id) === String(work.id);
    });
    if (index === -1) index = result.index;


    current.col = col;
    current.work = work;
    current.works = works;
    current.index = index;
    current.globalOrder = findGlobalOrder(work);

    if (layout) { layout.hidden = false; layout.style.display = ''; }
    if (notFound) { notFound.hidden = true; notFound.style.display = 'none'; }
    if (shareBottom) shareBottom.style.display = '';

    document.title = work.title + ' — ' + col.name + ' — Dr. Machiraju';
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', work.title + ' by Dr. Machiraju, from the ' + col.name + ' collection. View image, details, and enquiry options.');

    if (titleEl) titleEl.textContent = work.title;
    if (collectionEl) collectionEl.textContent = col.name;
    if (breadcrumbCollection) breadcrumbCollection.textContent = col.name;
    if (backLink) backLink.href = 'gallery.html?collection=' + encodeURIComponent(collectionId);
    if (counterEl) counterEl.textContent = (index + 1) + ' / ' + works.length;

    // image
    if (imgWrap) imgWrap.classList.remove('is-missing');
    if (img) {
      img.style.display = '';
      if (fallbackTitle) fallbackTitle.textContent = work.title;
      img.onerror = function () {
        if (img.dataset.fallbackTried !== '1' && work.thumb && img.src !== work.thumb) {
          img.dataset.fallbackTried = '1';
          img.src = work.thumb;
          return;
        }
        img.style.display = 'none';
        if (imgWrap) imgWrap.classList.add('is-missing');
      };
      img.dataset.fallbackTried = '0';
      img.alt = work.title + ' — ' + col.name + ' by Dr. Machiraju';
      img.src = work.full || work.thumb || '';
      // clicking the image opens the image in a fresh page/tab
      img.style.cursor = (work.full || work.thumb) ? 'zoom-in' : '';
      img.onclick = function () {
        var src = work.full || work.thumb;
        if (src) window.open(src, '_blank', 'noopener');
      };
    }
    if (openOriginal) {
      openOriginal.href = work.full || work.thumb || '#';
      openOriginal.target = '_blank';
      openOriginal.rel = 'noopener';
    }

    // details (viewer-relevant, no invented facts)
    var details = [];
    /* printed-artwork-id */
    var printedNumber = window.MachirajuArtworkNumbers.resolve(work);
    var displayArtworkId = printedNumber !== null
      ? '#' + String(printedNumber).padStart(3, '0')
      : (collectionId === 'melakarta' ? 'Not documented' : (current.globalOrder ? '#' + String(current.globalOrder).padStart(3, '0') : String(work.id)));
    details.push({ label: 'Artwork ID', value: work.catalogueId || (/^dm-\d{6}$/i.test(work.slug || '') ? work.slug.toUpperCase() : null) || work.displayArtworkId || (displayArtworkId) }); /* soundarya-display-id */
    details.push({ label: 'Title', value: work.title || 'Untitled' });
    details.push({ label: 'Collection', value: col.name });
    details.push({ label: 'Medium', value: work.medium || 'To be confirmed' });
    details.push({ label: 'Dimensions', value: work.dimensions || D.formatDims(work.size) || 'To be confirmed' });
    if (work.year) details.push({ label: 'Year', value: String(work.year) });
    if (work.catalogueId) details.push({ label: 'Archive ID', value: String(work.catalogueId) });
    if (work.numberOnArtwork !== undefined && work.numberOnArtwork !== null && work.numberOnArtwork !== '') {
      details.push({ label: 'Artwork number', value: String(work.numberOnArtwork) });
    }
    details.push({ label: 'Artist', value: 'Dr. Machiraju Rama Chandra Rao' });
    if (work.availability) details.push({ label: 'Availability', value: String(work.availability) });

    if (detailList) {
      detailList.innerHTML = details.map(function (d) {
        return '<div class="detail-row">' +
          '<dt class="detail-term">' + escapeHtml(d.label) + '</dt>' +
          '<dd class="detail-desc">' + escapeHtml(String(d.value)) + '</dd>' +
        '</div>';
      }).join('');
    }

    // short description after details
    if (noteEl) noteEl.textContent = buildDescription(col, work);

    // enquiry (prefill homepage/contact; no fake send)
    if (enquireEl) {
      var paramsEnq = new URLSearchParams();
      paramsEnq.set('collection', collectionId);
      paramsEnq.set('work', String(work.id));
      enquireEl.href = 'contact.html?' + paramsEnq.toString() + '#contact-form';
      enquireEl.textContent = 'Enquire about this work';
    }

    // share
    if (shareUrlInput) shareUrlInput.value = window.location.href;
    if (shareUrlWrap) { shareUrlWrap.hidden = true; shareUrlWrap.style.display = 'none'; }
    setShareFeedback('');
    if (shareBtnLabel) shareBtnLabel.textContent = 'Copy link';

    // prev/next
    var prev = works[(index - 1 + works.length) % works.length];
    var next = works[(index + 1) % works.length];
    if (prevBtn) prevBtn.onclick = function () { goTo(prev); };
    if (nextBtn) nextBtn.onclick = function () { goTo(next); };

    // preload neighbors
    [prev, next].forEach(function (w) {
      if (!w) return;
      var im = new Image();
      im.src = w.full || w.thumb || '';
    });
  }

  function goTo(targetWork) {
    var url = new URL(window.location.href);
    url.searchParams.set('collection', collectionId);
    url.searchParams.set('work', targetWork.id);
    window.location.href = url.toString();
  }

  // share handlers
  if (shareBtn) shareBtn.addEventListener('click', copyShareLink);
  if (shareCopyIcon) shareCopyIcon.addEventListener('click', copyShareLink);
  if (nativeShareBtn) nativeShareBtn.addEventListener('click', nativeShare);
  if (shareUrlInput) shareUrlInput.addEventListener('click', function () { shareUrlInput.select(); });

  // nav
  var navToggle = qs('#nav-toggle');
  var siteNav = qs('#site-nav');
  var header = qs('#site-header');
  function handleScroll() {
    if (!header) return;
    if (window.scrollY > 10) header.classList.add('is-scrolled');
    else header.classList.remove('is-scrolled');
  }
  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();
  if (navToggle && siteNav) {
    navToggle.addEventListener('click', function () {
      var isOpen = navToggle.classList.toggle('is-open');
      siteNav.classList.toggle('is-open', isOpen);
      navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
    qsa('.nav-link', siteNav).forEach(function (link) {
      link.addEventListener('click', function () {
        navToggle.classList.remove('is-open');
        siteNav.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // keyboard prev/next
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) return;
    if (e.key === 'ArrowLeft' && prevBtn) { e.preventDefault(); prevBtn.click(); }
    if (e.key === 'ArrowRight' && nextBtn) { e.preventDefault(); nextBtn.click(); }
  });

  render();
})();
