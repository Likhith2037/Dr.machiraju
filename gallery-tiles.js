/* Runs in head before gallery loading; no artwork identities or URLs are changed. */
(() => {
  'use strict';
  if (window.MachirajuGalleryTiles) return;
  const requested = new URLSearchParams(location.search).get('collection');
  const isLanding = !requested || requested === 'all';
  document.documentElement.classList.add(isLanding ? 'gallery-tiles-index' : 'gallery-tiles-detail');
  let ready = null, started = false;
  const names = {
    melakarta:'Melakarta Raagalu',spiritual:'Spiritual',ganapathi:'Ganapathi Paintings',
    'soundarya-lahari':'Soundarya Lahari',abstract:'Abstract',colors:'Colors',culture:'Culture',
    nature:'Nature',feminine:'Feminine Expressions',ragas:'Ragas','pencil-sketch':'Pencil Sketch',
    places:'Places',ism:'ISM',endaro:'Endaro Mahanubhavulu',dreams:'Dreams & Illusion',
    'brilliant-brushes':'Brilliant Brushes',architecture:'Architecture','color-sketch':'Color Sketch',
    'other-artworks':'Other Artworks'
  };
  function make(tag,className,text) {
    const node=document.createElement(tag);if(className)node.className=className;
    if(text!==undefined)node.textContent=text;return node;
  }
  function selectedReady(result) {
    ready=result;if(!started)return;
    const main=document.querySelector('main');if(!main)return;
    const heading=main.querySelector('.gallery-intro-copy h1');
    const paragraph=main.querySelector('.gallery-intro-copy p');
    if(heading)heading.textContent=result.valid?result.name:'Collection not found';
    if(paragraph)paragraph.textContent=result.valid
      ? `${result.count} ${result.count===1?'painting':'paintings'}. Select a painting to view its details.`
      : 'Choose a collection from the gallery to continue.';
    const status=document.getElementById('gallery-status');
    if(status&&!result.valid)status.textContent='This collection is not available.';
    if(result.valid)document.title=result.name+' — Gallery — Dr. Machiraju';
    else document.title='Collection not found — Dr. Machiraju';
  }
  window.MachirajuGalleryTiles={isLanding,notify:selectedReady};
  async function start() {
    started=true; Object.assign(names,Object.fromEntries((window.SITE_DATA?.COLLECTIONS||[]).map(c=>[c.id,c.name]))); /* canonical collection names */
    const main=document.querySelector('main');if(!main)return;
    if(!isLanding) {
      const back=make('a','gallery-collection-back','← All collections');back.href='gallery.html';main.prepend(back);
      if(ready)selectedReady(ready);
      return;
    }
    const section=make('section');section.id='gallery-collection-index';
    const title=make('h1','','Gallery');section.setAttribute('aria-labelledby','gallery-collection-title');title.id='gallery-collection-title';
    const lead=make('p','','Choose a collection to explore its paintings.');
    const status=make('p','','Loading collections…');status.setAttribute('role','status');
    const grid=make('div','gallery-collection-grid');
    section.append(title,lead,status,grid);main.append(section);
    document.title='Gallery — Collections — Dr. Machiraju';
    try {      /* main-gallery-catalogue-fast-path */
      const groups = new Map();
      const data = window.SITE_DATA;
      if (data?.CATALOGUE && Array.isArray(data.COLLECTIONS)) {
        for (const collection of data.COLLECTIONS) {
          const works = data.WORKS[collection.id] || [];
          const first = works[0];
          groups.set(collection.id, {
            name: collection.name,
            cover: first?.thumb || first?.full || collection.cover,
            count: works.length
          });
        }
      } else {
        const response = await fetch('artworks.html');
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const catalog = new DOMParser().parseFromString(await response.text(), 'text/html');
        for (const card of catalog.querySelectorAll('.art-card')) {
          const id = card.dataset.collection || card.dataset.category;
          if (!id) continue;
          if (!groups.has(id)) {
            const tag = card.querySelector('.art-card-tag')?.textContent.split('·')[0].trim();
            groups.set(id, {name: names[id] || tag || id, cover: card.querySelector('img')?.getAttribute('src'), count: 0});
          }
          groups.get(id).count++;
        }
      }
      if (!groups.size) throw new Error('No collections found in the catalogue.');
      let firstCover = true;
      groups.forEach(({name, cover: source, count}, id) => {
        const anchor = make('a', 'gallery-collection-tile');
        anchor.href = 'gallery.html?collection=' + encodeURIComponent(id);
        anchor.setAttribute('aria-label', 'Open ' + name + ' collection');
        const cover = make('span', 'gallery-collection-cover');
        if (source) {
          const image = make('img');
          image.alt = name + ' collection cover';
          image.loading = firstCover ? 'eager' : 'lazy';
          image.decoding = 'async';
          if (firstCover) image.setAttribute('fetchpriority', 'high');
          firstCover = false;
          image.addEventListener('error', () => {
            image.hidden = true;
            cover.append(make('span', '', 'Preview unavailable'));
          }, {once: true});
          image.src = source;
          cover.append(image);
        } else cover.append(make('span', '', 'Preview unavailable'));
        const heading = make('h2', '', name);
        const meta = make('span', 'gallery-collection-meta');
        meta.append(make('span', '', count + ' ' + (count === 1 ? 'painting' : 'paintings')), make('span', '', 'Explore →'));
        anchor.append(cover, heading, meta);
        grid.append(anchor);
      });
      status.textContent = groups.size + ' collections';
    } catch(error) {
      status.textContent='Collections could not load. Refresh the page or open the full catalogue.';
      const fallback=make('a','gallery-collection-back','Browse all artworks →');fallback.href='artworks.html';section.append(fallback);
      console.error('Gallery collection tiles:',error);
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
