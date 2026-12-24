// Deterministic artwork links for the static catalogue (no fuzzy matching).
(function () {
  'use strict';
  var D = window.SITE_DATA;
  if (!D) return;

  // Map: "catalogueCollection|imageBasename(lower)" -> { collection, id }
  // IDs are stable explicit IDs from site/data.js.
  var MAP = {
    'melakarta|melakarta-raagalu-1.png': { collection: 'melakarta', id: 'melakarta-16-charkravaakamu' },
    'spiritual|spiritual-1.png': { collection: 'spiritual', id: 'anjaneyulu-3x' },
    'soundhrya|soundhrya-lahari-1.jpg': { collection: 'soundarya-lahari', id: 'img-7017' },
    'abstract|abstract-3.jpg': { collection: 'abstract', id: 'dhytham' },
    'nature|nature-1.jpg': { collection: 'nature', id: 'img-7663' },
    'feminine|feminine-expressions-1.jpg': { collection: 'feminine', id: 'at-the-feet' },
    'ragas|ragas-1.jpg': { collection: 'ragas', id: 'gamakam' },
    'culture|culture-1.jpg': { collection: 'culture', id: 'folk-dance' },
    'dreams|dreams-illusion-1.jpg': { collection: 'dreams', id: 'at-large' },
    'architecture|architecture-1.jpg': { collection: 'architecture', id: 'img-7139' },
    'brilliant|brilliant-brushes-1.jpg': { collection: 'brilliant-brushes', id: 'img-7732' },
    'ganapathi|nathhya_hela.jpg': { collection: 'ganapathi', id: 'nathhya-hela' },
    'ganapathi|abhayam.jpg': { collection: 'ganapathi', id: 'abhayam' },
    'ganapathi|abhayam-2.jpg': { collection: 'ganapathi', id: 'varna-hela' },
    'ganapathi|abhya_ganapathi.jpg': { collection: 'ganapathi', id: 'abhya-ganapathi' },
    'ganapathi|abhya_varna_ganapathi.jpg': { collection: 'ganapathi', id: 'abhya-varna-ganapathi' },
    'ganapathi|analized_gold.jpg': { collection: 'ganapathi', id: 'analized-gold' },
    'ganapathi|bala_ganapathi.jpg': { collection: 'ganapathi', id: 'bala-ganapathi' },
    'ganapathi|bala_sareea.jpg': { collection: 'ganapathi', id: 'bala-sareea' },
    'ganapathi|dancing-force-1.jpg': { collection: 'ganapathi', id: 'natya-ganapati' },
    'ganapathi|divinity-in-greens.jpg': { collection: 'ganapathi', id: 'divinity-in-greens' },
    'ganapathi|dsc03865-copy.jpg': { collection: 'ganapathi', id: 'ganesha-dsc03865-copy' },
    'ganapathi|dundhi_ganapathi.jpg': { collection: 'ganapathi', id: 'dundhi-ganapathi' },
    'ganapathi|ganapathi_in_baboles.jpg': { collection: 'ganapathi', id: 'ganapathi-in-baboles' },
    'ganapathi|ganapathi_in_scarlet.jpg': { collection: 'ganapathi', id: 'ganapathi-in-scarlet' },
    'ganapathi|ganapathi_in_yellows.jpg': { collection: 'ganapathi', id: 'ganapathi-in-yellows' },
    'ganapathi|ganapathi-in-scarlet.jpg': { collection: 'ganapathi', id: 'ganapathi-in-scarlet-2' },
    'ganapathi|img_6890.jpg': { collection: 'ganapathi', id: 'img-6890' },
    'ganapathi|img_6895.jpg': { collection: 'ganapathi', id: 'ganesha-img-6895' },
    'ganapathi|img_6918.jpg': { collection: 'ganapathi', id: 'img-6918' },
    'ganapathi|img_6919.jpg': { collection: 'ganapathi', id: 'img-6919' },
    'ganapathi|img_6923.jpg': { collection: 'ganapathi', id: 'img-6923' },
    'ganapathi|img_6998.jpg': { collection: 'ganapathi', id: 'img-6998' },
    'ganapathi|img_7005.jpg': { collection: 'ganapathi', id: 'img-7005' },
    'ganapathi|img_7089.jpg': { collection: 'ganapathi', id: 'img-7089' },
    'ganapathi|img_7198.jpg': { collection: 'ganapathi', id: 'img-7198' },
    'ganapathi|img_7226.jpg': { collection: 'ganapathi', id: 'img-7226' },
    'ganapathi|img_7228.jpg': { collection: 'ganapathi', id: 'img-7228' },
    'ganapathi|img_7501.jpg': { collection: 'ganapathi', id: 'img-7501' },
    'ganapathi|img_7505.jpg': { collection: 'ganapathi', id: 'ganesha-img-7505' },
    'ganapathi|img_7541.jpg': { collection: 'ganapathi', id: 'img-7541' },
    'ganapathi|img_7546.jpg': { collection: 'ganapathi', id: 'ganesha-img-7546' },
    'ganapathi|img_7549.jpg': { collection: 'ganapathi', id: 'img-7549' },
    'ganapathi|img_7575.jpg': { collection: 'ganapathi', id: 'img-7575' },
    'ganapathi|img_7587.jpg': { collection: 'ganapathi', id: 'ganesha-img-7587' },
    'ganapathi|img_7590.jpg': { collection: 'ganapathi', id: 'img-7590' },
    'ganapathi|img_7668.jpg': { collection: 'ganapathi', id: 'img-7668' },
    'ganapathi|img_7685.jpg': { collection: 'ganapathi', id: 'img-7685' },
    'ganapathi|img_7740.jpg': { collection: 'ganapathi', id: 'img-7740' },
    'ganapathi|img_7747.jpg': { collection: 'ganapathi', id: 'img-7747' },
    'ganapathi|img_8759.jpg': { collection: 'ganapathi', id: 'img-8759' },
    'ganapathi|img_9620.jpg': { collection: 'ganapathi', id: 'img-9620' },
    'ganapathi|krishna_ganapathi.jpg': { collection: 'ganapathi', id: 'krishna-ganapathi' },
    'ganapathi|lakshmi_ganapathi.jpg': { collection: 'ganapathi', id: 'lakshmi-ganapathi' },
    'ganapathi|lakshmiganapathi.jpg': { collection: 'ganapathi', id: 'lakshmiganapathi' },
    'ganapathi|nathya_ganapathi.jpg': { collection: 'ganapathi', id: 'nruthya-ganapathi' },
    'ganapathi|sasya_ganapathi.jpg': { collection: 'ganapathi', id: 'sasya-ganapathi' },
    'ganapathi|sindhuram_lambotaram.jpg': { collection: 'ganapathi', id: 'sindhuram-lambotaram' },
    'ganapathi|tanu_nanu.jpg': { collection: 'ganapathi', id: 'tanu-nanu' },
    'ganapathi|the-doubt.jpg': { collection: 'ganapathi', id: 'the-doubt' },
    'ganapathi|the-mystic-force.jpg': { collection: 'ganapathi', id: 'the-mystic-force' },
    'ganapathi|uchishita_ganapathi.jpg': { collection: 'ganapathi', id: 'uchishita-ganapathi' },
    'ganapathi|varna_hela.jpg': { collection: 'ganapathi', id: 'varna-hela' },
    'ganapathi|vilasa_ganapathi.jpg': { collection: 'ganapathi', id: 'vilasa-ganapathi' },
    'ganapathi|yoga_ganapathi.jpg': { collection: 'ganapathi', id: 'yoga-ganapathi' },
    'places|places-1.jpg': { collection: 'places', id: 'eldorado' },
    'ism|ism-1.jpg': { collection: 'ism', id: 'the-ralisam' },
    'endaro|endaro-mahanubhavulu-1.jpg': { collection: 'endaro', id: 'geethanjali' },
    'colorsketch|color-sketch-1.jpg': { collection: 'color-sketch', id: 'at-the-shore' },
    'colors|colors-1.jpg': { collection: 'colors', id: 'blue-goddess' },
    'pencil|pencil-sketch-1.jpg': { collection: 'pencil-sketch', id: 'img-7179' }
  };

  function base(src) {
    if (!src) return '';
    try {
      var p = src.split('?')[0].split('#')[0];
      return decodeURIComponent(p.split('/').pop() || '').toLowerCase();
    } catch (e) { return ''; }
  }

  var cards = Array.prototype.slice.call(document.querySelectorAll('.art-card[data-collection]'));
  cards.forEach(function (card) {
    var href = card.getAttribute('href') || '';
    if (href && href.indexOf('work.html') === 0) return; // already explicit
    if (href && href !== 'artwork.html') return; // keep real detail pages (untitled/revolt)

    var col = (card.getAttribute('data-collection') || '').toLowerCase();
    var img = card.querySelector('img');
    var b = base(img ? img.getAttribute('src') : '');
    var key = col + '|' + b;
    var target = MAP[key];

    // Special-case: two different images titled "Varna Hela" in Ganapathi cards
    if (!target && col === 'ganapathi' && b === 'abhayam-2.jpg') target = { collection: 'ganapathi', id: 'varna-hela' };

    if (target) {
      // verify target exists
      var found = D.workById(target.collection, target.id);
      if (found && found.work) {
        card.setAttribute('href', D.workUrl(target.collection, found.work.id));
        card.setAttribute('data-work-id', found.work.id);
        card.setAttribute('data-collection-resolved', target.collection);
        return;
      }
    }

    // No confident match: do not guess. Link to collection filter instead of wrong work.
    var fallbackCol = ({soundhrya:'soundarya-lahari', brilliant:'brilliant-brushes', colorsketch:'color-sketch', pencil:'pencil-sketch'})[col] || col;
    card.setAttribute('href', 'artworks.html?collection=' + encodeURIComponent(fallbackCol));
    card.setAttribute('title', 'Open the ' + fallbackCol + ' collection');
  });
})();
