/* Shared data + utilities for Dr. Machiraju site */
(function (window) {
  'use strict';

  /* ---------- Utilities ---------- */
  function qs(sel, ctx) { return (ctx || document).querySelector(sel); }
  function qsa(sel, ctx) { return Array.from((ctx || document).querySelectorAll(sel)); }

  function getFilename(url) {
    try {
      var path = new URL(url).pathname;
      return decodeURIComponent(path.split('/').pop() || '');
    } catch (e) {
      var clean = url.split('?')[0];
      return decodeURIComponent(clean.split('/').pop() || '');
    }
  }

  function titleFromFilename(filename) {
    var name = filename.replace(/\.[^.]+$/, '');
    // remove common trailing copy markers
    name = name.replace(/-copy$/i, '');
    // replace underscores and multiple dashes with spaces
    name = name.replace(/[_]+/g, ' ').replace(/-+/g, ' ').replace(/\s+/g, ' ').trim();
    // If it's an IMG number, make it nicer
    var imgMatch = name.match(/^IMG\s*(\d+)$/i);
    if (imgMatch) return 'Untitled (IMG ' + imgMatch[1] + ')';
    var dscMatch = name.match(/^DSC\s*(\d+)(?: copy)?$/i);
    if (dscMatch) return 'Untitled (DSC ' + dscMatch[1] + ')';
    // handle names like "THE_BREAK" that became "THE BREAK"
    // keep as-is but normalize spacing/case a bit
    return name;
  }

  function parseSizeFromUrl(url) {
    // look for w= and h= or fit=WxH
    var w = null, h = null;
    try {
      var u = new URL(url);
      if (u.searchParams.get('w') && u.searchParams.get('h')) {
        w = parseInt(u.searchParams.get('w'), 10);
        h = parseInt(u.searchParams.get('h'), 10);
      } else if (u.searchParams.get('fit')) {
        var fit = u.searchParams.get('fit').split(',');
        if (fit.length === 2) { w = parseInt(fit[0], 10); h = parseInt(fit[1], 10); }
      }
    } catch (e) { /* ignore */ }
    if (!w || !h || isNaN(w) || isNaN(h)) return null;
    return { w: w, h: h };
  }

  function orientationFromSize(size) {
    if (!size) return 'Unknown';
    var ratio = size.w / size.h;
    if (Math.abs(ratio - 1) < 0.08) return 'Square';
    return ratio > 1 ? 'Landscape' : 'Portrait';
  }

  function aspectLabel(size) {
    if (!size) return null;
    var w = size.w;
    var h = size.h;
    var ratio = w / h;
    // common ratios
    var ratios = [
      { name: '1:1', v: 1 },
      { name: '4:5', v: 4/5 },
      { name: '3:4', v: 3/4 },
      { name: '2:3', v: 2/3 },
      { name: '5:4', v: 5/4 },
      { name: '4:3', v: 4/3 },
      { name: '3:2', v: 3/2 },
      { name: '16:9', v: 16/9 }
    ];
    var best = ratios[0];
    var bestDiff = Math.abs(ratio - ratios[0].v);
    for (var i = 1; i < ratios.length; i++) {
      var diff = Math.abs(ratio - ratios[i].v);
      if (diff < bestDiff) { bestDiff = diff; best = ratios[i]; }
    }
    if (bestDiff < 0.06) return best.name;
    // fallback to simplified ratio
    function gcd(a,b){ return b ? gcd(b, a%b) : a; }
    var g = gcd(w, h);
    var sw = Math.round(w / g);
    var sh = Math.round(h / g);
    // simplify large numbers
    if (sw > 30 || sh > 30) return ratio.toFixed(2) + ':1';
    return sw + ':' + sh;
  }

  function formatDims(size) {
    if (!size) return null;
    return size.w + ' × ' + size.h + ' px';
  }

  function escapeHtml(value) {
    if (value === undefined || value === null) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseMetaFromTitle(rawTitle) {
    // Some titles contain "Name; Medium: ...; Size: ...; Year: ...; Avilable..."
    // Also handle "Name: description, 3-2ft ,not framed, abstract, 2011"
    var meta = { title: rawTitle || '', medium: null, size: null, year: null, availability: null, notes: null };
    if (!rawTitle) return meta;

    var parts = rawTitle.split(';').map(function (s) { return s.trim(); }).filter(Boolean);
    if (parts.length > 1) {
      meta.title = parts[0];
      for (var i = 1; i < parts.length; i++) {
        var p = parts[i];
        var lower = p.toLowerCase();
        if (lower.indexOf('medium:') === 0) meta.medium = p.replace(/^medium:\s*/i, '').trim();
        else if (lower.indexOf('size:') === 0) meta.size = p.replace(/^size:\s*/i, '').trim();
        else if (lower.indexOf('year:') === 0) meta.year = p.replace(/^year:\s*/i, '').trim();
        else if (lower.indexOf('avilable') === 0 || lower.indexOf('available') === 0) meta.availability = p.trim();
        else if (lower.indexOf('note:') === 0) meta.notes = p.replace(/^note:\s*/i, '').trim();
        else {
          // unknown extra, append to notes
          meta.notes = meta.notes ? (meta.notes + ' ' + p) : p;
        }
      }
      return meta;
    }

    // pattern: "Name: details, 2011" (like THE_SHIP_WRECK)
    var colonIdx = rawTitle.indexOf(':');
    if (colonIdx > 0 && colonIdx < 40) {
      var maybeName = rawTitle.slice(0, colonIdx).trim();
      var rest = rawTitle.slice(colonIdx + 1).trim();
      // Heuristic: if rest contains medium/size/year-like info
      if (/oil|canvas|framed|abstract|cm|ft|inch|\b19\d{2}\b|\b20\d{2}\b/i.test(rest)) {
        meta.title = maybeName;
        // try to extract year
        //var yearMatch = rest.match(/\b(19\d{2}|20\d{2})\b/);
        //if (yearMatch) meta.year = yearMatch[1];
        // medium guess
        var medMatch = rest.match(/(oil on canvas|oil on art paper|pastels on art paper|oil on board|watercolor|acrylic[^,]*)/i);
        if (medMatch) meta.medium = medMatch[1].trim();
        // size guess
        var sizeMatch = rest.match(/(\d+\s*[-x×*]\s*\d+\s*(?:ft|cm|in|inch|inches)?)/i);
        if (sizeMatch) meta.size = sizeMatch[1].replace(/-/g, '×').trim();
        // availability
        if (/not framed/i.test(rest)) meta.availability = 'Unframed';
        else if (/framed/i.test(rest)) meta.availability = 'Framed';
        // keep the rest as notes (cleaned)
        meta.notes = rest;
        return meta;
      }
    }

    return meta;
  }

  function normalizeWork(raw, collectionName) {
    var full = raw.full || raw.thumb || raw.src;
    var thumb = raw.thumb || raw.full || raw.src;
    var filename = getFilename(full);
    var parsed = parseMetaFromTitle(raw.title || '');
    var title = parsed.title && parsed.title !== filename ? parsed.title : titleFromFilename(filename);
    // if raw.title was just a filename-like IMG_..., titleFromFilename handles it
    if (raw.title && !raw.title.match(/^IMG_|^DSC_/i) && raw.title.indexOf(';') === -1 && raw.title.indexOf(':') === -1) {
      title = raw.title.trim();
    }
    // If parsed extracted a real title from metadata string, use it
    if (raw.title && raw.title.indexOf(';') > -1) {
      title = parsed.title;
    }
    if (raw.title && raw.title.indexOf(':') > -1 && parsed.notes) {
      title = parsed.title || title;
    }

    var size = (raw.size || null) || parseSizeFromUrl(thumb) || parseSizeFromUrl(full);

    return {
      title: title,
      full: full,
      thumb: thumb,
      collection: collectionName,
      filename: filename,
      size: size,
      orientation: orientationFromSize(size),
      aspect: aspectLabel(size),
      medium: raw.medium || parsed.medium || null,
      dimensions: raw.dimensions || parsed.size || null,
      year: raw.year || parsed.year || null,
      availability: raw.availability || parsed.availability || null,
      notes: raw.notes || parsed.notes || null,
      recognition: raw.recognition || null,
      explicitId: raw.explicitId || null,
      catalogueId: raw.catalogueId || null,
      displayArtworkId: raw.displayArtworkId || null,
      recordStatus: raw.recordStatus || null,
      numberOnArtwork: window.MachirajuArtworkNumbers.resolve({ /* shared-printed-artwork-number */
        collection: collectionName, filename: filename, full: full,
        numberOnArtwork: raw.numberOnArtwork
      })
    };
  }

  /* ---------- Data ---------- */
  var COLLECTIONS = [
    {
      id: 'melakarta',
      name: 'Melakarta Raagalu',
      category: 'music',
      description: 'A visual interpretation of the 72 Melakarta ragas — where each painting gives a melodic framework its own colour, mood, and form.',
      cover: 'assets/img/melakarta/Viswambhari.png'
    },
    {
      id: 'spiritual',
      name: 'Spiritual',
      category: 'spiritual',
      description: 'Devotional works that contemplate the sacred — faith, surrender, and the quiet radiance of inner life.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7775.jpg?fit=690%2C491&ssl=1'
    },
    {
      id: 'ganapathi',
      name: 'Ganapathi Paintings',
      category: 'spiritual',
      description: 'Many forms of Lord Ganesha, rendered with affection and symbolism — from playful to profound.',
      cover: 'assets/img/ganapathi/other/Nathhya_Hela.jpg'
    },
    {
      id: 'soundarya-lahari',
      name: 'Soundarya Lahari',
      category: 'spiritual',
      description: 'Inspired by the sacred hymn, these works explore divine beauty, grace, and the cosmic feminine.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_8295.jpg?fit=690%2C543&ssl=1'
    },
    {
      id: 'abstract',
      name: 'Abstract',
      category: 'abstract',
      description: 'Pure emotion and movement in colour and form — where feeling takes precedence over figure.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7776.jpg?fit=690%2C517&ssl=1'
    },
    {
      id: 'colors',
      name: 'Colors',
      category: 'abstract',
      description: 'Studies in hue and intensity — paintings that let colour itself become the subject.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7770.jpg?fit=690%2C543&ssl=1'
    },
    {
      id: 'culture',
      name: 'Culture',
      category: 'figurative',
      description: 'Scenes rooted in tradition and everyday ritual — a painterly record of lived culture.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7785.jpg?fit=690%2C484&ssl=1'
    },
    {
      id: 'nature',
      name: 'Nature',
      category: 'nature',
      description: 'Landscapes, waters, and natural moods — the world observed with tenderness and wonder.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7815.jpg?fit=690%2C557&ssl=1'
    },
    {
      id: 'feminine',
      name: 'Feminine Expressions',
      category: 'figurative',
      description: 'Portraits of grace, strength, and interior life — the feminine spirit in many forms.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7819.jpg?fit=690%2C523&ssl=1'
    },
    {
      id: 'ragas',
      name: 'Ragas',
      category: 'music',
      description: 'Visual meditations on musical ragas — where melody becomes gesture, and rhythm becomes colour.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7996.jpg?fit=690%2C841&ssl=1'
    },
    {
      id: 'pencil-sketch',
      name: 'Pencil Sketch',
      category: 'figurative',
      description: 'Intimate line drawings that reveal the artist\'s hand — immediate, honest, and unadorned.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7653.jpg?fit=690%2C439&ssl=1'
    },
    {
      id: 'places',
      name: 'Places',
      category: 'nature',
      description: 'Painted journeys through places remembered and imagined — architecture, streets, and horizons.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/ELDORADO.jpg?fit=690%2C658&ssl=1'
    },
    {
      id: 'ism',
      name: 'Ism',
      category: 'abstract',
      description: 'Explorations of style and philosophy — where "-isms" become a personal visual language.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_RALISAM.jpg?fit=690%2C479&ssl=1'
    },
    {
      id: 'endaro',
      name: 'Endaro Mahanubhavulu',
      category: 'spiritual',
      description: 'A tribute to the greats — paintings honouring revered composers, saints, and masters.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7846.jpg?fit=690%2C977&ssl=1'
    },
    {
      id: 'dreams',
      name: 'Dreams & Illusion',
      category: 'abstract',
      description: 'Surreal, dreamlike compositions that blur the boundary between the real and the imagined.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7799.jpg?fit=690%2C527&ssl=1'
    },
    {
      id: 'brilliant-brushes',
      name: 'Brilliant Brushes',
      category: 'figurative',
      description: 'Confident, expressive brushwork across subjects — a showcase of craft and spontaneity.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7732.jpg?w=690&ssl=1'
    },
    {
      id: 'architecture',
      name: 'Architecture',
      category: 'nature',
      description: 'Structures and spaces rendered with character — the poetry of built form.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7431.jpg?fit=690%2C379&ssl=1'
    },
    {
      id: 'color-sketch',
      name: 'Color Sketch',
      category: 'figurative',
      description: 'Quick, vivid studies in colour — capturing moments with immediacy and warmth.',
      cover: 'https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7494.jpg?fit=690%2C460&ssl=1'
    }
  ];

  var WORKS = {
  "melakarta": [
    {
      "title": "Yaagapriya",
      "full": "assets/img/melakarta/Yaagapriya.png",
      "thumb": "assets/img/melakarta/Yaagapriya.png",
      "explicitId": "melakarta-yaagapriya",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in",
      "year": "2024"
    },
    {
      "title": "Viswambhari",
      "full": "assets/img/melakarta/Viswambhari.png",
      "thumb": "assets/img/melakarta/Viswambhari.png",
      "explicitId": "melakarta-54-viswambhari",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in",
      "numberOnArtwork": "54"
    },
    {
      "title": "Varunapriya",
      "full": "assets/img/melakarta/Varunapriya.png",
      "thumb": "assets/img/melakarta/Varunapriya.png",
      "explicitId": "melakarta-varunapriya",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Vanaspathi",
      "full": "assets/img/melakarta/Vanaspathi.png",
      "thumb": "assets/img/melakarta/Vanaspathi.png",
      "explicitId": "melakarta-vanaspathi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Vakulaabharanamu",
      "full": "assets/img/melakarta/Vakulaabharanamu.png",
      "thumb": "assets/img/melakarta/Vakulaabharanamu.png",
      "explicitId": "melakarta-vakulaabharanamu",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Vaagadheeswari",
      "full": "assets/img/melakarta/Vaagadheeswari.png",
      "thumb": "assets/img/melakarta/Vaagadheeswari.png",
      "explicitId": "melakarta-vaagadheeswari",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Vaachaspathi",
      "full": "assets/img/melakarta/Vaachaspathi.png",
      "thumb": "assets/img/melakarta/Vaachaspathi.png",
      "explicitId": "melakarta-vaachaspathi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Taanaroopi",
      "full": "assets/img/melakarta/Taanaroopi.png",
      "thumb": "assets/img/melakarta/Taanaroopi.png",
      "explicitId": "melakarta-taanaroopi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Suryakaatam",
      "full": "assets/img/melakarta/Suryakaatam.png",
      "thumb": "assets/img/melakarta/Suryakaatam.png",
      "explicitId": "melakarta-suryakaatam",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Sucharitra",
      "full": "assets/img/melakarta/Sucharitra.png",
      "thumb": "assets/img/melakarta/Sucharitra.png",
      "explicitId": "melakarta-sucharitra",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Subha Pantuvarali",
      "full": "assets/img/melakarta/Subha-Pantuvaraali.png",
      "thumb": "assets/img/melakarta/Subha-Pantuvaraali.png",
      "explicitId": "melakarta-subha-pantuvarali",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Soolini",
      "full": "assets/img/melakarta/Soolini.png",
      "thumb": "assets/img/melakarta/Soolini.png",
      "explicitId": "melakarta-soolini",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Simhendramadhyamam",
      "full": "assets/img/melakarta/Simhendramadham.png",
      "thumb": "assets/img/melakarta/Simhendramadham.png",
      "explicitId": "melakarta-simhendramadhyamam",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Shanmukhapriya",
      "full": "assets/img/melakarta/Shanmukhapriya.png",
      "thumb": "assets/img/melakarta/Shanmukhapriya.png",
      "explicitId": "melakarta-shanmukhapriya",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Sarasangi",
      "full": "assets/img/melakarta/Sarasaangi.png",
      "thumb": "assets/img/melakarta/Sarasaangi.png",
      "explicitId": "melakarta-sarasangi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Mechakalyani",
      "full": "assets/img/melakarta/Mechakalyani.png",
      "thumb": "assets/img/melakarta/Mechakalyani.png",
      "explicitId": "melakarta-mechakalyani",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Kharaharapriya",
      "full": "assets/img/melakarta/Kharaharapriya.png",
      "thumb": "assets/img/melakarta/Kharaharapriya.png",
      "explicitId": "melakarta-kharaharapriya",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Keeravani",
      "full": "assets/img/melakarta/Keeravaaani.png",
      "thumb": "assets/img/melakarta/Keeravaaani.png",
      "explicitId": "melakarta-keeravani",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Hanumatodi",
      "full": "assets/img/melakarta/Hanumatodi.png",
      "thumb": "assets/img/melakarta/Hanumatodi.png",
      "explicitId": "melakarta-hanumatodi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Dheerasankarabharanam",
      "full": "assets/img/melakarta/Dheerasankaraabharanam.png",
      "thumb": "assets/img/melakarta/Dheerasankaraabharanam.png",
      "explicitId": "melakarta-dheerasankarabharanam",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Charukeshi",
      "full": "assets/img/melakarta/Charukeshi.png",
      "thumb": "assets/img/melakarta/Charukeshi.png",
      "explicitId": "melakarta-charukeshi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Kanakangi",
      "full": "assets/img/melakarta/Kanakaangi.png",
      "thumb": "assets/img/melakarta/Kanakaangi.png",
      "explicitId": "melakarta-kanakangi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Chitrambari",
      "full": "assets/img/melakarta/Chitrambari.png",
      "thumb": "assets/img/melakarta/Chitrambari.png",
      "explicitId": "melakarta-chitrambari",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Dhenuka",
      "full": "assets/img/melakarta/Dhenuka.png",
      "thumb": "assets/img/melakarta/Dhenuka.png",
      "explicitId": "melakarta-dhenuka",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Charkravaakamu",
      "full": "assets/img/melakarta/Charkravaakamu.png",
      "thumb": "assets/img/melakarta/Charkravaakamu.png",
      "explicitId": "melakarta-16-charkravaakamu",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in",
      "availability": "To be confirmed by the studio",
      "notes": "Archive DM-000001 · Artwork No. 16 / 72 · source image 866 × 748 px",
      "numberOnArtwork": "16"
    },
    {
      "title": "Dharmavati",
      "full": "assets/img/melakarta/Dharmavati.png",
      "thumb": "assets/img/melakarta/Dharmavati.png",
      "explicitId": "melakarta-dharmavati",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Dhatuvrdhani",
      "full": "assets/img/melakarta/Dhatuvrdhani.png",
      "thumb": "assets/img/melakarta/Dhatuvrdhani.png",
      "explicitId": "melakarta-dhatuvrdhani",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Dhavalaambari",
      "full": "assets/img/melakarta/Dhavalaambari.png",
      "thumb": "assets/img/melakarta/Dhavalaambari.png",
      "explicitId": "melakarta-dhavalaambari",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Dhramavathi",
      "full": "assets/img/melakarta/Dhramavathi.png",
      "thumb": "assets/img/melakarta/Dhramavathi.png",
      "explicitId": "melakarta-dhramavathi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Gaanamoorthy",
      "full": "assets/img/melakarta/Gaanamoorthy.png",
      "thumb": "assets/img/melakarta/Gaanamoorthy.png",
      "explicitId": "melakarta-gaanamoorthy",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Gagana-Priya",
      "full": "assets/img/melakarta/Gagana-Priya.png",
      "thumb": "assets/img/melakarta/Gagana-Priya.png",
      "explicitId": "melakarta-gagana-priya",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Gamanasrama",
      "full": "assets/img/melakarta/Gamanasrama.png",
      "thumb": "assets/img/melakarta/Gamanasrama.png",
      "explicitId": "melakarta-gamanasrama",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Gangeyabhushini",
      "full": "assets/img/melakarta/Gangeyabhushini.png",
      "thumb": "assets/img/melakarta/Gangeyabhushini.png",
      "explicitId": "melakarta-gangeyabhushini",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Gavaambodhi",
      "full": "assets/img/melakarta/Gavaambodhi.png",
      "thumb": "assets/img/melakarta/Gavaambodhi.png",
      "explicitId": "melakarta-gavaambodhi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Harilaambhoji",
      "full": "assets/img/melakarta/Harilaambhoji.png",
      "thumb": "assets/img/melakarta/Harilaambhoji.png",
      "explicitId": "melakarta-harilaambhoji",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Hatakambari",
      "full": "assets/img/melakarta/Hatakambari.png",
      "thumb": "assets/img/melakarta/Hatakambari.png",
      "explicitId": "melakarta-hatakambari",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Hemavathi",
      "full": "assets/img/melakarta/Hemavathi.png",
      "thumb": "assets/img/melakarta/Hemavathi.png",
      "explicitId": "melakarta-hemavathi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Hhankaaradwhni",
      "full": "assets/img/melakarta/Hhankaaradwhni.png",
      "thumb": "assets/img/melakarta/Hhankaaradwhni.png",
      "explicitId": "melakarta-hhankaaradwhni",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Img-1",
      "full": "assets/img/melakarta/Img-1.png",
      "thumb": "assets/img/melakarta/Img-1.png",
      "explicitId": "melakarta-img-1",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Img-2",
      "full": "assets/img/melakarta/Img-2.png",
      "thumb": "assets/img/melakarta/Img-2.png",
      "explicitId": "melakarta-img-2",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Jalaarnavamu",
      "full": "assets/img/melakarta/Jalaarnavamu.png",
      "thumb": "assets/img/melakarta/Jalaarnavamu.png",
      "explicitId": "melakarta-jalaarnavamu",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Jeevantini",
      "full": "assets/img/melakarta/Jeevantini.png",
      "thumb": "assets/img/melakarta/Jeevantini.png",
      "explicitId": "melakarta-jeevantini",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Jhoolaraasi",
      "full": "assets/img/melakarta/Jhoolaraasi.png",
      "thumb": "assets/img/melakarta/Jhoolaraasi.png",
      "explicitId": "melakarta-jhoolaraasi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Jyotiswaroopini",
      "full": "assets/img/melakarta/Jyotiswaroopini.png",
      "thumb": "assets/img/melakarta/Jyotiswaroopini.png",
      "explicitId": "melakarta-jyotiswaroopini",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Kaamavardhini",
      "full": "assets/img/melakarta/Kaamavardhini.png",
      "thumb": "assets/img/melakarta/Kaamavardhini.png",
      "explicitId": "melakarta-kaamavardhini",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Kantimani",
      "full": "assets/img/melakarta/Kantimani.png",
      "thumb": "assets/img/melakarta/Kantimani.png",
      "explicitId": "melakarta-kantimani",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "KoKilapriya",
      "full": "assets/img/melakarta/KoKilapriya.png",
      "thumb": "assets/img/melakarta/KoKilapriya.png",
      "explicitId": "melakarta-kokilapriya",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Kosalamu",
      "full": "assets/img/melakarta/Kosalamu.png",
      "thumb": "assets/img/melakarta/Kosalamu.png",
      "explicitId": "melakarta-kosalamu",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Lataangi",
      "full": "assets/img/melakarta/Lataangi.png",
      "thumb": "assets/img/melakarta/Lataangi.png",
      "explicitId": "melakarta-lataangi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Maanavathi",
      "full": "assets/img/melakarta/Maanavathi.png",
      "thumb": "assets/img/melakarta/Maanavathi.png",
      "explicitId": "melakarta-maanavathi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Maararanjani",
      "full": "assets/img/melakarta/Maararanjani.png",
      "thumb": "assets/img/melakarta/Maararanjani.png",
      "explicitId": "melakarta-maararanjani",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Maya-Malavavagoularaagamu",
      "full": "assets/img/melakarta/Maya-Malavavagoularaagamu.png",
      "thumb": "assets/img/melakarta/Maya-Malavavagoularaagamu.png",
      "explicitId": "melakarta-maya-malavavagoularaagamu",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Naasika-Bhushini",
      "full": "assets/img/melakarta/Naasika-Bhushini.png",
      "thumb": "assets/img/melakarta/Naasika-Bhushini.png",
      "explicitId": "melakarta-naasika-bhushini",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Naatakapriya",
      "full": "assets/img/melakarta/Naatakapriya.png",
      "thumb": "assets/img/melakarta/Naatakapriya.png",
      "explicitId": "melakarta-naatakapriya",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Nagaanandini",
      "full": "assets/img/melakarta/Nagaanandini.png",
      "thumb": "assets/img/melakarta/Nagaanandini.png",
      "explicitId": "melakarta-nagaanandini",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Nama-Narayana",
      "full": "assets/img/melakarta/Nama-Narayana.png",
      "thumb": "assets/img/melakarta/Nama-Narayana.png",
      "explicitId": "melakarta-nama-narayana",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Natabhiravi",
      "full": "assets/img/melakarta/Natabhiravi.png",
      "thumb": "assets/img/melakarta/Natabhiravi.png",
      "explicitId": "melakarta-natabhiravi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Navaneetam",
      "full": "assets/img/melakarta/Navaneetam.png",
      "thumb": "assets/img/melakarta/Navaneetam.png",
      "explicitId": "melakarta-navaneetam",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Neetimati",
      "full": "assets/img/melakarta/Neetimati.png",
      "thumb": "assets/img/melakarta/Neetimati.png",
      "explicitId": "melakarta-neetimati",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Paavani",
      "full": "assets/img/melakarta/Paavani.png",
      "thumb": "assets/img/melakarta/Paavani.png",
      "explicitId": "melakarta-paavani",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Raagavaradhini",
      "full": "assets/img/melakarta/Raagavaradhini.png",
      "thumb": "assets/img/melakarta/Raagavaradhini.png",
      "explicitId": "melakarta-raagavaradhini",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Ramapriya",
      "full": "assets/img/melakarta/Ramapriya.png",
      "thumb": "assets/img/melakarta/Ramapriya.png",
      "explicitId": "melakarta-ramapriya",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Rasikapaiya",
      "full": "assets/img/melakarta/Rasikapaiya.png",
      "thumb": "assets/img/melakarta/Rasikapaiya.png",
      "explicitId": "melakarta-rasikapaiya",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Rishabhapriya",
      "full": "assets/img/melakarta/Rishabhapriya.png",
      "thumb": "assets/img/melakarta/Rishabhapriya.png",
      "explicitId": "melakarta-rishabhapriya",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Roopavathi",
      "full": "assets/img/melakarta/Roopavathi.png",
      "thumb": "assets/img/melakarta/Roopavathi.png",
      "explicitId": "melakarta-roopavathi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Senaapati",
      "full": "assets/img/melakarta/Senaapati.png",
      "thumb": "assets/img/melakarta/Senaapati.png",
      "explicitId": "melakarta-senaapati",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Senapathi",
      "full": "assets/img/melakarta/Senapathi.png",
      "thumb": "assets/img/melakarta/Senapathi.png",
      "explicitId": "melakarta-senapathi",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Shadvidhamaargini",
      "full": "assets/img/melakarta/Shadvidhamaargini.png",
      "thumb": "assets/img/melakarta/Shadvidhamaargini.png",
      "explicitId": "melakarta-shadvidhamaargini",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Sougandhini",
      "full": "assets/img/melakarta/Sougandhini.png",
      "thumb": "assets/img/melakarta/Sougandhini.png",
      "explicitId": "melakarta-sougandhini",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Souveeramu",
      "full": "assets/img/melakarta/Souveeramu.png",
      "thumb": "assets/img/melakarta/Souveeramu.png",
      "explicitId": "melakarta-souveeramu",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Sucharita",
      "full": "assets/img/melakarta/Sucharita.png",
      "thumb": "assets/img/melakarta/Sucharita.png",
      "explicitId": "melakarta-sucharita",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "title": "Suchartra",
      "full": "assets/img/melakarta/Suchartra.png",
      "thumb": "assets/img/melakarta/Suchartra.png",
      "explicitId": "melakarta-suchartra",
      "medium": "Oil on canvas",
      "dimensions": "24 × 30 in"
    },
    {
      "id": "art-82f85358-426b-4568-af9f-1da639945874",
      "explicitId": "art-82f85358-426b-4568-af9f-1da639945874",
      "title": "Bhavapriya",
      "full": "assets/img/melakarta/import-44-art-82f85358-426b-4568-af9f-1da639945874.jpg",
      "thumb": "assets/img/melakarta/import-44-art-82f85358-426b-4568-af9f-1da639945874.jpg",
      "numberOnArtwork": "44",
      "medium": "oil on canvas",
      "year": "",
      "dimensions": "",
      "availability": ""
    },
    {
      "id": "art-8deb5f6e-5960-4c80-add0-453c7a72b698",
      "explicitId": "art-8deb5f6e-5960-4c80-add0-453c7a72b698",
      "title": "Chalanata",
      "full": "assets/img/melakarta/import-36-art-8deb5f6e-5960-4c80-add0-453c7a72b698.jpg",
      "thumb": "assets/img/melakarta/import-36-art-8deb5f6e-5960-4c80-add0-453c7a72b698.jpg",
      "numberOnArtwork": "36",
      "medium": "oil on canvas",
      "year": "",
      "dimensions": "",
      "availability": ""
    }
  ],
  "spiritual": [
    {
      "title": "IMG_7775",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7775.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7775.jpg?fit=690%2C491&ssl=1",
      "size": {
        "w": 690,
        "h": 491
      },
      "explicitId": "img-7775"
    },
    {
      "title": "Devotion",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/DEVOTION.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/DEVOTION.jpg?fit=690%2C1000&ssl=1",
      "size": {
        "w": 690,
        "h": 1000
      },
      "explicitId": "devotion"
    },
    {
      "title": "The Delusion",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_DELEUSON.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_DELEUSON.jpg?fit=690%2C1038&ssl=1",
      "size": {
        "w": 690,
        "h": 1038
      },
      "explicitId": "the-delusion"
    },
    {
      "title": "The Deity",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_DIETY.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_DIETY.jpg?fit=690%2C996&ssl=1",
      "size": {
        "w": 690,
        "h": 996
      },
      "explicitId": "the-deity"
    },
    {
      "title": "The Heaven",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_HEVEN.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_HEVEN.jpg?fit=690%2C571&ssl=1",
      "size": {
        "w": 690,
        "h": 571
      },
      "explicitId": "the-heaven"
    },
    {
      "title": "The Millennium",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_MILINIOM.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_MILINIOM.jpg?fit=690%2C561&ssl=1",
      "size": {
        "w": 690,
        "h": 561
      },
      "explicitId": "the-millennium"
    },
    {
      "title": "The Purity",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_PURITY.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_PURITY.jpg?fit=690%2C527&ssl=1",
      "size": {
        "w": 690,
        "h": 527
      },
      "explicitId": "the-purity"
    },
    {
      "title": "Mother & Child",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/MOTHER__CHILD.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/MOTHER__CHILD.jpg?fit=690%2C837&ssl=1",
      "size": {
        "w": 690,
        "h": 837
      },
      "explicitId": "mother-child"
    },
    {
      "title": "The Break",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_BREAK.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_BREAK.jpg?fit=690%2C955&ssl=1",
      "size": {
        "w": 690,
        "h": 955
      },
      "explicitId": "the-break"
    },
    {
      "title": "anjaneyulu@3x",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/anjaneyulu@3x-1.png",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/anjaneyulu%403x-1.png?fit=690%2C876&ssl=1",
      "notes": "Spiritual · source image 731 × 928 px",
      "size": {
        "w": 690,
        "h": 876
      },
      "explicitId": "anjaneyulu",
      "catalogueId": "DM-000002",
      "recordStatus": "verified"
    },
    {
      "title": "IMG_7418",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7418.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7418.jpg?fit=690%2C959&ssl=1",
      "size": {
        "w": 690,
        "h": 959
      },
      "explicitId": "img-7418"
    },
    {
      "title": "IMG_7712",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7712.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7712.jpg?fit=690%2C969&ssl=1",
      "size": {
        "w": 690,
        "h": 969
      },
      "explicitId": "img-7712"
    }
  ],
  "ganapathi": [
    {
      "title": "Abhayam",
      "full": "assets/img/ganapathi/other/Abhayam.jpg",
      "thumb": "assets/img/ganapathi/other/Abhayam.jpg",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records.",
      "size": {
        "w": 3241,
        "h": 4818
      },
      "explicitId": "abhayam",
      "catalogueId": "DM-000012",
      "recordStatus": "verified"
    },
    {
      "title": "Varna Hela",
      "full": "assets/img/ganapathi/ganesha/Abhayam-2.jpg",
      "thumb": "assets/img/ganapathi/ganesha/Abhayam-2.jpg",
      "medium": "Pastels on Art Paper",
      "dimensions": "12*14 inches",
      "year": "1987",
      "availability": "Available for Sale Unframed",
      "notes": "Ganapathi Paintings · Pastels on Art Paper · 12×14 in · 1987 (per live caption). Availability to be confirmed by the studio.",
      "size": {
        "w": 2384,
        "h": 3369
      },
      "explicitId": "varna-hela",
      "catalogueId": "GP-52",
      "recordStatus": "verified"
    },
    {
      "title": "Abhaya Ganapthi",
      "full": "assets/img/ganapathi/ganesha/Abhya_Ganapathi.jpg",
      "thumb": "assets/img/ganapathi/ganesha/Abhya_Ganapathi.jpg",
      "notes": "Ganapathi Paintings · Oil paint on cardboard · 11×15 in · 1998. Availability to be confirmed by the studio.",
      "size": {
        "w": 11,
        "h": 15
      },
      "explicitId": "abhya-ganapathi",
      "catalogueId": "27",
      "recordStatus": "verified"
    },
    {
      "title": "Lakshmi Ganapathi",
      "full": "assets/img/ganapathi/other/Lakshmi_Ganapathi.jpg",
      "thumb": "assets/img/ganapathi/other/Lakshmi_Ganapathi.jpg",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records.",
      "size": {
        "w": 2154,
        "h": 2998
      },
      "explicitId": "lakshmi-ganapathi",
      "catalogueId": "GP-43",
      "recordStatus": "verified"
    },
    {
      "title": "Nathhya Hela",
      "full": "assets/img/ganapathi/other/Nathhya_Hela.jpg",
      "thumb": "assets/img/ganapathi/other/Nathhya_Hela.jpg",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records.",
      "size": {
        "w": 4902,
        "h": 3465
      },
      "explicitId": "nathhya-hela",
      "catalogueId": "GP-01",
      "recordStatus": "verified"
    },
    {
      "title": "Natya Ganapati",
      "full": "assets/img/ganapathi/ganesha/Dancing-Force-1.jpg",
      "thumb": "assets/img/ganapathi/ganesha/Dancing-Force-1.jpg",
      "medium": "Oil on art paper",
      "dimensions": "22*27 inches",
      "year": "1987",
      "availability": "Available for Sale Unframed",
      "notes": "Ganapathi Paintings · Oil on art paper · 22×27 in · 1987 (per live caption). Availability to be confirmed by the studio.",
      "size": {
        "w": 3465,
        "h": 5202
      },
      "explicitId": "natya-ganapati",
      "catalogueId": "8",
      "recordStatus": "verified"
    },
    {
      "title": "Sindhuram Lambotaram",
      "full": "assets/img/ganapathi/other/Sindhuram_Lambotaram.jpg",
      "thumb": "assets/img/ganapathi/other/Sindhuram_Lambotaram.jpg",
      "medium": "Oil on Art Paper",
      "dimensions": "12*14 inches",
      "year": "1986",
      "availability": "Available for Sale Unframed",
      "notes": "Ganapathi Paintings · Oil on Art Paper · 12×14 in · 1986 (per live caption). Availability to be confirmed by the studio.",
      "size": {
        "w": 3145,
        "h": 4706
      },
      "explicitId": "sindhuram-lambotaram",
      "catalogueId": "GP-SL",
      "recordStatus": "verified"
    },
    {
      "title": "VILASA GANAPATHI",
      "full": "assets/img/ganapathi/other/VILASA_GANAPATHI.jpg",
      "thumb": "assets/img/ganapathi/other/VILASA_GANAPATHI.jpg",
      "medium": "Oil on Art Paper",
      "dimensions": "22*28 inches",
      "year": "1988",
      "availability": "Available for Sale Unframed",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records.",
      "size": {
        "w": 2938,
        "h": 4068
      },
      "explicitId": "vilasa-ganapathi",
      "catalogueId": "GP-53",
      "recordStatus": "verified"
    },
    {
      "title": "Yoga Ganapathi",
      "full": "assets/img/ganapathi/other/Yoga_Ganapathi.jpg",
      "thumb": "assets/img/ganapathi/other/Yoga_Ganapathi.jpg",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records.",
      "size": {
        "w": 3465,
        "h": 5202
      },
      "explicitId": "yoga-ganapathi",
      "catalogueId": "GP-54",
      "recordStatus": "verified"
    },
    {
      "title": "The Mystic Force",
      "full": "assets/img/ganapathi/other/The-Mystic-Force.jpg",
      "thumb": "assets/img/ganapathi/other/The-Mystic-Force.jpg",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records.",
      "size": {
        "w": 3337,
        "h": 4770
      },
      "explicitId": "the-mystic-force",
      "catalogueId": "GP-50",
      "recordStatus": "verified"
    },
    {
      "title": "Krishna Ganapathi",
      "full": "assets/img/ganapathi/other/Krishna_Ganapathi.jpg",
      "thumb": "assets/img/ganapathi/other/Krishna_Ganapathi.jpg",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records.",
      "size": {
        "w": 4613,
        "h": 3084
      },
      "explicitId": "krishna-ganapathi",
      "catalogueId": "GP-42",
      "recordStatus": "verified"
    },
    {
      "title": "Sasya Ganapathi",
      "full": "assets/img/ganapathi/other/Sasya_Ganapathi.jpg",
      "thumb": "assets/img/ganapathi/other/Sasya_Ganapathi.jpg",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records.",
      "size": {
        "w": 2757,
        "h": 4040
      },
      "explicitId": "sasya-ganapathi",
      "catalogueId": "GP-46",
      "recordStatus": "verified"
    },
    {
      "title": "Abhya Varna Ganapathi",
      "full": "assets/img/ganapathi/other/Abhya_Varna_Ganapathi.jpg",
      "thumb": "assets/img/ganapathi/other/Abhya_Varna_Ganapathi.jpg",
      "explicitId": "abhya-varna-ganapathi",
      "catalogueId": "GP-05",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "ANALIZED GOLD",
      "full": "assets/img/ganapathi/other/ANALIZED_GOLD.jpg",
      "thumb": "assets/img/ganapathi/other/ANALIZED_GOLD.jpg",
      "explicitId": "analized-gold",
      "catalogueId": "GP-06",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "Bala Ganapathi",
      "full": "assets/img/ganapathi/ganesha/Bala_Ganapathi.jpg",
      "thumb": "assets/img/ganapathi/ganesha/Bala_Ganapathi.jpg",
      "explicitId": "bala-ganapathi",
      "catalogueId": "6",
      "recordStatus": "verified",
      "medium": "Oil on art paper",
      "dimensions": "22 × 27 in",
      "notes": "Ganapathi Paintings · details provided by the owner. Availability to be confirmed by the studio."
    },
    {
      "title": "BALA SAREEA",
      "full": "assets/img/ganapathi/other/BALA_SAREEA.jpg",
      "thumb": "assets/img/ganapathi/other/BALA_SAREEA.jpg",
      "explicitId": "bala-sareea",
      "catalogueId": "GP-08",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "Divinity in greens",
      "full": "assets/img/ganapathi/other/Divinity-in-greens.jpg",
      "thumb": "assets/img/ganapathi/other/Divinity-in-greens.jpg",
      "explicitId": "divinity-in-greens",
      "catalogueId": "GP-10",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "Ganesha",
      "full": "assets/img/ganapathi/ganesha/DSC03865-copy.jpg",
      "thumb": "assets/img/ganapathi/ganesha/DSC03865-copy.jpg",
      "explicitId": "ganesha-dsc03865-copy",
      "catalogueId": "33",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · 6×4 ft · 2020 · Pastels on Canvas. Availability to be confirmed by the studio."
    },
    {
      "title": "DUNDHI GANAPATHI",
      "full": "assets/img/ganapathi/other/DUNDHI_GANAPATHI.jpg",
      "thumb": "assets/img/ganapathi/other/DUNDHI_GANAPATHI.jpg",
      "explicitId": "dundhi-ganapathi",
      "catalogueId": "GP-12",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "Ganapathi In Baboles",
      "full": "assets/img/ganapathi/other/Ganapathi_In_Baboles.jpg",
      "thumb": "assets/img/ganapathi/other/Ganapathi_In_Baboles.jpg",
      "explicitId": "ganapathi-in-baboles",
      "catalogueId": "GP-13",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "Ganapathi in Scarlet",
      "full": "assets/img/ganapathi/other/Ganapathi_In_Scarlet.jpg",
      "thumb": "assets/img/ganapathi/other/Ganapathi_In_Scarlet.jpg",
      "explicitId": "ganapathi-in-scarlet",
      "catalogueId": "GP-16",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "Ganapathi In Yellows",
      "full": "assets/img/ganapathi/other/Ganapathi_In_Yellows.jpg",
      "thumb": "assets/img/ganapathi/other/Ganapathi_In_Yellows.jpg",
      "explicitId": "ganapathi-in-yellows",
      "catalogueId": "GP-15",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_6890",
      "full": "assets/img/ganapathi/other/IMG_6890.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_6890.jpg",
      "explicitId": "img-6890",
      "catalogueId": "GP-17",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_6918",
      "full": "assets/img/ganapathi/other/IMG_6918.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_6918.jpg",
      "explicitId": "img-6918",
      "catalogueId": "GP-19",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_6919",
      "full": "assets/img/ganapathi/other/IMG_6919.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_6919.jpg",
      "explicitId": "img-6919",
      "catalogueId": "GP-20",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_6923",
      "full": "assets/img/ganapathi/other/IMG_6923.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_6923.jpg",
      "explicitId": "img-6923",
      "catalogueId": "GP-21",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_6998",
      "full": "assets/img/ganapathi/other/IMG_6998.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_6998.jpg",
      "explicitId": "img-6998",
      "catalogueId": "GP-22",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7005",
      "full": "assets/img/ganapathi/other/IMG_7005.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7005.jpg",
      "explicitId": "img-7005",
      "catalogueId": "GP-23",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7089",
      "full": "assets/img/ganapathi/other/IMG_7089.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7089.jpg",
      "explicitId": "img-7089",
      "catalogueId": "GP-24",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7198",
      "full": "assets/img/ganapathi/other/IMG_7198.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7198.jpg",
      "explicitId": "img-7198",
      "catalogueId": "GP-25",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7226",
      "full": "assets/img/ganapathi/other/IMG_7226.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7226.jpg",
      "explicitId": "img-7226",
      "catalogueId": "GP-26",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7228",
      "full": "assets/img/ganapathi/other/IMG_7228.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7228.jpg",
      "explicitId": "img-7228",
      "catalogueId": "GP-27",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7501",
      "full": "assets/img/ganapathi/other/IMG_7501.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7501.jpg",
      "explicitId": "img-7501",
      "catalogueId": "GP-28",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7541",
      "full": "assets/img/ganapathi/other/IMG_7541.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7541.jpg",
      "explicitId": "img-7541",
      "catalogueId": "GP-30",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7549",
      "full": "assets/img/ganapathi/other/IMG_7549.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7549.jpg",
      "explicitId": "img-7549",
      "catalogueId": "GP-32",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7575",
      "full": "assets/img/ganapathi/other/IMG_7575.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7575.jpg",
      "explicitId": "img-7575",
      "catalogueId": "GP-33",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7590",
      "full": "assets/img/ganapathi/other/IMG_7590.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7590.jpg",
      "explicitId": "img-7590",
      "catalogueId": "GP-35",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7668",
      "full": "assets/img/ganapathi/other/IMG_7668.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7668.jpg",
      "explicitId": "img-7668",
      "catalogueId": "GP-36",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7685",
      "full": "assets/img/ganapathi/other/IMG_7685.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7685.jpg",
      "explicitId": "img-7685",
      "catalogueId": "GP-37",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7740",
      "full": "assets/img/ganapathi/other/IMG_7740.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7740.jpg",
      "explicitId": "img-7740",
      "catalogueId": "GP-38",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7747",
      "full": "assets/img/ganapathi/other/IMG_7747.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7747.jpg",
      "explicitId": "img-7747",
      "catalogueId": "GP-39",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_8759",
      "full": "assets/img/ganapathi/other/IMG_8759.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_8759.jpg",
      "explicitId": "img-8759",
      "catalogueId": "GP-40",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_9620",
      "full": "assets/img/ganapathi/other/IMG_9620.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_9620.jpg",
      "explicitId": "img-9620",
      "catalogueId": "GP-41",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "LakshmiGanapathi",
      "full": "assets/img/ganapathi/other/LakshmiGanapathi.jpg",
      "thumb": "assets/img/ganapathi/other/LakshmiGanapathi.jpg",
      "explicitId": "lakshmiganapathi",
      "catalogueId": "GP-44",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "Nruthya Ganapathi",
      "full": "assets/img/ganapathi/ganesha/Nathya_Ganapathi.jpg",
      "thumb": "assets/img/ganapathi/ganesha/Nathya_Ganapathi.jpg",
      "explicitId": "nruthya-ganapathi",
      "catalogueId": "35",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · Oil paints on canvas · 1992 · 4×2.5 ft. Availability to be confirmed by the studio."
    },
    {
      "title": "Tanu Nanu",
      "full": "assets/img/ganapathi/other/Tanu_Nanu.jpg",
      "thumb": "assets/img/ganapathi/other/Tanu_Nanu.jpg",
      "explicitId": "tanu-nanu",
      "catalogueId": "GP-48",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "The doubt",
      "full": "assets/img/ganapathi/other/The-doubt.jpg",
      "thumb": "assets/img/ganapathi/other/The-doubt.jpg",
      "explicitId": "the-doubt",
      "catalogueId": "GP-49",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "Ganapathi in Scarlet",
      "full": "assets/img/ganapathi/other/Ganapathi-in-Scarlet.jpg",
      "thumb": "assets/img/ganapathi/other/Ganapathi-in-Scarlet.jpg",
      "explicitId": "ganapathi-in-scarlet-2",
      "catalogueId": "GP-14",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_6895",
      "full": "assets/img/ganapathi/other/IMG_6895.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_6895.jpg",
      "explicitId": "img-6895",
      "catalogueId": "GP-18",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7505",
      "full": "assets/img/ganapathi/other/IMG_7505.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7505.jpg",
      "explicitId": "img-7505",
      "catalogueId": "GP-29",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7546",
      "full": "assets/img/ganapathi/other/IMG_7546.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7546.jpg",
      "explicitId": "img-7546",
      "catalogueId": "GP-31",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "IMG_7587",
      "full": "assets/img/ganapathi/other/IMG_7587.jpg",
      "thumb": "assets/img/ganapathi/other/IMG_7587.jpg",
      "explicitId": "img-7587",
      "catalogueId": "GP-34",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "Varna Hela",
      "full": "assets/img/ganapathi/other/Varna_Hela.jpg",
      "thumb": "assets/img/ganapathi/other/Varna_Hela.jpg",
      "explicitId": "varna-hela-2",
      "catalogueId": "GP-52B",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    },
    {
      "title": "Uchishita Ganapathi",
      "full": "assets/img/ganapathi/other/Uchishita_Ganapathi.jpg",
      "thumb": "assets/img/ganapathi/other/Uchishita_Ganapathi.jpg",
      "explicitId": "uchishita-ganapathi",
      "catalogueId": "GP-51",
      "recordStatus": "verified",
      "notes": "Ganapathi Paintings · published title from live gallery. Year, medium and dimensions to be documented from studio records."
    }
  ],
  "soundarya-lahari": [
    {
      "title": "Soundarya Lahari 84",
      "full": "assets/img/Soundarya Lahari/IMG_8295.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8295.jpg",
      "size": {
        "w": 3942,
        "h": 3105
      },
      "explicitId": "soundarya-lahari-01",
      "displayArtworkId": "#133"
    },
    {
      "title": "Soundarya Lahari 52",
      "full": "assets/img/Soundarya Lahari/IMG_8256.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8256.jpg",
      "size": {
        "w": 3241,
        "h": 4179
      },
      "explicitId": "soundarya-lahari-02",
      "displayArtworkId": "#134"
    },
    {
      "title": "Soundarya Lahari 55",
      "full": "assets/img/Soundarya Lahari/IMG_8260.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8260.jpg",
      "size": {
        "w": 2986,
        "h": 3908
      },
      "explicitId": "soundarya-lahari-03",
      "displayArtworkId": "#135"
    },
    {
      "title": "Soundarya Lahari 65",
      "full": "assets/img/Soundarya Lahari/IMG_8271.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8271.jpg",
      "size": {
        "w": 3033,
        "h": 3892
      },
      "explicitId": "soundarya-lahari-04",
      "displayArtworkId": "#136"
    },
    {
      "title": "Soundarya Lahari 77",
      "full": "assets/img/Soundarya Lahari/IMG_8285.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8285.jpg",
      "size": {
        "w": 2826,
        "h": 3604
      },
      "explicitId": "soundarya-lahari-05",
      "displayArtworkId": "#137"
    },
    {
      "title": "Soundarya Lahari 88",
      "full": "assets/img/Soundarya Lahari/IMG_8300.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8300.jpg",
      "size": {
        "w": 3033,
        "h": 3844
      },
      "explicitId": "soundarya-lahari-06",
      "displayArtworkId": "#138"
    },
    {
      "title": "Soundarya Lahari 93",
      "full": "assets/img/Soundarya Lahari/IMG_8311.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8311.jpg",
      "size": {
        "w": 3098,
        "h": 3924
      },
      "explicitId": "soundarya-lahari-07",
      "displayArtworkId": "#139"
    },
    {
      "title": "Soundarya Lahari 102",
      "full": "assets/img/Soundarya Lahari/IMG_8341.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8341.jpg",
      "size": {
        "w": 3113,
        "h": 3956
      },
      "explicitId": "soundarya-lahari-08",
      "displayArtworkId": "#140"
    },
    {
      "title": "Soundarya Lahari 111",
      "full": "assets/img/Soundarya Lahari/IMG_8351.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8351.jpg",
      "size": {
        "w": 2970,
        "h": 3780
      },
      "explicitId": "soundarya-lahari-09",
      "displayArtworkId": "#141"
    },
    {
      "title": "Soundarya Lahari 117",
      "full": "assets/img/Soundarya Lahari/IMG_8764.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8764.jpg",
      "size": {
        "w": 3337,
        "h": 4307
      },
      "explicitId": "soundarya-lahari-10",
      "displayArtworkId": "#142"
    },
    {
      "title": "Soundarya Lahari 118",
      "full": "assets/img/Soundarya Lahari/IMG_8766.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8766.jpg",
      "size": {
        "w": 3385,
        "h": 4435
      },
      "explicitId": "soundarya-lahari-11",
      "displayArtworkId": "#143"
    },
    {
      "title": "Soundarya Lahari 12 · IMG_8807",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_8807.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_8807.jpg?fit=690%2C1056&ssl=1",
      "size": {
        "w": 690,
        "h": 1056
      },
      "explicitId": "soundarya-lahari-12",
      "displayArtworkId": "#144"
    },
    {
      "title": "Soundarya Lahari 01",
      "full": "assets/img/Soundarya Lahari/IMG_7017.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7017.jpg",
      "explicitId": "dm-000003",
      "catalogueId": "DM-000003",
      "recordStatus": "pending",
      "notes": "Soundhrya Lahari · source image 3321 × 4514 px",
      "size": {
        "w": 3321,
        "h": 4514
      },
      "displayArtworkId": "#145"
    },
    {
      "id": "sl-img-7019",
      "explicitId": "sl-img-7019",
      "title": "Soundarya Lahari 02",
      "full": "assets/img/Soundarya Lahari/IMG_7019.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7019.jpg",
      "size": {
        "w": 3882,
        "h": 3201
      },
      "displayArtworkId": "SL-IMG-7019"
    },
    {
      "id": "sl-img-7020",
      "explicitId": "sl-img-7020",
      "title": "Soundarya Lahari 03",
      "full": "assets/img/Soundarya Lahari/IMG_7020.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7020.jpg",
      "size": {
        "w": 3465,
        "h": 2758
      },
      "displayArtworkId": "SL-IMG-7020"
    },
    {
      "id": "sl-img-7021",
      "explicitId": "sl-img-7021",
      "title": "Soundarya Lahari 04",
      "full": "assets/img/Soundarya Lahari/IMG_7021.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7021.jpg",
      "size": {
        "w": 3558,
        "h": 2913
      },
      "displayArtworkId": "SL-IMG-7021"
    },
    {
      "id": "sl-img-7022",
      "explicitId": "sl-img-7022",
      "title": "Soundarya Lahari 05",
      "full": "assets/img/Soundarya Lahari/IMG_7022.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7022.jpg",
      "size": {
        "w": 3098,
        "h": 4243
      },
      "displayArtworkId": "SL-IMG-7022"
    },
    {
      "id": "sl-img-7023",
      "explicitId": "sl-img-7023",
      "title": "Soundarya Lahari 06",
      "full": "assets/img/Soundarya Lahari/IMG_7023.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7023.jpg",
      "size": {
        "w": 4002,
        "h": 3105
      },
      "displayArtworkId": "SL-IMG-7023"
    },
    {
      "id": "sl-img-7024",
      "explicitId": "sl-img-7024",
      "title": "Soundarya Lahari 07",
      "full": "assets/img/Soundarya Lahari/IMG_7024.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7024.jpg",
      "size": {
        "w": 3834,
        "h": 3069
      },
      "displayArtworkId": "SL-IMG-7024"
    },
    {
      "id": "sl-img-7025",
      "explicitId": "sl-img-7025",
      "title": "Soundarya Lahari 08",
      "full": "assets/img/Soundarya Lahari/IMG_7025.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7025.jpg",
      "size": {
        "w": 3930,
        "h": 3177
      },
      "displayArtworkId": "SL-IMG-7025"
    },
    {
      "id": "sl-img-7026",
      "explicitId": "sl-img-7026",
      "title": "Soundarya Lahari 09",
      "full": "assets/img/Soundarya Lahari/IMG_7026.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7026.jpg",
      "size": {
        "w": 4158,
        "h": 3033
      },
      "displayArtworkId": "SL-IMG-7026"
    },
    {
      "id": "sl-img-7076",
      "explicitId": "sl-img-7076",
      "title": "Soundarya Lahari 10",
      "full": "assets/img/Soundarya Lahari/IMG_7076.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7076.jpg",
      "size": {
        "w": 4542,
        "h": 2013
      },
      "displayArtworkId": "SL-IMG-7076"
    },
    {
      "id": "sl-img-7077",
      "explicitId": "sl-img-7077",
      "title": "Soundarya Lahari 11",
      "full": "assets/img/Soundarya Lahari/IMG_7077.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7077.jpg",
      "size": {
        "w": 1996,
        "h": 4850
      },
      "displayArtworkId": "SL-IMG-7077"
    },
    {
      "id": "sl-img-7078",
      "explicitId": "sl-img-7078",
      "title": "Soundarya Lahari 12",
      "full": "assets/img/Soundarya Lahari/IMG_7078.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7078.jpg",
      "size": {
        "w": 2060,
        "h": 4818
      },
      "displayArtworkId": "SL-IMG-7078"
    },
    {
      "id": "sl-img-7079",
      "explicitId": "sl-img-7079",
      "title": "Soundarya Lahari 13",
      "full": "assets/img/Soundarya Lahari/IMG_7079.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7079.jpg",
      "size": {
        "w": 2028,
        "h": 4706
      },
      "displayArtworkId": "SL-IMG-7079"
    },
    {
      "id": "sl-img-7080",
      "explicitId": "sl-img-7080",
      "title": "Soundarya Lahari 14",
      "full": "assets/img/Soundarya Lahari/IMG_7080.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7080.jpg",
      "size": {
        "w": 2203,
        "h": 5202
      },
      "displayArtworkId": "SL-IMG-7080"
    },
    {
      "id": "sl-img-7081",
      "explicitId": "sl-img-7081",
      "title": "Soundarya Lahari 15",
      "full": "assets/img/Soundarya Lahari/IMG_7081.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7081.jpg",
      "size": {
        "w": 2092,
        "h": 4850
      },
      "displayArtworkId": "SL-IMG-7081"
    },
    {
      "id": "sl-img-7082",
      "explicitId": "sl-img-7082",
      "title": "Soundarya Lahari 16",
      "full": "assets/img/Soundarya Lahari/IMG_7082.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7082.jpg",
      "size": {
        "w": 2092,
        "h": 4834
      },
      "displayArtworkId": "SL-IMG-7082"
    },
    {
      "id": "sl-img-7083",
      "explicitId": "sl-img-7083",
      "title": "Soundarya Lahari 17",
      "full": "assets/img/Soundarya Lahari/IMG_7083.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7083.jpg",
      "size": {
        "w": 4878,
        "h": 2158
      },
      "displayArtworkId": "SL-IMG-7083"
    },
    {
      "id": "sl-img-7084",
      "explicitId": "sl-img-7084",
      "title": "Soundarya Lahari 18",
      "full": "assets/img/Soundarya Lahari/IMG_7084.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7084.jpg",
      "size": {
        "w": 4938,
        "h": 2134
      },
      "displayArtworkId": "SL-IMG-7084"
    },
    {
      "id": "sl-img-7085",
      "explicitId": "sl-img-7085",
      "title": "Soundarya Lahari 19",
      "full": "assets/img/Soundarya Lahari/IMG_7085.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7085.jpg",
      "size": {
        "w": 5070,
        "h": 2194
      },
      "displayArtworkId": "SL-IMG-7085"
    },
    {
      "id": "sl-img-7086",
      "explicitId": "sl-img-7086",
      "title": "Soundarya Lahari 20",
      "full": "assets/img/Soundarya Lahari/IMG_7086.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7086.jpg",
      "size": {
        "w": 5058,
        "h": 2086
      },
      "displayArtworkId": "SL-IMG-7086"
    },
    {
      "id": "sl-img-7090",
      "explicitId": "sl-img-7090",
      "title": "Soundarya Lahari 21",
      "full": "assets/img/Soundarya Lahari/IMG_7090.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7090.jpg",
      "size": {
        "w": 2076,
        "h": 4706
      },
      "displayArtworkId": "SL-IMG-7090"
    },
    {
      "id": "sl-img-7099",
      "explicitId": "sl-img-7099",
      "title": "Soundarya Lahari 22",
      "full": "assets/img/Soundarya Lahari/IMG_7099.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7099.jpg",
      "size": {
        "w": 5202,
        "h": 2219
      },
      "displayArtworkId": "SL-IMG-7099"
    },
    {
      "id": "sl-img-7132",
      "explicitId": "sl-img-7132",
      "title": "Soundarya Lahari 23",
      "full": "assets/img/Soundarya Lahari/IMG_7132.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7132.jpg",
      "size": {
        "w": 5202,
        "h": 2194
      },
      "displayArtworkId": "SL-IMG-7132"
    },
    {
      "id": "sl-img-7133",
      "explicitId": "sl-img-7133",
      "title": "Soundarya Lahari 24",
      "full": "assets/img/Soundarya Lahari/IMG_7133.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7133.jpg",
      "size": {
        "w": 3337,
        "h": 1462
      },
      "displayArtworkId": "SL-IMG-7133"
    },
    {
      "id": "sl-img-7134",
      "explicitId": "sl-img-7134",
      "title": "Soundarya Lahari 25",
      "full": "assets/img/Soundarya Lahari/IMG_7134.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7134.jpg",
      "size": {
        "w": 5046,
        "h": 2134
      },
      "displayArtworkId": "SL-IMG-7134"
    },
    {
      "id": "sl-img-7135",
      "explicitId": "sl-img-7135",
      "title": "Soundarya Lahari 26",
      "full": "assets/img/Soundarya Lahari/IMG_7135.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7135.jpg",
      "size": {
        "w": 2043,
        "h": 4898
      },
      "displayArtworkId": "SL-IMG-7135"
    },
    {
      "id": "sl-img-7143",
      "explicitId": "sl-img-7143",
      "title": "Soundarya Lahari 27",
      "full": "assets/img/Soundarya Lahari/IMG_7143.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7143.jpg",
      "size": {
        "w": 2475,
        "h": 5202
      },
      "displayArtworkId": "SL-IMG-7143"
    },
    {
      "id": "sl-img-7151",
      "explicitId": "sl-img-7151",
      "title": "Soundarya Lahari 28",
      "full": "assets/img/Soundarya Lahari/IMG_7151.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7151.jpg",
      "size": {
        "w": 1917,
        "h": 4578
      },
      "displayArtworkId": "SL-IMG-7151"
    },
    {
      "id": "sl-img-7152",
      "explicitId": "sl-img-7152",
      "title": "Soundarya Lahari 29",
      "full": "assets/img/Soundarya Lahari/IMG_7152.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7152.jpg",
      "size": {
        "w": 1996,
        "h": 4882
      },
      "displayArtworkId": "SL-IMG-7152"
    },
    {
      "id": "sl-img-7192",
      "explicitId": "sl-img-7192",
      "title": "Soundarya Lahari 30",
      "full": "assets/img/Soundarya Lahari/IMG_7192.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7192.jpg",
      "size": {
        "w": 2779,
        "h": 4196
      },
      "displayArtworkId": "SL-IMG-7192"
    },
    {
      "id": "sl-img-7199",
      "explicitId": "sl-img-7199",
      "title": "Soundarya Lahari 31",
      "full": "assets/img/Soundarya Lahari/IMG_7199.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7199.jpg",
      "size": {
        "w": 2842,
        "h": 3764
      },
      "displayArtworkId": "SL-IMG-7199"
    },
    {
      "id": "sl-img-7200",
      "explicitId": "sl-img-7200",
      "title": "Soundarya Lahari 32",
      "full": "assets/img/Soundarya Lahari/IMG_7200.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7200.jpg",
      "size": {
        "w": 2683,
        "h": 3220
      },
      "displayArtworkId": "SL-IMG-7200"
    },
    {
      "id": "sl-img-7216",
      "explicitId": "sl-img-7216",
      "title": "Soundarya Lahari 33",
      "full": "assets/img/Soundarya Lahari/IMG_7216.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7216.jpg",
      "size": {
        "w": 5202,
        "h": 3465
      },
      "displayArtworkId": "SL-IMG-7216"
    },
    {
      "id": "sl-img-7217",
      "explicitId": "sl-img-7217",
      "title": "Soundarya Lahari 34",
      "full": "assets/img/Soundarya Lahari/IMG_7217.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7217.jpg",
      "size": {
        "w": 4806,
        "h": 3081
      },
      "displayArtworkId": "SL-IMG-7217"
    },
    {
      "id": "sl-img-7408",
      "explicitId": "sl-img-7408",
      "title": "Soundarya Lahari 35",
      "full": "assets/img/Soundarya Lahari/IMG_7408.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7408.jpg",
      "size": {
        "w": 2061,
        "h": 3081
      },
      "displayArtworkId": "SL-IMG-7408"
    },
    {
      "id": "sl-img-7511",
      "explicitId": "sl-img-7511",
      "title": "Soundarya Lahari 36",
      "full": "assets/img/Soundarya Lahari/IMG_7511.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7511.jpg",
      "size": {
        "w": 4914,
        "h": 2373
      },
      "displayArtworkId": "SL-IMG-7511"
    },
    {
      "id": "sl-img-7540",
      "explicitId": "sl-img-7540",
      "title": "Soundarya Lahari 37",
      "full": "assets/img/Soundarya Lahari/IMG_7540.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7540.jpg",
      "size": {
        "w": 4494,
        "h": 3249
      },
      "displayArtworkId": "SL-IMG-7540"
    },
    {
      "id": "sl-img-7672",
      "explicitId": "sl-img-7672",
      "title": "Soundarya Lahari 38",
      "full": "assets/img/Soundarya Lahari/IMG_7672.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7672.jpg",
      "size": {
        "w": 3081,
        "h": 4195
      },
      "displayArtworkId": "SL-IMG-7672"
    },
    {
      "id": "sl-img-7676",
      "explicitId": "sl-img-7676",
      "title": "Soundarya Lahari 39",
      "full": "assets/img/Soundarya Lahari/IMG_7676.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7676.jpg",
      "size": {
        "w": 4566,
        "h": 3009
      },
      "displayArtworkId": "SL-IMG-7676"
    },
    {
      "id": "sl-img-7677",
      "explicitId": "sl-img-7677",
      "title": "Soundarya Lahari 40",
      "full": "assets/img/Soundarya Lahari/IMG_7677.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7677.jpg",
      "size": {
        "w": 4506,
        "h": 2889
      },
      "displayArtworkId": "SL-IMG-7677"
    },
    {
      "id": "sl-img-7678",
      "explicitId": "sl-img-7678",
      "title": "Soundarya Lahari 41",
      "full": "assets/img/Soundarya Lahari/IMG_7678.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7678.jpg",
      "size": {
        "w": 3002,
        "h": 4434
      },
      "displayArtworkId": "SL-IMG-7678"
    },
    {
      "id": "sl-img-7679",
      "explicitId": "sl-img-7679",
      "title": "Soundarya Lahari 42",
      "full": "assets/img/Soundarya Lahari/IMG_7679.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7679.jpg",
      "size": {
        "w": 4410,
        "h": 2937
      },
      "displayArtworkId": "SL-IMG-7679"
    },
    {
      "id": "sl-img-7680",
      "explicitId": "sl-img-7680",
      "title": "Soundarya Lahari 43",
      "full": "assets/img/Soundarya Lahari/IMG_7680.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7680.jpg",
      "size": {
        "w": 3066,
        "h": 4642
      },
      "displayArtworkId": "SL-IMG-7680"
    },
    {
      "id": "sl-img-7681",
      "explicitId": "sl-img-7681",
      "title": "Soundarya Lahari 44",
      "full": "assets/img/Soundarya Lahari/IMG_7681.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7681.jpg",
      "size": {
        "w": 3066,
        "h": 4562
      },
      "displayArtworkId": "SL-IMG-7681"
    },
    {
      "id": "sl-img-7682",
      "explicitId": "sl-img-7682",
      "title": "Soundarya Lahari 45",
      "full": "assets/img/Soundarya Lahari/IMG_7682.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7682.jpg",
      "size": {
        "w": 3145,
        "h": 4354
      },
      "displayArtworkId": "SL-IMG-7682"
    },
    {
      "id": "sl-img-7684",
      "explicitId": "sl-img-7684",
      "title": "Soundarya Lahari 46",
      "full": "assets/img/Soundarya Lahari/IMG_7684.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7684.jpg",
      "size": {
        "w": 3034,
        "h": 4578
      },
      "displayArtworkId": "SL-IMG-7684"
    },
    {
      "id": "sl-img-7752",
      "explicitId": "sl-img-7752",
      "title": "Soundarya Lahari 47",
      "full": "assets/img/Soundarya Lahari/IMG_7752.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7752.jpg",
      "size": {
        "w": 4110,
        "h": 3237
      },
      "displayArtworkId": "SL-IMG-7752"
    },
    {
      "id": "sl-img-7753",
      "explicitId": "sl-img-7753",
      "title": "Soundarya Lahari 48",
      "full": "assets/img/Soundarya Lahari/IMG_7753.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7753.jpg",
      "size": {
        "w": 4386,
        "h": 3465
      },
      "displayArtworkId": "SL-IMG-7753"
    },
    {
      "id": "sl-img-7755",
      "explicitId": "sl-img-7755",
      "title": "Soundarya Lahari 49",
      "full": "assets/img/Soundarya Lahari/IMG_7755.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7755.jpg",
      "size": {
        "w": 4350,
        "h": 3405
      },
      "displayArtworkId": "SL-IMG-7755"
    },
    {
      "id": "sl-img-7756",
      "explicitId": "sl-img-7756",
      "title": "Soundarya Lahari 50",
      "full": "assets/img/Soundarya Lahari/IMG_7756.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7756.jpg",
      "size": {
        "w": 4122,
        "h": 3369
      },
      "displayArtworkId": "SL-IMG-7756"
    },
    {
      "id": "sl-img-7757",
      "explicitId": "sl-img-7757",
      "title": "Soundarya Lahari 51",
      "full": "assets/img/Soundarya Lahari/IMG_7757.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_7757.jpg",
      "size": {
        "w": 4122,
        "h": 3273
      },
      "displayArtworkId": "SL-IMG-7757"
    },
    {
      "id": "sl-img-8258",
      "explicitId": "sl-img-8258",
      "title": "Soundarya Lahari 53",
      "full": "assets/img/Soundarya Lahari/IMG_8258.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8258.jpg",
      "size": {
        "w": 3241,
        "h": 4132
      },
      "displayArtworkId": "SL-IMG-8258"
    },
    {
      "id": "sl-img-8259",
      "explicitId": "sl-img-8259",
      "title": "Soundarya Lahari 54",
      "full": "assets/img/Soundarya Lahari/IMG_8259.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8259.jpg",
      "size": {
        "w": 2859,
        "h": 3636
      },
      "displayArtworkId": "SL-IMG-8259"
    },
    {
      "id": "sl-img-8261",
      "explicitId": "sl-img-8261",
      "title": "Soundarya Lahari 56",
      "full": "assets/img/Soundarya Lahari/IMG_8261.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8261.jpg",
      "size": {
        "w": 3097,
        "h": 3828
      },
      "displayArtworkId": "SL-IMG-8261"
    },
    {
      "id": "sl-img-8262",
      "explicitId": "sl-img-8262",
      "title": "Soundarya Lahari 57",
      "full": "assets/img/Soundarya Lahari/IMG_8262.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8262.jpg",
      "size": {
        "w": 4062,
        "h": 3177
      },
      "displayArtworkId": "SL-IMG-8262"
    },
    {
      "id": "sl-img-8264",
      "explicitId": "sl-img-8264",
      "title": "Soundarya Lahari 58",
      "full": "assets/img/Soundarya Lahari/IMG_8264.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8264.jpg",
      "size": {
        "w": 2938,
        "h": 3668
      },
      "displayArtworkId": "SL-IMG-8264"
    },
    {
      "id": "sl-img-8265",
      "explicitId": "sl-img-8265",
      "title": "Soundarya Lahari 59",
      "full": "assets/img/Soundarya Lahari/IMG_8265.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8265.jpg",
      "size": {
        "w": 3894,
        "h": 3045
      },
      "displayArtworkId": "SL-IMG-8265"
    },
    {
      "id": "sl-img-8266",
      "explicitId": "sl-img-8266",
      "title": "Soundarya Lahari 60",
      "full": "assets/img/Soundarya Lahari/IMG_8266.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8266.jpg",
      "size": {
        "w": 2970,
        "h": 3668
      },
      "displayArtworkId": "SL-IMG-8266"
    },
    {
      "id": "sl-img-8267",
      "explicitId": "sl-img-8267",
      "title": "Soundarya Lahari 61",
      "full": "assets/img/Soundarya Lahari/IMG_8267.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8267.jpg",
      "size": {
        "w": 3081,
        "h": 3844
      },
      "displayArtworkId": "SL-IMG-8267"
    },
    {
      "id": "sl-img-8268",
      "explicitId": "sl-img-8268",
      "title": "Soundarya Lahari 62",
      "full": "assets/img/Soundarya Lahari/IMG_8268.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8268.jpg",
      "size": {
        "w": 3018,
        "h": 4020
      },
      "displayArtworkId": "SL-IMG-8268"
    },
    {
      "id": "sl-img-8269",
      "explicitId": "sl-img-8269",
      "title": "Soundarya Lahari 63",
      "full": "assets/img/Soundarya Lahari/IMG_8269.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8269.jpg",
      "size": {
        "w": 2954,
        "h": 3971
      },
      "displayArtworkId": "SL-IMG-8269"
    },
    {
      "id": "sl-img-8270",
      "explicitId": "sl-img-8270",
      "title": "Soundarya Lahari 64",
      "full": "assets/img/Soundarya Lahari/IMG_8270.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8270.jpg",
      "size": {
        "w": 4002,
        "h": 3093
      },
      "displayArtworkId": "SL-IMG-8270"
    },
    {
      "id": "sl-img-8272",
      "explicitId": "sl-img-8272",
      "title": "Soundarya Lahari 66",
      "full": "assets/img/Soundarya Lahari/IMG_8272.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8272.jpg",
      "size": {
        "w": 2986,
        "h": 3860
      },
      "displayArtworkId": "SL-IMG-8272"
    },
    {
      "id": "sl-img-8273",
      "explicitId": "sl-img-8273",
      "title": "Soundarya Lahari 67",
      "full": "assets/img/Soundarya Lahari/IMG_8273.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8273.jpg",
      "size": {
        "w": 3822,
        "h": 3045
      },
      "displayArtworkId": "SL-IMG-8273"
    },
    {
      "id": "sl-img-8274",
      "explicitId": "sl-img-8274",
      "title": "Soundarya Lahari 68",
      "full": "assets/img/Soundarya Lahari/IMG_8274.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8274.jpg",
      "size": {
        "w": 3882,
        "h": 3033
      },
      "displayArtworkId": "SL-IMG-8274"
    },
    {
      "id": "sl-img-8275",
      "explicitId": "sl-img-8275",
      "title": "Soundarya Lahari 69",
      "full": "assets/img/Soundarya Lahari/IMG_8275.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8275.jpg",
      "size": {
        "w": 3114,
        "h": 3892
      },
      "displayArtworkId": "SL-IMG-8275"
    },
    {
      "id": "sl-img-8277",
      "explicitId": "sl-img-8277",
      "title": "Soundarya Lahari 70",
      "full": "assets/img/Soundarya Lahari/IMG_8277.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8277.jpg",
      "size": {
        "w": 3954,
        "h": 3117
      },
      "displayArtworkId": "SL-IMG-8277"
    },
    {
      "id": "sl-img-8278",
      "explicitId": "sl-img-8278",
      "title": "Soundarya Lahari 71",
      "full": "assets/img/Soundarya Lahari/IMG_8278.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8278.jpg",
      "size": {
        "w": 3966,
        "h": 3129
      },
      "displayArtworkId": "SL-IMG-8278"
    },
    {
      "id": "sl-img-8279",
      "explicitId": "sl-img-8279",
      "title": "Soundarya Lahari 72",
      "full": "assets/img/Soundarya Lahari/IMG_8279.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8279.jpg",
      "size": {
        "w": 3966,
        "h": 3129
      },
      "displayArtworkId": "SL-IMG-8279"
    },
    {
      "id": "sl-img-8280",
      "explicitId": "sl-img-8280",
      "title": "Soundarya Lahari 73",
      "full": "assets/img/Soundarya Lahari/IMG_8280.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8280.jpg",
      "size": {
        "w": 3918,
        "h": 3081
      },
      "displayArtworkId": "SL-IMG-8280"
    },
    {
      "id": "sl-img-8281",
      "explicitId": "sl-img-8281",
      "title": "Soundarya Lahari 74",
      "full": "assets/img/Soundarya Lahari/IMG_8281.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8281.jpg",
      "size": {
        "w": 3942,
        "h": 3069
      },
      "displayArtworkId": "SL-IMG-8281"
    },
    {
      "id": "sl-img-8282",
      "explicitId": "sl-img-8282",
      "title": "Soundarya Lahari 75",
      "full": "assets/img/Soundarya Lahari/IMG_8282.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8282.jpg",
      "size": {
        "w": 3082,
        "h": 4132
      },
      "displayArtworkId": "SL-IMG-8282"
    },
    {
      "id": "sl-img-8284",
      "explicitId": "sl-img-8284",
      "title": "Soundarya Lahari 76",
      "full": "assets/img/Soundarya Lahari/IMG_8284.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8284.jpg",
      "size": {
        "w": 3918,
        "h": 3069
      },
      "displayArtworkId": "SL-IMG-8284"
    },
    {
      "id": "sl-img-8286",
      "explicitId": "sl-img-8286",
      "title": "Soundarya Lahari 78",
      "full": "assets/img/Soundarya Lahari/IMG_8286.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8286.jpg",
      "size": {
        "w": 2954,
        "h": 3620
      },
      "displayArtworkId": "SL-IMG-8286"
    },
    {
      "id": "sl-img-8287",
      "explicitId": "sl-img-8287",
      "title": "Soundarya Lahari 79",
      "full": "assets/img/Soundarya Lahari/IMG_8287.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8287.jpg",
      "size": {
        "w": 3129,
        "h": 3907
      },
      "displayArtworkId": "SL-IMG-8287"
    },
    {
      "id": "sl-img-8288",
      "explicitId": "sl-img-8288",
      "title": "Soundarya Lahari 80",
      "full": "assets/img/Soundarya Lahari/IMG_8288.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8288.jpg",
      "size": {
        "w": 4182,
        "h": 3249
      },
      "displayArtworkId": "SL-IMG-8288"
    },
    {
      "id": "sl-img-8289",
      "explicitId": "sl-img-8289",
      "title": "Soundarya Lahari 81",
      "full": "assets/img/Soundarya Lahari/IMG_8289.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8289.jpg",
      "size": {
        "w": 4074,
        "h": 3189
      },
      "displayArtworkId": "SL-IMG-8289"
    },
    {
      "id": "sl-img-8291",
      "explicitId": "sl-img-8291",
      "title": "Soundarya Lahari 82",
      "full": "assets/img/Soundarya Lahari/IMG_8291.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8291.jpg",
      "size": {
        "w": 3114,
        "h": 3812
      },
      "displayArtworkId": "SL-IMG-8291"
    },
    {
      "id": "sl-img-8293",
      "explicitId": "sl-img-8293",
      "title": "Soundarya Lahari 83",
      "full": "assets/img/Soundarya Lahari/IMG_8293.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8293.jpg",
      "size": {
        "w": 2970,
        "h": 3668
      },
      "displayArtworkId": "SL-IMG-8293"
    },
    {
      "id": "sl-img-8296",
      "explicitId": "sl-img-8296",
      "title": "Soundarya Lahari 85",
      "full": "assets/img/Soundarya Lahari/IMG_8296.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8296.jpg",
      "size": {
        "w": 3241,
        "h": 4132
      },
      "displayArtworkId": "SL-IMG-8296"
    },
    {
      "id": "sl-img-8298",
      "explicitId": "sl-img-8298",
      "title": "Soundarya Lahari 86",
      "full": "assets/img/Soundarya Lahari/IMG_8298.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8298.jpg",
      "size": {
        "w": 2891,
        "h": 3604
      },
      "displayArtworkId": "SL-IMG-8298"
    },
    {
      "id": "sl-img-8299",
      "explicitId": "sl-img-8299",
      "title": "Soundarya Lahari 87",
      "full": "assets/img/Soundarya Lahari/IMG_8299.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8299.jpg",
      "size": {
        "w": 2986,
        "h": 3796
      },
      "displayArtworkId": "SL-IMG-8299"
    },
    {
      "id": "sl-img-8302",
      "explicitId": "sl-img-8302",
      "title": "Soundarya Lahari 89",
      "full": "assets/img/Soundarya Lahari/IMG_8302.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8302.jpg",
      "size": {
        "w": 3966,
        "h": 3081
      },
      "displayArtworkId": "SL-IMG-8302"
    },
    {
      "id": "sl-img-8304",
      "explicitId": "sl-img-8304",
      "title": "Soundarya Lahari 90",
      "full": "assets/img/Soundarya Lahari/IMG_8304.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8304.jpg",
      "size": {
        "w": 4038,
        "h": 3237
      },
      "displayArtworkId": "SL-IMG-8304"
    },
    {
      "id": "sl-img-8305",
      "explicitId": "sl-img-8305",
      "title": "Soundarya Lahari 91",
      "full": "assets/img/Soundarya Lahari/IMG_8305.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8305.jpg",
      "size": {
        "w": 4050,
        "h": 3201
      },
      "displayArtworkId": "SL-IMG-8305"
    },
    {
      "id": "sl-img-8307",
      "explicitId": "sl-img-8307",
      "title": "Soundarya Lahari 92",
      "full": "assets/img/Soundarya Lahari/IMG_8307.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8307.jpg",
      "size": {
        "w": 4026,
        "h": 3213
      },
      "displayArtworkId": "SL-IMG-8307"
    },
    {
      "id": "sl-img-8312",
      "explicitId": "sl-img-8312",
      "title": "Soundarya Lahari 94",
      "full": "assets/img/Soundarya Lahari/IMG_8312.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8312.jpg",
      "size": {
        "w": 3870,
        "h": 3033
      },
      "displayArtworkId": "SL-IMG-8312"
    },
    {
      "id": "sl-img-8314",
      "explicitId": "sl-img-8314",
      "title": "Soundarya Lahari 95",
      "full": "assets/img/Soundarya Lahari/IMG_8314.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8314.jpg",
      "size": {
        "w": 3714,
        "h": 2973
      },
      "displayArtworkId": "SL-IMG-8314"
    },
    {
      "id": "sl-img-8317",
      "explicitId": "sl-img-8317",
      "title": "Soundarya Lahari 96",
      "full": "assets/img/Soundarya Lahari/IMG_8317.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8317.jpg",
      "size": {
        "w": 3906,
        "h": 2949
      },
      "displayArtworkId": "SL-IMG-8317"
    },
    {
      "id": "sl-img-8319",
      "explicitId": "sl-img-8319",
      "title": "Soundarya Lahari 97",
      "full": "assets/img/Soundarya Lahari/IMG_8319.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8319.jpg",
      "size": {
        "w": 3906,
        "h": 2985
      },
      "displayArtworkId": "SL-IMG-8319"
    },
    {
      "id": "sl-img-8320",
      "explicitId": "sl-img-8320",
      "title": "Soundarya Lahari 98",
      "full": "assets/img/Soundarya Lahari/IMG_8320.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8320.jpg",
      "size": {
        "w": 3930,
        "h": 3021
      },
      "displayArtworkId": "SL-IMG-8320"
    },
    {
      "id": "sl-img-8338",
      "explicitId": "sl-img-8338",
      "title": "Soundarya Lahari 99",
      "full": "assets/img/Soundarya Lahari/IMG_8338.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8338.jpg",
      "size": {
        "w": 4098,
        "h": 3201
      },
      "displayArtworkId": "SL-IMG-8338"
    },
    {
      "id": "sl-img-8339",
      "explicitId": "sl-img-8339",
      "title": "Soundarya Lahari 100",
      "full": "assets/img/Soundarya Lahari/IMG_8339.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8339.jpg",
      "size": {
        "w": 3990,
        "h": 3189
      },
      "displayArtworkId": "SL-IMG-8339"
    },
    {
      "id": "sl-img-8340",
      "explicitId": "sl-img-8340",
      "title": "Soundarya Lahari 101",
      "full": "assets/img/Soundarya Lahari/IMG_8340.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8340.jpg",
      "size": {
        "w": 3882,
        "h": 3045
      },
      "displayArtworkId": "SL-IMG-8340"
    },
    {
      "id": "sl-img-8342",
      "explicitId": "sl-img-8342",
      "title": "Soundarya Lahari 103",
      "full": "assets/img/Soundarya Lahari/IMG_8342.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8342.jpg",
      "size": {
        "w": 3161,
        "h": 3874
      },
      "displayArtworkId": "SL-IMG-8342"
    },
    {
      "id": "sl-img-8343",
      "explicitId": "sl-img-8343",
      "title": "Soundarya Lahari 104",
      "full": "assets/img/Soundarya Lahari/IMG_8343.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8343.jpg",
      "size": {
        "w": 2986,
        "h": 3748
      },
      "displayArtworkId": "SL-IMG-8343"
    },
    {
      "id": "sl-img-8344",
      "explicitId": "sl-img-8344",
      "title": "Soundarya Lahari 105",
      "full": "assets/img/Soundarya Lahari/IMG_8344.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8344.jpg",
      "size": {
        "w": 2970,
        "h": 3876
      },
      "displayArtworkId": "SL-IMG-8344"
    },
    {
      "id": "sl-img-8346",
      "explicitId": "sl-img-8346",
      "title": "Soundarya Lahari 106",
      "full": "assets/img/Soundarya Lahari/IMG_8346.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8346.jpg",
      "size": {
        "w": 4146,
        "h": 3261
      },
      "displayArtworkId": "SL-IMG-8346"
    },
    {
      "id": "sl-img-8347",
      "explicitId": "sl-img-8347",
      "title": "Soundarya Lahari 107",
      "full": "assets/img/Soundarya Lahari/IMG_8347.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8347.jpg",
      "size": {
        "w": 3978,
        "h": 3129
      },
      "displayArtworkId": "SL-IMG-8347"
    },
    {
      "id": "sl-img-8348",
      "explicitId": "sl-img-8348",
      "title": "Soundarya Lahari 108",
      "full": "assets/img/Soundarya Lahari/IMG_8348.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8348.jpg",
      "size": {
        "w": 3113,
        "h": 3812
      },
      "displayArtworkId": "SL-IMG-8348"
    },
    {
      "id": "sl-img-8349",
      "explicitId": "sl-img-8349",
      "title": "Soundarya Lahari 109",
      "full": "assets/img/Soundarya Lahari/IMG_8349.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8349.jpg",
      "size": {
        "w": 3930,
        "h": 3033
      },
      "displayArtworkId": "SL-IMG-8349"
    },
    {
      "id": "sl-img-8350",
      "explicitId": "sl-img-8350",
      "title": "Soundarya Lahari 110",
      "full": "assets/img/Soundarya Lahari/IMG_8350.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8350.jpg",
      "size": {
        "w": 3822,
        "h": 3009
      },
      "displayArtworkId": "SL-IMG-8350"
    },
    {
      "id": "sl-img-8352",
      "explicitId": "sl-img-8352",
      "title": "Soundarya Lahari 112",
      "full": "assets/img/Soundarya Lahari/IMG_8352.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8352.jpg",
      "size": {
        "w": 2970,
        "h": 3732
      },
      "displayArtworkId": "SL-IMG-8352"
    },
    {
      "id": "sl-img-8353",
      "explicitId": "sl-img-8353",
      "title": "Soundarya Lahari 113",
      "full": "assets/img/Soundarya Lahari/IMG_8353.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8353.jpg",
      "size": {
        "w": 3225,
        "h": 4067
      },
      "displayArtworkId": "SL-IMG-8353"
    },
    {
      "id": "sl-img-8760",
      "explicitId": "sl-img-8760",
      "title": "Soundarya Lahari 114",
      "full": "assets/img/Soundarya Lahari/IMG_8760.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8760.jpg",
      "size": {
        "w": 3465,
        "h": 4674
      },
      "displayArtworkId": "SL-IMG-8760"
    },
    {
      "id": "sl-img-8761",
      "explicitId": "sl-img-8761",
      "title": "Soundarya Lahari 115",
      "full": "assets/img/Soundarya Lahari/IMG_8761.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8761.jpg",
      "size": {
        "w": 3385,
        "h": 4610
      },
      "displayArtworkId": "SL-IMG-8761"
    },
    {
      "id": "sl-img-8763",
      "explicitId": "sl-img-8763",
      "title": "Soundarya Lahari 116",
      "full": "assets/img/Soundarya Lahari/IMG_8763.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8763.jpg",
      "size": {
        "w": 3369,
        "h": 2741
      },
      "displayArtworkId": "SL-IMG-8763"
    },
    {
      "id": "sl-img-8768",
      "explicitId": "sl-img-8768",
      "title": "Soundarya Lahari 119",
      "full": "assets/img/Soundarya Lahari/IMG_8768.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8768.jpg",
      "size": {
        "w": 3193,
        "h": 4084
      },
      "displayArtworkId": "SL-IMG-8768"
    },
    {
      "id": "sl-img-8769",
      "explicitId": "sl-img-8769",
      "title": "Soundarya Lahari 120",
      "full": "assets/img/Soundarya Lahari/IMG_8769.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8769.jpg",
      "size": {
        "w": 3257,
        "h": 4067
      },
      "displayArtworkId": "SL-IMG-8769"
    },
    {
      "id": "sl-img-8770",
      "explicitId": "sl-img-8770",
      "title": "Soundarya Lahari 121",
      "full": "assets/img/Soundarya Lahari/IMG_8770.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8770.jpg",
      "size": {
        "w": 3385,
        "h": 2674
      },
      "displayArtworkId": "SL-IMG-8770"
    },
    {
      "id": "sl-img-8772",
      "explicitId": "sl-img-8772",
      "title": "Soundarya Lahari 122",
      "full": "assets/img/Soundarya Lahari/IMG_8772.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8772.jpg",
      "size": {
        "w": 3066,
        "h": 3844
      },
      "displayArtworkId": "SL-IMG-8772"
    },
    {
      "id": "sl-img-8774",
      "explicitId": "sl-img-8774",
      "title": "Soundarya Lahari 123",
      "full": "assets/img/Soundarya Lahari/IMG_8774.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8774.jpg",
      "size": {
        "w": 3161,
        "h": 3939
      },
      "displayArtworkId": "SL-IMG-8774"
    },
    {
      "id": "sl-img-8776",
      "explicitId": "sl-img-8776",
      "title": "Soundarya Lahari 124",
      "full": "assets/img/Soundarya Lahari/IMG_8776.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8776.jpg",
      "size": {
        "w": 3097,
        "h": 3923
      },
      "displayArtworkId": "SL-IMG-8776"
    },
    {
      "id": "sl-img-8777",
      "explicitId": "sl-img-8777",
      "title": "Soundarya Lahari 125",
      "full": "assets/img/Soundarya Lahari/IMG_8777.jpg",
      "thumb": "assets/img/Soundarya Lahari/IMG_8777.jpg",
      "size": {
        "w": 3465,
        "h": 2355
      },
      "displayArtworkId": "SL-IMG-8777"
    }
  ],
  "abstract": [
    {
      "title": "IMG_7776",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7776.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7776.jpg?fit=690%2C517&ssl=1",
      "size": {
        "w": 690,
        "h": 517
      },
      "explicitId": "img-7776"
    },
    {
      "title": "Dhythm",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/DHYTHAM.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/DHYTHAM.jpg?fit=690%2C486&ssl=1",
      "size": {
        "w": 690,
        "h": 486
      },
      "explicitId": "dhythm"
    },
    {
      "title": "DSC03801-copy",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/DSC03801-copy.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/DSC03801-copy.jpg?fit=690%2C530&ssl=1",
      "size": {
        "w": 690,
        "h": 530
      },
      "explicitId": "dsc03801-copy"
    },
    {
      "title": "IMG_7030",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7030.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7030.jpg?fit=690%2C532&ssl=1",
      "size": {
        "w": 690,
        "h": 532
      },
      "explicitId": "img-7030"
    },
    {
      "title": "IMG_7140",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7140.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7140.jpg?fit=690%2C916&ssl=1",
      "size": {
        "w": 690,
        "h": 916
      },
      "explicitId": "img-7140"
    },
    {
      "title": "IMG_7720",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7720.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7720.jpg?fit=690%2C624&ssl=1",
      "size": {
        "w": 690,
        "h": 624
      },
      "explicitId": "img-7720"
    },
    {
      "title": "IMG_7727",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7727.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7727.jpg?fit=690%2C493&ssl=1",
      "size": {
        "w": 690,
        "h": 493
      },
      "explicitId": "img-7727"
    },
    {
      "title": "IMG_7893",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7893.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7893.jpg?fit=690%2C475&ssl=1",
      "size": {
        "w": 690,
        "h": 475
      },
      "explicitId": "img-7893"
    },
    {
      "title": "In the Depths",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IN_THE_DEPTHS.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IN_THE_DEPTHS.jpg?fit=690%2C524&ssl=1",
      "size": {
        "w": 690,
        "h": 524
      },
      "explicitId": "in-the-depths"
    },
    {
      "title": "Primery",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/PRIMERY.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/PRIMERY.jpg?fit=690%2C517&ssl=1",
      "size": {
        "w": 690,
        "h": 517
      },
      "explicitId": "primery"
    },
    {
      "title": "The Third Eye",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_THIRD_EYE.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_THIRD_EYE.jpg?fit=690%2C329&ssl=1",
      "size": {
        "w": 690,
        "h": 329
      },
      "explicitId": "the-third-eye"
    },
    {
      "title": "The Visitor",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_VISITOR.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_VISITOR.jpg?fit=690%2C954&ssl=1",
      "size": {
        "w": 690,
        "h": 954
      },
      "explicitId": "the-visitor"
    },
    {
      "title": "Untitled (Abstract) — 2022",
      "full": "assets/img/works/abstract-2022-cubist.jpg",
      "thumb": "assets/img/works/abstract-2022-cubist.jpg",
      "year": "2022",
      "explicitId": "dm-000021",
      "catalogueId": "DM-000021",
      "recordStatus": "verified",
      "notes": "Abstract · signed Machiraju 2022"
    },
    {
      "title": "Untitled (Abstract) — 2021",
      "full": "assets/img/works/abstract-2021-figure.jpg",
      "thumb": "assets/img/works/abstract-2021-figure.jpg",
      "year": "2021",
      "explicitId": "dm-000022",
      "catalogueId": "DM-000022",
      "recordStatus": "verified",
      "notes": "Abstract · signed Machiraju 2021"
    },
    {
      "title": "DHYTHAM",
      "full": "assets/img/works/abstract-3.jpg",
      "thumb": "assets/img/works/abstract-3.jpg",
      "explicitId": "dm-000004",
      "catalogueId": "DM-000004",
      "recordStatus": "verified",
      "notes": "Abstract · source image 3606 × 2542 px"
    },
    {
      "title": "Untitled — 2022",
      "full": "assets/img/works/abstract-untitled-2022.jpeg",
      "thumb": "assets/img/works/abstract-untitled-2022.jpeg",
      "explicitId": "dm-000019",
      "catalogueId": "DM-000019",
      "recordStatus": "verified",
      "notes": "Abstract · acrylic on canvas · not framed · 4–5 ft"
    },
    {
      "title": "Revolt",
      "full": "assets/img/works/revolt-1970.jpeg",
      "thumb": "assets/img/works/revolt-1970.jpeg",
      "explicitId": "dm-000020",
      "catalogueId": "DM-000020",
      "recordStatus": "verified",
      "notes": "Abstract · oil on canvas · framed · 1970 · 2-212 as supplied"
    },
    {
      "title": "Untitled (Abstract) — 2022",
      "full": "assets/img/works/abstract-2022-cubist.jpg",
      "thumb": "assets/img/works/abstract-2022-cubist.jpg",
      "year": "2022",
      "explicitId": "dm-000021",
      "catalogueId": "DM-000021",
      "recordStatus": "verified",
      "notes": "Abstract · signed Machiraju 2022"
    },
    {
      "title": "Untitled (Abstract) — 2021",
      "full": "assets/img/works/abstract-2021-figure.jpg",
      "thumb": "assets/img/works/abstract-2021-figure.jpg",
      "year": "2021",
      "explicitId": "dm-000022",
      "catalogueId": "DM-000022",
      "recordStatus": "verified",
      "notes": "Abstract · signed Machiraju 2021"
    },
    {
      "title": "DSC03805",
      "full": "assets/img/abstract/DSC03805.jpg",
      "thumb": "assets/img/abstract/DSC03805.jpg",
      "size": {
        "w": 3536,
        "h": 4680
      },
      "year": "",
      "explicitId": "dsc03805"
    },
    {
      "title": "DSC03811",
      "full": "assets/img/abstract/DSC03811.jpg",
      "thumb": "assets/img/abstract/DSC03811.jpg",
      "size": {
        "w": 4832,
        "h": 3880
      },
      "year": "",
      "explicitId": "dsc03811"
    },
    {
      "title": "DSC03813",
      "full": "assets/img/abstract/DSC03813.jpg",
      "thumb": "assets/img/abstract/DSC03813.jpg",
      "size": {
        "w": 4296,
        "h": 5361
      },
      "year": "",
      "explicitId": "dsc03813"
    },
    {
      "title": "DSC03816",
      "full": "assets/img/abstract/DSC03816.jpg",
      "thumb": "assets/img/abstract/DSC03816.jpg",
      "size": {
        "w": 6048,
        "h": 4856
      },
      "year": "",
      "explicitId": "dsc03816"
    },
    {
      "title": "DSC03820",
      "full": "assets/img/abstract/DSC03820.jpg",
      "thumb": "assets/img/abstract/DSC03820.jpg",
      "size": {
        "w": 3648,
        "h": 4712
      },
      "year": "",
      "explicitId": "dsc03820"
    },
    {
      "title": "DSC03822",
      "full": "assets/img/abstract/DSC03822.jpg",
      "thumb": "assets/img/abstract/DSC03822.jpg",
      "size": {
        "w": 5648,
        "h": 4488
      },
      "year": "",
      "explicitId": "dsc03822"
    },
    {
      "title": "Great Psyfer",
      "full": "assets/img/abstract/GREAT_PSYFER.jpg",
      "thumb": "assets/img/abstract/GREAT_PSYFER.jpg",
      "size": {
        "w": 4326,
        "h": 2457
      },
      "year": "",
      "explicitId": "great-psyfer"
    },
    {
      "title": "IMG_6995",
      "full": "assets/img/abstract/IMG_6995.jpg",
      "thumb": "assets/img/abstract/IMG_6995.jpg",
      "size": {
        "w": 2344,
        "h": 3464
      },
      "year": "",
      "explicitId": "img-6995"
    },
    {
      "title": "IMG_6999",
      "full": "assets/img/abstract/IMG_6999.jpg",
      "thumb": "assets/img/abstract/IMG_6999.jpg",
      "size": {
        "w": 2619,
        "h": 3108
      },
      "year": "",
      "explicitId": "img-6999"
    },
    {
      "title": "IMG_7002",
      "full": "assets/img/abstract/IMG_7002.jpg",
      "thumb": "assets/img/abstract/IMG_7002.jpg",
      "size": {
        "w": 2331,
        "h": 3492
      },
      "year": "",
      "explicitId": "img-7002"
    },
    {
      "title": "IMG_7004",
      "full": "assets/img/abstract/IMG_7004.jpg",
      "thumb": "assets/img/abstract/IMG_7004.jpg",
      "size": {
        "w": 3018,
        "h": 3780
      },
      "year": "",
      "explicitId": "img-7004"
    },
    {
      "title": "IMG_7007",
      "full": "assets/img/abstract/IMG_7007.jpg",
      "thumb": "assets/img/abstract/IMG_7007.jpg",
      "size": {
        "w": 3353,
        "h": 4211
      },
      "year": "",
      "explicitId": "img-7007"
    },
    {
      "title": "IMG_7027",
      "full": "assets/img/abstract/IMG_7027.jpg",
      "thumb": "assets/img/abstract/IMG_7027.jpg",
      "size": {
        "w": 3305,
        "h": 4786
      },
      "year": "",
      "explicitId": "img-7027"
    },
    {
      "title": "IMG_7033",
      "full": "assets/img/abstract/IMG_7033.jpg",
      "thumb": "assets/img/abstract/IMG_7033.jpg",
      "size": {
        "w": 2843,
        "h": 3492
      },
      "year": "",
      "explicitId": "img-7033"
    },
    {
      "title": "IMG_7034",
      "full": "assets/img/abstract/IMG_7034.jpg",
      "thumb": "assets/img/abstract/IMG_7034.jpg",
      "size": {
        "w": 3465,
        "h": 5202
      },
      "year": "",
      "explicitId": "img-7034"
    },
    {
      "title": "IMG_7035",
      "full": "assets/img/abstract/IMG_7035.jpg",
      "thumb": "assets/img/abstract/IMG_7035.jpg",
      "size": {
        "w": 2843,
        "h": 3540
      },
      "year": "",
      "explicitId": "img-7035"
    },
    {
      "title": "IMG_7057",
      "full": "assets/img/abstract/IMG_7057.jpg",
      "thumb": "assets/img/abstract/IMG_7057.jpg",
      "size": {
        "w": 5202,
        "h": 2266
      },
      "year": "",
      "explicitId": "img-7057"
    },
    {
      "title": "IMG_7064",
      "full": "assets/img/abstract/IMG_7064.jpg",
      "thumb": "assets/img/abstract/IMG_7064.jpg",
      "size": {
        "w": 2204,
        "h": 5042
      },
      "year": "",
      "explicitId": "img-7064"
    },
    {
      "title": "IMG_7065",
      "full": "assets/img/abstract/IMG_7065.jpg",
      "thumb": "assets/img/abstract/IMG_7065.jpg",
      "size": {
        "w": 2092,
        "h": 5042
      },
      "year": "",
      "explicitId": "img-7065"
    },
    {
      "title": "IMG_7073",
      "full": "assets/img/abstract/IMG_7073.jpg",
      "thumb": "assets/img/abstract/IMG_7073.jpg",
      "size": {
        "w": 2156,
        "h": 5042
      },
      "year": "",
      "explicitId": "img-7073"
    },
    {
      "title": "IMG_7074",
      "full": "assets/img/abstract/IMG_7074.jpg",
      "thumb": "assets/img/abstract/IMG_7074.jpg",
      "size": {
        "w": 5046,
        "h": 2170
      },
      "year": "",
      "explicitId": "img-7074"
    },
    {
      "title": "IMG_7075",
      "full": "assets/img/abstract/IMG_7075.jpg",
      "thumb": "assets/img/abstract/IMG_7075.jpg",
      "size": {
        "w": 5202,
        "h": 2229
      },
      "year": "",
      "explicitId": "img-7075"
    },
    {
      "title": "IMG_7136",
      "full": "assets/img/abstract/IMG_7136.jpg",
      "thumb": "assets/img/abstract/IMG_7136.jpg",
      "size": {
        "w": 2132,
        "h": 4970
      },
      "year": "",
      "explicitId": "img-7136"
    },
    {
      "title": "IMG_7141",
      "full": "assets/img/abstract/IMG_7141.jpg",
      "thumb": "assets/img/abstract/IMG_7141.jpg",
      "size": {
        "w": 3177,
        "h": 4243
      },
      "year": "",
      "explicitId": "img-7141"
    },
    {
      "title": "IMG_7142",
      "full": "assets/img/abstract/IMG_7142.jpg",
      "thumb": "assets/img/abstract/IMG_7142.jpg",
      "size": {
        "w": 5106,
        "h": 2254
      },
      "year": "",
      "explicitId": "img-7142"
    },
    {
      "title": "IMG_7145",
      "full": "assets/img/abstract/IMG_7145.jpg",
      "thumb": "assets/img/abstract/IMG_7145.jpg",
      "size": {
        "w": 5202,
        "h": 2182
      },
      "year": "",
      "explicitId": "img-7145"
    },
    {
      "title": "IMG_7146",
      "full": "assets/img/abstract/IMG_7146.jpg",
      "thumb": "assets/img/abstract/IMG_7146.jpg",
      "size": {
        "w": 2060,
        "h": 4930
      },
      "year": "",
      "explicitId": "img-7146"
    },
    {
      "title": "IMG_7147",
      "full": "assets/img/abstract/IMG_7147.jpg",
      "thumb": "assets/img/abstract/IMG_7147.jpg",
      "size": {
        "w": 4914,
        "h": 2086
      },
      "year": "",
      "explicitId": "img-7147"
    },
    {
      "title": "IMG_7148",
      "full": "assets/img/abstract/IMG_7148.jpg",
      "thumb": "assets/img/abstract/IMG_7148.jpg",
      "size": {
        "w": 5202,
        "h": 2194
      },
      "year": "",
      "explicitId": "img-7148"
    },
    {
      "title": "IMG_7149",
      "full": "assets/img/abstract/IMG_7149.jpg",
      "thumb": "assets/img/abstract/IMG_7149.jpg",
      "size": {
        "w": 4926,
        "h": 2122
      },
      "year": "",
      "explicitId": "img-7149"
    },
    {
      "title": "IMG_7156",
      "full": "assets/img/abstract/IMG_7156.jpg",
      "thumb": "assets/img/abstract/IMG_7156.jpg",
      "size": {
        "w": 5118,
        "h": 2194
      },
      "year": "",
      "explicitId": "img-7156"
    },
    {
      "title": "IMG_7157",
      "full": "assets/img/abstract/IMG_7157.jpg",
      "thumb": "assets/img/abstract/IMG_7157.jpg",
      "size": {
        "w": 4926,
        "h": 2110
      },
      "year": "",
      "explicitId": "img-7157"
    },
    {
      "title": "IMG_7163",
      "full": "assets/img/abstract/IMG_7163.jpg",
      "thumb": "assets/img/abstract/IMG_7163.jpg",
      "size": {
        "w": 2092,
        "h": 5202
      },
      "year": "",
      "explicitId": "img-7163"
    },
    {
      "title": "IMG_7165",
      "full": "assets/img/abstract/IMG_7165.jpg",
      "thumb": "assets/img/abstract/IMG_7165.jpg",
      "size": {
        "w": 5058,
        "h": 2158
      },
      "year": "",
      "explicitId": "img-7165"
    },
    {
      "title": "IMG_7166",
      "full": "assets/img/abstract/IMG_7166.jpg",
      "thumb": "assets/img/abstract/IMG_7166.jpg",
      "size": {
        "w": 4962,
        "h": 2074
      },
      "year": "",
      "explicitId": "img-7166"
    },
    {
      "title": "IMG_7167",
      "full": "assets/img/abstract/IMG_7167.jpg",
      "thumb": "assets/img/abstract/IMG_7167.jpg",
      "size": {
        "w": 4998,
        "h": 2098
      },
      "year": "",
      "explicitId": "img-7167"
    },
    {
      "title": "IMG_7184",
      "full": "assets/img/abstract/IMG_7184.jpg",
      "thumb": "assets/img/abstract/IMG_7184.jpg",
      "size": {
        "w": 4854,
        "h": 1991
      },
      "year": "",
      "explicitId": "img-7184"
    },
    {
      "title": "IMG_7186",
      "full": "assets/img/abstract/IMG_7186.jpg",
      "thumb": "assets/img/abstract/IMG_7186.jpg",
      "size": {
        "w": 2044,
        "h": 4882
      },
      "year": "",
      "explicitId": "img-7186"
    },
    {
      "title": "IMG_7188",
      "full": "assets/img/abstract/IMG_7188.jpg",
      "thumb": "assets/img/abstract/IMG_7188.jpg",
      "size": {
        "w": 4782,
        "h": 1979
      },
      "year": "",
      "explicitId": "img-7188"
    },
    {
      "title": "IMG_7201",
      "full": "assets/img/abstract/IMG_7201.jpg",
      "thumb": "assets/img/abstract/IMG_7201.jpg",
      "size": {
        "w": 3270,
        "h": 2613
      },
      "year": "",
      "explicitId": "img-7201"
    },
    {
      "title": "IMG_7203",
      "full": "assets/img/abstract/IMG_7203.jpg",
      "thumb": "assets/img/abstract/IMG_7203.jpg",
      "size": {
        "w": 4278,
        "h": 2889
      },
      "year": "",
      "explicitId": "img-7203"
    },
    {
      "title": "IMG_7205",
      "full": "assets/img/abstract/IMG_7205.jpg",
      "thumb": "assets/img/abstract/IMG_7205.jpg",
      "size": {
        "w": 4266,
        "h": 2805
      },
      "year": "",
      "explicitId": "img-7205"
    },
    {
      "title": "IMG_7229",
      "full": "assets/img/abstract/IMG_7229.jpg",
      "thumb": "assets/img/abstract/IMG_7229.jpg",
      "size": {
        "w": 4074,
        "h": 2949
      },
      "year": "",
      "explicitId": "img-7229"
    },
    {
      "title": "IMG_7270",
      "full": "assets/img/abstract/IMG_7270.jpg",
      "thumb": "assets/img/abstract/IMG_7270.jpg",
      "size": {
        "w": 4098,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7270"
    },
    {
      "title": "IMG_7280",
      "full": "assets/img/abstract/IMG_7280.jpg",
      "thumb": "assets/img/abstract/IMG_7280.jpg",
      "size": {
        "w": 3337,
        "h": 4323
      },
      "year": "",
      "explicitId": "img-7280"
    },
    {
      "title": "IMG_7524",
      "full": "assets/img/abstract/IMG_7524.jpg",
      "thumb": "assets/img/abstract/IMG_7524.jpg",
      "size": {
        "w": 3894,
        "h": 2853
      },
      "year": "",
      "explicitId": "img-7524"
    },
    {
      "title": "IMG_7530",
      "full": "assets/img/abstract/IMG_7530.jpg",
      "thumb": "assets/img/abstract/IMG_7530.jpg",
      "size": {
        "w": 3930,
        "h": 3153
      },
      "year": "",
      "explicitId": "img-7530"
    },
    {
      "title": "IMG_7542",
      "full": "assets/img/abstract/IMG_7542.jpg",
      "thumb": "assets/img/abstract/IMG_7542.jpg",
      "size": {
        "w": 4662,
        "h": 3405
      },
      "year": "",
      "explicitId": "img-7542"
    },
    {
      "title": "IMG_7576",
      "full": "assets/img/abstract/IMG_7576.jpg",
      "thumb": "assets/img/abstract/IMG_7576.jpg",
      "size": {
        "w": 3193,
        "h": 4435
      },
      "year": "",
      "explicitId": "img-7576"
    },
    {
      "title": "IMG_7578",
      "full": "assets/img/abstract/IMG_7578.jpg",
      "thumb": "assets/img/abstract/IMG_7578.jpg",
      "size": {
        "w": 4122,
        "h": 2997
      },
      "year": "",
      "explicitId": "img-7578"
    },
    {
      "title": "IMG_7582",
      "full": "assets/img/abstract/IMG_7582.jpg",
      "thumb": "assets/img/abstract/IMG_7582.jpg",
      "size": {
        "w": 4806,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7582"
    },
    {
      "title": "IMG_7583",
      "full": "assets/img/abstract/IMG_7583.jpg",
      "thumb": "assets/img/abstract/IMG_7583.jpg",
      "size": {
        "w": 3241,
        "h": 4418
      },
      "year": "",
      "explicitId": "img-7583"
    },
    {
      "title": "IMG_7588",
      "full": "assets/img/abstract/IMG_7588.jpg",
      "thumb": "assets/img/abstract/IMG_7588.jpg",
      "size": {
        "w": 4638,
        "h": 3141
      },
      "year": "",
      "explicitId": "img-7588"
    },
    {
      "title": "IMG_7593",
      "full": "assets/img/abstract/IMG_7593.jpg",
      "thumb": "assets/img/abstract/IMG_7593.jpg",
      "size": {
        "w": 3465,
        "h": 4626
      },
      "year": "",
      "explicitId": "img-7593"
    },
    {
      "title": "IMG_7594",
      "full": "assets/img/abstract/IMG_7594.jpg",
      "thumb": "assets/img/abstract/IMG_7594.jpg",
      "size": {
        "w": 3241,
        "h": 4578
      },
      "year": "",
      "explicitId": "img-7594"
    },
    {
      "title": "IMG_7596",
      "full": "assets/img/abstract/IMG_7596.jpg",
      "thumb": "assets/img/abstract/IMG_7596.jpg",
      "size": {
        "w": 3353,
        "h": 4515
      },
      "year": "",
      "explicitId": "img-7596"
    },
    {
      "title": "IMG_7598",
      "full": "assets/img/abstract/IMG_7598.jpg",
      "thumb": "assets/img/abstract/IMG_7598.jpg",
      "size": {
        "w": 4866,
        "h": 2925
      },
      "year": "",
      "explicitId": "img-7598"
    },
    {
      "title": "IMG_7604",
      "full": "assets/img/abstract/IMG_7604.jpg",
      "thumb": "assets/img/abstract/IMG_7604.jpg",
      "size": {
        "w": 4110,
        "h": 3189
      },
      "year": "",
      "explicitId": "img-7604"
    },
    {
      "title": "IMG_7618",
      "full": "assets/img/abstract/IMG_7618.jpg",
      "thumb": "assets/img/abstract/IMG_7618.jpg",
      "size": {
        "w": 4326,
        "h": 3213
      },
      "year": "",
      "explicitId": "img-7618"
    },
    {
      "title": "IMG_7621",
      "full": "assets/img/abstract/IMG_7621.jpg",
      "thumb": "assets/img/abstract/IMG_7621.jpg",
      "size": {
        "w": 3177,
        "h": 4514
      },
      "year": "",
      "explicitId": "img-7621"
    },
    {
      "title": "IMG_7626",
      "full": "assets/img/abstract/IMG_7626.jpg",
      "thumb": "assets/img/abstract/IMG_7626.jpg",
      "size": {
        "w": 4374,
        "h": 3297
      },
      "year": "",
      "explicitId": "img-7626"
    },
    {
      "title": "IMG_7721",
      "full": "assets/img/abstract/IMG_7721.jpg",
      "thumb": "assets/img/abstract/IMG_7721.jpg",
      "size": {
        "w": 3990,
        "h": 3345
      },
      "year": "",
      "explicitId": "img-7721"
    },
    {
      "title": "IMG_7722",
      "full": "assets/img/abstract/IMG_7722.jpg",
      "thumb": "assets/img/abstract/IMG_7722.jpg",
      "size": {
        "w": 5070,
        "h": 3057
      },
      "year": "",
      "explicitId": "img-7722"
    },
    {
      "title": "IMG_7724",
      "full": "assets/img/abstract/IMG_7724.jpg",
      "thumb": "assets/img/abstract/IMG_7724.jpg",
      "size": {
        "w": 5070,
        "h": 3249
      },
      "year": "",
      "explicitId": "img-7724"
    },
    {
      "title": "IMG_7725",
      "full": "assets/img/abstract/IMG_7725.jpg",
      "thumb": "assets/img/abstract/IMG_7725.jpg",
      "size": {
        "w": 4230,
        "h": 3357
      },
      "year": "",
      "explicitId": "img-7725"
    },
    {
      "title": "IMG_7726",
      "full": "assets/img/abstract/IMG_7726.jpg",
      "thumb": "assets/img/abstract/IMG_7726.jpg",
      "size": {
        "w": 4458,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7726"
    },
    {
      "title": "IMG_7728",
      "full": "assets/img/abstract/IMG_7728.jpg",
      "thumb": "assets/img/abstract/IMG_7728.jpg",
      "size": {
        "w": 4986,
        "h": 2517
      },
      "year": "",
      "explicitId": "img-7728"
    },
    {
      "title": "IMG_7729",
      "full": "assets/img/abstract/IMG_7729.jpg",
      "thumb": "assets/img/abstract/IMG_7729.jpg",
      "size": {
        "w": 3369,
        "h": 4946
      },
      "year": "",
      "explicitId": "img-7729"
    },
    {
      "title": "IMG_7733",
      "full": "assets/img/abstract/IMG_7733.jpg",
      "thumb": "assets/img/abstract/IMG_7733.jpg",
      "size": {
        "w": 4386,
        "h": 3285
      },
      "year": "",
      "explicitId": "img-7733"
    },
    {
      "title": "IMG_7774",
      "full": "assets/img/abstract/IMG_7774.jpg",
      "thumb": "assets/img/abstract/IMG_7774.jpg",
      "size": {
        "w": 4302,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7774"
    },
    {
      "title": "IMG_7895",
      "full": "assets/img/abstract/IMG_7895.jpg",
      "thumb": "assets/img/abstract/IMG_7895.jpg",
      "size": {
        "w": 4554,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7895"
    },
    {
      "title": "IMG_7904",
      "full": "assets/img/abstract/IMG_7904.jpg",
      "thumb": "assets/img/abstract/IMG_7904.jpg",
      "size": {
        "w": 4566,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7904"
    },
    {
      "title": "IMG_7906",
      "full": "assets/img/abstract/IMG_7906.jpg",
      "thumb": "assets/img/abstract/IMG_7906.jpg",
      "size": {
        "w": 4794,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7906"
    },
    {
      "title": "IMG_7908",
      "full": "assets/img/abstract/IMG_7908.jpg",
      "thumb": "assets/img/abstract/IMG_7908.jpg",
      "size": {
        "w": 4746,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7908"
    },
    {
      "title": "IMG_7909",
      "full": "assets/img/abstract/IMG_7909.jpg",
      "thumb": "assets/img/abstract/IMG_7909.jpg",
      "size": {
        "w": 4830,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7909"
    },
    {
      "title": "IMG_7911",
      "full": "assets/img/abstract/IMG_7911.jpg",
      "thumb": "assets/img/abstract/IMG_7911.jpg",
      "size": {
        "w": 4794,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7911"
    },
    {
      "title": "IMG_7912",
      "full": "assets/img/abstract/IMG_7912.jpg",
      "thumb": "assets/img/abstract/IMG_7912.jpg",
      "size": {
        "w": 4998,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7912"
    },
    {
      "title": "IMG_7913",
      "full": "assets/img/abstract/IMG_7913.jpg",
      "thumb": "assets/img/abstract/IMG_7913.jpg",
      "size": {
        "w": 4542,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7913"
    },
    {
      "title": "IMG_7915",
      "full": "assets/img/abstract/IMG_7915.jpg",
      "thumb": "assets/img/abstract/IMG_7915.jpg",
      "size": {
        "w": 4746,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7915"
    },
    {
      "title": "The Enchanting",
      "full": "assets/img/abstract/THE_ENCHANTING.jpg",
      "thumb": "assets/img/abstract/THE_ENCHANTING.jpg",
      "size": {
        "w": 5202,
        "h": 3465
      },
      "year": "",
      "explicitId": "the-enchanting"
    },
    {
      "title": "The Enterity",
      "full": "assets/img/abstract/THE_ENTERITY.jpg",
      "thumb": "assets/img/abstract/THE_ENTERITY.jpg",
      "size": {
        "w": 3465,
        "h": 5202
      },
      "year": "",
      "explicitId": "the-enterity"
    },
    {
      "title": "The Fact",
      "full": "assets/img/abstract/THE_FACT.jpg",
      "thumb": "assets/img/abstract/THE_FACT.jpg",
      "size": {
        "w": 2859,
        "h": 4099
      },
      "year": "",
      "explicitId": "the-fact"
    },
    {
      "title": "The Mair Of Thougths",
      "full": "assets/img/abstract/THE_MAIR_OF_THOUGTHS.jpg",
      "thumb": "assets/img/abstract/THE_MAIR_OF_THOUGTHS.jpg",
      "size": {
        "w": 3990,
        "h": 2602
      },
      "year": "",
      "explicitId": "the-mair-of-thougths"
    },
    {
      "title": "The Swiftness",
      "full": "assets/img/abstract/THE_SWIFTNESS.jpg",
      "thumb": "assets/img/abstract/THE_SWIFTNESS.jpg",
      "size": {
        "w": 5082,
        "h": 2661
      },
      "year": "",
      "explicitId": "the-swiftness"
    },
    {
      "title": "Twins",
      "full": "assets/img/abstract/TWINS.jpg",
      "thumb": "assets/img/abstract/TWINS.jpg",
      "size": {
        "w": 3465,
        "h": 4099
      },
      "year": "",
      "explicitId": "twins"
    }
  ],
  "colors": [
    {
      "title": "IMG_7770",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7770.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7770.jpg?fit=690%2C543&ssl=1",
      "size": {
        "w": 690,
        "h": 543
      },
      "explicitId": "img-7770"
    },
    {
      "title": "BLUE_GODDESS",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/BLUE_GODDESS.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/BLUE_GODDESS.jpg?fit=690%2C604&ssl=1",
      "notes": "Colors · source image 3354 × 2937 px",
      "size": {
        "w": 690,
        "h": 604
      },
      "explicitId": "blue-goddess",
      "catalogueId": "DM-000017",
      "recordStatus": "verified"
    },
    {
      "title": "Blue in Blue",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/BLUE_IN_BLUE.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/BLUE_IN_BLUE.jpg?fit=690%2C243&ssl=1",
      "size": {
        "w": 690,
        "h": 243
      },
      "explicitId": "blue-in-blue"
    },
    {
      "title": "Colour Nude",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/COLOUR_NUDE.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/COLOUR_NUDE.jpg?fit=690%2C983&ssl=1",
      "size": {
        "w": 690,
        "h": 983
      },
      "explicitId": "colour-nude"
    },
    {
      "title": "Dejection",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/DEJECTION.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/DEJECTION.jpg?fit=690%2C454&ssl=1",
      "size": {
        "w": 690,
        "h": 454
      },
      "explicitId": "dejection"
    },
    {
      "title": "He in the Yellows",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/HE_IN_THE_YELLOWS.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/HE_IN_THE_YELLOWS.jpg?fit=690%2C473&ssl=1",
      "size": {
        "w": 690,
        "h": 473
      },
      "explicitId": "he-in-the-yellows"
    },
    {
      "title": "The Blue Way",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_BLUE_WAY.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_BLUE_WAY.jpg?fit=690%2C728&ssl=1",
      "size": {
        "w": 690,
        "h": 728
      },
      "explicitId": "the-blue-way"
    },
    {
      "title": "The Delve",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_DELVE.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_DELVE.jpg?fit=690%2C388&ssl=1",
      "size": {
        "w": 690,
        "h": 388
      },
      "explicitId": "the-delve"
    },
    {
      "title": "The Window Pane",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_WINDOW_PANE.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_WINDOW_PANE.jpg?fit=690%2C539&ssl=1",
      "size": {
        "w": 690,
        "h": 539
      },
      "explicitId": "the-window-pane"
    },
    {
      "title": "Those Blues",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THOSE_BLUES.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THOSE_BLUES.jpg?fit=690%2C456&ssl=1",
      "size": {
        "w": 690,
        "h": 456
      },
      "explicitId": "those-blues"
    },
    {
      "title": "IMG_7769",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7769.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7769.jpg?fit=690%2C547&ssl=1",
      "size": {
        "w": 690,
        "h": 547
      },
      "explicitId": "img-7769"
    },
    {
      "title": "IMG_7791",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7791.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7791.jpg?fit=690%2C951&ssl=1",
      "size": {
        "w": 690,
        "h": 951
      },
      "explicitId": "img-7791"
    },
    {
      "title": "IMG_7045",
      "full": "assets/img/colors/IMG_7045.jpg",
      "thumb": "assets/img/colors/IMG_7045.jpg",
      "size": {
        "w": 2204,
        "h": 5090
      },
      "year": "",
      "explicitId": "img-7045"
    },
    {
      "title": "IMG_7048",
      "full": "assets/img/colors/IMG_7048.jpg",
      "thumb": "assets/img/colors/IMG_7048.jpg",
      "size": {
        "w": 4926,
        "h": 2134
      },
      "year": "",
      "explicitId": "img-7048"
    },
    {
      "title": "IMG_7049",
      "full": "assets/img/colors/IMG_7049.jpg",
      "thumb": "assets/img/colors/IMG_7049.jpg",
      "size": {
        "w": 2203,
        "h": 5058
      },
      "year": "",
      "explicitId": "img-7049"
    },
    {
      "title": "IMG_7050",
      "full": "assets/img/colors/IMG_7050.jpg",
      "thumb": "assets/img/colors/IMG_7050.jpg",
      "size": {
        "w": 2203,
        "h": 5090
      },
      "year": "",
      "explicitId": "img-7050"
    },
    {
      "title": "IMG_7051",
      "full": "assets/img/colors/IMG_7051.jpg",
      "thumb": "assets/img/colors/IMG_7051.jpg",
      "size": {
        "w": 4986,
        "h": 2170
      },
      "year": "",
      "explicitId": "img-7051"
    },
    {
      "title": "IMG_7052",
      "full": "assets/img/colors/IMG_7052.jpg",
      "thumb": "assets/img/colors/IMG_7052.jpg",
      "size": {
        "w": 5070,
        "h": 2254
      },
      "year": "",
      "explicitId": "img-7052"
    },
    {
      "title": "IMG_7053",
      "full": "assets/img/colors/IMG_7053.jpg",
      "thumb": "assets/img/colors/IMG_7053.jpg",
      "size": {
        "w": 4974,
        "h": 2206
      },
      "year": "",
      "explicitId": "img-7053"
    },
    {
      "title": "IMG_7054",
      "full": "assets/img/colors/IMG_7054.jpg",
      "thumb": "assets/img/colors/IMG_7054.jpg",
      "size": {
        "w": 5202,
        "h": 2266
      },
      "year": "",
      "explicitId": "img-7054"
    },
    {
      "title": "IMG_7055",
      "full": "assets/img/colors/IMG_7055.jpg",
      "thumb": "assets/img/colors/IMG_7055.jpg",
      "size": {
        "w": 2315,
        "h": 5122
      },
      "year": "",
      "explicitId": "img-7055"
    },
    {
      "title": "IMG_7056",
      "full": "assets/img/colors/IMG_7056.jpg",
      "thumb": "assets/img/colors/IMG_7056.jpg",
      "size": {
        "w": 5142,
        "h": 2290
      },
      "year": "",
      "explicitId": "img-7056"
    },
    {
      "title": "IMG_7058",
      "full": "assets/img/colors/IMG_7058.jpg",
      "thumb": "assets/img/colors/IMG_7058.jpg",
      "size": {
        "w": 5202,
        "h": 2242
      },
      "year": "",
      "explicitId": "img-7058"
    },
    {
      "title": "IMG_7060",
      "full": "assets/img/colors/IMG_7060.jpg",
      "thumb": "assets/img/colors/IMG_7060.jpg",
      "size": {
        "w": 4926,
        "h": 2098
      },
      "year": "",
      "explicitId": "img-7060"
    },
    {
      "title": "IMG_7061",
      "full": "assets/img/colors/IMG_7061.jpg",
      "thumb": "assets/img/colors/IMG_7061.jpg",
      "size": {
        "w": 2219,
        "h": 5090
      },
      "year": "",
      "explicitId": "img-7061"
    },
    {
      "title": "IMG_7062",
      "full": "assets/img/colors/IMG_7062.jpg",
      "thumb": "assets/img/colors/IMG_7062.jpg",
      "size": {
        "w": 4866,
        "h": 2063
      },
      "year": "",
      "explicitId": "img-7062"
    },
    {
      "title": "IMG_7063",
      "full": "assets/img/colors/IMG_7063.jpg",
      "thumb": "assets/img/colors/IMG_7063.jpg",
      "size": {
        "w": 2156,
        "h": 5010
      },
      "year": "",
      "explicitId": "img-7063"
    },
    {
      "title": "IMG_7066",
      "full": "assets/img/colors/IMG_7066.jpg",
      "thumb": "assets/img/colors/IMG_7066.jpg",
      "size": {
        "w": 5154,
        "h": 2254
      },
      "year": "",
      "explicitId": "img-7066"
    },
    {
      "title": "IMG_7067",
      "full": "assets/img/colors/IMG_7067.jpg",
      "thumb": "assets/img/colors/IMG_7067.jpg",
      "size": {
        "w": 4962,
        "h": 2158
      },
      "year": "",
      "explicitId": "img-7067"
    },
    {
      "title": "IMG_7069",
      "full": "assets/img/colors/IMG_7069.jpg",
      "thumb": "assets/img/colors/IMG_7069.jpg",
      "size": {
        "w": 2028,
        "h": 4866
      },
      "year": "",
      "explicitId": "img-7069"
    },
    {
      "title": "IMG_7070",
      "full": "assets/img/colors/IMG_7070.jpg",
      "thumb": "assets/img/colors/IMG_7070.jpg",
      "size": {
        "w": 2092,
        "h": 4834
      },
      "year": "",
      "explicitId": "img-7070"
    },
    {
      "title": "IMG_7071",
      "full": "assets/img/colors/IMG_7071.jpg",
      "thumb": "assets/img/colors/IMG_7071.jpg",
      "size": {
        "w": 2153,
        "h": 5010
      },
      "year": "",
      "explicitId": "img-7071"
    },
    {
      "title": "IMG_7072",
      "full": "assets/img/colors/IMG_7072.jpg",
      "thumb": "assets/img/colors/IMG_7072.jpg",
      "size": {
        "w": 5046,
        "h": 2098
      },
      "year": "",
      "explicitId": "img-7072"
    },
    {
      "title": "IMG_7091",
      "full": "assets/img/colors/IMG_7091.jpg",
      "thumb": "assets/img/colors/IMG_7091.jpg",
      "size": {
        "w": 4866,
        "h": 2051
      },
      "year": "",
      "explicitId": "img-7091"
    },
    {
      "title": "IMG_7092",
      "full": "assets/img/colors/IMG_7092.jpg",
      "thumb": "assets/img/colors/IMG_7092.jpg",
      "size": {
        "w": 4890,
        "h": 2087
      },
      "year": "",
      "explicitId": "img-7092"
    },
    {
      "title": "IMG_7093",
      "full": "assets/img/colors/IMG_7093.jpg",
      "thumb": "assets/img/colors/IMG_7093.jpg",
      "size": {
        "w": 4950,
        "h": 2133
      },
      "year": "",
      "explicitId": "img-7093"
    },
    {
      "title": "IMG_7094",
      "full": "assets/img/colors/IMG_7094.jpg",
      "thumb": "assets/img/colors/IMG_7094.jpg",
      "size": {
        "w": 4614,
        "h": 1991
      },
      "year": "",
      "explicitId": "img-7094"
    },
    {
      "title": "IMG_7095",
      "full": "assets/img/colors/IMG_7095.jpg",
      "thumb": "assets/img/colors/IMG_7095.jpg",
      "size": {
        "w": 5106,
        "h": 2122
      },
      "year": "",
      "explicitId": "img-7095"
    },
    {
      "title": "IMG_7096",
      "full": "assets/img/colors/IMG_7096.jpg",
      "thumb": "assets/img/colors/IMG_7096.jpg",
      "size": {
        "w": 4938,
        "h": 2171
      },
      "year": "",
      "explicitId": "img-7096"
    },
    {
      "title": "IMG_7097",
      "full": "assets/img/colors/IMG_7097.jpg",
      "thumb": "assets/img/colors/IMG_7097.jpg",
      "size": {
        "w": 5010,
        "h": 2109
      },
      "year": "",
      "explicitId": "img-7097"
    },
    {
      "title": "IMG_7098",
      "full": "assets/img/colors/IMG_7098.jpg",
      "thumb": "assets/img/colors/IMG_7098.jpg",
      "size": {
        "w": 1996,
        "h": 4611
      },
      "year": "",
      "explicitId": "img-7098"
    },
    {
      "title": "IMG_7100",
      "full": "assets/img/colors/IMG_7100.jpg",
      "thumb": "assets/img/colors/IMG_7100.jpg",
      "size": {
        "w": 2108,
        "h": 4994
      },
      "year": "",
      "explicitId": "img-7100"
    },
    {
      "title": "IMG_7101",
      "full": "assets/img/colors/IMG_7101.jpg",
      "thumb": "assets/img/colors/IMG_7101.jpg",
      "size": {
        "w": 2137,
        "h": 5026
      },
      "year": "",
      "explicitId": "img-7101"
    },
    {
      "title": "IMG_7102",
      "full": "assets/img/colors/IMG_7102.jpg",
      "thumb": "assets/img/colors/IMG_7102.jpg",
      "size": {
        "w": 5046,
        "h": 2218
      },
      "year": "",
      "explicitId": "img-7102"
    },
    {
      "title": "IMG_7103",
      "full": "assets/img/colors/IMG_7103.jpg",
      "thumb": "assets/img/colors/IMG_7103.jpg",
      "size": {
        "w": 4758,
        "h": 2062
      },
      "year": "",
      "explicitId": "img-7103"
    },
    {
      "title": "IMG_7104",
      "full": "assets/img/colors/IMG_7104.jpg",
      "thumb": "assets/img/colors/IMG_7104.jpg",
      "size": {
        "w": 5058,
        "h": 2169
      },
      "year": "",
      "explicitId": "img-7104"
    },
    {
      "title": "IMG_7105",
      "full": "assets/img/colors/IMG_7105.jpg",
      "thumb": "assets/img/colors/IMG_7105.jpg",
      "size": {
        "w": 2041,
        "h": 4850
      },
      "year": "",
      "explicitId": "img-7105"
    },
    {
      "title": "IMG_7106",
      "full": "assets/img/colors/IMG_7106.jpg",
      "thumb": "assets/img/colors/IMG_7106.jpg",
      "size": {
        "w": 5034,
        "h": 2195
      },
      "year": "",
      "explicitId": "img-7106"
    },
    {
      "title": "IMG_7107",
      "full": "assets/img/colors/IMG_7107.jpg",
      "thumb": "assets/img/colors/IMG_7107.jpg",
      "size": {
        "w": 4794,
        "h": 2038
      },
      "year": "",
      "explicitId": "img-7107"
    },
    {
      "title": "IMG_7108",
      "full": "assets/img/colors/IMG_7108.jpg",
      "thumb": "assets/img/colors/IMG_7108.jpg",
      "size": {
        "w": 4890,
        "h": 2123
      },
      "year": "",
      "explicitId": "img-7108"
    },
    {
      "title": "IMG_7109",
      "full": "assets/img/colors/IMG_7109.jpg",
      "thumb": "assets/img/colors/IMG_7109.jpg",
      "size": {
        "w": 4986,
        "h": 2146
      },
      "year": "",
      "explicitId": "img-7109"
    },
    {
      "title": "IMG_7110",
      "full": "assets/img/colors/IMG_7110.jpg",
      "thumb": "assets/img/colors/IMG_7110.jpg",
      "size": {
        "w": 4830,
        "h": 2063
      },
      "year": "",
      "explicitId": "img-7110"
    },
    {
      "title": "IMG_7111",
      "full": "assets/img/colors/IMG_7111.jpg",
      "thumb": "assets/img/colors/IMG_7111.jpg",
      "size": {
        "w": 4926,
        "h": 2123
      },
      "year": "",
      "explicitId": "img-7111"
    },
    {
      "title": "IMG_7112",
      "full": "assets/img/colors/IMG_7112.jpg",
      "thumb": "assets/img/colors/IMG_7112.jpg",
      "size": {
        "w": 2124,
        "h": 4994
      },
      "year": "",
      "explicitId": "img-7112"
    },
    {
      "title": "IMG_7113",
      "full": "assets/img/colors/IMG_7113.jpg",
      "thumb": "assets/img/colors/IMG_7113.jpg",
      "size": {
        "w": 4782,
        "h": 2073
      },
      "year": "",
      "explicitId": "img-7113"
    },
    {
      "title": "IMG_7114",
      "full": "assets/img/colors/IMG_7114.jpg",
      "thumb": "assets/img/colors/IMG_7114.jpg",
      "size": {
        "w": 4866,
        "h": 2134
      },
      "year": "",
      "explicitId": "img-7114"
    },
    {
      "title": "IMG_7115",
      "full": "assets/img/colors/IMG_7115.jpg",
      "thumb": "assets/img/colors/IMG_7115.jpg",
      "size": {
        "w": 2060,
        "h": 4706
      },
      "year": "",
      "explicitId": "img-7115"
    },
    {
      "title": "IMG_7129",
      "full": "assets/img/colors/IMG_7129.jpg",
      "thumb": "assets/img/colors/IMG_7129.jpg",
      "size": {
        "w": 4986,
        "h": 2122
      },
      "year": "",
      "explicitId": "img-7129"
    },
    {
      "title": "IMG_7130",
      "full": "assets/img/colors/IMG_7130.jpg",
      "thumb": "assets/img/colors/IMG_7130.jpg",
      "size": {
        "w": 2267,
        "h": 5138
      },
      "year": "",
      "explicitId": "img-7130"
    },
    {
      "title": "IMG_7131",
      "full": "assets/img/colors/IMG_7131.jpg",
      "thumb": "assets/img/colors/IMG_7131.jpg",
      "size": {
        "w": 2187,
        "h": 5122
      },
      "year": "",
      "explicitId": "img-7131"
    },
    {
      "title": "IMG_7403",
      "full": "assets/img/colors/IMG_7403.jpg",
      "thumb": "assets/img/colors/IMG_7403.jpg",
      "size": {
        "w": 2379,
        "h": 3700
      },
      "year": "",
      "explicitId": "img-7403"
    },
    {
      "title": "IMG_7407",
      "full": "assets/img/colors/IMG_7407.jpg",
      "thumb": "assets/img/colors/IMG_7407.jpg",
      "size": {
        "w": 3002,
        "h": 4371
      },
      "year": "",
      "explicitId": "img-7407"
    },
    {
      "title": "IMG_7411",
      "full": "assets/img/colors/IMG_7411.jpg",
      "thumb": "assets/img/colors/IMG_7411.jpg",
      "size": {
        "w": 3097,
        "h": 4291
      },
      "year": "",
      "explicitId": "img-7411"
    },
    {
      "title": "IMG_7510",
      "full": "assets/img/colors/IMG_7510.jpg",
      "thumb": "assets/img/colors/IMG_7510.jpg",
      "size": {
        "w": 4362,
        "h": 2961
      },
      "year": "",
      "explicitId": "img-7510"
    },
    {
      "title": "IMG_7531",
      "full": "assets/img/colors/IMG_7531.jpg",
      "thumb": "assets/img/colors/IMG_7531.jpg",
      "size": {
        "w": 3257,
        "h": 4083
      },
      "year": "",
      "explicitId": "img-7531"
    },
    {
      "title": "IMG_7532",
      "full": "assets/img/colors/IMG_7532.jpg",
      "thumb": "assets/img/colors/IMG_7532.jpg",
      "size": {
        "w": 3129,
        "h": 4003
      },
      "year": "",
      "explicitId": "img-7532"
    },
    {
      "title": "IMG_7534",
      "full": "assets/img/colors/IMG_7534.jpg",
      "thumb": "assets/img/colors/IMG_7534.jpg",
      "size": {
        "w": 3486,
        "h": 3057
      },
      "year": "",
      "explicitId": "img-7534"
    },
    {
      "title": "IMG_7544",
      "full": "assets/img/colors/IMG_7544.jpg",
      "thumb": "assets/img/colors/IMG_7544.jpg",
      "size": {
        "w": 3145,
        "h": 4467
      },
      "year": "",
      "explicitId": "img-7544"
    },
    {
      "title": "IMG_7545",
      "full": "assets/img/colors/IMG_7545.jpg",
      "thumb": "assets/img/colors/IMG_7545.jpg",
      "size": {
        "w": 4314,
        "h": 2997
      },
      "year": "",
      "explicitId": "img-7545"
    },
    {
      "title": "IMG_7674",
      "full": "assets/img/colors/IMG_7674.jpg",
      "thumb": "assets/img/colors/IMG_7674.jpg",
      "size": {
        "w": 3097,
        "h": 4034
      },
      "year": "",
      "explicitId": "img-7674"
    },
    {
      "title": "IMG_7758",
      "full": "assets/img/colors/IMG_7758.jpg",
      "thumb": "assets/img/colors/IMG_7758.jpg",
      "size": {
        "w": 2906,
        "h": 3716
      },
      "year": "",
      "explicitId": "img-7758"
    },
    {
      "title": "IMG_7804",
      "full": "assets/img/colors/IMG_7804.jpg",
      "thumb": "assets/img/colors/IMG_7804.jpg",
      "size": {
        "w": 3465,
        "h": 4770
      },
      "year": "",
      "explicitId": "img-7804"
    },
    {
      "title": "IMG_7845",
      "full": "assets/img/colors/IMG_7845.jpg",
      "thumb": "assets/img/colors/IMG_7845.jpg",
      "size": {
        "w": 3273,
        "h": 5202
      },
      "year": "",
      "explicitId": "img-7845"
    },
    {
      "title": "IMG_7887",
      "full": "assets/img/colors/IMG_7887.jpg",
      "thumb": "assets/img/colors/IMG_7887.jpg",
      "size": {
        "w": 4422,
        "h": 3273
      },
      "year": "",
      "explicitId": "img-7887"
    },
    {
      "title": "IMG_7897",
      "full": "assets/img/colors/IMG_7897.jpg",
      "thumb": "assets/img/colors/IMG_7897.jpg",
      "size": {
        "w": 4818,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7897"
    },
    {
      "title": "IMG_7900",
      "full": "assets/img/colors/IMG_7900.jpg",
      "thumb": "assets/img/colors/IMG_7900.jpg",
      "size": {
        "w": 4914,
        "h": 3273
      },
      "year": "",
      "explicitId": "img-7900"
    },
    {
      "title": "Machiraju Logo Big",
      "full": "assets/img/colors/Machiraju-Logo-Big.png",
      "thumb": "assets/img/colors/Machiraju-Logo-Big.png",
      "size": {
        "w": 1000,
        "h": 700
      },
      "year": "",
      "explicitId": "machiraju-logo-big"
    },
    {
      "title": "Machiraju Logo Medium",
      "full": "assets/img/colors/Machiraju-Logo-Medium.png",
      "thumb": "assets/img/colors/Machiraju-Logo-Medium.png",
      "size": {
        "w": 500,
        "h": 350
      },
      "year": "",
      "explicitId": "machiraju-logo-medium"
    }
  ],
  "culture": [
    {
      "title": "IMG_7785",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7785.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7785.jpg?fit=690%2C484&ssl=1",
      "size": {
        "w": 690,
        "h": 484
      },
      "explicitId": "img-7785"
    },
    {
      "title": "FOLK_DANCE",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/FOLK_DANCE.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/FOLK_DANCE.jpg?fit=690%2C484&ssl=1",
      "notes": "Culture · source image 3978 × 2793 px",
      "size": {
        "w": 690,
        "h": 484
      },
      "explicitId": "folk-dance",
      "catalogueId": "DM-000008",
      "recordStatus": "pending"
    },
    {
      "title": "Sankanthi",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/SANKANTHI.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/SANKANTHI.jpg?fit=690%2C538&ssl=1",
      "size": {
        "w": 690,
        "h": 538
      },
      "explicitId": "sankanthi"
    },
    {
      "title": "The Devotion",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/WhatsApp-Image-2026-10-09-at-12.44.51-PM.jpeg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/WhatsApp-Image-2026-10-09-at-12.44.51-PM.jpeg?fit=690%2C497&ssl=1",
      "notes": "Oil Work On Art Paper 36*28 cm Unframed",
      "size": {
        "w": 690,
        "h": 497
      },
      "explicitId": "the-devotion"
    },
    {
      "title": "IMG_7031",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7031.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7031.jpg?fit=690%2C491&ssl=1",
      "size": {
        "w": 690,
        "h": 491
      },
      "explicitId": "img-7031"
    },
    {
      "title": "IMG_7037",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7037.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7037.jpg?fit=690%2C857&ssl=1",
      "size": {
        "w": 690,
        "h": 857
      },
      "explicitId": "img-7037"
    },
    {
      "title": "IMG_7404",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7404.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7404.jpg?fit=690%2C517&ssl=1",
      "size": {
        "w": 690,
        "h": 517
      },
      "explicitId": "img-7404"
    },
    {
      "title": "IMG_7661",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7661.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7661.jpg?fit=690%2C445&ssl=1",
      "size": {
        "w": 690,
        "h": 445
      },
      "explicitId": "img-7661"
    },
    {
      "title": "IMG_7703",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7703.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7703.jpg?fit=690%2C488&ssl=1",
      "size": {
        "w": 690,
        "h": 488
      },
      "explicitId": "img-7703"
    },
    {
      "title": "IMG_7786",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7786.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7786.jpg?fit=690%2C505&ssl=1",
      "size": {
        "w": 690,
        "h": 505
      },
      "explicitId": "img-7786"
    },
    {
      "title": "IMG_7787",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7787.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7787.jpg?fit=690%2C507&ssl=1",
      "size": {
        "w": 690,
        "h": 507
      },
      "explicitId": "img-7787"
    },
    {
      "title": "IMG_7809",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7809.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7809.jpg?fit=690%2C920&ssl=1",
      "size": {
        "w": 690,
        "h": 920
      },
      "explicitId": "img-7809"
    }
  ],
  "nature": [
    {
      "title": "IMG_7815",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7815.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7815.jpg?fit=690%2C557&ssl=1",
      "size": {
        "w": 690,
        "h": 557
      },
      "explicitId": "img-7815"
    },
    {
      "title": "IMG_7663",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7663.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7663.jpg?fit=690%2C437&ssl=1",
      "notes": "Nature · source image 4734 × 2997 px",
      "size": {
        "w": 690,
        "h": 437
      },
      "explicitId": "img-7663",
      "catalogueId": "DM-000005",
      "recordStatus": "verified"
    },
    {
      "title": "IMG_7687",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7687.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7687.jpg?fit=690%2C485&ssl=1",
      "size": {
        "w": 690,
        "h": 485
      },
      "explicitId": "img-7687"
    },
    {
      "title": "IMG_7696",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7696.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7696.jpg?fit=690%2C498&ssl=1",
      "size": {
        "w": 690,
        "h": 498
      },
      "explicitId": "img-7696"
    },
    {
      "title": "IMG_7700",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7700.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7700.jpg?fit=690%2C501&ssl=1",
      "size": {
        "w": 690,
        "h": 501
      },
      "explicitId": "img-7700"
    },
    {
      "title": "IMG_7778",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7778.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7778.jpg?fit=690%2C548&ssl=1",
      "size": {
        "w": 690,
        "h": 548
      },
      "explicitId": "img-7778"
    },
    {
      "title": "IMG_7794",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7794.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7794.jpg?fit=690%2C536&ssl=1",
      "size": {
        "w": 690,
        "h": 536
      },
      "explicitId": "img-7794"
    },
    {
      "title": "Untitled (Palm & Steps)",
      "full": "assets/img/works/nature-palm-steps.jpg",
      "thumb": "assets/img/works/nature-palm-steps.jpg",
      "explicitId": "dm-000023",
      "catalogueId": "DM-000023",
      "recordStatus": "verified",
      "notes": "Nature · signed Machiraju"
    },
    {
      "title": "In the Rain",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IN_THE_RAIN.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IN_THE_RAIN.jpg?fit=690%2C534&ssl=1",
      "size": {
        "w": 690,
        "h": 534
      },
      "explicitId": "in-the-rain"
    },
    {
      "title": "In the Rain (2)",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IN_THE_RAIN2.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IN_THE_RAIN2.jpg?fit=690%2C963&ssl=1",
      "size": {
        "w": 690,
        "h": 963
      },
      "explicitId": "in-the-rain-2"
    },
    {
      "title": "The Innocence",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_INNONANCE.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_INNONANCE.jpg?fit=690%2C587&ssl=1",
      "size": {
        "w": 690,
        "h": 587
      },
      "explicitId": "the-innocence"
    },
    {
      "title": "The Ship Wreck",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_SHIP_WRECK.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_SHIP_WRECK.jpg?fit=690%2C460&ssl=1",
      "medium": "Oil on Canvas",
      "dimensions": "3 x 2 ft",
      "year": "2011",
      "notes": "Notes: Not framed, abstract",
      "size": {
        "w": 690,
        "h": 460
      },
      "explicitId": "the-ship-wreck"
    },
    {
      "title": "IMG_7828",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7828.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7828.jpg?fit=690%2C512&ssl=1",
      "size": {
        "w": 690,
        "h": 512
      },
      "explicitId": "img-7828"
    },
    {
      "title": "Untitled (Palm & Steps)",
      "full": "assets/img/works/nature-palm-steps.jpg",
      "thumb": "assets/img/works/nature-palm-steps.jpg",
      "explicitId": "dm-000023",
      "catalogueId": "DM-000023",
      "recordStatus": "verified",
      "notes": "Nature · signed Machiraju"
    },
    {
      "title": "IMG_7688",
      "full": "assets/img/nature/IMG_7688.jpg",
      "thumb": "assets/img/nature/IMG_7688.jpg",
      "size": {
        "w": 4230,
        "h": 3009
      },
      "year": "",
      "explicitId": "img-7688"
    },
    {
      "title": "IMG_7689",
      "full": "assets/img/nature/IMG_7689.jpg",
      "thumb": "assets/img/nature/IMG_7689.jpg",
      "size": {
        "w": 4374,
        "h": 2997
      },
      "year": "",
      "explicitId": "img-7689"
    },
    {
      "title": "IMG_7690",
      "full": "assets/img/nature/IMG_7690.jpg",
      "thumb": "assets/img/nature/IMG_7690.jpg",
      "size": {
        "w": 4194,
        "h": 3129
      },
      "year": "",
      "explicitId": "img-7690"
    },
    {
      "title": "IMG_7691",
      "full": "assets/img/nature/IMG_7691.jpg",
      "thumb": "assets/img/nature/IMG_7691.jpg",
      "size": {
        "w": 4122,
        "h": 2865
      },
      "year": "",
      "explicitId": "img-7691"
    },
    {
      "title": "IMG_7692",
      "full": "assets/img/nature/IMG_7692.jpg",
      "thumb": "assets/img/nature/IMG_7692.jpg",
      "size": {
        "w": 4278,
        "h": 2937
      },
      "year": "",
      "explicitId": "img-7692"
    },
    {
      "title": "IMG_7694",
      "full": "assets/img/nature/IMG_7694.jpg",
      "thumb": "assets/img/nature/IMG_7694.jpg",
      "size": {
        "w": 4218,
        "h": 2961
      },
      "year": "",
      "explicitId": "img-7694"
    },
    {
      "title": "IMG_7695",
      "full": "assets/img/nature/IMG_7695.jpg",
      "thumb": "assets/img/nature/IMG_7695.jpg",
      "size": {
        "w": 4146,
        "h": 2913
      },
      "year": "",
      "explicitId": "img-7695"
    },
    {
      "title": "IMG_7697",
      "full": "assets/img/nature/IMG_7697.jpg",
      "thumb": "assets/img/nature/IMG_7697.jpg",
      "size": {
        "w": 4254,
        "h": 2889
      },
      "year": "",
      "explicitId": "img-7697"
    },
    {
      "title": "IMG_7698",
      "full": "assets/img/nature/IMG_7698.jpg",
      "thumb": "assets/img/nature/IMG_7698.jpg",
      "size": {
        "w": 4098,
        "h": 2889
      },
      "year": "",
      "explicitId": "img-7698"
    },
    {
      "title": "IMG_7699",
      "full": "assets/img/nature/IMG_7699.jpg",
      "thumb": "assets/img/nature/IMG_7699.jpg",
      "size": {
        "w": 4074,
        "h": 2937
      },
      "year": "",
      "explicitId": "img-7699"
    },
    {
      "title": "IMG_7701",
      "full": "assets/img/nature/IMG_7701.jpg",
      "thumb": "assets/img/nature/IMG_7701.jpg",
      "size": {
        "w": 3966,
        "h": 2805
      },
      "year": "",
      "explicitId": "img-7701"
    },
    {
      "title": "IMG_7736",
      "full": "assets/img/nature/IMG_7736.jpg",
      "thumb": "assets/img/nature/IMG_7736.jpg",
      "size": {
        "w": 4746,
        "h": 3093
      },
      "year": "",
      "explicitId": "img-7736"
    },
    {
      "title": "IMG_7737",
      "full": "assets/img/nature/IMG_7737.jpg",
      "thumb": "assets/img/nature/IMG_7737.jpg",
      "size": {
        "w": 5010,
        "h": 3069
      },
      "year": "",
      "explicitId": "img-7737"
    },
    {
      "title": "IMG_7738",
      "full": "assets/img/nature/IMG_7738.jpg",
      "thumb": "assets/img/nature/IMG_7738.jpg",
      "size": {
        "w": 4746,
        "h": 3117
      },
      "year": "",
      "explicitId": "img-7738"
    },
    {
      "title": "IMG_7779",
      "full": "assets/img/nature/IMG_7779.jpg",
      "thumb": "assets/img/nature/IMG_7779.jpg",
      "size": {
        "w": 4662,
        "h": 3369
      },
      "year": "",
      "explicitId": "img-7779"
    },
    {
      "title": "IMG_7781",
      "full": "assets/img/nature/IMG_7781.jpg",
      "thumb": "assets/img/nature/IMG_7781.jpg",
      "size": {
        "w": 4134,
        "h": 3357
      },
      "year": "",
      "explicitId": "img-7781"
    },
    {
      "title": "IMG_7795",
      "full": "assets/img/nature/IMG_7795.jpg",
      "thumb": "assets/img/nature/IMG_7795.jpg",
      "size": {
        "w": 4410,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7795"
    },
    {
      "title": "IMG_7796",
      "full": "assets/img/nature/IMG_7796.jpg",
      "thumb": "assets/img/nature/IMG_7796.jpg",
      "size": {
        "w": 4218,
        "h": 3345
      },
      "year": "",
      "explicitId": "img-7796"
    },
    {
      "title": "IMG_7801",
      "full": "assets/img/nature/IMG_7801.jpg",
      "thumb": "assets/img/nature/IMG_7801.jpg",
      "size": {
        "w": 4290,
        "h": 3381
      },
      "year": "",
      "explicitId": "img-7801"
    },
    {
      "title": "IMG_7814",
      "full": "assets/img/nature/IMG_7814.jpg",
      "thumb": "assets/img/nature/IMG_7814.jpg",
      "size": {
        "w": 4266,
        "h": 3369
      },
      "year": "",
      "explicitId": "img-7814"
    }
  ],
  "feminine": [
    {
      "title": "AT_THE_FEET",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/AT_THE_FEET.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/AT_THE_FEET.jpg?fit=690%2C1273&ssl=1",
      "availability": "Sold",
      "notes": "Feminine Expressions · source image 2491 × 4594 px",
      "size": {
        "w": 690,
        "h": 1273
      },
      "explicitId": "at-the-feet",
      "catalogueId": "DM-000006",
      "recordStatus": "sold"
    },
    {
      "title": "DSC03766",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/DSC03766.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/DSC03766.jpg?fit=690%2C865&ssl=1",
      "size": {
        "w": 690,
        "h": 865
      },
      "explicitId": "dsc03766"
    },
    {
      "title": "IMG_7588",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7588.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7588.jpg?fit=690%2C553&ssl=1",
      "size": {
        "w": 690,
        "h": 553
      },
      "explicitId": "img-7588"
    },
    {
      "title": "IMG_7589",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7589.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7589.jpg?fit=690%2C964&ssl=1",
      "size": {
        "w": 690,
        "h": 964
      },
      "explicitId": "img-7589"
    },
    {
      "title": "IMG_7592",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7592.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7592.jpg?fit=690%2C986&ssl=1",
      "size": {
        "w": 690,
        "h": 986
      },
      "explicitId": "img-7592"
    },
    {
      "title": "IMG_7593",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7593.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7593.jpg?fit=690%2C965&ssl=1",
      "size": {
        "w": 690,
        "h": 965
      },
      "explicitId": "img-7593"
    },
    {
      "title": "IMG_7594",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7594.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7594.jpg?fit=690%2C997&ssl=1",
      "size": {
        "w": 690,
        "h": 997
      },
      "explicitId": "img-7594"
    },
    {
      "title": "IMG_7597",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7597.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7597.jpg?fit=690%2C501&ssl=1",
      "size": {
        "w": 690,
        "h": 501
      },
      "explicitId": "img-7597"
    },
    {
      "title": "IMG_7598",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7598.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7598.jpg?fit=690%2C1048&ssl=1",
      "size": {
        "w": 690,
        "h": 1048
      },
      "explicitId": "img-7598"
    },
    {
      "title": "IMG_7599",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7599.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7599.jpg?fit=690%2C491&ssl=1",
      "size": {
        "w": 690,
        "h": 491
      },
      "explicitId": "img-7599"
    },
    {
      "title": "IMG_7601",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7601.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7601.jpg?fit=690%2C1005&ssl=1",
      "size": {
        "w": 690,
        "h": 1005
      },
      "explicitId": "img-7601"
    },
    {
      "title": "IMG_7602",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7602.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7602.jpg?fit=690%2C1015&ssl=1",
      "size": {
        "w": 690,
        "h": 1015
      },
      "explicitId": "img-7602"
    },
    {
      "title": "IMG_7602",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7602.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7602.jpg?fit=690%2C1015&ssl=1",
      "size": {
        "w": 690,
        "h": 1015
      },
      "explicitId": "img-7602"
    },
    {
      "title": "She (Oil on Canvas, 2021)",
      "full": "assets/img/works/she-2022-oil.jpg",
      "thumb": "assets/img/works/she-2022-oil.jpg",
      "medium": "Oil on canvas",
      "dimensions": "38 × 28 cm",
      "year": "2021",
      "explicitId": "dm-000024",
      "catalogueId": "DM-000024",
      "recordStatus": "verified",
      "notes": "Feminine Expressions · 38 × 28 cm · Oil on canvas · 2021"
    },
    {
      "title": "Mother & Children",
      "full": "assets/img/works/mother-and-children-1989.jpg",
      "thumb": "assets/img/works/mother-and-children-1989.jpg",
      "medium": "Marker work",
      "dimensions": "40 × 34 cm",
      "year": "1989",
      "explicitId": "dm-000025",
      "catalogueId": "DM-000025",
      "recordStatus": "verified",
      "notes": "Feminine Expressions · 40 × 34 cm · Marker work · 1989"
    },
    {
      "title": "She (Oil on Art Paper, 2021)",
      "full": "assets/img/works/she-2021-paper.jpg",
      "thumb": "assets/img/works/she-2021-paper.jpg",
      "medium": "Oil on art paper",
      "dimensions": "40 × 27 cm",
      "year": "2021",
      "explicitId": "dm-000026",
      "catalogueId": "DM-000026",
      "recordStatus": "verified",
      "notes": "Feminine Expressions · 40 × 27 cm · Oil on art paper · 2021"
    },
    {
      "title": "She (Oil Paint, 2022)",
      "full": "assets/img/works/she-2022-oil.jpg",
      "thumb": "assets/img/works/she-2022-oil.jpg",
      "medium": "Oil paint",
      "dimensions": "30 × 29 cm",
      "year": "2022",
      "explicitId": "dm-000027",
      "catalogueId": "DM-000027",
      "recordStatus": "verified",
      "notes": "Feminine Expressions · 30 × 29 cm · Oil paint · 2022"
    },
    {
      "title": "She (Oil on Canvas, 2021)",
      "full": "assets/img/works/she-2021-canvas.jpg",
      "thumb": "assets/img/works/she-2021-canvas.jpg",
      "medium": "Oil on canvas",
      "dimensions": "38 × 28 cm",
      "year": "2021",
      "explicitId": "dm-000024",
      "catalogueId": "DM-000024",
      "recordStatus": "verified",
      "notes": "Feminine Expressions · 38 × 28 cm · Oil on canvas · 2021"
    },
    {
      "title": "Mother & Children",
      "full": "assets/img/works/mother-and-children-1989.jpg",
      "thumb": "assets/img/works/mother-and-children-1989.jpg",
      "medium": "Marker work",
      "dimensions": "40 × 34 cm",
      "year": "1989",
      "explicitId": "dm-000025",
      "catalogueId": "DM-000025",
      "recordStatus": "verified",
      "notes": "Feminine Expressions · 40 × 34 cm · Marker work · 1989"
    },
    {
      "title": "She (Oil on Art Paper, 2021)",
      "full": "assets/img/works/she-2021-paper.jpg",
      "thumb": "assets/img/works/she-2021-paper.jpg",
      "medium": "Oil on art paper",
      "dimensions": "40 × 27 cm",
      "year": "2021",
      "explicitId": "dm-000026",
      "catalogueId": "DM-000026",
      "recordStatus": "verified",
      "notes": "Feminine Expressions · 40 × 27 cm · Oil on art paper · 2021"
    },
    {
      "title": "She (Oil Paint, 2022)",
      "full": "assets/img/works/she-2022-oil.jpg",
      "thumb": "assets/img/works/she-2022-oil.jpg",
      "medium": "Oil paint",
      "dimensions": "30 × 29 cm",
      "year": "2022",
      "explicitId": "dm-000027",
      "catalogueId": "DM-000027",
      "recordStatus": "verified",
      "notes": "Feminine Expressions · 30 × 29 cm · Oil paint · 2022"
    },
    {
      "title": "DSC03773-copy-1",
      "full": "assets/img/feminine/DSC03773-copy-1.jpg",
      "thumb": "assets/img/feminine/DSC03773-copy-1.jpg",
      "size": {
        "w": 4608,
        "h": 5673
      },
      "year": "",
      "explicitId": "dsc03773-copy-1"
    },
    {
      "title": "DSC03777-copy",
      "full": "assets/img/feminine/DSC03777-copy.jpg",
      "thumb": "assets/img/feminine/DSC03777-copy.jpg",
      "size": {
        "w": 4056,
        "h": 5457
      },
      "year": "",
      "explicitId": "dsc03777-copy"
    },
    {
      "title": "DSC03790",
      "full": "assets/img/feminine/DSC03790.jpg",
      "thumb": "assets/img/feminine/DSC03790.jpg",
      "size": {
        "w": 4080,
        "h": 5146
      },
      "year": "",
      "explicitId": "dsc03790"
    },
    {
      "title": "DSC03795",
      "full": "assets/img/feminine/DSC03795.jpg",
      "thumb": "assets/img/feminine/DSC03795.jpg",
      "size": {
        "w": 4344,
        "h": 5745
      },
      "year": "",
      "explicitId": "dsc03795"
    },
    {
      "title": "DSC03798-copy",
      "full": "assets/img/feminine/DSC03798-copy.jpg",
      "thumb": "assets/img/feminine/DSC03798-copy.jpg",
      "size": {
        "w": 4392,
        "h": 5529
      },
      "year": "",
      "explicitId": "dsc03798-copy"
    },
    {
      "title": "DSC03825-copy",
      "full": "assets/img/feminine/DSC03825-copy.jpg",
      "thumb": "assets/img/feminine/DSC03825-copy.jpg",
      "size": {
        "w": 4224,
        "h": 5674
      },
      "year": "",
      "explicitId": "dsc03825-copy"
    },
    {
      "title": "DSC03826-copy",
      "full": "assets/img/feminine/DSC03826-copy.jpg",
      "thumb": "assets/img/feminine/DSC03826-copy.jpg",
      "size": {
        "w": 4368,
        "h": 5505
      },
      "year": "",
      "explicitId": "dsc03826-copy"
    },
    {
      "title": "DSC03830-copy",
      "full": "assets/img/feminine/DSC03830-copy.jpg",
      "thumb": "assets/img/feminine/DSC03830-copy.jpg",
      "size": {
        "w": 4368,
        "h": 5458
      },
      "year": "",
      "explicitId": "dsc03830-copy"
    },
    {
      "title": "DSC03834-copy",
      "full": "assets/img/feminine/DSC03834-copy.jpg",
      "thumb": "assets/img/feminine/DSC03834-copy.jpg",
      "size": {
        "w": 4680,
        "h": 5866
      },
      "year": "",
      "explicitId": "dsc03834-copy"
    },
    {
      "title": "DSC03838-copy",
      "full": "assets/img/feminine/DSC03838-copy.jpg",
      "thumb": "assets/img/feminine/DSC03838-copy.jpg",
      "size": {
        "w": 4032,
        "h": 5026
      },
      "year": "",
      "explicitId": "dsc03838-copy"
    },
    {
      "title": "DSC03839-copy",
      "full": "assets/img/feminine/DSC03839-copy.jpg",
      "thumb": "assets/img/feminine/DSC03839-copy.jpg",
      "size": {
        "w": 4200,
        "h": 5265
      },
      "year": "",
      "explicitId": "dsc03839-copy"
    },
    {
      "title": "DSC03845-copy",
      "full": "assets/img/feminine/DSC03845-copy.jpg",
      "thumb": "assets/img/feminine/DSC03845-copy.jpg",
      "size": {
        "w": 3936,
        "h": 4810
      },
      "year": "",
      "explicitId": "dsc03845-copy"
    },
    {
      "title": "DSC03853-copy",
      "full": "assets/img/feminine/DSC03853-copy.jpg",
      "thumb": "assets/img/feminine/DSC03853-copy.jpg",
      "size": {
        "w": 4176,
        "h": 5434
      },
      "year": "",
      "explicitId": "dsc03853-copy"
    },
    {
      "title": "DSC03855-copy",
      "full": "assets/img/feminine/DSC03855-copy.jpg",
      "thumb": "assets/img/feminine/DSC03855-copy.jpg",
      "size": {
        "w": 3488,
        "h": 4296
      },
      "year": "",
      "explicitId": "dsc03855-copy"
    },
    {
      "title": "DSC03861-copy",
      "full": "assets/img/feminine/DSC03861-copy.jpg",
      "thumb": "assets/img/feminine/DSC03861-copy.jpg",
      "size": {
        "w": 4104,
        "h": 6128
      },
      "year": "",
      "explicitId": "dsc03861-copy"
    },
    {
      "title": "Hrudhya Bhandham",
      "full": "assets/img/feminine/HRUDHYA_BHANDHAM.jpg",
      "thumb": "assets/img/feminine/HRUDHYA_BHANDHAM.jpg",
      "size": {
        "w": 3050,
        "h": 3764
      },
      "year": "",
      "explicitId": "hrudhya-bhandham"
    },
    {
      "title": "IMG_7038",
      "full": "assets/img/feminine/IMG_7038.jpg",
      "thumb": "assets/img/feminine/IMG_7038.jpg",
      "size": {
        "w": 3018,
        "h": 3876
      },
      "year": "",
      "explicitId": "img-7038"
    },
    {
      "title": "IMG_7039",
      "full": "assets/img/feminine/IMG_7039.jpg",
      "thumb": "assets/img/feminine/IMG_7039.jpg",
      "size": {
        "w": 2265,
        "h": 4306
      },
      "year": "",
      "explicitId": "img-7039"
    },
    {
      "title": "IMG_7040",
      "full": "assets/img/feminine/IMG_7040.jpg",
      "thumb": "assets/img/feminine/IMG_7040.jpg",
      "size": {
        "w": 3321,
        "h": 4291
      },
      "year": "",
      "explicitId": "img-7040"
    },
    {
      "title": "IMG_7042",
      "full": "assets/img/feminine/IMG_7042.jpg",
      "thumb": "assets/img/feminine/IMG_7042.jpg",
      "size": {
        "w": 2747,
        "h": 4563
      },
      "year": "",
      "explicitId": "img-7042"
    },
    {
      "title": "IMG_7138",
      "full": "assets/img/feminine/IMG_7138.jpg",
      "thumb": "assets/img/feminine/IMG_7138.jpg",
      "size": {
        "w": 2156,
        "h": 5010
      },
      "year": "",
      "explicitId": "img-7138"
    },
    {
      "title": "IMG_7161",
      "full": "assets/img/feminine/IMG_7161.jpg",
      "thumb": "assets/img/feminine/IMG_7161.jpg",
      "size": {
        "w": 2044,
        "h": 5090
      },
      "year": "",
      "explicitId": "img-7161"
    },
    {
      "title": "IMG_7162",
      "full": "assets/img/feminine/IMG_7162.jpg",
      "thumb": "assets/img/feminine/IMG_7162.jpg",
      "size": {
        "w": 2076,
        "h": 4946
      },
      "year": "",
      "explicitId": "img-7162"
    },
    {
      "title": "IMG_7164",
      "full": "assets/img/feminine/IMG_7164.jpg",
      "thumb": "assets/img/feminine/IMG_7164.jpg",
      "size": {
        "w": 2060,
        "h": 4946
      },
      "year": "",
      "explicitId": "img-7164"
    },
    {
      "title": "IMG_7169",
      "full": "assets/img/feminine/IMG_7169.jpg",
      "thumb": "assets/img/feminine/IMG_7169.jpg",
      "size": {
        "w": 1964,
        "h": 4466
      },
      "year": "",
      "explicitId": "img-7169"
    },
    {
      "title": "IMG_7175",
      "full": "assets/img/feminine/IMG_7175.jpg",
      "thumb": "assets/img/feminine/IMG_7175.jpg",
      "size": {
        "w": 2060,
        "h": 4962
      },
      "year": "",
      "explicitId": "img-7175"
    },
    {
      "title": "IMG_7177",
      "full": "assets/img/feminine/IMG_7177.jpg",
      "thumb": "assets/img/feminine/IMG_7177.jpg",
      "size": {
        "w": 5202,
        "h": 2099
      },
      "year": "",
      "explicitId": "img-7177"
    },
    {
      "title": "IMG_7182",
      "full": "assets/img/feminine/IMG_7182.jpg",
      "thumb": "assets/img/feminine/IMG_7182.jpg",
      "size": {
        "w": 2089,
        "h": 4978
      },
      "year": "",
      "explicitId": "img-7182"
    },
    {
      "title": "IMG_7193",
      "full": "assets/img/feminine/IMG_7193.jpg",
      "thumb": "assets/img/feminine/IMG_7193.jpg",
      "size": {
        "w": 3129,
        "h": 4706
      },
      "year": "",
      "explicitId": "img-7193"
    },
    {
      "title": "IMG_7202",
      "full": "assets/img/feminine/IMG_7202.jpg",
      "thumb": "assets/img/feminine/IMG_7202.jpg",
      "size": {
        "w": 3438,
        "h": 2649
      },
      "year": "",
      "explicitId": "img-7202"
    },
    {
      "title": "IMG_7206",
      "full": "assets/img/feminine/IMG_7206.jpg",
      "thumb": "assets/img/feminine/IMG_7206.jpg",
      "size": {
        "w": 2714,
        "h": 3428
      },
      "year": "",
      "explicitId": "img-7206"
    },
    {
      "title": "IMG_7207",
      "full": "assets/img/feminine/IMG_7207.jpg",
      "thumb": "assets/img/feminine/IMG_7207.jpg",
      "size": {
        "w": 2507,
        "h": 3380
      },
      "year": "",
      "explicitId": "img-7207"
    },
    {
      "title": "IMG_7208",
      "full": "assets/img/feminine/IMG_7208.jpg",
      "thumb": "assets/img/feminine/IMG_7208.jpg",
      "size": {
        "w": 2793,
        "h": 4195
      },
      "year": "",
      "explicitId": "img-7208"
    },
    {
      "title": "IMG_7220",
      "full": "assets/img/feminine/IMG_7220.jpg",
      "thumb": "assets/img/feminine/IMG_7220.jpg",
      "size": {
        "w": 4122,
        "h": 2589
      },
      "year": "",
      "explicitId": "img-7220"
    },
    {
      "title": "IMG_7222",
      "full": "assets/img/feminine/IMG_7222.jpg",
      "thumb": "assets/img/feminine/IMG_7222.jpg",
      "size": {
        "w": 3273,
        "h": 5026
      },
      "year": "",
      "explicitId": "img-7222"
    },
    {
      "title": "IMG_7223",
      "full": "assets/img/feminine/IMG_7223.jpg",
      "thumb": "assets/img/feminine/IMG_7223.jpg",
      "size": {
        "w": 3113,
        "h": 4690
      },
      "year": "",
      "explicitId": "img-7223"
    },
    {
      "title": "IMG_7231",
      "full": "assets/img/feminine/IMG_7231.jpg",
      "thumb": "assets/img/feminine/IMG_7231.jpg",
      "size": {
        "w": 2587,
        "h": 4116
      },
      "year": "",
      "explicitId": "img-7231"
    },
    {
      "title": "IMG_7250",
      "full": "assets/img/feminine/IMG_7250.jpg",
      "thumb": "assets/img/feminine/IMG_7250.jpg",
      "size": {
        "w": 2587,
        "h": 3988
      },
      "year": "",
      "explicitId": "img-7250"
    },
    {
      "title": "IMG_7258",
      "full": "assets/img/feminine/IMG_7258.jpg",
      "thumb": "assets/img/feminine/IMG_7258.jpg",
      "size": {
        "w": 3353,
        "h": 4371
      },
      "year": "",
      "explicitId": "img-7258"
    },
    {
      "title": "IMG_7266",
      "full": "assets/img/feminine/IMG_7266.jpg",
      "thumb": "assets/img/feminine/IMG_7266.jpg",
      "size": {
        "w": 3113,
        "h": 4882
      },
      "year": "",
      "explicitId": "img-7266"
    },
    {
      "title": "IMG_7268",
      "full": "assets/img/feminine/IMG_7268.jpg",
      "thumb": "assets/img/feminine/IMG_7268.jpg",
      "size": {
        "w": 3305,
        "h": 4402
      },
      "year": "",
      "explicitId": "img-7268"
    },
    {
      "title": "IMG_7376",
      "full": "assets/img/feminine/IMG_7376.jpg",
      "thumb": "assets/img/feminine/IMG_7376.jpg",
      "size": {
        "w": 3145,
        "h": 4100
      },
      "year": "",
      "explicitId": "img-7376"
    },
    {
      "title": "IMG_7377",
      "full": "assets/img/feminine/IMG_7377.jpg",
      "thumb": "assets/img/feminine/IMG_7377.jpg",
      "size": {
        "w": 2747,
        "h": 4387
      },
      "year": "",
      "explicitId": "img-7377"
    },
    {
      "title": "IMG_7384",
      "full": "assets/img/feminine/IMG_7384.jpg",
      "thumb": "assets/img/feminine/IMG_7384.jpg",
      "size": {
        "w": 3129,
        "h": 4035
      },
      "year": "",
      "explicitId": "img-7384"
    },
    {
      "title": "IMG_7385",
      "full": "assets/img/feminine/IMG_7385.jpg",
      "thumb": "assets/img/feminine/IMG_7385.jpg",
      "size": {
        "w": 3145,
        "h": 3636
      },
      "year": "",
      "explicitId": "img-7385"
    },
    {
      "title": "IMG_7400",
      "full": "assets/img/feminine/IMG_7400.jpg",
      "thumb": "assets/img/feminine/IMG_7400.jpg",
      "size": {
        "w": 3241,
        "h": 4626
      },
      "year": "",
      "explicitId": "img-7400"
    },
    {
      "title": "IMG_7406",
      "full": "assets/img/feminine/IMG_7406.jpg",
      "thumb": "assets/img/feminine/IMG_7406.jpg",
      "size": {
        "w": 3065,
        "h": 4434
      },
      "year": "",
      "explicitId": "img-7406"
    },
    {
      "title": "IMG_7409",
      "full": "assets/img/feminine/IMG_7409.jpg",
      "thumb": "assets/img/feminine/IMG_7409.jpg",
      "size": {
        "w": 3225,
        "h": 4498
      },
      "year": "",
      "explicitId": "img-7409"
    },
    {
      "title": "IMG_7410",
      "full": "assets/img/feminine/IMG_7410.jpg",
      "thumb": "assets/img/feminine/IMG_7410.jpg",
      "size": {
        "w": 2842,
        "h": 4132
      },
      "year": "",
      "explicitId": "img-7410"
    },
    {
      "title": "IMG_7412",
      "full": "assets/img/feminine/IMG_7412.jpg",
      "thumb": "assets/img/feminine/IMG_7412.jpg",
      "size": {
        "w": 2763,
        "h": 4179
      },
      "year": "",
      "explicitId": "img-7412"
    },
    {
      "title": "IMG_7437",
      "full": "assets/img/feminine/IMG_7437.jpg",
      "thumb": "assets/img/feminine/IMG_7437.jpg",
      "size": {
        "w": 3241,
        "h": 4099
      },
      "year": "",
      "explicitId": "img-7437"
    },
    {
      "title": "IMG_7496",
      "full": "assets/img/feminine/IMG_7496.jpg",
      "thumb": "assets/img/feminine/IMG_7496.jpg",
      "size": {
        "w": 4518,
        "h": 3057
      },
      "year": "",
      "explicitId": "img-7496"
    },
    {
      "title": "IMG_7497",
      "full": "assets/img/feminine/IMG_7497.jpg",
      "thumb": "assets/img/feminine/IMG_7497.jpg",
      "size": {
        "w": 4422,
        "h": 3141
      },
      "year": "",
      "explicitId": "img-7497"
    },
    {
      "title": "IMG_7498",
      "full": "assets/img/feminine/IMG_7498.jpg",
      "thumb": "assets/img/feminine/IMG_7498.jpg",
      "size": {
        "w": 3210,
        "h": 4450
      },
      "year": "",
      "explicitId": "img-7498"
    },
    {
      "title": "IMG_7502",
      "full": "assets/img/feminine/IMG_7502.jpg",
      "thumb": "assets/img/feminine/IMG_7502.jpg",
      "size": {
        "w": 3113,
        "h": 4387
      },
      "year": "",
      "explicitId": "img-7502"
    },
    {
      "title": "IMG_7525",
      "full": "assets/img/feminine/IMG_7525.jpg",
      "thumb": "assets/img/feminine/IMG_7525.jpg",
      "size": {
        "w": 5202,
        "h": 3057
      },
      "year": "",
      "explicitId": "img-7525"
    },
    {
      "title": "IMG_7535",
      "full": "assets/img/feminine/IMG_7535.jpg",
      "thumb": "assets/img/feminine/IMG_7535.jpg",
      "size": {
        "w": 4878,
        "h": 3105
      },
      "year": "",
      "explicitId": "img-7535"
    },
    {
      "title": "IMG_7536",
      "full": "assets/img/feminine/IMG_7536.jpg",
      "thumb": "assets/img/feminine/IMG_7536.jpg",
      "size": {
        "w": 4554,
        "h": 3321
      },
      "year": "",
      "explicitId": "img-7536"
    },
    {
      "title": "IMG_7543",
      "full": "assets/img/feminine/IMG_7543.jpg",
      "thumb": "assets/img/feminine/IMG_7543.jpg",
      "size": {
        "w": 3113,
        "h": 4387
      },
      "year": "",
      "explicitId": "img-7543"
    },
    {
      "title": "IMG_7591",
      "full": "assets/img/feminine/IMG_7591.jpg",
      "thumb": "assets/img/feminine/IMG_7591.jpg",
      "size": {
        "w": 3353,
        "h": 4690
      },
      "year": "",
      "explicitId": "img-7591"
    },
    {
      "title": "IMG_7619",
      "full": "assets/img/feminine/IMG_7619.jpg",
      "thumb": "assets/img/feminine/IMG_7619.jpg",
      "size": {
        "w": 3369,
        "h": 4562
      },
      "year": "",
      "explicitId": "img-7619"
    },
    {
      "title": "IMG_7622",
      "full": "assets/img/feminine/IMG_7622.jpg",
      "thumb": "assets/img/feminine/IMG_7622.jpg",
      "size": {
        "w": 3353,
        "h": 4626
      },
      "year": "",
      "explicitId": "img-7622"
    },
    {
      "title": "IMG_7623",
      "full": "assets/img/feminine/IMG_7623.jpg",
      "thumb": "assets/img/feminine/IMG_7623.jpg",
      "size": {
        "w": 3273,
        "h": 4530
      },
      "year": "",
      "explicitId": "img-7623"
    },
    {
      "title": "IMG_7624",
      "full": "assets/img/feminine/IMG_7624.jpg",
      "thumb": "assets/img/feminine/IMG_7624.jpg",
      "size": {
        "w": 3465,
        "h": 4706
      },
      "year": "",
      "explicitId": "img-7624"
    },
    {
      "title": "IMG_7660",
      "full": "assets/img/feminine/IMG_7660.jpg",
      "thumb": "assets/img/feminine/IMG_7660.jpg",
      "size": {
        "w": 2683,
        "h": 4850
      },
      "year": "",
      "explicitId": "img-7660"
    },
    {
      "title": "IMG_7662",
      "full": "assets/img/feminine/IMG_7662.jpg",
      "thumb": "assets/img/feminine/IMG_7662.jpg",
      "size": {
        "w": 2874,
        "h": 4211
      },
      "year": "",
      "explicitId": "img-7662"
    },
    {
      "title": "IMG_7664",
      "full": "assets/img/feminine/IMG_7664.jpg",
      "thumb": "assets/img/feminine/IMG_7664.jpg",
      "size": {
        "w": 3001,
        "h": 4514
      },
      "year": "",
      "explicitId": "img-7664"
    },
    {
      "title": "IMG_7665",
      "full": "assets/img/feminine/IMG_7665.jpg",
      "thumb": "assets/img/feminine/IMG_7665.jpg",
      "size": {
        "w": 3049,
        "h": 4786
      },
      "year": "",
      "explicitId": "img-7665"
    },
    {
      "title": "IMG_7666",
      "full": "assets/img/feminine/IMG_7666.jpg",
      "thumb": "assets/img/feminine/IMG_7666.jpg",
      "size": {
        "w": 2938,
        "h": 4578
      },
      "year": "",
      "explicitId": "img-7666"
    },
    {
      "title": "IMG_7667",
      "full": "assets/img/feminine/IMG_7667.jpg",
      "thumb": "assets/img/feminine/IMG_7667.jpg",
      "size": {
        "w": 2938,
        "h": 4450
      },
      "year": "",
      "explicitId": "img-7667"
    },
    {
      "title": "IMG_7669",
      "full": "assets/img/feminine/IMG_7669.jpg",
      "thumb": "assets/img/feminine/IMG_7669.jpg",
      "size": {
        "w": 2954,
        "h": 4068
      },
      "year": "",
      "explicitId": "img-7669"
    },
    {
      "title": "IMG_7671",
      "full": "assets/img/feminine/IMG_7671.jpg",
      "thumb": "assets/img/feminine/IMG_7671.jpg",
      "size": {
        "w": 3065,
        "h": 3908
      },
      "year": "",
      "explicitId": "img-7671"
    },
    {
      "title": "IMG_7673",
      "full": "assets/img/feminine/IMG_7673.jpg",
      "thumb": "assets/img/feminine/IMG_7673.jpg",
      "size": {
        "w": 2969,
        "h": 4050
      },
      "year": "",
      "explicitId": "img-7673"
    },
    {
      "title": "IMG_7683",
      "full": "assets/img/feminine/IMG_7683.jpg",
      "thumb": "assets/img/feminine/IMG_7683.jpg",
      "size": {
        "w": 2922,
        "h": 4546
      },
      "year": "",
      "explicitId": "img-7683"
    },
    {
      "title": "IMG_7686",
      "full": "assets/img/feminine/IMG_7686.jpg",
      "thumb": "assets/img/feminine/IMG_7686.jpg",
      "size": {
        "w": 3241,
        "h": 4706
      },
      "year": "",
      "explicitId": "img-7686"
    },
    {
      "title": "IMG_7711",
      "full": "assets/img/feminine/IMG_7711.jpg",
      "thumb": "assets/img/feminine/IMG_7711.jpg",
      "size": {
        "w": 3337,
        "h": 4674
      },
      "year": "",
      "explicitId": "img-7711"
    },
    {
      "title": "IMG_7713",
      "full": "assets/img/feminine/IMG_7713.jpg",
      "thumb": "assets/img/feminine/IMG_7713.jpg",
      "size": {
        "w": 3465,
        "h": 4498
      },
      "year": "",
      "explicitId": "img-7713"
    },
    {
      "title": "IMG_7748",
      "full": "assets/img/feminine/IMG_7748.jpg",
      "thumb": "assets/img/feminine/IMG_7748.jpg",
      "size": {
        "w": 3465,
        "h": 4275
      },
      "year": "",
      "explicitId": "img-7748"
    },
    {
      "title": "IMG_7749",
      "full": "assets/img/feminine/IMG_7749.jpg",
      "thumb": "assets/img/feminine/IMG_7749.jpg",
      "size": {
        "w": 3465,
        "h": 4754
      },
      "year": "",
      "explicitId": "img-7749"
    },
    {
      "title": "IMG_7750",
      "full": "assets/img/feminine/IMG_7750.jpg",
      "thumb": "assets/img/feminine/IMG_7750.jpg",
      "size": {
        "w": 3465,
        "h": 4850
      },
      "year": "",
      "explicitId": "img-7750"
    },
    {
      "title": "IMG_7751",
      "full": "assets/img/feminine/IMG_7751.jpg",
      "thumb": "assets/img/feminine/IMG_7751.jpg",
      "size": {
        "w": 3321,
        "h": 5202
      },
      "year": "",
      "explicitId": "img-7751"
    },
    {
      "title": "IMG_7761",
      "full": "assets/img/feminine/IMG_7761.jpg",
      "thumb": "assets/img/feminine/IMG_7761.jpg",
      "size": {
        "w": 2954,
        "h": 4723
      },
      "year": "",
      "explicitId": "img-7761"
    },
    {
      "title": "IMG_7764",
      "full": "assets/img/feminine/IMG_7764.jpg",
      "thumb": "assets/img/feminine/IMG_7764.jpg",
      "size": {
        "w": 3465,
        "h": 4547
      },
      "year": "",
      "explicitId": "img-7764"
    },
    {
      "title": "IMG_7771",
      "full": "assets/img/feminine/IMG_7771.jpg",
      "thumb": "assets/img/feminine/IMG_7771.jpg",
      "size": {
        "w": 3465,
        "h": 4786
      },
      "year": "",
      "explicitId": "img-7771"
    },
    {
      "title": "IMG_7777",
      "full": "assets/img/feminine/IMG_7777.jpg",
      "thumb": "assets/img/feminine/IMG_7777.jpg",
      "size": {
        "w": 3241,
        "h": 4658
      },
      "year": "",
      "explicitId": "img-7777"
    },
    {
      "title": "IMG_7782",
      "full": "assets/img/feminine/IMG_7782.jpg",
      "thumb": "assets/img/feminine/IMG_7782.jpg",
      "size": {
        "w": 3098,
        "h": 4595
      },
      "year": "",
      "explicitId": "img-7782"
    },
    {
      "title": "IMG_7783",
      "full": "assets/img/feminine/IMG_7783.jpg",
      "thumb": "assets/img/feminine/IMG_7783.jpg",
      "size": {
        "w": 3353,
        "h": 4786
      },
      "year": "",
      "explicitId": "img-7783"
    },
    {
      "title": "IMG_7784",
      "full": "assets/img/feminine/IMG_7784.jpg",
      "thumb": "assets/img/feminine/IMG_7784.jpg",
      "size": {
        "w": 3465,
        "h": 5010
      },
      "year": "",
      "explicitId": "img-7784"
    },
    {
      "title": "IMG_7789",
      "full": "assets/img/feminine/IMG_7789.jpg",
      "thumb": "assets/img/feminine/IMG_7789.jpg",
      "size": {
        "w": 4506,
        "h": 3369
      },
      "year": "",
      "explicitId": "img-7789"
    },
    {
      "title": "IMG_7798",
      "full": "assets/img/feminine/IMG_7798.jpg",
      "thumb": "assets/img/feminine/IMG_7798.jpg",
      "size": {
        "w": 3129,
        "h": 4499
      },
      "year": "",
      "explicitId": "img-7798"
    },
    {
      "title": "IMG_7800",
      "full": "assets/img/feminine/IMG_7800.jpg",
      "thumb": "assets/img/feminine/IMG_7800.jpg",
      "size": {
        "w": 3066,
        "h": 4291
      },
      "year": "",
      "explicitId": "img-7800"
    },
    {
      "title": "IMG_7805",
      "full": "assets/img/feminine/IMG_7805.jpg",
      "thumb": "assets/img/feminine/IMG_7805.jpg",
      "size": {
        "w": 4134,
        "h": 3237
      },
      "year": "",
      "explicitId": "img-7805"
    },
    {
      "title": "IMG_7806",
      "full": "assets/img/feminine/IMG_7806.jpg",
      "thumb": "assets/img/feminine/IMG_7806.jpg",
      "size": {
        "w": 4194,
        "h": 3321
      },
      "year": "",
      "explicitId": "img-7806"
    },
    {
      "title": "IMG_7808",
      "full": "assets/img/feminine/IMG_7808.jpg",
      "thumb": "assets/img/feminine/IMG_7808.jpg",
      "size": {
        "w": 3257,
        "h": 4866
      },
      "year": "",
      "explicitId": "img-7808"
    },
    {
      "title": "IMG_7810",
      "full": "assets/img/feminine/IMG_7810.jpg",
      "thumb": "assets/img/feminine/IMG_7810.jpg",
      "size": {
        "w": 4182,
        "h": 3273
      },
      "year": "",
      "explicitId": "img-7810"
    },
    {
      "title": "IMG_7811",
      "full": "assets/img/feminine/IMG_7811.jpg",
      "thumb": "assets/img/feminine/IMG_7811.jpg",
      "size": {
        "w": 3177,
        "h": 4482
      },
      "year": "",
      "explicitId": "img-7811"
    },
    {
      "title": "IMG_7812",
      "full": "assets/img/feminine/IMG_7812.jpg",
      "thumb": "assets/img/feminine/IMG_7812.jpg",
      "size": {
        "w": 4494,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7812"
    },
    {
      "title": "IMG_7813",
      "full": "assets/img/feminine/IMG_7813.jpg",
      "thumb": "assets/img/feminine/IMG_7813.jpg",
      "size": {
        "w": 4374,
        "h": 3309
      },
      "year": "",
      "explicitId": "img-7813"
    },
    {
      "title": "IMG_7816",
      "full": "assets/img/feminine/IMG_7816.jpg",
      "thumb": "assets/img/feminine/IMG_7816.jpg",
      "size": {
        "w": 3289,
        "h": 4706
      },
      "year": "",
      "explicitId": "img-7816"
    },
    {
      "title": "IMG_7817",
      "full": "assets/img/feminine/IMG_7817.jpg",
      "thumb": "assets/img/feminine/IMG_7817.jpg",
      "size": {
        "w": 3465,
        "h": 4738
      },
      "year": "",
      "explicitId": "img-7817"
    },
    {
      "title": "IMG_7819",
      "full": "assets/img/feminine/IMG_7819.jpg",
      "thumb": "assets/img/feminine/IMG_7819.jpg",
      "size": {
        "w": 4146,
        "h": 3141
      },
      "year": "",
      "explicitId": "img-7819"
    },
    {
      "title": "IMG_7823",
      "full": "assets/img/feminine/IMG_7823.jpg",
      "thumb": "assets/img/feminine/IMG_7823.jpg",
      "size": {
        "w": 3113,
        "h": 4531
      },
      "year": "",
      "explicitId": "img-7823"
    },
    {
      "title": "IMG_7825",
      "full": "assets/img/feminine/IMG_7825.jpg",
      "thumb": "assets/img/feminine/IMG_7825.jpg",
      "size": {
        "w": 3033,
        "h": 4403
      },
      "year": "",
      "explicitId": "img-7825"
    },
    {
      "title": "IMG_7826",
      "full": "assets/img/feminine/IMG_7826.jpg",
      "thumb": "assets/img/feminine/IMG_7826.jpg",
      "size": {
        "w": 3257,
        "h": 4579
      },
      "year": "",
      "explicitId": "img-7826"
    },
    {
      "title": "IMG_7827",
      "full": "assets/img/feminine/IMG_7827.jpg",
      "thumb": "assets/img/feminine/IMG_7827.jpg",
      "size": {
        "w": 3161,
        "h": 4514
      },
      "year": "",
      "explicitId": "img-7827"
    },
    {
      "title": "IMG_7829",
      "full": "assets/img/feminine/IMG_7829.jpg",
      "thumb": "assets/img/feminine/IMG_7829.jpg",
      "size": {
        "w": 3002,
        "h": 4546
      },
      "year": "",
      "explicitId": "img-7829"
    },
    {
      "title": "IMG_7831",
      "full": "assets/img/feminine/IMG_7831.jpg",
      "thumb": "assets/img/feminine/IMG_7831.jpg",
      "size": {
        "w": 3353,
        "h": 4786
      },
      "year": "",
      "explicitId": "img-7831"
    },
    {
      "title": "IMG_7832",
      "full": "assets/img/feminine/IMG_7832.jpg",
      "thumb": "assets/img/feminine/IMG_7832.jpg",
      "size": {
        "w": 3050,
        "h": 4642
      },
      "year": "",
      "explicitId": "img-7832"
    },
    {
      "title": "IMG_7896",
      "full": "assets/img/feminine/IMG_7896.jpg",
      "thumb": "assets/img/feminine/IMG_7896.jpg",
      "size": {
        "w": 3273,
        "h": 4546
      },
      "year": "",
      "explicitId": "img-7896"
    },
    {
      "title": "In The Foalds",
      "full": "assets/img/feminine/IN_THE_FOALDS.jpg",
      "thumb": "assets/img/feminine/IN_THE_FOALDS.jpg",
      "size": {
        "w": 2682,
        "h": 4387
      },
      "year": "",
      "explicitId": "in-the-foalds"
    },
    {
      "title": "Long Back",
      "full": "assets/img/feminine/LONG_BACK.jpg",
      "thumb": "assets/img/feminine/LONG_BACK.jpg",
      "size": {
        "w": 3177,
        "h": 4498
      },
      "year": "",
      "explicitId": "long-back"
    },
    {
      "title": "She2",
      "full": "assets/img/feminine/SHE2.jpg",
      "thumb": "assets/img/feminine/SHE2.jpg",
      "size": {
        "w": 2970,
        "h": 4450
      },
      "year": "",
      "explicitId": "she2"
    },
    {
      "title": "The Hibernation",
      "full": "assets/img/feminine/THE_HIBERNATION.jpg",
      "thumb": "assets/img/feminine/THE_HIBERNATION.jpg",
      "size": {
        "w": 2507,
        "h": 3795
      },
      "year": "",
      "explicitId": "the-hibernation"
    },
    {
      "title": "The Kont",
      "full": "assets/img/feminine/THE_KONT.jpg",
      "thumb": "assets/img/feminine/THE_KONT.jpg",
      "size": {
        "w": 2491,
        "h": 4020
      },
      "year": "",
      "explicitId": "the-kont"
    },
    {
      "title": "Yellow Budd",
      "full": "assets/img/feminine/YELLOW_BUDD.jpg",
      "thumb": "assets/img/feminine/YELLOW_BUDD.jpg",
      "size": {
        "w": 3193,
        "h": 4563
      },
      "year": "",
      "explicitId": "yellow-budd"
    },
    {
      "title": "Yellow Sitting",
      "full": "assets/img/feminine/YELLOW_SITTING.jpg",
      "thumb": "assets/img/feminine/YELLOW_SITTING.jpg",
      "size": {
        "w": 2937,
        "h": 4274
      },
      "year": "",
      "explicitId": "yellow-sitting"
    }
  ],
  "ragas": [
    {
      "title": "GAMAKAM",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/GAMAKAM.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/GAMAKAM.jpg?w=690&ssl=1",
      "notes": "Ragas · source image 3822 × 2589 px",
      "explicitId": "gamakam",
      "catalogueId": "DM-000007",
      "recordStatus": "verified"
    },
    {
      "title": "IMG_7173",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7173.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7173.jpg?fit=690%2C1595&ssl=1",
      "size": {
        "w": 690,
        "h": 1595
      },
      "explicitId": "img-7173"
    },
    {
      "title": "IMG_7190",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7190.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7190.jpg?fit=690%2C460&ssl=1",
      "size": {
        "w": 690,
        "h": 460
      },
      "explicitId": "img-7190"
    },
    {
      "title": "IMG_7218",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7218.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7218.jpg?fit=690%2C904&ssl=1",
      "size": {
        "w": 690,
        "h": 904
      },
      "explicitId": "img-7218"
    },
    {
      "title": "IMG_7607",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7607.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7607.jpg?fit=690%2C531&ssl=1",
      "size": {
        "w": 690,
        "h": 531
      },
      "explicitId": "img-7607"
    },
    {
      "title": "IMG_7608",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7608.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7608.jpg?fit=690%2C853&ssl=1",
      "size": {
        "w": 690,
        "h": 853
      },
      "explicitId": "img-7608"
    },
    {
      "title": "IMG_7610",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7610.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7610.jpg?fit=690%2C509&ssl=1",
      "size": {
        "w": 690,
        "h": 509
      },
      "explicitId": "img-7610"
    },
    {
      "title": "IMG_7611",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7611.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7611.jpg?fit=690%2C926&ssl=1",
      "size": {
        "w": 690,
        "h": 926
      },
      "explicitId": "img-7611"
    },
    {
      "title": "IMG_7615",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7615.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7615.jpg?fit=690%2C945&ssl=1",
      "size": {
        "w": 690,
        "h": 945
      },
      "explicitId": "img-7615"
    },
    {
      "title": "IMG_7617",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7617.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7617.jpg?fit=690%2C528&ssl=1",
      "size": {
        "w": 690,
        "h": 528
      },
      "explicitId": "img-7617"
    },
    {
      "title": "IMG_7628",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7628.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7628.jpg?fit=690%2C537&ssl=1",
      "size": {
        "w": 690,
        "h": 537
      },
      "explicitId": "img-7628"
    },
    {
      "title": "IMG_7639",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7639.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7639.jpg?fit=690%2C516&ssl=1",
      "size": {
        "w": 690,
        "h": 516
      },
      "explicitId": "img-7639"
    },
    {
      "title": "IMG_7174",
      "full": "assets/img/ragas/IMG_7174.jpg",
      "thumb": "assets/img/ragas/IMG_7174.jpg",
      "size": {
        "w": 4494,
        "h": 1990
      },
      "year": "",
      "explicitId": "img-7174"
    },
    {
      "title": "IMG_7609",
      "full": "assets/img/ragas/IMG_7609.jpg",
      "thumb": "assets/img/ragas/IMG_7609.jpg",
      "size": {
        "w": 3289,
        "h": 4355
      },
      "year": "",
      "explicitId": "img-7609"
    },
    {
      "title": "IMG_7612",
      "full": "assets/img/ragas/IMG_7612.jpg",
      "thumb": "assets/img/ragas/IMG_7612.jpg",
      "size": {
        "w": 3321,
        "h": 4563
      },
      "year": "",
      "explicitId": "img-7612"
    },
    {
      "title": "IMG_7613",
      "full": "assets/img/ragas/IMG_7613.jpg",
      "thumb": "assets/img/ragas/IMG_7613.jpg",
      "size": {
        "w": 3465,
        "h": 4466
      },
      "year": "",
      "explicitId": "img-7613"
    },
    {
      "title": "IMG_7627",
      "full": "assets/img/ragas/IMG_7627.jpg",
      "thumb": "assets/img/ragas/IMG_7627.jpg",
      "size": {
        "w": 3193,
        "h": 4291
      },
      "year": "",
      "explicitId": "img-7627"
    },
    {
      "title": "IMG_7633",
      "full": "assets/img/ragas/IMG_7633.jpg",
      "thumb": "assets/img/ragas/IMG_7633.jpg",
      "size": {
        "w": 3129,
        "h": 4323
      },
      "year": "",
      "explicitId": "img-7633"
    },
    {
      "title": "IMG_7636",
      "full": "assets/img/ragas/IMG_7636.jpg",
      "thumb": "assets/img/ragas/IMG_7636.jpg",
      "size": {
        "w": 3321,
        "h": 4355
      },
      "year": "",
      "explicitId": "img-7636"
    },
    {
      "title": "IMG_7638",
      "full": "assets/img/ragas/IMG_7638.jpg",
      "thumb": "assets/img/ragas/IMG_7638.jpg",
      "size": {
        "w": 3337,
        "h": 4451
      },
      "year": "",
      "explicitId": "img-7638"
    },
    {
      "title": "IMG_7675",
      "full": "assets/img/ragas/IMG_7675.jpg",
      "thumb": "assets/img/ragas/IMG_7675.jpg",
      "size": {
        "w": 4182,
        "h": 2961
      },
      "year": "",
      "explicitId": "img-7675"
    },
    {
      "title": "IMG_7759",
      "full": "assets/img/ragas/IMG_7759.jpg",
      "thumb": "assets/img/ragas/IMG_7759.jpg",
      "size": {
        "w": 4386,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7759"
    },
    {
      "title": "IMG_7780",
      "full": "assets/img/ragas/IMG_7780.jpg",
      "thumb": "assets/img/ragas/IMG_7780.jpg",
      "size": {
        "w": 4686,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7780"
    },
    {
      "title": "IMG_7867",
      "full": "assets/img/ragas/IMG_7867.jpg",
      "thumb": "assets/img/ragas/IMG_7867.jpg",
      "size": {
        "w": 3465,
        "h": 5202
      },
      "year": "",
      "explicitId": "img-7867"
    },
    {
      "title": "IMG_7868",
      "full": "assets/img/ragas/IMG_7868.jpg",
      "thumb": "assets/img/ragas/IMG_7868.jpg",
      "size": {
        "w": 3465,
        "h": 5202
      },
      "year": "",
      "explicitId": "img-7868"
    },
    {
      "title": "IMG_7881",
      "full": "assets/img/ragas/IMG_7881.jpg",
      "thumb": "assets/img/ragas/IMG_7881.jpg",
      "size": {
        "w": 3465,
        "h": 5202
      },
      "year": "",
      "explicitId": "img-7881"
    },
    {
      "title": "IMG_7933",
      "full": "assets/img/ragas/IMG_7933.jpg",
      "thumb": "assets/img/ragas/IMG_7933.jpg",
      "size": {
        "w": 3465,
        "h": 4371
      },
      "year": "",
      "explicitId": "img-7933"
    },
    {
      "title": "IMG_7935",
      "full": "assets/img/ragas/IMG_7935.jpg",
      "thumb": "assets/img/ragas/IMG_7935.jpg",
      "size": {
        "w": 3385,
        "h": 4244
      },
      "year": "",
      "explicitId": "img-7935"
    },
    {
      "title": "IMG_7937",
      "full": "assets/img/ragas/IMG_7937.jpg",
      "thumb": "assets/img/ragas/IMG_7937.jpg",
      "size": {
        "w": 4110,
        "h": 3261
      },
      "year": "",
      "explicitId": "img-7937"
    },
    {
      "title": "IMG_7942",
      "full": "assets/img/ragas/IMG_7942.jpg",
      "thumb": "assets/img/ragas/IMG_7942.jpg",
      "size": {
        "w": 3241,
        "h": 4323
      },
      "year": "",
      "explicitId": "img-7942"
    },
    {
      "title": "IMG_7944",
      "full": "assets/img/ragas/IMG_7944.jpg",
      "thumb": "assets/img/ragas/IMG_7944.jpg",
      "size": {
        "w": 4398,
        "h": 3357
      },
      "year": "",
      "explicitId": "img-7944"
    },
    {
      "title": "IMG_7950",
      "full": "assets/img/ragas/IMG_7950.jpg",
      "thumb": "assets/img/ragas/IMG_7950.jpg",
      "size": {
        "w": 3353,
        "h": 2576
      },
      "year": "",
      "explicitId": "img-7950"
    },
    {
      "title": "IMG_7953",
      "full": "assets/img/ragas/IMG_7953.jpg",
      "thumb": "assets/img/ragas/IMG_7953.jpg",
      "size": {
        "w": 4278,
        "h": 3393
      },
      "year": "",
      "explicitId": "img-7953"
    },
    {
      "title": "IMG_7955",
      "full": "assets/img/ragas/IMG_7955.jpg",
      "thumb": "assets/img/ragas/IMG_7955.jpg",
      "size": {
        "w": 3145,
        "h": 3939
      },
      "year": "",
      "explicitId": "img-7955"
    },
    {
      "title": "IMG_7959",
      "full": "assets/img/ragas/IMG_7959.jpg",
      "thumb": "assets/img/ragas/IMG_7959.jpg",
      "size": {
        "w": 3257,
        "h": 4052
      },
      "year": "",
      "explicitId": "img-7959"
    },
    {
      "title": "IMG_7961",
      "full": "assets/img/ragas/IMG_7961.jpg",
      "thumb": "assets/img/ragas/IMG_7961.jpg",
      "size": {
        "w": 3369,
        "h": 4100
      },
      "year": "",
      "explicitId": "img-7961"
    },
    {
      "title": "IMG_7964",
      "full": "assets/img/ragas/IMG_7964.jpg",
      "thumb": "assets/img/ragas/IMG_7964.jpg",
      "size": {
        "w": 4230,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7964"
    },
    {
      "title": "IMG_7972",
      "full": "assets/img/ragas/IMG_7972.jpg",
      "thumb": "assets/img/ragas/IMG_7972.jpg",
      "size": {
        "w": 3465,
        "h": 4419
      },
      "year": "",
      "explicitId": "img-7972"
    },
    {
      "title": "IMG_7974",
      "full": "assets/img/ragas/IMG_7974.jpg",
      "thumb": "assets/img/ragas/IMG_7974.jpg",
      "size": {
        "w": 3353,
        "h": 4531
      },
      "year": "",
      "explicitId": "img-7974"
    },
    {
      "title": "IMG_7975",
      "full": "assets/img/ragas/IMG_7975.jpg",
      "thumb": "assets/img/ragas/IMG_7975.jpg",
      "size": {
        "w": 3321,
        "h": 4292
      },
      "year": "",
      "explicitId": "img-7975"
    },
    {
      "title": "IMG_7976",
      "full": "assets/img/ragas/IMG_7976.jpg",
      "thumb": "assets/img/ragas/IMG_7976.jpg",
      "size": {
        "w": 4398,
        "h": 3465
      },
      "year": "",
      "explicitId": "img-7976"
    },
    {
      "title": "IMG_7977",
      "full": "assets/img/ragas/IMG_7977.jpg",
      "thumb": "assets/img/ragas/IMG_7977.jpg",
      "size": {
        "w": 3337,
        "h": 4179
      },
      "year": "",
      "explicitId": "img-7977"
    },
    {
      "title": "IMG_7979",
      "full": "assets/img/ragas/IMG_7979.jpg",
      "thumb": "assets/img/ragas/IMG_7979.jpg",
      "size": {
        "w": 4158,
        "h": 3333
      },
      "year": "",
      "explicitId": "img-7979"
    },
    {
      "title": "IMG_7982",
      "full": "assets/img/ragas/IMG_7982.jpg",
      "thumb": "assets/img/ragas/IMG_7982.jpg",
      "size": {
        "w": 4350,
        "h": 3285
      },
      "year": "",
      "explicitId": "img-7982"
    },
    {
      "title": "IMG_7983",
      "full": "assets/img/ragas/IMG_7983.jpg",
      "thumb": "assets/img/ragas/IMG_7983.jpg",
      "size": {
        "w": 3321,
        "h": 4163
      },
      "year": "",
      "explicitId": "img-7983"
    },
    {
      "title": "IMG_7984",
      "full": "assets/img/ragas/IMG_7984.jpg",
      "thumb": "assets/img/ragas/IMG_7984.jpg",
      "size": {
        "w": 3081,
        "h": 4211
      },
      "year": "",
      "explicitId": "img-7984"
    },
    {
      "title": "IMG_7987",
      "full": "assets/img/ragas/IMG_7987.jpg",
      "thumb": "assets/img/ragas/IMG_7987.jpg",
      "size": {
        "w": 3241,
        "h": 4323
      },
      "year": "",
      "explicitId": "img-7987"
    },
    {
      "title": "IMG_7989",
      "full": "assets/img/ragas/IMG_7989.jpg",
      "thumb": "assets/img/ragas/IMG_7989.jpg",
      "size": {
        "w": 2938,
        "h": 3652
      },
      "year": "",
      "explicitId": "img-7989"
    },
    {
      "title": "IMG_7990",
      "full": "assets/img/ragas/IMG_7990.jpg",
      "thumb": "assets/img/ragas/IMG_7990.jpg",
      "size": {
        "w": 3369,
        "h": 4434
      },
      "year": "",
      "explicitId": "img-7990"
    },
    {
      "title": "IMG_7991",
      "full": "assets/img/ragas/IMG_7991.jpg",
      "thumb": "assets/img/ragas/IMG_7991.jpg",
      "size": {
        "w": 3369,
        "h": 4419
      },
      "year": "",
      "explicitId": "img-7991"
    },
    {
      "title": "IMG_7993",
      "full": "assets/img/ragas/IMG_7993.jpg",
      "thumb": "assets/img/ragas/IMG_7993.jpg",
      "size": {
        "w": 3257,
        "h": 4115
      },
      "year": "",
      "explicitId": "img-7993"
    },
    {
      "title": "IMG_7996",
      "full": "assets/img/ragas/IMG_7996.jpg",
      "thumb": "assets/img/ragas/IMG_7996.jpg",
      "size": {
        "w": 3337,
        "h": 4068
      },
      "year": "",
      "explicitId": "img-7996"
    },
    {
      "title": "IMG_7999",
      "full": "assets/img/ragas/IMG_7999.jpg",
      "thumb": "assets/img/ragas/IMG_7999.jpg",
      "size": {
        "w": 3018,
        "h": 3812
      },
      "year": "",
      "explicitId": "img-7999"
    },
    {
      "title": "IMG_8000",
      "full": "assets/img/ragas/IMG_8000.jpg",
      "thumb": "assets/img/ragas/IMG_8000.jpg",
      "size": {
        "w": 4014,
        "h": 3153
      },
      "year": "",
      "explicitId": "img-8000"
    },
    {
      "title": "IMG_8001",
      "full": "assets/img/ragas/IMG_8001.jpg",
      "thumb": "assets/img/ragas/IMG_8001.jpg",
      "size": {
        "w": 3050,
        "h": 3716
      },
      "year": "",
      "explicitId": "img-8001"
    },
    {
      "title": "IMG_8002",
      "full": "assets/img/ragas/IMG_8002.jpg",
      "thumb": "assets/img/ragas/IMG_8002.jpg",
      "size": {
        "w": 3097,
        "h": 3876
      },
      "year": "",
      "explicitId": "img-8002"
    },
    {
      "title": "IMG_8004",
      "full": "assets/img/ragas/IMG_8004.jpg",
      "thumb": "assets/img/ragas/IMG_8004.jpg",
      "size": {
        "w": 3486,
        "h": 2733
      },
      "year": "",
      "explicitId": "img-8004"
    },
    {
      "title": "Raga 22",
      "full": "assets/img/ragas/Raga-22.jpg",
      "thumb": "assets/img/ragas/Raga-22.jpg",
      "size": {
        "w": 4110,
        "h": 3177
      },
      "year": "",
      "explicitId": "raga-22"
    }
  ],
  "pencil-sketch": [
    {
      "title": "IMG_7179",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7179.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7179.jpg?fit=690%2C286&ssl=1",
      "notes": "Pencil Sketch · source image 4686 × 1943 px",
      "size": {
        "w": 690,
        "h": 286
      },
      "explicitId": "img-7179",
      "catalogueId": "DM-000018",
      "recordStatus": "verified"
    },
    {
      "title": "IMG_7209",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7209.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7209.jpg?fit=690%2C912&ssl=1",
      "size": {
        "w": 690,
        "h": 912
      },
      "explicitId": "img-7209"
    },
    {
      "title": "IMG_7243",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7243.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7243.jpg?fit=690%2C511&ssl=1",
      "size": {
        "w": 690,
        "h": 511
      },
      "explicitId": "img-7243"
    },
    {
      "title": "IMG_7244",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7244.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7244.jpg?fit=690%2C1084&ssl=1",
      "size": {
        "w": 690,
        "h": 1084
      },
      "explicitId": "img-7244"
    },
    {
      "title": "IMG_7245",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7245.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7245.jpg?fit=690%2C1095&ssl=1",
      "size": {
        "w": 690,
        "h": 1095
      },
      "explicitId": "img-7245"
    },
    {
      "title": "IMG_7246",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7246.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7246.jpg?fit=690%2C941&ssl=1",
      "size": {
        "w": 690,
        "h": 941
      },
      "explicitId": "img-7246"
    },
    {
      "title": "IMG_7248",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7248.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7248.jpg?fit=690%2C1040&ssl=1",
      "size": {
        "w": 690,
        "h": 1040
      },
      "explicitId": "img-7248"
    },
    {
      "title": "IMG_7252",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7252.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7252.jpg?fit=690%2C1043&ssl=1",
      "size": {
        "w": 690,
        "h": 1043
      },
      "explicitId": "img-7252"
    },
    {
      "title": "IMG_7259",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7259.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7259.jpg?fit=690%2C939&ssl=1",
      "size": {
        "w": 690,
        "h": 939
      },
      "explicitId": "img-7259"
    },
    {
      "title": "IMG_7260",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7260.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7260.jpg?fit=690%2C946&ssl=1",
      "size": {
        "w": 690,
        "h": 946
      },
      "explicitId": "img-7260"
    },
    {
      "title": "IMG_7273",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7273.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7273.jpg?fit=690%2C871&ssl=1",
      "size": {
        "w": 690,
        "h": 871
      },
      "explicitId": "img-7273"
    },
    {
      "title": "IMG_7398",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7398.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7398.jpg?fit=690%2C496&ssl=1",
      "size": {
        "w": 690,
        "h": 496
      },
      "explicitId": "img-7398"
    }
  ],
  "places": [
    {
      "title": "At the Shore",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/AT_THE_SHORE.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/AT_THE_SHORE.jpg?fit=690%2C473&ssl=1",
      "size": {
        "w": 690,
        "h": 473
      },
      "explicitId": "at-the-shore"
    },
    {
      "title": "DSC03783-copy",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/DSC03783-copy.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/DSC03783-copy.jpg?fit=690%2C551&ssl=1",
      "size": {
        "w": 690,
        "h": 551
      },
      "explicitId": "dsc03783-copy"
    },
    {
      "title": "IMG_7168",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7168.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7168.jpg?fit=690%2C302&ssl=1",
      "size": {
        "w": 690,
        "h": 302
      },
      "explicitId": "img-7168"
    },
    {
      "title": "IMG_7189",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7189.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7189.jpg?fit=690%2C1605&ssl=1",
      "size": {
        "w": 690,
        "h": 1605
      },
      "explicitId": "img-7189"
    },
    {
      "title": "IMG_7313",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7313.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7313.jpg?fit=690%2C471&ssl=1",
      "size": {
        "w": 690,
        "h": 471
      },
      "explicitId": "img-7313"
    },
    {
      "title": "IMG_7390",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7390.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7390.jpg?fit=690%2C1562&ssl=1",
      "size": {
        "w": 690,
        "h": 1562
      },
      "explicitId": "img-7390"
    },
    {
      "title": "IMG_7391",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7391.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7391.jpg?fit=690%2C952&ssl=1",
      "size": {
        "w": 690,
        "h": 952
      },
      "explicitId": "img-7391"
    },
    {
      "title": "IMG_7392",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7392.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7392.jpg?fit=690%2C620&ssl=1",
      "size": {
        "w": 690,
        "h": 620
      },
      "explicitId": "img-7392"
    },
    {
      "title": "IMG_7424",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7424.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7424.jpg?fit=690%2C862&ssl=1",
      "size": {
        "w": 690,
        "h": 862
      },
      "explicitId": "img-7424"
    },
    {
      "title": "IMG_7432",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7432.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7432.jpg?fit=690%2C947&ssl=1",
      "size": {
        "w": 690,
        "h": 947
      },
      "explicitId": "img-7432"
    },
    {
      "title": "IMG_7490",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7490.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7490.jpg?fit=690%2C911&ssl=1",
      "size": {
        "w": 690,
        "h": 911
      },
      "explicitId": "img-7490"
    },
    {
      "title": "IMG_7494",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7494.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7494.jpg?fit=690%2C460&ssl=1",
      "size": {
        "w": 690,
        "h": 460
      },
      "explicitId": "img-7494"
    },
    {
      "title": "ELDORADO",
      "full": "assets/img/works/places-1.jpg",
      "thumb": "assets/img/works/places-1.jpg",
      "explicitId": "dm-000013",
      "catalogueId": "DM-000013",
      "recordStatus": "verified",
      "notes": "Places · source image 3330 × 3177 px"
    },
    {
      "title": "Standing Musician",
      "full": "assets/img/melakarta/Img-1.png",
      "thumb": "assets/img/melakarta/Img-1.png",
      "year": ""
    },
    {
      "title": "Img-2",
      "full": "assets/img/melakarta/Img-2.png",
      "thumb": "assets/img/melakarta/Img-2.png",
      "year": ""
    }
  ],
  "ism": [
    {
      "title": "The Realism",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_RALISAM.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_RALISAM.jpg?fit=690%2C479&ssl=1",
      "size": {
        "w": 690,
        "h": 479
      },
      "explicitId": "the-realism"
    },
    {
      "title": "Primery",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/PRIMERY.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/PRIMERY.jpg?fit=690%2C517&ssl=1",
      "size": {
        "w": 690,
        "h": 517
      },
      "explicitId": "primery"
    },
    {
      "title": "IMG_7776",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7776.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7776.jpg?fit=690%2C517&ssl=1",
      "size": {
        "w": 690,
        "h": 517
      },
      "explicitId": "img-7776"
    },
    {
      "title": "The Third Eye",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/THE_THIRD_EYE.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/THE_THIRD_EYE.jpg?fit=690%2C329&ssl=1",
      "size": {
        "w": 690,
        "h": 329
      },
      "explicitId": "the-third-eye"
    },
    {
      "title": "IMG_7720",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7720.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7720.jpg?fit=690%2C624&ssl=1",
      "size": {
        "w": 690,
        "h": 624
      },
      "explicitId": "img-7720"
    },
    {
      "title": "IMG_7727",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7727.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7727.jpg?fit=690%2C493&ssl=1",
      "size": {
        "w": 690,
        "h": 493
      },
      "explicitId": "img-7727"
    },
    {
      "title": "THE_RALISAM",
      "full": "assets/img/works/ism-1.jpg",
      "thumb": "assets/img/works/ism-1.jpg",
      "explicitId": "dm-000014",
      "catalogueId": "DM-000014",
      "recordStatus": "pending",
      "notes": "Ism · source image 4818 × 3345 px"
    }
  ],
  "endaro": [
    {
      "title": "GEETHANJALI",
      "full": "assets/img/endaro-mahanubhavulu/GEETHANJALI.jpg",
      "thumb": "assets/img/endaro-mahanubhavulu/GEETHANJALI.jpg",
      "explicitId": "endaro-local-GEETHANJALI"
    },
    {
      "title": "IMG_7224",
      "full": "assets/img/endaro-mahanubhavulu/IMG_7224.jpg",
      "thumb": "assets/img/endaro-mahanubhavulu/IMG_7224.jpg",
      "explicitId": "endaro-local-IMG_7224"
    },
    {
      "title": "IMG_7629",
      "full": "assets/img/endaro-mahanubhavulu/IMG_7629.jpg",
      "thumb": "assets/img/endaro-mahanubhavulu/IMG_7629.jpg",
      "explicitId": "endaro-local-IMG_7629"
    },
    {
      "title": "IMG_7765",
      "full": "assets/img/endaro-mahanubhavulu/IMG_7765.jpg",
      "thumb": "assets/img/endaro-mahanubhavulu/IMG_7765.jpg",
      "explicitId": "endaro-local-IMG_7765"
    },
    {
      "title": "IMG_7846",
      "full": "assets/img/endaro-mahanubhavulu/IMG_7846.jpg",
      "thumb": "assets/img/endaro-mahanubhavulu/IMG_7846.jpg",
      "explicitId": "endaro-local-IMG_7846"
    },
    {
      "title": "IMG_7853",
      "full": "assets/img/endaro-mahanubhavulu/IMG_7853.jpg",
      "thumb": "assets/img/endaro-mahanubhavulu/IMG_7853.jpg",
      "explicitId": "endaro-local-IMG_7853"
    },
    {
      "title": "IMG_7855",
      "full": "assets/img/endaro-mahanubhavulu/IMG_7855.jpg",
      "thumb": "assets/img/endaro-mahanubhavulu/IMG_7855.jpg",
      "explicitId": "endaro-local-IMG_7855"
    },
    {
      "title": "KHALIL_ZIBRAN",
      "full": "assets/img/endaro-mahanubhavulu/KHALIL_ZIBRAN.jpg",
      "thumb": "assets/img/endaro-mahanubhavulu/KHALIL_ZIBRAN.jpg",
      "explicitId": "endaro-local-KHALIL_ZIBRAN"
    },
    {
      "title": "NEHRU_IN_VARIOUS_MOODS",
      "full": "assets/img/endaro-mahanubhavulu/NEHRU_IN_VARIOUS_MOODS.jpg",
      "thumb": "assets/img/endaro-mahanubhavulu/NEHRU_IN_VARIOUS_MOODS.jpg",
      "explicitId": "endaro-local-NEHRU_IN_VARIOUS_MOODS"
    }
  ],
  "dreams": [
    {
      "title": "AT_LARGE",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/AT_LARGE.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/AT_LARGE.jpg?fit=690%2C603&ssl=1",
      "notes": "Dreams–Illusion · source image 3786 × 3309 px",
      "size": {
        "w": 690,
        "h": 603
      },
      "explicitId": "at-large",
      "catalogueId": "DM-000009",
      "recordStatus": "verified"
    },
    {
      "title": "DSC03773-copy",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/DSC03773-copy.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/DSC03773-copy.jpg?fit=690%2C864&ssl=1",
      "size": {
        "w": 690,
        "h": 864
      },
      "explicitId": "dsc03773-copy"
    },
    {
      "title": "DSC03778-copy",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/DSC03778-copy.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/DSC03778-copy.jpg?fit=690%2C927&ssl=1",
      "size": {
        "w": 690,
        "h": 927
      },
      "explicitId": "dsc03778-copy"
    },
    {
      "title": "IMG_7146",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7146.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7146.jpg?fit=690%2C1046&ssl=1",
      "size": {
        "w": 690,
        "h": 1046
      },
      "explicitId": "img-7146"
    },
    {
      "title": "IMG_7148",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7148.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7148.jpg?fit=690%2C934&ssl=1",
      "size": {
        "w": 690,
        "h": 934
      },
      "explicitId": "img-7148"
    },
    {
      "title": "IMG_7178",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7178.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7178.jpg?fit=690%2C463&ssl=1",
      "size": {
        "w": 690,
        "h": 463
      },
      "explicitId": "img-7178"
    },
    {
      "title": "IMG_7188",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7188.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7188.jpg?fit=690%2C996&ssl=1",
      "size": {
        "w": 690,
        "h": 996
      },
      "explicitId": "img-7188"
    },
    {
      "title": "IMG_7296",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7296.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7296.jpg?fit=690%2C959&ssl=1",
      "size": {
        "w": 690,
        "h": 959
      },
      "explicitId": "img-7296"
    },
    {
      "title": "IMG_7298",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7298.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7298.jpg?fit=690%2C568&ssl=1",
      "size": {
        "w": 690,
        "h": 568
      },
      "explicitId": "img-7298"
    },
    {
      "title": "IMG_7329",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7329.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7329.jpg?fit=690%2C989&ssl=1",
      "size": {
        "w": 690,
        "h": 989
      },
      "explicitId": "img-7329"
    },
    {
      "title": "IMG_7397",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7397.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7397.jpg?fit=690%2C481&ssl=1",
      "size": {
        "w": 690,
        "h": 481
      },
      "explicitId": "img-7397"
    },
    {
      "title": "IMG_7733",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7733.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7733.jpg?fit=690%2C454&ssl=1",
      "size": {
        "w": 690,
        "h": 454
      },
      "explicitId": "img-7733"
    },
    {
      "title": "Illusion",
      "full": "assets/img/dreams/ILLUSION.jpg",
      "thumb": "assets/img/dreams/ILLUSION.jpg",
      "size": {
        "w": 3273,
        "h": 4419
      },
      "year": "",
      "explicitId": "illusion"
    },
    {
      "title": "IMG_7792",
      "full": "assets/img/dreams/IMG_7792.jpg",
      "thumb": "assets/img/dreams/IMG_7792.jpg",
      "size": {
        "w": 3289,
        "h": 4546
      },
      "year": "",
      "explicitId": "img-7792"
    },
    {
      "title": "IMG_7797",
      "full": "assets/img/dreams/IMG_7797.jpg",
      "thumb": "assets/img/dreams/IMG_7797.jpg",
      "size": {
        "w": 3177,
        "h": 4483
      },
      "year": "",
      "explicitId": "img-7797"
    },
    {
      "title": "IMG_7799",
      "full": "assets/img/dreams/IMG_7799.jpg",
      "thumb": "assets/img/dreams/IMG_7799.jpg",
      "size": {
        "w": 4398,
        "h": 3357
      },
      "year": "",
      "explicitId": "img-7799"
    },
    {
      "title": "IMG_7820",
      "full": "assets/img/dreams/IMG_7820.jpg",
      "thumb": "assets/img/dreams/IMG_7820.jpg",
      "size": {
        "w": 3465,
        "h": 4594
      },
      "year": "",
      "explicitId": "img-7820"
    },
    {
      "title": "IMG_7821",
      "full": "assets/img/dreams/IMG_7821.jpg",
      "thumb": "assets/img/dreams/IMG_7821.jpg",
      "size": {
        "w": 3465,
        "h": 4738
      },
      "year": "",
      "explicitId": "img-7821"
    }
  ],
  "brilliant-brushes": [
    {
      "title": "IMG_7732",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7732.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7732.jpg?w=690&ssl=1",
      "notes": "Brilliant Brushes · source image 3081 × 3908 px",
      "explicitId": "img-7732",
      "catalogueId": "DM-000011",
      "recordStatus": "verified"
    },
    {
      "title": "IMG_7773",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7773.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7773.jpg?fit=690%2C964&ssl=1",
      "size": {
        "w": 690,
        "h": 964
      },
      "explicitId": "img-7773"
    },
    {
      "title": "IMG_7774",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7774.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7774.jpg?fit=690%2C598&ssl=1",
      "size": {
        "w": 690,
        "h": 598
      },
      "explicitId": "img-7774"
    },
    {
      "title": "IMG_7775",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7775.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7775.jpg?fit=690%2C496&ssl=1",
      "size": {
        "w": 690,
        "h": 496
      },
      "explicitId": "img-7775"
    },
    {
      "title": "IMG_7776",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7776.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7776.jpg?fit=690%2C517&ssl=1",
      "size": {
        "w": 690,
        "h": 517
      },
      "explicitId": "img-7776"
    },
    {
      "title": "IMG_7777",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7777.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7777.jpg?fit=690%2C453&ssl=1",
      "size": {
        "w": 690,
        "h": 453
      },
      "explicitId": "img-7777"
    },
    {
      "title": "IMG_7778",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7778.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7778.jpg?fit=690%2C487&ssl=1",
      "size": {
        "w": 690,
        "h": 487
      },
      "explicitId": "img-7778"
    },
    {
      "title": "IMG_7779",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7779.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7779.jpg?fit=690%2C460&ssl=1",
      "size": {
        "w": 690,
        "h": 460
      },
      "explicitId": "img-7779"
    },
    {
      "title": "IMG_7780",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7780.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7780.jpg?fit=690%2C554&ssl=1",
      "size": {
        "w": 690,
        "h": 554
      },
      "explicitId": "img-7780"
    },
    {
      "title": "IMG_7781",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7781.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7781.jpg?fit=690%2C511&ssl=1",
      "size": {
        "w": 690,
        "h": 511
      },
      "explicitId": "img-7781"
    },
    {
      "title": "IMG_7782",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7782.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7782.jpg?fit=690%2C558&ssl=1",
      "size": {
        "w": 690,
        "h": 558
      },
      "explicitId": "img-7782"
    },
    {
      "title": "IMG_7783",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7783.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7783.jpg?fit=690%2C576&ssl=1",
      "size": {
        "w": 690,
        "h": 576
      },
      "explicitId": "img-7783"
    }
  ],
  "architecture": [
    {
      "title": "IMG_7139",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7139.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7139.jpg?fit=690%2C294&ssl=1",
      "notes": "Architecture · source image 4866 × 2075 px",
      "size": {
        "w": 690,
        "h": 294
      },
      "explicitId": "img-7139",
      "catalogueId": "DM-000010",
      "recordStatus": "pending"
    },
    {
      "title": "IMG_7429",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7429.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7429.jpg?fit=690%2C514&ssl=1",
      "size": {
        "w": 690,
        "h": 514
      },
      "explicitId": "img-7429"
    },
    {
      "title": "IMG_7430",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7430.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7430.jpg?fit=690%2C391&ssl=1",
      "size": {
        "w": 690,
        "h": 391
      },
      "explicitId": "img-7430"
    },
    {
      "title": "IMG_7433",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7433.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7433.jpg?fit=690%2C412&ssl=1",
      "size": {
        "w": 690,
        "h": 412
      },
      "explicitId": "img-7433"
    },
    {
      "title": "IMG_7436",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7436.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7436.jpg?fit=690%2C490&ssl=1",
      "size": {
        "w": 690,
        "h": 490
      },
      "explicitId": "img-7436"
    },
    {
      "title": "IMG_7438",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7438.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7438.jpg?fit=690%2C485&ssl=1",
      "size": {
        "w": 690,
        "h": 485
      },
      "explicitId": "img-7438"
    },
    {
      "title": "IMG_7439",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7439.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7439.jpg?fit=690%2C435&ssl=1",
      "size": {
        "w": 690,
        "h": 435
      },
      "explicitId": "img-7439"
    },
    {
      "title": "IMG_7441",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7441.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7441.jpg?fit=690%2C487&ssl=1",
      "size": {
        "w": 690,
        "h": 487
      },
      "explicitId": "img-7441"
    },
    {
      "title": "IMG_7443",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7443.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7443.jpg?fit=690%2C521&ssl=1",
      "size": {
        "w": 690,
        "h": 521
      },
      "explicitId": "img-7443"
    },
    {
      "title": "IMG_7450",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7450.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7450.jpg?fit=690%2C510&ssl=1",
      "size": {
        "w": 690,
        "h": 510
      },
      "explicitId": "img-7450"
    },
    {
      "title": "IMG_7455",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7455.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7455.jpg?fit=690%2C908&ssl=1",
      "size": {
        "w": 690,
        "h": 908
      },
      "explicitId": "img-7455"
    },
    {
      "title": "IMG_7474",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7474.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7474.jpg?fit=690%2C932&ssl=1",
      "size": {
        "w": 690,
        "h": 932
      },
      "explicitId": "img-7474"
    }
  ],
  "color-sketch": [
    {
      "title": "AT_THE_SHORE",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/AT_THE_SHORE.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/AT_THE_SHORE.jpg?fit=690%2C473&ssl=1",
      "notes": "Color Sketch · source image 3954 × 2709 px",
      "size": {
        "w": 690,
        "h": 473
      },
      "explicitId": "at-the-shore",
      "catalogueId": "DM-000016",
      "recordStatus": "verified"
    },
    {
      "title": "DSC03783-copy",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/DSC03783-copy.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/DSC03783-copy.jpg?fit=690%2C551&ssl=1",
      "size": {
        "w": 690,
        "h": 551
      },
      "explicitId": "dsc03783-copy"
    },
    {
      "title": "IMG_7189",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7189.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7189.jpg?fit=690%2C1605&ssl=1",
      "size": {
        "w": 690,
        "h": 1605
      },
      "explicitId": "img-7189"
    },
    {
      "title": "IMG_7313",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7313.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7313.jpg?fit=690%2C471&ssl=1",
      "size": {
        "w": 690,
        "h": 471
      },
      "explicitId": "img-7313"
    },
    {
      "title": "IMG_7390",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7390.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7390.jpg?fit=690%2C1562&ssl=1",
      "size": {
        "w": 690,
        "h": 1562
      },
      "explicitId": "img-7390"
    },
    {
      "title": "IMG_7392",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7392.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7392.jpg?fit=690%2C620&ssl=1",
      "size": {
        "w": 690,
        "h": 620
      },
      "explicitId": "img-7392"
    },
    {
      "title": "IMG_7424",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7424.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7424.jpg?fit=690%2C862&ssl=1",
      "size": {
        "w": 690,
        "h": 862
      },
      "explicitId": "img-7424"
    },
    {
      "title": "IMG_7490",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7490.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7490.jpg?fit=690%2C911&ssl=1",
      "size": {
        "w": 690,
        "h": 911
      },
      "explicitId": "img-7490"
    },
    {
      "title": "IMG_7494",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7494.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7494.jpg?fit=690%2C460&ssl=1",
      "size": {
        "w": 690,
        "h": 460
      },
      "explicitId": "img-7494"
    },
    {
      "title": "IMG_7495",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7495.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7495.jpg?fit=690%2C500&ssl=1",
      "size": {
        "w": 690,
        "h": 500
      },
      "explicitId": "img-7495"
    },
    {
      "title": "IMG_7497",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7497.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7497.jpg?fit=690%2C460&ssl=1",
      "size": {
        "w": 690,
        "h": 460
      },
      "explicitId": "img-7497"
    },
    {
      "title": "IMG_7499",
      "full": "https://drmachiraju.com/wp-content/uploads/2021/11/IMG_7499.jpg",
      "thumb": "https://i0.wp.com/drmachiraju.com/wp-content/uploads/2021/11/IMG_7499.jpg?fit=690%2C458&ssl=1",
      "size": {
        "w": 690,
        "h": 458
      },
      "explicitId": "img-7499"
    }
  ]
};

  function collectionById(id) {
    return COLLECTIONS.find(function (c) { return c.id === id; }) || null;
  }

  function stableWorkId(collectionId, n, idx) {
    // Prefer explicit id from data; else derive a stable slug from title/filename.
    if (n && n.explicitId) return String(n.explicitId);
    var base = slugify(n && (n.title || n.filename || ('artwork-' + (idx + 1))));
    // Avoid collisions by appending index only when needed; keep legacy numeric id supported separately.
    return base || String(idx);
  }

  function getWorks(collectionId) {
    var col = collectionById(collectionId);
    if (!col) return [];
    var colName = col.name;
    var raw = WORKS[collectionId] || [];
    var used = {};
    return raw.map(function (w, idx) {
      var n = normalizeWork(w, colName);
      // stable explicit/public id (slug). legacy numeric index remains accepted by workById.
      var sid = stableWorkId(collectionId, n, idx);
      if (used[sid]) sid = sid + '-' + (idx + 1);
      used[sid] = true;
      n.id = w.id || String(idx);;
      n.legacyIndex = String(idx);
      n.collectionId = collectionId;
      n.slug = sid;
      return n;
    });
  }

  function workById(collectionId, workId) {
    var col = collectionById(collectionId);
    if (!col) return { work: null, index: -1, works: [], collection: null, error: 'Unknown collection' };
    var works = getWorks(collectionId);
    var raw = String(workId == null ? '' : workId).trim();
    if (!raw) return { work: null, index: -1, works: works, collection: col, error: 'Missing artwork id' };

    // exact stable id match
    for (var i = 0; i < works.length; i++) {
      if (works[i].id === raw) return { work: works[i], index: i, works: works, collection: col, error: null };
    }
    // legacy numeric index: accept only a pure integer string like "0" / "24"
    if (/^[0-9]+$/.test(raw)) {
      var idx = parseInt(raw, 10);
      if (idx >= 0 && idx < works.length) return { work: works[idx], index: idx, works: works, collection: col, error: null };
    }
    return { work: null, index: -1, works: works, collection: col, error: 'Artwork not found' };
  }

  function slugify(s) {
    return String(s || '').toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'artwork';
  }

  function workUrl(collectionId, workId) {
    return 'work.html?collection=' + encodeURIComponent(collectionId) + '&work=' + encodeURIComponent(workId);
  }

  /* BEGIN IMPORTED_ARTWORKS_36_44 */
(function () {
  var imported = [{"id":"art-82f85358-426b-4568-af9f-1da639945874","explicitId":"art-82f85358-426b-4568-af9f-1da639945874","title":"Bhavapriya","full":"assets/img/melakarta/import-44-art-82f85358-426b-4568-af9f-1da639945874.jpg","thumb":"assets/img/melakarta/import-44-art-82f85358-426b-4568-af9f-1da639945874.jpg","numberOnArtwork":"44","medium":"oil on canvas","year":"","dimensions":"","availability":""},{"id":"art-8deb5f6e-5960-4c80-add0-453c7a72b698","explicitId":"art-8deb5f6e-5960-4c80-add0-453c7a72b698","title":"Chalanata","full":"assets/img/melakarta/import-36-art-8deb5f6e-5960-4c80-add0-453c7a72b698.jpg","thumb":"assets/img/melakarta/import-36-art-8deb5f6e-5960-4c80-add0-453c7a72b698.jpg","numberOnArtwork":"36","medium":"oil on canvas","year":"","dimensions":"","availability":""}];
  WORKS.melakarta = WORKS.melakarta || [];
  imported.forEach(function (entry) {
    if (!WORKS.melakarta.some(function (existing) { return existing.id === entry.id; })) WORKS.melakarta.push(entry);
  });
})();
/* END IMPORTED_ARTWORKS_36_44 */
/* BEGIN MACHIRAJU_FOLDER_UPLOADS */
var folderUploadWorks =
/* UPLOAD_RECORDS_START */
{
  "abstract": [
    {
      "id": "upload-86a9946d913191a6d944c740",
      "explicitId": "upload-86a9946d913191a6d944c740",
      "title": "abstract 2022",
      "full": "assets/img/abstract/upload-86a9946d913191a6d944c7401eb9bf6b754aea91264bf7038f74a7857500fb27.jpg",
      "thumb": "assets/img/abstract/upload-86a9946d913191a6d944c7401eb9bf6b754aea91264bf7038f74a7857500fb27.jpg",
      "medium": "",
      "year": "",
      "dimensions": ""
    }
  ]
}
/* UPLOAD_RECORDS_END */;
Object.keys(folderUploadWorks).forEach(function(collectionId) {
  var list = WORKS[collectionId] || (WORKS[collectionId] = []);
  folderUploadWorks[collectionId].forEach(function(entry) {
    if (!list.some(function(w) { return String(w.id) === entry.id; })) list.push(entry);
  });
});
/* END MACHIRAJU_FOLDER_UPLOADS */
/* BEGIN SOUNDARYA_CATALOGUE_SYNC */
  var soundaryaLegacyOrder = {};
  COLLECTIONS.forEach(function (collection) { soundaryaLegacyOrder[collection.id] = getWorks(collection.id); });
  var soundaryaIncoming = [{"id": "12", "alias": "sl-img-7017", "filename": "IMG_7017.jpg", "full": "assets/img/Soundarya Lahari/IMG_7017.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7017.jpg", "title": "Soundarya Lahari 01", "displayArtworkId": "#145", "size": {"w": 3321, "h": 4514}}, {"id": "sl-img-7019", "alias": "sl-img-7019", "filename": "IMG_7019.jpg", "full": "assets/img/Soundarya Lahari/IMG_7019.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7019.jpg", "title": "Soundarya Lahari 02", "displayArtworkId": "SL-IMG-7019", "size": {"w": 3882, "h": 3201}}, {"id": "sl-img-7020", "alias": "sl-img-7020", "filename": "IMG_7020.jpg", "full": "assets/img/Soundarya Lahari/IMG_7020.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7020.jpg", "title": "Soundarya Lahari 03", "displayArtworkId": "SL-IMG-7020", "size": {"w": 3465, "h": 2758}}, {"id": "sl-img-7021", "alias": "sl-img-7021", "filename": "IMG_7021.jpg", "full": "assets/img/Soundarya Lahari/IMG_7021.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7021.jpg", "title": "Soundarya Lahari 04", "displayArtworkId": "SL-IMG-7021", "size": {"w": 3558, "h": 2913}}, {"id": "sl-img-7022", "alias": "sl-img-7022", "filename": "IMG_7022.jpg", "full": "assets/img/Soundarya Lahari/IMG_7022.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7022.jpg", "title": "Soundarya Lahari 05", "displayArtworkId": "SL-IMG-7022", "size": {"w": 3098, "h": 4243}}, {"id": "sl-img-7023", "alias": "sl-img-7023", "filename": "IMG_7023.jpg", "full": "assets/img/Soundarya Lahari/IMG_7023.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7023.jpg", "title": "Soundarya Lahari 06", "displayArtworkId": "SL-IMG-7023", "size": {"w": 4002, "h": 3105}}, {"id": "sl-img-7024", "alias": "sl-img-7024", "filename": "IMG_7024.jpg", "full": "assets/img/Soundarya Lahari/IMG_7024.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7024.jpg", "title": "Soundarya Lahari 07", "displayArtworkId": "SL-IMG-7024", "size": {"w": 3834, "h": 3069}}, {"id": "sl-img-7025", "alias": "sl-img-7025", "filename": "IMG_7025.jpg", "full": "assets/img/Soundarya Lahari/IMG_7025.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7025.jpg", "title": "Soundarya Lahari 08", "displayArtworkId": "SL-IMG-7025", "size": {"w": 3930, "h": 3177}}, {"id": "sl-img-7026", "alias": "sl-img-7026", "filename": "IMG_7026.jpg", "full": "assets/img/Soundarya Lahari/IMG_7026.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7026.jpg", "title": "Soundarya Lahari 09", "displayArtworkId": "SL-IMG-7026", "size": {"w": 4158, "h": 3033}}, {"id": "sl-img-7076", "alias": "sl-img-7076", "filename": "IMG_7076.jpg", "full": "assets/img/Soundarya Lahari/IMG_7076.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7076.jpg", "title": "Soundarya Lahari 10", "displayArtworkId": "SL-IMG-7076", "size": {"w": 4542, "h": 2013}}, {"id": "sl-img-7077", "alias": "sl-img-7077", "filename": "IMG_7077.jpg", "full": "assets/img/Soundarya Lahari/IMG_7077.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7077.jpg", "title": "Soundarya Lahari 11", "displayArtworkId": "SL-IMG-7077", "size": {"w": 1996, "h": 4850}}, {"id": "sl-img-7078", "alias": "sl-img-7078", "filename": "IMG_7078.jpg", "full": "assets/img/Soundarya Lahari/IMG_7078.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7078.jpg", "title": "Soundarya Lahari 12", "displayArtworkId": "SL-IMG-7078", "size": {"w": 2060, "h": 4818}}, {"id": "sl-img-7079", "alias": "sl-img-7079", "filename": "IMG_7079.jpg", "full": "assets/img/Soundarya Lahari/IMG_7079.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7079.jpg", "title": "Soundarya Lahari 13", "displayArtworkId": "SL-IMG-7079", "size": {"w": 2028, "h": 4706}}, {"id": "sl-img-7080", "alias": "sl-img-7080", "filename": "IMG_7080.jpg", "full": "assets/img/Soundarya Lahari/IMG_7080.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7080.jpg", "title": "Soundarya Lahari 14", "displayArtworkId": "SL-IMG-7080", "size": {"w": 2203, "h": 5202}}, {"id": "sl-img-7081", "alias": "sl-img-7081", "filename": "IMG_7081.jpg", "full": "assets/img/Soundarya Lahari/IMG_7081.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7081.jpg", "title": "Soundarya Lahari 15", "displayArtworkId": "SL-IMG-7081", "size": {"w": 2092, "h": 4850}}, {"id": "sl-img-7082", "alias": "sl-img-7082", "filename": "IMG_7082.jpg", "full": "assets/img/Soundarya Lahari/IMG_7082.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7082.jpg", "title": "Soundarya Lahari 16", "displayArtworkId": "SL-IMG-7082", "size": {"w": 2092, "h": 4834}}, {"id": "sl-img-7083", "alias": "sl-img-7083", "filename": "IMG_7083.jpg", "full": "assets/img/Soundarya Lahari/IMG_7083.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7083.jpg", "title": "Soundarya Lahari 17", "displayArtworkId": "SL-IMG-7083", "size": {"w": 4878, "h": 2158}}, {"id": "sl-img-7084", "alias": "sl-img-7084", "filename": "IMG_7084.jpg", "full": "assets/img/Soundarya Lahari/IMG_7084.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7084.jpg", "title": "Soundarya Lahari 18", "displayArtworkId": "SL-IMG-7084", "size": {"w": 4938, "h": 2134}}, {"id": "sl-img-7085", "alias": "sl-img-7085", "filename": "IMG_7085.jpg", "full": "assets/img/Soundarya Lahari/IMG_7085.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7085.jpg", "title": "Soundarya Lahari 19", "displayArtworkId": "SL-IMG-7085", "size": {"w": 5070, "h": 2194}}, {"id": "sl-img-7086", "alias": "sl-img-7086", "filename": "IMG_7086.jpg", "full": "assets/img/Soundarya Lahari/IMG_7086.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7086.jpg", "title": "Soundarya Lahari 20", "displayArtworkId": "SL-IMG-7086", "size": {"w": 5058, "h": 2086}}, {"id": "sl-img-7090", "alias": "sl-img-7090", "filename": "IMG_7090.jpg", "full": "assets/img/Soundarya Lahari/IMG_7090.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7090.jpg", "title": "Soundarya Lahari 21", "displayArtworkId": "SL-IMG-7090", "size": {"w": 2076, "h": 4706}}, {"id": "sl-img-7099", "alias": "sl-img-7099", "filename": "IMG_7099.jpg", "full": "assets/img/Soundarya Lahari/IMG_7099.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7099.jpg", "title": "Soundarya Lahari 22", "displayArtworkId": "SL-IMG-7099", "size": {"w": 5202, "h": 2219}}, {"id": "sl-img-7132", "alias": "sl-img-7132", "filename": "IMG_7132.jpg", "full": "assets/img/Soundarya Lahari/IMG_7132.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7132.jpg", "title": "Soundarya Lahari 23", "displayArtworkId": "SL-IMG-7132", "size": {"w": 5202, "h": 2194}}, {"id": "sl-img-7133", "alias": "sl-img-7133", "filename": "IMG_7133.jpg", "full": "assets/img/Soundarya Lahari/IMG_7133.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7133.jpg", "title": "Soundarya Lahari 24", "displayArtworkId": "SL-IMG-7133", "size": {"w": 3337, "h": 1462}}, {"id": "sl-img-7134", "alias": "sl-img-7134", "filename": "IMG_7134.jpg", "full": "assets/img/Soundarya Lahari/IMG_7134.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7134.jpg", "title": "Soundarya Lahari 25", "displayArtworkId": "SL-IMG-7134", "size": {"w": 5046, "h": 2134}}, {"id": "sl-img-7135", "alias": "sl-img-7135", "filename": "IMG_7135.jpg", "full": "assets/img/Soundarya Lahari/IMG_7135.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7135.jpg", "title": "Soundarya Lahari 26", "displayArtworkId": "SL-IMG-7135", "size": {"w": 2043, "h": 4898}}, {"id": "sl-img-7143", "alias": "sl-img-7143", "filename": "IMG_7143.jpg", "full": "assets/img/Soundarya Lahari/IMG_7143.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7143.jpg", "title": "Soundarya Lahari 27", "displayArtworkId": "SL-IMG-7143", "size": {"w": 2475, "h": 5202}}, {"id": "sl-img-7151", "alias": "sl-img-7151", "filename": "IMG_7151.jpg", "full": "assets/img/Soundarya Lahari/IMG_7151.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7151.jpg", "title": "Soundarya Lahari 28", "displayArtworkId": "SL-IMG-7151", "size": {"w": 1917, "h": 4578}}, {"id": "sl-img-7152", "alias": "sl-img-7152", "filename": "IMG_7152.jpg", "full": "assets/img/Soundarya Lahari/IMG_7152.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7152.jpg", "title": "Soundarya Lahari 29", "displayArtworkId": "SL-IMG-7152", "size": {"w": 1996, "h": 4882}}, {"id": "sl-img-7192", "alias": "sl-img-7192", "filename": "IMG_7192.jpg", "full": "assets/img/Soundarya Lahari/IMG_7192.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7192.jpg", "title": "Soundarya Lahari 30", "displayArtworkId": "SL-IMG-7192", "size": {"w": 2779, "h": 4196}}, {"id": "sl-img-7199", "alias": "sl-img-7199", "filename": "IMG_7199.jpg", "full": "assets/img/Soundarya Lahari/IMG_7199.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7199.jpg", "title": "Soundarya Lahari 31", "displayArtworkId": "SL-IMG-7199", "size": {"w": 2842, "h": 3764}}, {"id": "sl-img-7200", "alias": "sl-img-7200", "filename": "IMG_7200.jpg", "full": "assets/img/Soundarya Lahari/IMG_7200.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7200.jpg", "title": "Soundarya Lahari 32", "displayArtworkId": "SL-IMG-7200", "size": {"w": 2683, "h": 3220}}, {"id": "sl-img-7216", "alias": "sl-img-7216", "filename": "IMG_7216.jpg", "full": "assets/img/Soundarya Lahari/IMG_7216.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7216.jpg", "title": "Soundarya Lahari 33", "displayArtworkId": "SL-IMG-7216", "size": {"w": 5202, "h": 3465}}, {"id": "sl-img-7217", "alias": "sl-img-7217", "filename": "IMG_7217.jpg", "full": "assets/img/Soundarya Lahari/IMG_7217.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7217.jpg", "title": "Soundarya Lahari 34", "displayArtworkId": "SL-IMG-7217", "size": {"w": 4806, "h": 3081}}, {"id": "sl-img-7408", "alias": "sl-img-7408", "filename": "IMG_7408.jpg", "full": "assets/img/Soundarya Lahari/IMG_7408.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7408.jpg", "title": "Soundarya Lahari 35", "displayArtworkId": "SL-IMG-7408", "size": {"w": 2061, "h": 3081}}, {"id": "sl-img-7511", "alias": "sl-img-7511", "filename": "IMG_7511.jpg", "full": "assets/img/Soundarya Lahari/IMG_7511.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7511.jpg", "title": "Soundarya Lahari 36", "displayArtworkId": "SL-IMG-7511", "size": {"w": 4914, "h": 2373}}, {"id": "sl-img-7540", "alias": "sl-img-7540", "filename": "IMG_7540.jpg", "full": "assets/img/Soundarya Lahari/IMG_7540.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7540.jpg", "title": "Soundarya Lahari 37", "displayArtworkId": "SL-IMG-7540", "size": {"w": 4494, "h": 3249}}, {"id": "sl-img-7672", "alias": "sl-img-7672", "filename": "IMG_7672.jpg", "full": "assets/img/Soundarya Lahari/IMG_7672.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7672.jpg", "title": "Soundarya Lahari 38", "displayArtworkId": "SL-IMG-7672", "size": {"w": 3081, "h": 4195}}, {"id": "sl-img-7676", "alias": "sl-img-7676", "filename": "IMG_7676.jpg", "full": "assets/img/Soundarya Lahari/IMG_7676.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7676.jpg", "title": "Soundarya Lahari 39", "displayArtworkId": "SL-IMG-7676", "size": {"w": 4566, "h": 3009}}, {"id": "sl-img-7677", "alias": "sl-img-7677", "filename": "IMG_7677.jpg", "full": "assets/img/Soundarya Lahari/IMG_7677.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7677.jpg", "title": "Soundarya Lahari 40", "displayArtworkId": "SL-IMG-7677", "size": {"w": 4506, "h": 2889}}, {"id": "sl-img-7678", "alias": "sl-img-7678", "filename": "IMG_7678.jpg", "full": "assets/img/Soundarya Lahari/IMG_7678.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7678.jpg", "title": "Soundarya Lahari 41", "displayArtworkId": "SL-IMG-7678", "size": {"w": 3002, "h": 4434}}, {"id": "sl-img-7679", "alias": "sl-img-7679", "filename": "IMG_7679.jpg", "full": "assets/img/Soundarya Lahari/IMG_7679.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7679.jpg", "title": "Soundarya Lahari 42", "displayArtworkId": "SL-IMG-7679", "size": {"w": 4410, "h": 2937}}, {"id": "sl-img-7680", "alias": "sl-img-7680", "filename": "IMG_7680.jpg", "full": "assets/img/Soundarya Lahari/IMG_7680.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7680.jpg", "title": "Soundarya Lahari 43", "displayArtworkId": "SL-IMG-7680", "size": {"w": 3066, "h": 4642}}, {"id": "sl-img-7681", "alias": "sl-img-7681", "filename": "IMG_7681.jpg", "full": "assets/img/Soundarya Lahari/IMG_7681.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7681.jpg", "title": "Soundarya Lahari 44", "displayArtworkId": "SL-IMG-7681", "size": {"w": 3066, "h": 4562}}, {"id": "sl-img-7682", "alias": "sl-img-7682", "filename": "IMG_7682.jpg", "full": "assets/img/Soundarya Lahari/IMG_7682.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7682.jpg", "title": "Soundarya Lahari 45", "displayArtworkId": "SL-IMG-7682", "size": {"w": 3145, "h": 4354}}, {"id": "sl-img-7684", "alias": "sl-img-7684", "filename": "IMG_7684.jpg", "full": "assets/img/Soundarya Lahari/IMG_7684.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7684.jpg", "title": "Soundarya Lahari 46", "displayArtworkId": "SL-IMG-7684", "size": {"w": 3034, "h": 4578}}, {"id": "sl-img-7752", "alias": "sl-img-7752", "filename": "IMG_7752.jpg", "full": "assets/img/Soundarya Lahari/IMG_7752.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7752.jpg", "title": "Soundarya Lahari 47", "displayArtworkId": "SL-IMG-7752", "size": {"w": 4110, "h": 3237}}, {"id": "sl-img-7753", "alias": "sl-img-7753", "filename": "IMG_7753.jpg", "full": "assets/img/Soundarya Lahari/IMG_7753.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7753.jpg", "title": "Soundarya Lahari 48", "displayArtworkId": "SL-IMG-7753", "size": {"w": 4386, "h": 3465}}, {"id": "sl-img-7755", "alias": "sl-img-7755", "filename": "IMG_7755.jpg", "full": "assets/img/Soundarya Lahari/IMG_7755.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7755.jpg", "title": "Soundarya Lahari 49", "displayArtworkId": "SL-IMG-7755", "size": {"w": 4350, "h": 3405}}, {"id": "sl-img-7756", "alias": "sl-img-7756", "filename": "IMG_7756.jpg", "full": "assets/img/Soundarya Lahari/IMG_7756.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7756.jpg", "title": "Soundarya Lahari 50", "displayArtworkId": "SL-IMG-7756", "size": {"w": 4122, "h": 3369}}, {"id": "sl-img-7757", "alias": "sl-img-7757", "filename": "IMG_7757.jpg", "full": "assets/img/Soundarya Lahari/IMG_7757.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_7757.jpg", "title": "Soundarya Lahari 51", "displayArtworkId": "SL-IMG-7757", "size": {"w": 4122, "h": 3273}}, {"id": "1", "alias": "sl-img-8256", "filename": "IMG_8256.jpg", "full": "assets/img/Soundarya Lahari/IMG_8256.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8256.jpg", "title": "Soundarya Lahari 52", "displayArtworkId": "#134", "size": {"w": 3241, "h": 4179}}, {"id": "sl-img-8258", "alias": "sl-img-8258", "filename": "IMG_8258.jpg", "full": "assets/img/Soundarya Lahari/IMG_8258.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8258.jpg", "title": "Soundarya Lahari 53", "displayArtworkId": "SL-IMG-8258", "size": {"w": 3241, "h": 4132}}, {"id": "sl-img-8259", "alias": "sl-img-8259", "filename": "IMG_8259.jpg", "full": "assets/img/Soundarya Lahari/IMG_8259.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8259.jpg", "title": "Soundarya Lahari 54", "displayArtworkId": "SL-IMG-8259", "size": {"w": 2859, "h": 3636}}, {"id": "2", "alias": "sl-img-8260", "filename": "IMG_8260.jpg", "full": "assets/img/Soundarya Lahari/IMG_8260.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8260.jpg", "title": "Soundarya Lahari 55", "displayArtworkId": "#135", "size": {"w": 2986, "h": 3908}}, {"id": "sl-img-8261", "alias": "sl-img-8261", "filename": "IMG_8261.jpg", "full": "assets/img/Soundarya Lahari/IMG_8261.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8261.jpg", "title": "Soundarya Lahari 56", "displayArtworkId": "SL-IMG-8261", "size": {"w": 3097, "h": 3828}}, {"id": "sl-img-8262", "alias": "sl-img-8262", "filename": "IMG_8262.jpg", "full": "assets/img/Soundarya Lahari/IMG_8262.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8262.jpg", "title": "Soundarya Lahari 57", "displayArtworkId": "SL-IMG-8262", "size": {"w": 4062, "h": 3177}}, {"id": "sl-img-8264", "alias": "sl-img-8264", "filename": "IMG_8264.jpg", "full": "assets/img/Soundarya Lahari/IMG_8264.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8264.jpg", "title": "Soundarya Lahari 58", "displayArtworkId": "SL-IMG-8264", "size": {"w": 2938, "h": 3668}}, {"id": "sl-img-8265", "alias": "sl-img-8265", "filename": "IMG_8265.jpg", "full": "assets/img/Soundarya Lahari/IMG_8265.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8265.jpg", "title": "Soundarya Lahari 59", "displayArtworkId": "SL-IMG-8265", "size": {"w": 3894, "h": 3045}}, {"id": "sl-img-8266", "alias": "sl-img-8266", "filename": "IMG_8266.jpg", "full": "assets/img/Soundarya Lahari/IMG_8266.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8266.jpg", "title": "Soundarya Lahari 60", "displayArtworkId": "SL-IMG-8266", "size": {"w": 2970, "h": 3668}}, {"id": "sl-img-8267", "alias": "sl-img-8267", "filename": "IMG_8267.jpg", "full": "assets/img/Soundarya Lahari/IMG_8267.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8267.jpg", "title": "Soundarya Lahari 61", "displayArtworkId": "SL-IMG-8267", "size": {"w": 3081, "h": 3844}}, {"id": "sl-img-8268", "alias": "sl-img-8268", "filename": "IMG_8268.jpg", "full": "assets/img/Soundarya Lahari/IMG_8268.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8268.jpg", "title": "Soundarya Lahari 62", "displayArtworkId": "SL-IMG-8268", "size": {"w": 3018, "h": 4020}}, {"id": "sl-img-8269", "alias": "sl-img-8269", "filename": "IMG_8269.jpg", "full": "assets/img/Soundarya Lahari/IMG_8269.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8269.jpg", "title": "Soundarya Lahari 63", "displayArtworkId": "SL-IMG-8269", "size": {"w": 2954, "h": 3971}}, {"id": "sl-img-8270", "alias": "sl-img-8270", "filename": "IMG_8270.jpg", "full": "assets/img/Soundarya Lahari/IMG_8270.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8270.jpg", "title": "Soundarya Lahari 64", "displayArtworkId": "SL-IMG-8270", "size": {"w": 4002, "h": 3093}}, {"id": "3", "alias": "sl-img-8271", "filename": "IMG_8271.jpg", "full": "assets/img/Soundarya Lahari/IMG_8271.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8271.jpg", "title": "Soundarya Lahari 65", "displayArtworkId": "#136", "size": {"w": 3033, "h": 3892}}, {"id": "sl-img-8272", "alias": "sl-img-8272", "filename": "IMG_8272.jpg", "full": "assets/img/Soundarya Lahari/IMG_8272.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8272.jpg", "title": "Soundarya Lahari 66", "displayArtworkId": "SL-IMG-8272", "size": {"w": 2986, "h": 3860}}, {"id": "sl-img-8273", "alias": "sl-img-8273", "filename": "IMG_8273.jpg", "full": "assets/img/Soundarya Lahari/IMG_8273.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8273.jpg", "title": "Soundarya Lahari 67", "displayArtworkId": "SL-IMG-8273", "size": {"w": 3822, "h": 3045}}, {"id": "sl-img-8274", "alias": "sl-img-8274", "filename": "IMG_8274.jpg", "full": "assets/img/Soundarya Lahari/IMG_8274.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8274.jpg", "title": "Soundarya Lahari 68", "displayArtworkId": "SL-IMG-8274", "size": {"w": 3882, "h": 3033}}, {"id": "sl-img-8275", "alias": "sl-img-8275", "filename": "IMG_8275.jpg", "full": "assets/img/Soundarya Lahari/IMG_8275.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8275.jpg", "title": "Soundarya Lahari 69", "displayArtworkId": "SL-IMG-8275", "size": {"w": 3114, "h": 3892}}, {"id": "sl-img-8277", "alias": "sl-img-8277", "filename": "IMG_8277.jpg", "full": "assets/img/Soundarya Lahari/IMG_8277.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8277.jpg", "title": "Soundarya Lahari 70", "displayArtworkId": "SL-IMG-8277", "size": {"w": 3954, "h": 3117}}, {"id": "sl-img-8278", "alias": "sl-img-8278", "filename": "IMG_8278.jpg", "full": "assets/img/Soundarya Lahari/IMG_8278.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8278.jpg", "title": "Soundarya Lahari 71", "displayArtworkId": "SL-IMG-8278", "size": {"w": 3966, "h": 3129}}, {"id": "sl-img-8279", "alias": "sl-img-8279", "filename": "IMG_8279.jpg", "full": "assets/img/Soundarya Lahari/IMG_8279.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8279.jpg", "title": "Soundarya Lahari 72", "displayArtworkId": "SL-IMG-8279", "size": {"w": 3966, "h": 3129}}, {"id": "sl-img-8280", "alias": "sl-img-8280", "filename": "IMG_8280.jpg", "full": "assets/img/Soundarya Lahari/IMG_8280.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8280.jpg", "title": "Soundarya Lahari 73", "displayArtworkId": "SL-IMG-8280", "size": {"w": 3918, "h": 3081}}, {"id": "sl-img-8281", "alias": "sl-img-8281", "filename": "IMG_8281.jpg", "full": "assets/img/Soundarya Lahari/IMG_8281.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8281.jpg", "title": "Soundarya Lahari 74", "displayArtworkId": "SL-IMG-8281", "size": {"w": 3942, "h": 3069}}, {"id": "sl-img-8282", "alias": "sl-img-8282", "filename": "IMG_8282.jpg", "full": "assets/img/Soundarya Lahari/IMG_8282.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8282.jpg", "title": "Soundarya Lahari 75", "displayArtworkId": "SL-IMG-8282", "size": {"w": 3082, "h": 4132}}, {"id": "sl-img-8284", "alias": "sl-img-8284", "filename": "IMG_8284.jpg", "full": "assets/img/Soundarya Lahari/IMG_8284.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8284.jpg", "title": "Soundarya Lahari 76", "displayArtworkId": "SL-IMG-8284", "size": {"w": 3918, "h": 3069}}, {"id": "4", "alias": "sl-img-8285", "filename": "IMG_8285.jpg", "full": "assets/img/Soundarya Lahari/IMG_8285.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8285.jpg", "title": "Soundarya Lahari 77", "displayArtworkId": "#137", "size": {"w": 2826, "h": 3604}}, {"id": "sl-img-8286", "alias": "sl-img-8286", "filename": "IMG_8286.jpg", "full": "assets/img/Soundarya Lahari/IMG_8286.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8286.jpg", "title": "Soundarya Lahari 78", "displayArtworkId": "SL-IMG-8286", "size": {"w": 2954, "h": 3620}}, {"id": "sl-img-8287", "alias": "sl-img-8287", "filename": "IMG_8287.jpg", "full": "assets/img/Soundarya Lahari/IMG_8287.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8287.jpg", "title": "Soundarya Lahari 79", "displayArtworkId": "SL-IMG-8287", "size": {"w": 3129, "h": 3907}}, {"id": "sl-img-8288", "alias": "sl-img-8288", "filename": "IMG_8288.jpg", "full": "assets/img/Soundarya Lahari/IMG_8288.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8288.jpg", "title": "Soundarya Lahari 80", "displayArtworkId": "SL-IMG-8288", "size": {"w": 4182, "h": 3249}}, {"id": "sl-img-8289", "alias": "sl-img-8289", "filename": "IMG_8289.jpg", "full": "assets/img/Soundarya Lahari/IMG_8289.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8289.jpg", "title": "Soundarya Lahari 81", "displayArtworkId": "SL-IMG-8289", "size": {"w": 4074, "h": 3189}}, {"id": "sl-img-8291", "alias": "sl-img-8291", "filename": "IMG_8291.jpg", "full": "assets/img/Soundarya Lahari/IMG_8291.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8291.jpg", "title": "Soundarya Lahari 82", "displayArtworkId": "SL-IMG-8291", "size": {"w": 3114, "h": 3812}}, {"id": "sl-img-8293", "alias": "sl-img-8293", "filename": "IMG_8293.jpg", "full": "assets/img/Soundarya Lahari/IMG_8293.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8293.jpg", "title": "Soundarya Lahari 83", "displayArtworkId": "SL-IMG-8293", "size": {"w": 2970, "h": 3668}}, {"id": "0", "alias": "sl-img-8295", "filename": "IMG_8295.jpg", "full": "assets/img/Soundarya Lahari/IMG_8295.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8295.jpg", "title": "Soundarya Lahari 84", "displayArtworkId": "#133", "size": {"w": 3942, "h": 3105}}, {"id": "sl-img-8296", "alias": "sl-img-8296", "filename": "IMG_8296.jpg", "full": "assets/img/Soundarya Lahari/IMG_8296.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8296.jpg", "title": "Soundarya Lahari 85", "displayArtworkId": "SL-IMG-8296", "size": {"w": 3241, "h": 4132}}, {"id": "sl-img-8298", "alias": "sl-img-8298", "filename": "IMG_8298.jpg", "full": "assets/img/Soundarya Lahari/IMG_8298.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8298.jpg", "title": "Soundarya Lahari 86", "displayArtworkId": "SL-IMG-8298", "size": {"w": 2891, "h": 3604}}, {"id": "sl-img-8299", "alias": "sl-img-8299", "filename": "IMG_8299.jpg", "full": "assets/img/Soundarya Lahari/IMG_8299.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8299.jpg", "title": "Soundarya Lahari 87", "displayArtworkId": "SL-IMG-8299", "size": {"w": 2986, "h": 3796}}, {"id": "5", "alias": "sl-img-8300", "filename": "IMG_8300.jpg", "full": "assets/img/Soundarya Lahari/IMG_8300.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8300.jpg", "title": "Soundarya Lahari 88", "displayArtworkId": "#138", "size": {"w": 3033, "h": 3844}}, {"id": "sl-img-8302", "alias": "sl-img-8302", "filename": "IMG_8302.jpg", "full": "assets/img/Soundarya Lahari/IMG_8302.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8302.jpg", "title": "Soundarya Lahari 89", "displayArtworkId": "SL-IMG-8302", "size": {"w": 3966, "h": 3081}}, {"id": "sl-img-8304", "alias": "sl-img-8304", "filename": "IMG_8304.jpg", "full": "assets/img/Soundarya Lahari/IMG_8304.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8304.jpg", "title": "Soundarya Lahari 90", "displayArtworkId": "SL-IMG-8304", "size": {"w": 4038, "h": 3237}}, {"id": "sl-img-8305", "alias": "sl-img-8305", "filename": "IMG_8305.jpg", "full": "assets/img/Soundarya Lahari/IMG_8305.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8305.jpg", "title": "Soundarya Lahari 91", "displayArtworkId": "SL-IMG-8305", "size": {"w": 4050, "h": 3201}}, {"id": "sl-img-8307", "alias": "sl-img-8307", "filename": "IMG_8307.jpg", "full": "assets/img/Soundarya Lahari/IMG_8307.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8307.jpg", "title": "Soundarya Lahari 92", "displayArtworkId": "SL-IMG-8307", "size": {"w": 4026, "h": 3213}}, {"id": "6", "alias": "sl-img-8311", "filename": "IMG_8311.jpg", "full": "assets/img/Soundarya Lahari/IMG_8311.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8311.jpg", "title": "Soundarya Lahari 93", "displayArtworkId": "#139", "size": {"w": 3098, "h": 3924}}, {"id": "sl-img-8312", "alias": "sl-img-8312", "filename": "IMG_8312.jpg", "full": "assets/img/Soundarya Lahari/IMG_8312.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8312.jpg", "title": "Soundarya Lahari 94", "displayArtworkId": "SL-IMG-8312", "size": {"w": 3870, "h": 3033}}, {"id": "sl-img-8314", "alias": "sl-img-8314", "filename": "IMG_8314.jpg", "full": "assets/img/Soundarya Lahari/IMG_8314.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8314.jpg", "title": "Soundarya Lahari 95", "displayArtworkId": "SL-IMG-8314", "size": {"w": 3714, "h": 2973}}, {"id": "sl-img-8317", "alias": "sl-img-8317", "filename": "IMG_8317.jpg", "full": "assets/img/Soundarya Lahari/IMG_8317.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8317.jpg", "title": "Soundarya Lahari 96", "displayArtworkId": "SL-IMG-8317", "size": {"w": 3906, "h": 2949}}, {"id": "sl-img-8319", "alias": "sl-img-8319", "filename": "IMG_8319.jpg", "full": "assets/img/Soundarya Lahari/IMG_8319.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8319.jpg", "title": "Soundarya Lahari 97", "displayArtworkId": "SL-IMG-8319", "size": {"w": 3906, "h": 2985}}, {"id": "sl-img-8320", "alias": "sl-img-8320", "filename": "IMG_8320.jpg", "full": "assets/img/Soundarya Lahari/IMG_8320.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8320.jpg", "title": "Soundarya Lahari 98", "displayArtworkId": "SL-IMG-8320", "size": {"w": 3930, "h": 3021}}, {"id": "sl-img-8338", "alias": "sl-img-8338", "filename": "IMG_8338.jpg", "full": "assets/img/Soundarya Lahari/IMG_8338.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8338.jpg", "title": "Soundarya Lahari 99", "displayArtworkId": "SL-IMG-8338", "size": {"w": 4098, "h": 3201}}, {"id": "sl-img-8339", "alias": "sl-img-8339", "filename": "IMG_8339.jpg", "full": "assets/img/Soundarya Lahari/IMG_8339.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8339.jpg", "title": "Soundarya Lahari 100", "displayArtworkId": "SL-IMG-8339", "size": {"w": 3990, "h": 3189}}, {"id": "sl-img-8340", "alias": "sl-img-8340", "filename": "IMG_8340.jpg", "full": "assets/img/Soundarya Lahari/IMG_8340.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8340.jpg", "title": "Soundarya Lahari 101", "displayArtworkId": "SL-IMG-8340", "size": {"w": 3882, "h": 3045}}, {"id": "7", "alias": "sl-img-8341", "filename": "IMG_8341.jpg", "full": "assets/img/Soundarya Lahari/IMG_8341.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8341.jpg", "title": "Soundarya Lahari 102", "displayArtworkId": "#140", "size": {"w": 3113, "h": 3956}}, {"id": "sl-img-8342", "alias": "sl-img-8342", "filename": "IMG_8342.jpg", "full": "assets/img/Soundarya Lahari/IMG_8342.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8342.jpg", "title": "Soundarya Lahari 103", "displayArtworkId": "SL-IMG-8342", "size": {"w": 3161, "h": 3874}}, {"id": "sl-img-8343", "alias": "sl-img-8343", "filename": "IMG_8343.jpg", "full": "assets/img/Soundarya Lahari/IMG_8343.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8343.jpg", "title": "Soundarya Lahari 104", "displayArtworkId": "SL-IMG-8343", "size": {"w": 2986, "h": 3748}}, {"id": "sl-img-8344", "alias": "sl-img-8344", "filename": "IMG_8344.jpg", "full": "assets/img/Soundarya Lahari/IMG_8344.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8344.jpg", "title": "Soundarya Lahari 105", "displayArtworkId": "SL-IMG-8344", "size": {"w": 2970, "h": 3876}}, {"id": "sl-img-8346", "alias": "sl-img-8346", "filename": "IMG_8346.jpg", "full": "assets/img/Soundarya Lahari/IMG_8346.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8346.jpg", "title": "Soundarya Lahari 106", "displayArtworkId": "SL-IMG-8346", "size": {"w": 4146, "h": 3261}}, {"id": "sl-img-8347", "alias": "sl-img-8347", "filename": "IMG_8347.jpg", "full": "assets/img/Soundarya Lahari/IMG_8347.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8347.jpg", "title": "Soundarya Lahari 107", "displayArtworkId": "SL-IMG-8347", "size": {"w": 3978, "h": 3129}}, {"id": "sl-img-8348", "alias": "sl-img-8348", "filename": "IMG_8348.jpg", "full": "assets/img/Soundarya Lahari/IMG_8348.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8348.jpg", "title": "Soundarya Lahari 108", "displayArtworkId": "SL-IMG-8348", "size": {"w": 3113, "h": 3812}}, {"id": "sl-img-8349", "alias": "sl-img-8349", "filename": "IMG_8349.jpg", "full": "assets/img/Soundarya Lahari/IMG_8349.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8349.jpg", "title": "Soundarya Lahari 109", "displayArtworkId": "SL-IMG-8349", "size": {"w": 3930, "h": 3033}}, {"id": "sl-img-8350", "alias": "sl-img-8350", "filename": "IMG_8350.jpg", "full": "assets/img/Soundarya Lahari/IMG_8350.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8350.jpg", "title": "Soundarya Lahari 110", "displayArtworkId": "SL-IMG-8350", "size": {"w": 3822, "h": 3009}}, {"id": "8", "alias": "sl-img-8351", "filename": "IMG_8351.jpg", "full": "assets/img/Soundarya Lahari/IMG_8351.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8351.jpg", "title": "Soundarya Lahari 111", "displayArtworkId": "#141", "size": {"w": 2970, "h": 3780}}, {"id": "sl-img-8352", "alias": "sl-img-8352", "filename": "IMG_8352.jpg", "full": "assets/img/Soundarya Lahari/IMG_8352.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8352.jpg", "title": "Soundarya Lahari 112", "displayArtworkId": "SL-IMG-8352", "size": {"w": 2970, "h": 3732}}, {"id": "sl-img-8353", "alias": "sl-img-8353", "filename": "IMG_8353.jpg", "full": "assets/img/Soundarya Lahari/IMG_8353.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8353.jpg", "title": "Soundarya Lahari 113", "displayArtworkId": "SL-IMG-8353", "size": {"w": 3225, "h": 4067}}, {"id": "sl-img-8760", "alias": "sl-img-8760", "filename": "IMG_8760.jpg", "full": "assets/img/Soundarya Lahari/IMG_8760.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8760.jpg", "title": "Soundarya Lahari 114", "displayArtworkId": "SL-IMG-8760", "size": {"w": 3465, "h": 4674}}, {"id": "sl-img-8761", "alias": "sl-img-8761", "filename": "IMG_8761.jpg", "full": "assets/img/Soundarya Lahari/IMG_8761.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8761.jpg", "title": "Soundarya Lahari 115", "displayArtworkId": "SL-IMG-8761", "size": {"w": 3385, "h": 4610}}, {"id": "sl-img-8763", "alias": "sl-img-8763", "filename": "IMG_8763.jpg", "full": "assets/img/Soundarya Lahari/IMG_8763.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8763.jpg", "title": "Soundarya Lahari 116", "displayArtworkId": "SL-IMG-8763", "size": {"w": 3369, "h": 2741}}, {"id": "9", "alias": "sl-img-8764", "filename": "IMG_8764.jpg", "full": "assets/img/Soundarya Lahari/IMG_8764.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8764.jpg", "title": "Soundarya Lahari 117", "displayArtworkId": "#142", "size": {"w": 3337, "h": 4307}}, {"id": "10", "alias": "sl-img-8766", "filename": "IMG_8766.jpg", "full": "assets/img/Soundarya Lahari/IMG_8766.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8766.jpg", "title": "Soundarya Lahari 118", "displayArtworkId": "#143", "size": {"w": 3385, "h": 4435}}, {"id": "sl-img-8768", "alias": "sl-img-8768", "filename": "IMG_8768.jpg", "full": "assets/img/Soundarya Lahari/IMG_8768.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8768.jpg", "title": "Soundarya Lahari 119", "displayArtworkId": "SL-IMG-8768", "size": {"w": 3193, "h": 4084}}, {"id": "sl-img-8769", "alias": "sl-img-8769", "filename": "IMG_8769.jpg", "full": "assets/img/Soundarya Lahari/IMG_8769.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8769.jpg", "title": "Soundarya Lahari 120", "displayArtworkId": "SL-IMG-8769", "size": {"w": 3257, "h": 4067}}, {"id": "sl-img-8770", "alias": "sl-img-8770", "filename": "IMG_8770.jpg", "full": "assets/img/Soundarya Lahari/IMG_8770.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8770.jpg", "title": "Soundarya Lahari 121", "displayArtworkId": "SL-IMG-8770", "size": {"w": 3385, "h": 2674}}, {"id": "sl-img-8772", "alias": "sl-img-8772", "filename": "IMG_8772.jpg", "full": "assets/img/Soundarya Lahari/IMG_8772.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8772.jpg", "title": "Soundarya Lahari 122", "displayArtworkId": "SL-IMG-8772", "size": {"w": 3066, "h": 3844}}, {"id": "sl-img-8774", "alias": "sl-img-8774", "filename": "IMG_8774.jpg", "full": "assets/img/Soundarya Lahari/IMG_8774.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8774.jpg", "title": "Soundarya Lahari 123", "displayArtworkId": "SL-IMG-8774", "size": {"w": 3161, "h": 3939}}, {"id": "sl-img-8776", "alias": "sl-img-8776", "filename": "IMG_8776.jpg", "full": "assets/img/Soundarya Lahari/IMG_8776.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8776.jpg", "title": "Soundarya Lahari 124", "displayArtworkId": "SL-IMG-8776", "size": {"w": 3097, "h": 3923}}, {"id": "sl-img-8777", "alias": "sl-img-8777", "filename": "IMG_8777.jpg", "full": "assets/img/Soundarya Lahari/IMG_8777.jpg", "thumb": "assets/img/Soundarya Lahari/IMG_8777.jpg", "title": "Soundarya Lahari 125", "displayArtworkId": "SL-IMG-8777", "size": {"w": 3465, "h": 2355}}];
  var soundaryaLegacyExtras = [{"id": "11", "displayArtworkId": "#144", "title": "Soundarya Lahari 12 · IMG_8807"}];
  var soundaryaAliases = {};
  var soundaryaDisplayOrder = [];
  function soundaryaFileKey(record) {
    var filename = getFilename(record.full || record.thumb || '').toLowerCase();
    if (/^IMG_[0-9]+$/i.test(record.title || '')) filename = record.title.toLowerCase() + '.jpg';
    return filename;
  }
  WORKS['soundarya-lahari'] = WORKS['soundarya-lahari'] || [];
  soundaryaIncoming.forEach(function (incoming) {
    var raw = WORKS['soundarya-lahari'].find(function (record) { return soundaryaFileKey(record) === incoming.filename.toLowerCase(); });
    if (!raw) {
      raw = {id:incoming.id,explicitId:incoming.id};
      WORKS['soundarya-lahari'].push(raw);
    }
    Object.assign(raw,{title:incoming.title,full:incoming.full,thumb:incoming.thumb,size:incoming.size,displayArtworkId:incoming.displayArtworkId});
    soundaryaAliases[incoming.alias] = incoming.id;
    soundaryaDisplayOrder.push(incoming.id);
  });
  soundaryaLegacyExtras.forEach(function (entry) {
    var raw = WORKS['soundarya-lahari'].find(function (record,index) { return String(record.id === undefined ? index : record.id) === entry.id; });
    if (raw) { raw.displayArtworkId=entry.displayArtworkId;raw.title=entry.title;soundaryaDisplayOrder.push(entry.id); }
  });
  function soundaryaVisibleWorks(collectionId) {
    var works=getWorks(collectionId);
    if(collectionId !== 'soundarya-lahari')return works;
    return works.sort(function(a,b){return soundaryaDisplayOrder.indexOf(String(a.id))-soundaryaDisplayOrder.indexOf(String(b.id));});
  }
  function soundaryaLookup(collectionId,workId) {
    var id=String(workId == null ? '' : workId);
    if(collectionId === 'soundarya-lahari') {
      if(Object.prototype.hasOwnProperty.call(soundaryaAliases,id))id=soundaryaAliases[id];
      else if(/^[0-9]+$/.test(id) && Number(id) >= 13 && Number(id) < soundaryaIncoming.length)id=soundaryaIncoming[Number(id)].id;
    }
    var result=workById(collectionId,id);
    if(collectionId === 'soundarya-lahari') {
      result.works=soundaryaVisibleWorks(collectionId);
      if(result.work)result.index=result.works.findIndex(function(work){return String(work.id)===String(result.work.id);});
    }
    return result;
  }
  function getSoundaryaLegacyOrderWorks(collectionId) { return soundaryaLegacyOrder[collectionId] || []; }
/* END SOUNDARYA_CATALOGUE_SYNC */

window.SITE_DATA = {
    COLLECTIONS: COLLECTIONS,
    WORKS: WORKS,
    normalizeWork: normalizeWork,
    parseSizeFromUrl: parseSizeFromUrl,
    orientationFromSize: orientationFromSize,
    aspectLabel: aspectLabel,
    formatDims: formatDims,
    escapeHtml: escapeHtml,
    getWorks: soundaryaVisibleWorks,
    getSoundaryaLegacyOrderWorks: getSoundaryaLegacyOrderWorks,
    workById: soundaryaLookup,
    collectionById: collectionById,
    slugify: slugify,
    workUrl: workUrl
  };
})(window);
