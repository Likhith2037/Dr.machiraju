/* Refresh local visitors after a catalogue save; protect unsent forms. */
(()=>{if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname))return;
let revision=window.SITE_DATA?.catalogueRevision||null,dirty=false,busy=false;
document.addEventListener('input',event=>{if(event.target.closest('form')&&event.target.value)dirty=true;});
setInterval(async()=>{if(busy||dirty||document.hidden||document.activeElement?.matches('input,textarea,select'))return;busy=true;
try{const response=await fetch('catalogue-version.json',{cache:'no-store'});if(!response.ok)return;const data=await response.json();
if(revision&&data.revision!==revision)location.reload();else revision=data.revision;}catch(_){}finally{busy=false;}},4000);})();
