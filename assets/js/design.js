/* Design preview interactions only. No backend, no data submission. */
(function () {
  'use strict';

  var body = document.body;

  /* Active navigation item */
  var currentPage = body.getAttribute('data-page');
  if (currentPage) {
    document.querySelectorAll('.nav a[href$=".html"], .nav a[href="index.html"]').forEach(function (link) {
      var name = link.getAttribute('href').replace('.html', '');
      if (name === currentPage || (currentPage === 'home' && name === 'index')) {
        link.setAttribute('aria-current', 'page');
      }
    });
  }

  /* Mobile menu */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('primary-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* Scroll reveals */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && reveals.length) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(function (el) { observer.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* Lightbox */
  var lightbox = document.createElement('div');
  lightbox.className = 'lightbox';
  lightbox.setAttribute('role', 'dialog');
  lightbox.setAttribute('aria-modal', 'true');
  lightbox.setAttribute('aria-label', 'Artwork viewer');
  lightbox.innerHTML = '<button class="lightbox__close" type="button" aria-label="Close viewer">&times;</button>' +
    '<img alt=""><p class="lightbox__caption"></p>';
  document.body.appendChild(lightbox);
  var lbImage = lightbox.querySelector('img');
  var lbCaption = lightbox.querySelector('.lightbox__caption');
  var lastFocused = null;

  function closeLightbox() {
    lightbox.classList.remove('is-open');
    if (lastFocused) lastFocused.focus();
  }
  lightbox.querySelector('.lightbox__close').addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', function (event) { if (event.target === lightbox) closeLightbox(); });
  document.addEventListener('keydown', function (event) { if (event.key === 'Escape') closeLightbox(); });

  /* Only explicitly selected artworks open the full-size viewer */
  document.querySelectorAll('[data-zoom="selected"]').forEach(function (image) {
    image.addEventListener('click', function () {
      lastFocused = image;
      lbImage.src = image.getAttribute('src');
      lbImage.alt = image.getAttribute('alt') || '';
      lbCaption.textContent = image.getAttribute('data-caption') || image.getAttribute('alt') || '';
      lightbox.classList.add('is-open');
      lightbox.querySelector('.lightbox__close').focus();
    });
  });

  /* Silent detail films — only on explicitly selected artworks */
  document.querySelectorAll('[data-detail-film]').forEach(function (film) {
    var filmImage = film.querySelector('.film-stage__image');
    var playBtn = film.querySelector('[data-film-play]');
    var replayBtn = film.querySelector('[data-film-restart]');
    var filmStatus = film.querySelector('.film-stage__status');
    var filmState = 'ready';

    if (!filmImage || !playBtn || !replayBtn) return;

    function setFilmStatus(message) { if (filmStatus) filmStatus.textContent = message; }

    function playFilm() {
      film.classList.remove('is-paused', 'is-done');
      void filmImage.offsetWidth;
      film.classList.add('is-playing');
      filmState = 'playing';
      playBtn.textContent = 'Pause zoom';
      replayBtn.disabled = false;
      setFilmStatus('Playing · slow detail push-in');
    }
    function pauseFilm() {
      film.classList.add('is-paused');
      filmState = 'paused';
      playBtn.textContent = 'Resume zoom';
      setFilmStatus('Paused');
    }
    function resumeFilm() {
      film.classList.remove('is-paused');
      filmState = 'playing';
      playBtn.textContent = 'Pause zoom';
      setFilmStatus('Playing · slow detail push-in');
    }

    playBtn.addEventListener('click', function () {
      if (filmState === 'ready' || filmState === 'done') playFilm();
      else if (filmState === 'playing') pauseFilm();
      else resumeFilm();
    });
    replayBtn.addEventListener('click', playFilm);
    filmImage.addEventListener('animationend', function () {
      film.classList.remove('is-playing', 'is-paused');
      film.classList.add('is-done');
      filmState = 'done';
      playBtn.textContent = 'Play again';
      setFilmStatus('Complete · full detail shown');
    });
  });

  /* Collection filter chips */
  var chips = document.querySelectorAll('.chip[data-filter]');
  var collectionCards = document.querySelectorAll('.collection-card[data-collection]');
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      chips.forEach(function (c) { c.classList.remove('is-active'); c.setAttribute('aria-pressed', 'false'); });
      chip.classList.add('is-active');
      chip.setAttribute('aria-pressed', 'true');
      var filter = chip.getAttribute('data-filter');
      collectionCards.forEach(function (card) {
        card.hidden = filter !== 'all' && card.getAttribute('data-collection') !== filter;
      });
    });
  });

  /* Artwork catalogue filters */
  var artCards = Array.prototype.slice.call(document.querySelectorAll('.art-card'));
  var search = document.getElementById('archive-search');
  var collectionSelect = document.getElementById('archive-collection');
  var statusSelect = document.getElementById('archive-status');
  var count = document.getElementById('archive-count');
  var empty = document.getElementById('archive-empty');

  function filterArtworks() {
    var query = (search ? search.value : '').trim().toLowerCase();
    var collection = collectionSelect ? collectionSelect.value : 'all';
    var status = statusSelect ? statusSelect.value : 'all';
    var shown = 0;
    artCards.forEach(function (card) {
      var haystack = (card.getAttribute('data-search') || '').toLowerCase();
      var matchCollection = collection === 'all' || card.getAttribute('data-collection') === collection;
      var matchStatus = status === 'all' || card.getAttribute('data-status') === status;
      var matchQuery = !query || haystack.indexOf(query) !== -1;
      var visible = matchCollection && matchStatus && matchQuery;
      card.hidden = !visible;
      if (visible) shown++;
    });
    if (count) count.textContent = shown + ' of ' + artCards.length + ' works shown';
    if (empty) empty.hidden = shown !== 0;
  }
  if (artCards.length) {
    if (search) search.addEventListener('input', filterArtworks);
    if (collectionSelect) collectionSelect.addEventListener('change', filterArtworks);
    if (statusSelect) statusSelect.addEventListener('change', filterArtworks);
    filterArtworks();
  }

  /* Enquiry workflow (honest mailto; no fake send) */
  var form = document.getElementById('enquiry-form');
  if (form) {
    var params = new URLSearchParams(window.location.search);
    var artwork = params.get('artwork');
    var artworkRef = params.get('ref');
    var collection = params.get('collection') || '';
    var workId = params.get('work') || '';
    var subject = document.getElementById('enquiry-subject');
    var message = document.getElementById('enquiry-message');
    var context = document.getElementById('enquiry-context');
    var note = document.getElementById('form-message');
    var D = window.SITE_DATA;
    var resolvedTitle = artwork || '';
    var resolvedRef = artworkRef || '';

    if (!resolvedTitle && D && collection && workId) {
      try {
        var result = D.workById(collection, workId);
        if (result && result.work) {
          resolvedTitle = result.work.title || '';
          if (result.work.catalogueId) resolvedRef = result.work.catalogueId;
          else if (result.work.numberOnArtwork !== undefined && result.work.numberOnArtwork !== null && result.work.numberOnArtwork !== '') resolvedRef = 'Artwork no. ' + result.work.numberOnArtwork;
          else if (result.work.id) resolvedRef = 'ID ' + result.work.id;
        }
      } catch (e) {}
    }

    if (resolvedTitle) {
      if (subject && !subject.value) subject.value = 'Enquiry: ' + resolvedTitle + (resolvedRef ? ' (' + resolvedRef + ')' : '');
      if (message && !message.value) {
        message.value = 'Hello Dr. Machiraju,\n\nI would like to enquire about "' + resolvedTitle + '"' +
          (resolvedRef ? ' (reference: ' + resolvedRef + ')' : '') +
          (collection ? '\nCollection: ' + collection : '') +
          (workId ? '\nArtwork ID: ' + workId : '') +
          '\n\nPlease share availability, pricing, and any other details.\n\nThank you.';
      }
      if (context) context.textContent = 'Enquiring about: ' + resolvedTitle + (resolvedRef ? ' · ' + resolvedRef : '');
    } else if (context) {
      context.textContent = 'General enquiry';
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var name = (document.getElementById('enquiry-name') || {}).value || '';
      var email = (document.getElementById('enquiry-email') || {}).value || '';
      var subj = (subject || {}).value || (resolvedTitle ? ('Enquiry: ' + resolvedTitle) : 'Website enquiry');
      var msg = (message || {}).value || '';
      name = name.trim(); email = email.trim(); subj = subj.trim(); msg = msg.trim();
      if (!name || !email || !msg) {
        if (note) { note.hidden = false; note.textContent = 'Please fill in your name, email, and message so the enquiry can be prepared.'; }
        return;
      }
      var body = msg + '\n\nName: ' + name + '\nEmail: ' + email;
      if (resolvedTitle) body += '\nArtwork: ' + resolvedTitle;
      if (resolvedRef) body += '\nReference: ' + resolvedRef;
      if (collection) body += '\nCollection: ' + collection;
      if (workId) body += '\nArtwork ID: ' + workId;
      var mailto = 'mailto:hello@drmachiraju.com?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
      if (note) { note.hidden = false; note.textContent = 'Your email app should open with this enquiry addressed to hello@drmachiraju.com. The message is not sent until you press send in your email app.'; }
      window.location.href = mailto;
    });
  }


  var copyEmailBtn = document.getElementById('copy-email-btn');
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener('click', function () {
      var email = 'hello@drmachiraju.com';
      var old = copyEmailBtn.textContent;
      function done(msg){ copyEmailBtn.textContent = msg; setTimeout(function(){ copyEmailBtn.textContent = old; }, 1600); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(function(){ done('Email copied'); }).catch(function(){ window.prompt('Copy studio email:', email); });
      } else {
        window.prompt('Copy studio email:', email);
      }
    });
  }
  /* Copy reference buttons */
  document.querySelectorAll('[data-copy]').forEach(function (button) {
    button.addEventListener('click', function () {
      var value = button.getAttribute('data-copy');
      if (value === 'link') value = window.location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(function () {
          var old = button.textContent;
          button.textContent = 'Copied';
          setTimeout(function () { button.textContent = old; }, 1600);
        });
      }
    });
  });

  /* Catalogue filters (Artworks page) */
  var searchInput = document.getElementById('artwork-search');
  var cards = Array.prototype.slice.call(document.querySelectorAll('.art-card[data-collection]'));
  var count = document.getElementById('results-count');
  var noResults = document.getElementById('no-results');
  var activeCollection = 'all';
  var activeStatus = 'all';
  var resultsStatus = document.getElementById('results-status');
  // preselect collection from URL
  try {
    var params = new URLSearchParams(window.location.search);
    var col = params.get('collection');
    if (col) {
      var has = buttons.some(function(btn){ return btn.dataset.filter === col; });
      if (has) { activeCollection = col; }
    }
  } catch (e) {}

  function applyFilters() {
    if (!cards.length) return;
    var q = searchInput ? searchInput.value.toLowerCase().trim() : '';
    var visible = 0;
    cards.forEach(function (card) {
      var hay = (card.getAttribute('data-search') || '').toLowerCase();
      var collection = card.getAttribute('data-collection');
      var status = card.getAttribute('data-status');
      var match = (!q || hay.indexOf(q) !== -1) && (activeCollection === 'all' || collection === activeCollection) && (activeStatus === 'all' || status === activeStatus);
      card.hidden = !match;
      card.style.display = match ? '' : 'none';
      card.setAttribute('aria-hidden', match ? 'false' : 'true');
      if (match) visible += 1;
    });
    var label = 'Showing ' + visible + (visible === 1 ? ' artwork' : ' artworks') + '.';
    if (count) { count.textContent = visible + (visible === 1 ? ' artwork' : ' artworks'); count.setAttribute('role','status'); count.setAttribute('aria-live','polite'); }
    if (resultsStatus) { resultsStatus.textContent = label; }
    if (noResults) { noResults.hidden = visible !== 0; noResults.style.display = visible === 0 ? '' : 'none'; }
  }
  function syncPressed(group, active) {
    document.querySelectorAll('[data-filter-group="' + group + '"]').forEach(function (b) { var on = b.getAttribute('data-filter') === active; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  if (searchInput) searchInput.addEventListener('input', applyFilters);
  document.querySelectorAll('[data-filter-group="collection"]').forEach(function (btn) { btn.addEventListener('click', function () { activeCollection = btn.getAttribute('data-filter') || 'all'; syncPressed('collection', activeCollection); applyFilters(); }); });
  document.querySelectorAll('[data-filter-group="status"]').forEach(function (btn) { btn.addEventListener('click', function () { activeStatus = btn.getAttribute('data-filter') || 'all'; syncPressed('status', activeStatus); applyFilters(); }); });
  try { var params = new URLSearchParams(window.location.search); var pre = params.get('collection'); if (pre) { var mb = document.querySelector('[data-filter-group="collection"][data-filter="' + pre + '"]'); if (mb) { activeCollection = pre; syncPressed('collection', activeCollection); } } } catch(e) {}
  applyFilters();

})();
