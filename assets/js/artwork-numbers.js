/* Shared printed artwork numbers. Routing IDs and gallery positions are separate. */
(() => {
  'use strict';
  const byFilename = Object.freeze({"Charkravaakamu.png":16,"Charukeshi.png":26,"Chitrambari.png":66,"Dharmavati.png":55,"Dhatuvrdhani.png":69,"Dhavalaambari.png":9,"Dheerasankaraabharanam.png":29,"Dhenuka.png":42,"Dhramavathi.png":59,"Gaanamoorthy.png":3,"Gagana-Priya.png":13,"Gamanasrama.png":53,"Gangeyabhushini.png":33,"Gavaambodhi.png":43,"Hanumatodi.png":8,"Harilaambhoji.png":28,"Hatakambari.png":18,"Hemavathi.png":58,"Hhankaaradwhni.png":19,"Img-1.png":null,"Img-2.png":null,"Jalaarnavamu.png":38,"Jeevantini.png":48,"Jhoolaraasi.png":39,"Jyotiswaroopini.png":68,"Kaamavardhini.png":51,"Kanakaangi.png":2,"Kantimani.png":61,"Keeravaaani.png":21,"Kharaharapriya.png":22,"KoKilapriya.png":11,"Kosalamu.png":71,"Lataangi.png":63,"Maanavathi.png":5,"Maararanjani.png":25,"Maya-Malavavagoularaagamu.png":15,"Mechakalyani.png":65,"Naasika-Bhushini.png":70,"Naatakapriya.png":10,"Nagaanandini.png":30,"Nama-Narayana.png":1,"Natabhiravi.png":20,"Navaneetam.png":40,"Neetimati.png":60,"Paavani.png":41,"Raagavaradhini.png":32,"Ramapriya.png":52,"Rasikapaiya.png":72,"Rishabhapriya.png":62,"Roopavathi.png":12,"Sarasaangi.png":27,"Senaapati.png":23,"Senapathi.png":7,"Shadvidhamaargini.png":46,"Shanmukhapriya.png":56,"Simhendramadham.png":57,"Soolini.png":35,"Sougandhini.png":37,"Souveeramu.png":47,"Subha-Pantuvaraali.png":45,"Sucharita.png":50,"Sucharitra.png":67,"Suchartra.png":49,"Suryakaatam.png":17,"Taanaroopi.png":6,"Vaachaspathi.png":64,"Vaagadheeswari.png":34,"Vakulaabharanamu.png":14,"Vanaspathi.png":4,"Varunapriya.png":24,"Viswambhari.png":54,"Yaagapriya.png":31,"import-44-art-82f85358-426b-4568-af9f-1da639945874.jpg":44,"import-36-art-8deb5f6e-5960-4c80-add0-453c7a72b698.jpg":36});
  const lookup = Object.fromEntries(Object.entries(byFilename).map(([key,value]) => [key.toLowerCase(),value]));
  function filename(value) {
    if (!value) return '';
    try { return decodeURIComponent(new URL(String(value),document.baseURI).pathname.split('/').pop()).toLowerCase(); }
    catch (_) { return ''; }
  }
  function isMelakarta(record) {
    const collection = String(record.collectionId || record.collection || '').toLowerCase();
    return ['melakarta','melakarta raagalu','melakarta-raagalu'].includes(collection) ||
      (!collection && /\/melakarta(?:-raagalu)?\//i.test(String(record.full || record.thumb || '')));
  }
  function resolve(record) {
    if (!record) return null;
    if (isMelakarta(record)) {
      const key = filename(record.filename || record.full || record.thumb || record.image);
      if (Object.prototype.hasOwnProperty.call(lookup,key)) return lookup[key];
    }
    const explicit = String(record.numberOnArtwork ?? '').trim();
    return /^[1-9][0-9]*$/.test(explicit) && Number.isSafeInteger(Number(explicit)) ? Number(explicit) : null;
  }
  function unnumbered(record) {
    const key = filename(record.filename || record.full || record.thumb || record.image);
    return isMelakarta(record) && Object.prototype.hasOwnProperty.call(lookup,key) && lookup[key] === null;
  }
  window.MachirajuArtworkNumbers = Object.freeze({byFilename,resolve,filename,syncCard});
  function syncCard(card) {
    const image = card.querySelector('img');
    let collection = card.dataset.collection || card.dataset.category || '';
    if (!collection) {
      try { collection = new URL(card.getAttribute('href'),document.baseURI).searchParams.get('collection') || ''; }
      catch (_) {}
    }
    const record = {collectionId:collection,full:image?.getAttribute('src') || ''};
    const number = resolve(record);
    if (number === null && !unnumbered(record)) return;
    card.querySelectorAll('.art-card-tag,.featured-work-id').forEach(label => {
      let text = label.textContent;
      if (number !== null) {
        text = text.replace(/\bID\s*#\d+/gi,'ID #' + String(number).padStart(3,'0'));
        text = text.replace(/Artwork\s+no\.?\s*\d+/gi,'Artwork no. ' + number);
      } else {
        text = text.replace(/\bID\s*#\d+/gi,'Number not documented');
      }
      if (text !== label.textContent) label.textContent = text;
    });
  }
  const selector = '.art-card,.featured-work';
  function register(root) {
    if (root instanceof Element && root.matches(selector)) syncCard(root);
    root.querySelectorAll(selector).forEach(syncCard);
  }
  function start() {
    const main = document.querySelector('main'); if (!main) return;
    register(main);
    if ('MutationObserver' in window) new MutationObserver(records => {
      records.forEach(record => record.addedNodes.forEach(node => {
        if (node instanceof Element) register(node);
      }));
    }).observe(main,{childList:true,subtree:true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true}); else start();
})();
