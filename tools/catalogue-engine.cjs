'use strict';
// One source: content/artworks.json. Everything else below is generated output.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm'),crypto=require('node:crypto');
const browserRuntime="function canonicalBrowser(catalogue) {\n  'use strict';\n  var collections=catalogue.collections,rawWorks=catalogue.works,routes=catalogue.legacyRoutes||{};\n  function escapeHtml(v){return String(v==null?'':v).replace(/[&<>\"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c];});}\n  function slugify(v){return String(v||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}\n  function filename(src){try{return decodeURIComponent(String(src||'').split(/[?#]/)[0].split('/').pop());}catch(_){return '';}}\n  function parseSizeFromUrl(src){try{var u=new URL(src),fit=(u.searchParams.get('fit')||'').split(',');var w=Number(u.searchParams.get('w')||fit[0]),h=Number(u.searchParams.get('h')||fit[1]);return w&&h?{w:w,h:h}:null;}catch(_){return null;}}\n  function orientationFromSize(s){if(!s||!s.w||!s.h)return 'Unknown';var r=s.w/s.h;return Math.abs(r-1)<.08?'Square':r>1?'Landscape':'Portrait';}\n  function aspectLabel(s){if(!s||!s.w||!s.h)return null;var r=s.w/s.h,choices=[['1:1',1],['4:5',.8],['3:4',.75],['2:3',2/3],['5:4',1.25],['4:3',4/3],['3:2',1.5],['16:9',16/9]];choices.sort(function(a,b){return Math.abs(a[1]-r)-Math.abs(b[1]-r);});return Math.abs(choices[0][1]-r)<.06?choices[0][0]:r.toFixed(2)+':1';}\n  function formatDims(s){return s&&s.w&&s.h?s.w+' \u00d7 '+s.h+' px':null;}\n  function collectionById(id){return collections.find(function(c){return c.id===id;})||null;}\n  function normalizeWork(w,name){var n=Object.assign({},w);n.filename=filename(w.full||w.thumb);n.collection=name;n.size=w.size||parseSizeFromUrl(w.thumb)||parseSizeFromUrl(w.full);n.orientation=orientationFromSize(n.size);n.aspect=aspectLabel(n.size);n.slug=w.id;n.explicitId=w.id;\n    var numbers=window.MachirajuArtworkNumbers;\n    n.numberOnArtwork=numbers&&numbers.resolve?numbers.resolve({collection:name,full:w.full,filename:n.filename,numberOnArtwork:w.numberOnArtwork}):w.numberOnArtwork||null;\n    return n;}\n  function getWorks(col){var c=collectionById(col);if(!c)return [];return (rawWorks[col]||[]).map(function(w,i){var n=normalizeWork(w,c.name);n.collectionId=col;n.legacyIndex=String(i);return n;});}\n  function resolve(col,id){id=String(id==null?'':id);var visited={};for(var step=0;step<12;step++){if((rawWorks[col]||[]).some(function(w){return w.id===id;}))return {collection:col,id:id};var marker=col+'/'+id;if(visited[marker])return null;visited[marker]=true;var target=routes[col]&&routes[col][id];if(!target)return null;col=target.collection;id=target.id;}return null;}\n  function workById(col,id){var target=resolve(col,id);var c=target&&collectionById(target.collection)||collectionById(col);var works=c?getWorks(c.id):[];var index=target?works.findIndex(function(w){return w.id===target.id;}):-1;return {work:index>=0?works[index]:null,index:index,works:works,collection:c,error:index>=0?null:'Artwork not found'};}\n  function workUrl(col,id){return 'work.html?collection='+encodeURIComponent(col)+'&work='+encodeURIComponent(id);}\n  window.SITE_DATA={CATALOGUE:catalogue,COLLECTIONS:collections,WORKS:rawWorks,catalogueRevision:catalogue.revision,normalizeWork:normalizeWork,parseSizeFromUrl:parseSizeFromUrl,orientationFromSize:orientationFromSize,aspectLabel:aspectLabel,formatDims:formatDims,escapeHtml:escapeHtml,getWorks:getWorks,getAllWorks:getWorks,getSoundaryaLegacyOrderWorks:getWorks,workById:workById,collectionById:collectionById,slugify:slugify,workUrl:workUrl};\n  // Resolve old numeric links before work.js reads the URL, including moved records.\n  if(window.location&&window.history&&window.history.replaceState){try{var u=new URL(window.location.href),col=u.searchParams.get('collection'),id=u.searchParams.get('work');if(col&&id!==null){var target=resolve(col,id);if(target&&(target.collection!==col||target.id!==id)){u.searchParams.set('collection',target.collection);u.searchParams.set('work',target.id);window.history.replaceState(null,'',u.toString());}}}catch(_){}}\n}\n";
const clone=x=>JSON.parse(JSON.stringify(x));
const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const e=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function webPath(v){if(typeof v!=='string'||(!/^file:\/\//i.test(v)&&! /^[a-z]:[\\/]/i.test(v)))return v;let s=v.replace(/\\/g,'/');try{s=decodeURIComponent(s);}catch(_){}const m=/\/assets\//i.exec(s);if(!m)throw new Error('Image path is outside project assets: '+v);return ('assets/'+s.slice(m.index+m[0].length)).split('/').map(encodeURIComponent).join('/');}
function key(v){let s=String(v||'').replace(/&amp;/g,'&').replace(/\\/g,'/').split(/[?#]/)[0];try{s=decodeURIComponent(s);}catch(_){}const i=s.toLowerCase().indexOf('assets/');if(i>=0)s=s.slice(i);return s.replace(/^https?:\/\/i\d+\.wp\.com\//i,'https://').toLowerCase();}
function local(root,v){if(!v||/^[a-z]+:|^\/\//i.test(v))return null;let s;try{s=decodeURIComponent(v.split(/[?#]/)[0]);}catch(_){return null;}const p=path.resolve(root,s);return p.startsWith(root+path.sep)?p:null;}
function evaluate(code){const window={MachirajuArtworkNumbers:{resolve:()=>null}};vm.runInNewContext(code,{window,console,URL,Math,JSON,decodeURIComponent,encodeURIComponent},{timeout:10000});if(!window.SITE_DATA)throw new Error('Current data.js does not expose SITE_DATA.');return window.SITE_DATA;}
function attr(t,n){return t.match(new RegExp('\\b'+n+'\\s*=\\s*(["\'])([\\s\\S]*?)\\1','i'))?.[2]||'';}
function cardInfo(card){const tag=card.slice(0,card.indexOf('>')+1);let u;try{u=new URL(attr(tag,'href').replace(/&amp;/g,'&'),'http://local/');}catch(_){}const image=card.match(/<img\b[^>]*>/i)?.[0]||'';return {col:attr(tag,'data-collection')||attr(tag,'data-category')||u?.searchParams.get('collection'),old:u?.searchParams.get('work'),src:attr(image,'src').replace(/&amp;/g,'&'),title:card.match(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/i)?.[1].replace(/<[^>]+>/g,'')||'',tag};}
const cardPattern=()=>/<a\b[^>]*class\s*=\s*(["'])[^"']*\bart-card\b[^"']*\1[^>]*>[\s\S]*?<\/a>/gi;
function allRows(c){return c.collections.flatMap(col=>(c.works[col.id]||[]).map(w=>({col:col.id,w})));}
function findImage(c,col,src){const k=key(src);return (c.works[col]||[]).filter(w=>[w.full,w.thumb].some(x=>key(x)===k));}
function uniqueId(c,col,w){let id=String(w.id||w.explicitId||'');if(!id||/^\d+$/.test(id))id=String(w.explicitId||'');if(!id||/^\d+$/.test(id))id=col+'-'+hash(key(w.full||w.thumb)).slice(0,24);const used=new Set(allRows(c).map(x=>x.w.id));if(used.has(id))id=col+'-'+hash(key(w.full||w.thumb)+'\n'+id).slice(0,24);let n=2,base=id;while(used.has(id))id=base+'-'+n++;return id;}
function normalise(root,input,previous){
 const c=clone(input);
 if(!Array.isArray(c.collections)||!c.works||Array.isArray(c.works))throw new Error('Catalogue must contain collections[] and works{}.');
 c.canonicalVersion=1;c.legacyRoutes=clone(previous?.legacyRoutes||c.legacyRoutes||{});
 const oldRows=previous?allRows(previous):[],seen=new Set(),colIds=new Set(c.collections.map(x=>x.id));
 if(colIds.size!==c.collections.length)throw new Error('Duplicate collection ID.');
 for(const id of Object.keys(c.works))if(!colIds.has(id))throw new Error('Artwork collection is missing from collections[]: '+id);
 for(const col of c.collections){if(!/^[a-z0-9_-]+$/i.test(col.id)||!col.name)throw new Error('Invalid collection.');c.works[col.id]||=[];if(!Array.isArray(c.works[col.id]))throw new Error('Invalid work list: '+col.id);
  c.works[col.id]=c.works[col.id].map(raw=>{
   if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('Invalid artwork in '+col.id);
   const w=clone(raw);for(const f of ['full','thumb','src'])if(w[f])w[f]=webPath(w[f]);w.full||=w.thumb||w.src;w.thumb||=w.full;
   if(typeof w.full!=='string'||!w.full||typeof w.title!=='string'||!w.title.trim())throw new Error('Every artwork needs a title and image path ('+col.id+').');
   if(/^(?:javascript|data):/i.test(w.full)||/^(?:javascript|data):/i.test(w.thumb))throw new Error('Use a stored image path, not an inline image or script.');
   // The persisted ID wins; an older admin UI may preserve only explicitId.
   let id=String(w.id||w.explicitId||'');let old=oldRows.find(x=>x.w.id===id||x.w.explicitId===id);
   if(!old&&previous){const matches=oldRows.filter(x=>[x.w.full,x.w.thumb].some(v=>key(v)===key(w.full)));if(matches.length===1)old=matches[0];}
   if(old)id=old.w.id;
   if(!id||/^\d+$/.test(id)||seen.has(id))id=col.id+'-'+hash(key(w.full)+'\n'+String(w.explicitId||'')).slice(0,24);
   let n=2,base=id;while(seen.has(id))id=base+'-'+n++;seen.add(id);w.id=id;w.explicitId=id;
   for (const field of ['medium', 'year', 'dimensions', 'description', 'notes', 'availability']) {
    const value = w[field];
    if (value === null) w[field] = '';
    else if (value !== undefined && typeof value !== 'string' && typeof value !== 'number') {
     const kind = Array.isArray(value) ? 'array' : typeof value;
     throw new Error(`Artwork "${w.title}" (${col.id}/${id}) has an invalid ${field} (${kind}). Use text, a number, or a blank value.`);
    }
   }
   if(old&&old.col!==col.id){c.legacyRoutes[old.col]||={};c.legacyRoutes[old.col][old.w.id]={collection:col.id,id};}
   return w;
  });
 }
 return c;
}
function migrate(root,input){
 if(input.canonicalVersion===1)return normalise(root,input,input);
 const old=evaluate(fs.readFileSync(path.join(root,'data.js'),'utf8'));
 const c={...clone(input),collections:clone(input.collections||old.COLLECTIONS),works:{},legacyRoutes:{},canonicalVersion:1};
 const aliases=[];
 const detailsPath=path.join(root,'artwork-details.json'),details=fs.existsSync(detailsPath)?readJson(detailsPath):{};
 for(const col of c.collections){c.works[col.id]=[];const effective=old.getWorks(col.id);
  const add=(raw,legacy)=>{
   const w=clone(raw);for(const f of ['full','thumb','src'])if(w[f])w[f]=webPath(w[f]);w.full||=w.thumb||w.src;w.thumb||=w.full;if(!w.full)return null;
   const match=effective.find(x=>key(x.full)===key(w.full)||key(x.thumb)===key(w.thumb));
   for(const f of ['medium','dimensions','year','availability','notes','size','numberOnArtwork','catalogueId','displayArtworkId'])if((w[f]===undefined||w[f]==='')&&match?.[f]!==undefined&&match?.[f]!==null)w[f]=clone(match[f]);
   const record=details[col.id+'/'+String(legacy)]||details[col.id+'/'+String(raw.id||raw.explicitId||'')];
   for(const f of ['description','medium','dimensions','year'])if((w[f]===undefined||w[f]==='')&&record?.[f])w[f]=record[f];
   w.title||=match?.title||'Untitled';
   const id=uniqueId(c,col.id,w);w.id=id;w.explicitId=id;
   c.works[col.id].push(w);
   for(const alias of [legacy,raw.id,raw.explicitId,raw.slug])if(alias!==undefined&&alias!==null)aliases.push([col.id,String(alias),id]);
   return w;
  };
  (input.works[col.id]||[]).forEach((w,i)=>add(w,i));
  // Initial migration only: retain legacy runtime artworks not represented in the editable file.
  effective.forEach((w,i)=>{let match=findImage(c,col.id,w.full).find(x=>x.id===w.id||x.explicitId===w.explicitId)||findImage(c,col.id,w.full)[0];if(!match)match=add(w,i);if(match)for(const a of [w.id,w.explicitId,w.slug])if(a!=null)aliases.push([col.id,String(a),match.id]);});
 }
 for(const [col,oldId,id] of aliases){c.legacyRoutes[col]||={};if(!c.legacyRoutes[col][oldId])c.legacyRoutes[col][oldId]={collection:col,id};}
 // Existing card images establish the intended target of old numeric links.
 const html=fs.readFileSync(path.join(root,'artworks.html'),'utf8');
 for(const m of html.matchAll(cardPattern())){const info=cardInfo(m[0]);if(!c.works[info.col])continue;let matches=findImage(c,info.col,info.src);
  if(!matches.length&&info.src){const w={title:info.title||'Untitled',full:info.src,thumb:info.src};w.id=uniqueId(c,info.col,w);w.explicitId=w.id;c.works[info.col].push(w);matches=[w];}
  if(matches.length===1&&info.old!==null){c.legacyRoutes[info.col]||={};c.legacyRoutes[info.col][String(info.old)]={collection:info.col,id:matches[0].id};}
 }
 const endaroPath=path.join(root,'endaro-folder-gallery.js');
 if(c.works.endaro&&fs.existsSync(endaroPath)){const code=fs.readFileSync(endaroPath,'utf8'),match=code.match(/const pictures = (\[[\s\S]*?\]);/);if(match){const pictures=JSON.parse(match[1]);for(const picture of pictures)if(picture.src&&!findImage(c,'endaro',picture.src).length){const w={title:picture.title||'Untitled',full:picture.src,thumb:picture.src};w.id=uniqueId(c,'endaro',w);w.explicitId=w.id;c.works.endaro.push(w);}}}
 // The user confirmed this archive photo should also be in the Abstract gallery.
 const archive='machiraju-website-archive/assets/artworks/055-abstract-painting-one.webp';
 if(fs.existsSync(path.join(root,archive))&&c.works.abstract&&!findImage(c,'abstract',archive).length){const w={title:'Abstract',full:archive,thumb:archive,medium:'',year:'',dimensions:'',description:''};w.id=uniqueId(c,'abstract',w);w.explicitId=w.id;c.works.abstract.push(w);}
 return normalise(root,c,c);
}
function href(col,w){return 'work.html?collection='+encodeURIComponent(col)+'&work='+encodeURIComponent(w.id);}
function renderCard(col,w,index){return '<a class="art-card" href="'+e(href(col.id,w))+'" data-category="'+e(col.id)+'" data-collection="'+e(col.id)+'" data-id="'+e(w.id)+'" data-order="'+index+'" data-title="'+e(w.title)+'" data-year="'+e(w.year||'')+'" aria-label="'+e('Open '+w.title+' details')+'"><div class="art-card-media"><img src="'+e(w.thumb||w.full)+'" alt="'+e(w.title+' — '+col.name+' by Dr. Machiraju')+'" loading="lazy" decoding="async"></div><div class="art-card-meta"><p class="art-card-tag">'+e(col.name)+(w.displayArtworkId?' · '+e(w.displayArtworkId):'')+'</p><h3>'+e(w.title)+'</h3><p class="art-card-sub">'+e([w.medium,w.year].filter(Boolean).join(' · '))+'</p></div></a>';}
function renderCatalogue(html,c){
 const START='<!-- CANONICAL_ARTWORK_CARDS_START -->',END='<!-- CANONICAL_ARTWORK_CARDS_END -->';
 let order=0;const cards=c.collections.flatMap(col=>(c.works[col.id]||[]).map(w=>renderCard(col,w,++order))).join('\n');
 if(html.includes(START)){const a=html.indexOf(START),b=html.indexOf(END,a);if(b<0)throw new Error('Damaged generated card section.');return html.slice(0,a)+START+'\n'+cards+'\n'+html.slice(b);}
 let first=true,found=false;const token='<!-- INSERT_CANONICAL_CARDS_HERE -->';
 html=html.replace(cardPattern(),()=>{found=true;if(first){first=false;return token;}return '';});
 if(!found)throw new Error('Could not identify the existing artwork-card container.');
 return html.replace(token,START+'\n'+cards+'\n'+END);
}
function resolve(c,col,id){const visited=new Set();for(let n=0;n<12;n++){if((c.works[col]||[]).some(w=>w.id===id))return {collection:col,id};const marker=col+'/'+id;if(visited.has(marker))return null;visited.add(marker);const target=c.legacyRoutes[col]?.[id];if(!target)return null;col=target.collection;id=target.id;}return null;}
function patchSelected(html,c,previous){return html.replace(/<a\b[^>]*class\s*=\s*(["'])[^"']*\b(?:featured-work|work-card)\b[^"']*\1[^>]*>[\s\S]*?<\/a>/gi,card=>{
 const info=cardInfo(card);let target=resolve(c,info.col,String(info.old));let w=target&&(c.works[target.collection]||[]).find(x=>x.id===target.id);if(!w){const m=findImage(c,info.col,info.src);if(m.length===1){w=m[0];target={collection:info.col,id:w.id};}}
 if(!w){if(resolve(previous||c,info.col,String(info.old)))return '';return card;}
 let out=card.replace(/(<h[23]\b[^>]*>)[\s\S]*?(<\/h[23]>)/i,(_m,a,b)=>a+e(w.title)+b);
 out=out.replace(/\bhref\s*=\s*(["'])[\s\S]*?\1/i,'href="'+e(href(target.collection,w))+'"');
 out=out.replace(/(<img\b[^>]*\bsrc\s*=\s*)(["'])[\s\S]*?\2/i,(_m,a)=>a+'"'+e(w.thumb||w.full)+'"');
 return out;
});}
function assertMenu(before,after,name){for(const p of [/<nav\b[^>]*>[\s\S]*?<\/nav>/gi,/<header\b[^>]*>[\s\S]*?<\/header>/gi])if(JSON.stringify(before.match(p))!==JSON.stringify(after.match(p)))throw new Error('Menu/header changed unexpectedly: '+name);}
function patchCarousel(html,c){
 if(html.includes('/* CANONICAL_CAROUSEL_START */')||!html.includes('hero-carousel'))return html;
 const start=html.indexOf('const paintings ='),a=html.indexOf('[',start);if(start<0||a<0)return html;
 let depth=0,quote='',escape=false,b=-1;
 for(let i=a;i<html.length;i++){const ch=html[i];if(quote){if(escape)escape=false;else if(ch==='\\')escape=true;else if(ch===quote)quote='';}else if(['"',"'",'`'].includes(ch))quote=ch;else if(ch==='[')depth++;else if(ch===']'&&--depth===0){b=i+1;break;}}
 if(b<0)throw new Error('Cannot migrate home carousel artwork data.');
 const original=vm.runInNewContext('('+html.slice(a,b)+')',{}, {timeout:1000});if(!Array.isArray(original))throw new Error('Invalid home carousel.');
 const refs=[];for(const item of original){let u;try{u=new URL(item.link,'http://local/');}catch(_){continue;}const col=u.searchParams.get('collection'),matches=findImage(c,col,item.image);const target=matches.length===1?{collection:col,id:matches[0].id}:resolve(c,col,u.searchParams.get('work'));if(target)refs.push(target);}
 const expr='/* CANONICAL_CAROUSEL_START */\nconst paintings = (function(){const D=window.SITE_DATA;const refs='+JSON.stringify(refs)+';if(!D)return [];return refs.map(function(ref){const result=D.workById(ref.collection,ref.id),w=result.work;if(!w)return null;const col=D.collectionById(w.collectionId);return {title:w.title,image:w.full||w.thumb,link:D.workUrl(w.collectionId,w.id),collection:col?col.name:w.collection,details:[w.medium,w.dimensions,w.year].filter(Boolean).join(" · ")};}).filter(Boolean);})();\n/* CANONICAL_CAROUSEL_END */\nif(!paintings.length){const carousel=document.getElementById("hero-carousel");if(carousel)carousel.hidden=true;return;}\n';
 const semicolon=html[b]===';'?b+1:b;
 let out=html.slice(0,start)+expr+html.slice(semicolon);
 out=out.replace(/restartTimer\(\);\s*(\}\)\(\);)/,'showPainting(0, false); /* canonical carousel initial state */\n      restartTimer();\n    $1');
 return out;
}
function patchGallery(html){
 html=html.replace(/if \(paintings.length === 0\) \{\s*throw new Error\("The catalogue contains no artwork cards\."\);\s*\}/,'/* Empty catalogues are valid. */');
 html=html.replace('const categories = new Map();','const categories = new Map((window.SITE_DATA?.COLLECTIONS || []).map(c => [c.id, []]));');
 if(!html.includes('/* canonical empty collection */'))html=html.replace('const getArtworkNumber = (painting) => {','const getArtworkNumber = (painting) => {\n          if (!painting) return Number.POSITIVE_INFINITY; /* canonical empty collection */');
 if(!html.includes('/* canonical collection names */'))html=html.replace('const visibleArtworkNumbers =','Object.assign(categoryNames, Object.fromEntries((window.SITE_DATA?.COLLECTIONS || []).map(c => [c.id, c.name]))); /* canonical collection names */\n        const visibleArtworkNumbers =');
 return html;
}
function render(root,c,previous){
 const result=new Map();
 const js='/* GENERATED FROM content/artworks.json; edit the admin catalogue. */\n('+browserRuntime+')('+JSON.stringify(c)+');\n';new vm.Script(js);
 const api=evaluate(js);for(const {col,w} of allRows(c))if(api.workById(col,w.id).work?.full!==w.full)throw new Error('Artwork route validation failed: '+w.id);
 const details={};for(const {col,w} of allRows(c))details[col+'/'+w.id]={title:w.title,year:w.year||'',medium:w.medium||'',dimensions:w.dimensions||'',description:w.description!==undefined?String(w.description):w.notes||''};
 // Legacy detail keys are generated aliases, never another source of artwork facts.
 for(const [col,map] of Object.entries(c.legacyRoutes))for(const alias of Object.keys(map)){const target=resolve(c,col,alias),value=target&&details[target.collection+'/'+target.id];if(value)details[col+'/'+alias]=value;}
 result.set('data.js',Buffer.from(js));result.set('artwork-details.json',Buffer.from(JSON.stringify(details,null,2)+'\n'));
 for(const name of fs.readdirSync(root).filter(x=>x.endsWith('.html'))){const before=fs.readFileSync(path.join(root,name),'utf8');let after=name==='artworks.html'?renderCatalogue(before,c):patchSelected(before,c,previous);if(['home.html','index.html'].includes(name))after=patchCarousel(after,c);if(name==='gallery.html')after=patchGallery(after);if(!/<script\b[^>]*\bsrc=["']data\.js["']/i.test(after))after=after.replace(/<\/head>/i,'<script src="data.js"></script>\n</head>');if(!after.includes('src="canonical-live.js"'))after=after.replace(/<\/body>/i,'<script src="canonical-live.js"></script>\n</body>');assertMenu(before,after,name);if(after!==before)result.set(name,Buffer.from(after));}
 if(fs.existsSync(path.join(root,'gallery-tiles.js'))){const code=fs.readFileSync(path.join(root,'gallery-tiles.js'),'utf8');let next=code.replace('const groups=new Map();','const groups=new Map((window.SITE_DATA?.COLLECTIONS||[]).map(c=>[c.id,[]]));').replace(/cards\[0\]\.querySelector/g,'cards[0]?.querySelector');if(!next.includes('/* canonical collection names */'))next=next.replace('started=true;','started=true; Object.assign(names,Object.fromEntries((window.SITE_DATA?.COLLECTIONS||[]).map(c=>[c.id,c.name]))); /* canonical collection names */');next=next.replace("const source=cards[0]?.querySelector('img')?.getAttribute('src');","const source=cards[0]?.querySelector('img')?.getAttribute('src') || window.SITE_DATA?.collectionById(id)?.cover;");new vm.Script(next);if(next!==code)result.set('gallery-tiles.js',Buffer.from(next));}
 result.set('catalogue-version.json',Buffer.from(JSON.stringify({revision:c.revision})+'\n'));
 result.set('canonical-live.js',Buffer.from(`/* Refresh local visitors after a catalogue save; protect unsent forms. */
(()=>{if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname))return;
let revision=window.SITE_DATA?.catalogueRevision||null,dirty=false,busy=false;
document.addEventListener('input',event=>{if(event.target.closest('form')&&event.target.value)dirty=true;});
setInterval(async()=>{if(busy||dirty||document.hidden||document.activeElement?.matches('input,textarea,select'))return;busy=true;
try{const response=await fetch('catalogue-version.json',{cache:'no-store'});if(!response.ok)return;const data=await response.json();
if(revision&&data.revision!==revision)location.reload();else revision=data.revision;}catch(_){}finally{busy=false;}},4000);})();
`));
 // The legacy localStorage editor may override artwork images/details; keep its other page settings.
 if(fs.existsSync(path.join(root,'cms-loader.js'))){let code=fs.readFileSync(path.join(root,'cms-loader.js'),'utf8');const next=code.replace('    applyArtworkDetail();','    // Artwork details come exclusively from the main catalogue.');if(next!==code)result.set('cms-loader.js',Buffer.from(next));}
 if(fs.existsSync(path.join(root,'work.js'))){const code=fs.readFileSync(path.join(root,'work.js'),'utf8');const anchor='function buildDescription(col, work) {';const patch='\n    const catalogueStory = work.description !== undefined ? work.description : work.notes; if (catalogueStory) return String(catalogueStory); /* canonical-description-v1 */';if(code.includes(anchor)&&!code.includes('/* canonical-description-v1 */')){const next=code.includes('/* canonical-description */')?code.replace('if (work.description) return String(work.description); /* canonical-description */',patch.trim()):code.replace(anchor,anchor+patch);result.set('work.js',Buffer.from(next));}}
 // Endaro's legacy custom renderer now reads the generated catalogue at runtime.
 if(fs.existsSync(path.join(root,'endaro-folder-gallery.js'))){const code=fs.readFileSync(path.join(root,'endaro-folder-gallery.js'),'utf8');if(!code.includes('CANONICAL_ENDARO')){
  const start=code.indexOf('const pictures ='),a=code.indexOf('[',start);let depth=0,quote=false,escape=false,b=-1;
  if(start>=0&&a>=0){for(let i=a;i<code.length;i++){const ch=code[i];if(quote){if(escape)escape=false;else if(ch==='\\')escape=true;else if(ch==='"')quote=false;}else if(ch==='"')quote=true;else if(ch==='[')depth++;else if(ch===']'&&--depth===0){b=i+1;break;}}if(b<0)throw new Error('Cannot migrate Endaro picture renderer.');const expr="/* CANONICAL_ENDARO */ (window.SITE_DATA ? window.SITE_DATA.getWorks('endaro').map(function(w){return {src:w.full||w.thumb,title:w.title};}) : [])";result.set('endaro-folder-gallery.js',Buffer.from(code.slice(0,a)+expr+code.slice(b)));}
 }}
 return result;
}
function transaction(root,files){
 const changed=[];for(const [rel,bytes] of files){const p=path.join(root,rel),old=fs.existsSync(p)?fs.readFileSync(p):null;if(!old||!old.equals(bytes))changed.push({rel,p,old,bytes});}
 if(!changed.length)return null;
 const base=path.join(os.homedir(),'Machiraju_Backups');fs.mkdirSync(base,{recursive:true});const backup=fs.mkdtempSync(path.join(base,'main-catalogue-'));
 for(const x of changed)if(x.old){const dest=path.join(backup,x.rel);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,x.old);}
 fs.writeFileSync(path.join(backup,'created-files.json'),JSON.stringify(changed.filter(x=>!x.old).map(x=>x.rel),null,2));
 for(const x of changed)if((x.old&&!fs.readFileSync(x.p).equals(x.old))||(!x.old&&fs.existsSync(x.p)))throw new Error('File changed during save: '+x.rel);
 try{for(const x of changed){fs.mkdirSync(path.dirname(x.p),{recursive:true});fs.writeFileSync(x.p,x.bytes);}}
 catch(error){for(const x of changed){if(x.old)fs.writeFileSync(x.p,x.old);else if(fs.existsSync(x.p))fs.unlinkSync(x.p);}throw error;}
 return backup;
}
function save(root,input,options={}){
 root=path.resolve(root);const cataloguePath=path.join(root,'content/artworks.json');let previous=readJson(cataloguePath);
 const currentData=fs.readFileSync(path.join(root,'data.js'),'utf8');
 // Preserve immutable route history even if an older UI posts only collections/works.
 if(currentData.startsWith('/* GENERATED FROM content/artworks.json;'))previous=evaluate(currentData).CATALOGUE||previous;
 const c=options.migrate?migrate(root,input):normalise(root,input,previous.canonicalVersion===1?previous:null);
 delete c.revision;c.revision=hash(JSON.stringify(c));
 const files=render(root,c,previous);files.set('content/artworks.json',Buffer.from(JSON.stringify(c,null,2)+'\n'));
 const generated=Object.keys(c.works).reduce((n,k)=>n+c.works[k].length,0);
 // Mirror generated pages to the local preview without waiting for an Eleventy build.
 const preview=path.join(root,'_site');
 for(const [rel,bytes] of [...files])if(!rel.startsWith('tools/'))files.set('_site/'+rel,bytes);
 // A preview may not have been built yet. Copy unchanged source pages/scripts as well.
 for(const name of fs.readdirSync(root).filter(x=>/\.(?:html|css|js)$/.test(x)&&!['eleventy.config.js'].includes(x)))if(!files.has('_site/'+name)&&!fs.existsSync(path.join(preview,name)))files.set('_site/'+name,fs.readFileSync(path.join(root,name)));
 const missing=[];
 for(const {w} of allRows(c))for(const url of [w.full,w.thumb]){const p=local(root,url);if(!p)continue;if(!fs.existsSync(p)){missing.push(url);continue;}const rel=path.relative(root,p);if(!fs.existsSync(path.join(preview,rel))&&!files.has('_site/'+rel))files.set('_site/'+rel,fs.readFileSync(p));}
 files.set('_local/catalogue-missing-images.json',Buffer.from(JSON.stringify([...new Set(missing)],null,2)+'\n'));
 const backup=transaction(root,files);
 return {catalogue:c,count:generated,backup,missing:[...new Set(missing)]};
}
module.exports={save,migrate,normalise,render,readJson};
