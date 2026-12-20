/* Static archive widget. No framework, backend, network service or external fonts. */
(() => {
  'use strict';
  const base = new URL('.', document.currentScript.src);
  const items = (window.MACHIRAJU_ARCHIVE_ITEMS || []).filter(item => item.publish);
  const names = {press:'Newspaper clippings',certificates:'Certificates',letters:'Letters',invitations:'Invitations',documents:'Documents',photographs:'Photographs',artworks:'Artworks'};
  document.querySelectorAll('[data-machiraju-archive]').forEach((root, widgetIndex) => {
    if (root.dataset.archiveReady) return;
    root.dataset.archiveReady = 'true';
    const prefix = 'ma-' + widgetIndex;
    root.innerHTML = `
      <p class="ma-kicker">From the artist’s archive</p>
      <h2>Press, honours &amp; encounters.</h2>
      <p class="ma-intro">Explore individual newspaper clippings, correspondence, certificates and photographs. Each record links to its original archive page.</p>
      <div class="ma-types" role="group" aria-label="Record type"></div>
      <div class="ma-tools">
        <label>Search records<input type="search" placeholder="Search titles or publications" aria-label="Search archive records"></label>
        <label>Year<select class="ma-year" aria-label="Filter archive by year"></select></label>
        <label>Order<select class="ma-order" aria-label="Sort archive"><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
      </div>
      <p class="ma-status" role="status" aria-live="polite"></p>
      <div class="ma-grid"></div>
      <button type="button" class="ma-more">Load more records</button>
      <dialog class="ma-dialog" aria-labelledby="${prefix}-viewer-title">
        <div class="ma-dialog-head"><h3 id="${prefix}-viewer-title"></h3><button type="button" class="ma-close" autofocus aria-label="Close scan viewer">Close ×</button></div>
        <div class="ma-zoom"><button type="button" class="ma-out" aria-label="Zoom out">−</button><button type="button" class="ma-in" aria-label="Zoom in">+</button><button type="button" class="ma-fit">Fit</button><span class="ma-scale" aria-live="polite"></span><a class="ma-download" download>Download image</a></div>
        <div class="ma-stage"><img alt=""></div>
      </dialog>`;
    const find = selector => root.querySelector(selector);
    const categories = find('.ma-types');
    let category = 'all', limit = 6, currentZoom = 1, lastTrigger;
    const search = find('input'), year = find('.ma-year'), order = find('.ma-order');
    const grid = find('.ma-grid'), more = find('.ma-more'), dialog = find('dialog');
    const stage = find('.ma-stage'), scan = stage.querySelector('img');
    const absolute = path => new URL(path, base).href;
    function node(tag, className, value) {
      const el = document.createElement(tag);
      if (className) el.className = className;
      if (value !== undefined) el.textContent = value;
      return el;
    }
    const types = [['all','All records'], ...Object.entries(names).filter(([key]) => items.some(item => item.category === key))];
    types.forEach(([key, text]) => {
      const button = node('button','',text);
      button.type = 'button'; button.setAttribute('aria-pressed', String(key === 'all'));
      button.addEventListener('click', () => {
        category = key; limit = 6;
        categories.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed',String(b === button)));
        render();
      }); categories.append(button);
    });
    [['all','All years'], ...[...new Set(items.map(item => item.year).filter(Boolean))].sort((a,b)=>b-a).map(y=>[String(y),String(y)]), ['undated','Undated']].forEach(([value,text]) => {
      const option=node('option','',text);option.value=value;year.append(option);
    });
    function results() {
      const query = search.value.trim().toLocaleLowerCase();
      return items.filter(item =>
        (category === 'all' || item.category === category) &&
        (year.value === 'all' || (year.value === 'undated' ? !item.year : String(item.year) === year.value)) &&
        (!query || [item.title,item.publication,item.description].filter(Boolean).join(' ').toLocaleLowerCase().includes(query))
      ).sort((a,b) => {
        if (!a.year && !b.year) return a.id.localeCompare(b.id);
        if (!a.year) return 1; if (!b.year) return -1;
        return (order.value === 'newest' ? b.year-a.year : a.year-b.year) || a.id.localeCompare(b.id);
      });
    }
    function render() {
      const matches = results(), visible = matches.slice(0,limit);
      grid.replaceChildren();
      visible.forEach(item => {
        const card=node('article','ma-card');
        const picture=node('button','ma-image-button');picture.type='button';picture.setAttribute('aria-label','Open '+item.title);
        const img=node('img');img.src=absolute(item.file);img.alt=item.title;img.loading='lazy';img.decoding='async';img.width=item.width;img.height=item.height;
        picture.append(img);picture.addEventListener('click',()=>open(item,picture));
        const copy=node('div','ma-copy');
        copy.append(node('p','ma-meta',(item.year || 'Undated')+' · '+names[item.category]));
        copy.append(node('h3','',item.title));
        const description=[item.publication, item.description.replace(item.title+'. ','')].filter(Boolean).join(' · ');
        copy.append(node('p','ma-description',description));
        const actions=node('div','ma-actions'), view=node('button','ma-open','View full image →');view.type='button';view.addEventListener('click',()=>open(item,view));
        const original=node('a','ma-source','Original page');original.href=absolute(item.source_page);original.target='_blank';original.rel='noopener';
        actions.append(view,original);copy.append(actions);card.append(picture,copy);grid.append(card);
      });
      find('.ma-status').textContent=matches.length ? `Showing ${visible.length} of ${matches.length} records` : 'No records match these filters.';
      more.hidden=visible.length>=matches.length;
    }
    function zoomTo(value) {
      currentZoom=Math.max(.1,Math.min(5,value));
      scan.style.width=Math.round(scan.naturalWidth*currentZoom)+'px';
      find('.ma-scale').textContent=Math.round(currentZoom*100)+'%';
    }
    function fit() { if(scan.naturalWidth) zoomTo(Math.min(1,Math.max(100,stage.clientWidth-50)/scan.naturalWidth)); }
    function open(item,trigger) {
      lastTrigger=trigger; find('.ma-dialog-head h3').textContent=item.title;
      scan.alt=item.title;scan.style.width='1px';scan.onload=fit;scan.src=absolute(item.file);
      find('.ma-download').href=scan.src;
      find('.ma-download').download=item.file.split('/').pop();
      dialog.showModal();stage.scrollTo(0,0);if(scan.complete) fit();
    }
    find('.ma-close').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{if(lastTrigger && lastTrigger.isConnected) lastTrigger.focus();});
    find('.ma-in').addEventListener('click',()=>zoomTo(currentZoom*1.25));
    find('.ma-out').addEventListener('click',()=>zoomTo(currentZoom/1.25));
    find('.ma-fit').addEventListener('click',fit);
    more.addEventListener('click',()=>{
      const before=grid.children.length;limit+=6;render();
      const next=grid.children[before];if(next) next.querySelector('button').focus();
    });
    [search,year,order].forEach(control=>control.addEventListener(control===search?'input':'change',()=>{limit=6;render();}));
    render();
  });
})();
