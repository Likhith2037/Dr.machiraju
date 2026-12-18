
(() => {
  function start() {
    let queued = false;
    function set(id,text) {
      const el=document.getElementById(id);
      if(el && el.textContent!==text) el.textContent=text;
    }
    function update() {
      queued=false;
      const cards=[...document.querySelectorAll('.art-card')];
      if(!cards.length)return;
      const visible=cards.filter(c=>!c.hidden && getComputedStyle(c).display!=='none');
      const spiritual=cards.filter(c=>
        c.dataset.collection==='spiritual'||c.dataset.category==='spiritual');
      set('artworks-count',cards.length+' artworks');
      set('archive-count',visible.length+' of '+cards.length+' works shown');
      if(new URLSearchParams(location.search).get('collection')==='spiritual'){
        set('gallery-count',spiritual.length+' works');
      }
    }
    update();
    const main=document.querySelector('main');
    if(main)new MutationObserver(()=>{
      if(queued)return;
      queued=true;
      requestAnimationFrame(update);
    }).observe(main,{
      childList:true,subtree:true,attributes:true,
      attributeFilter:['hidden','style','class']
    });
  }
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',start,{once:true});
  }else start();
})();
