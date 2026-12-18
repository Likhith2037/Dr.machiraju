
(() => {
  function start() {
    let queued=false;
    function set(id,text) {
      const el=document.getElementById(id);
      if(el && el.textContent!==text)el.textContent=text;
    }
    function update() {
      queued=false;
      const cards=[...document.querySelectorAll('.art-card')];
      if(!cards.length)return;
      const selected=new URLSearchParams(location.search).get('collection');
      const visible=cards.filter(c=>!c.hidden&&getComputedStyle(c).display!=='none');
      set('artworks-count',cards.length+' artworks');
      set('archive-count',visible.length+' of '+cards.length+' works shown');
      if(selected&&selected!=='all'){
        const count=cards.filter(c=>
          c.dataset.collection===selected||c.dataset.category===selected).length;
        set('gallery-count',count+' works');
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
      attributeFilter:['class','style','hidden']
    });
  }
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',start,{once:true});
  }else start();
})();
