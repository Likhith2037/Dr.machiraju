#!/usr/bin/env node
'use strict';
// Run from any directory: node C:\path\to\site\uploads\update.cjs
// Optional: --check (preview only), --no-build (import without rebuilding).
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const crypto = require('node:crypto');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const inbox = __dirname;
const begin = '/* BEGIN MACHIRAJU_FOLDER_UPLOADS */';
const end = '/* END MACHIRAJU_FOLDER_UPLOADS */';
const recordBegin = '/* UPLOAD_RECORDS_START */';
const recordEnd = '/* UPLOAD_RECORDS_END */';
const extensions = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const noBuild = args.includes('--no-build');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const json = t => JSON.parse(t.replace(/^\uFEFF/, ''));
const htmlEscape = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const exists = p => fs.existsSync(p);

function loadSite(code) {
  const window = {MachirajuArtworkNumbers:{resolve:()=>null}};
  vm.runInNewContext(code, {window,console,URL,JSON,Math,decodeURIComponent,encodeURIComponent}, {timeout:10000});
  const site = window.SITE_DATA;
  if (!site || typeof site.workById !== 'function') throw new Error('Unsupported data.js: SITE_DATA is missing.');
  return site;
}

function localImage(url) {
  if (typeof url !== 'string' || /^([a-z]+:|\/\/)/i.test(url)) return null;
  let clean;
  try { clean = decodeURIComponent(url.split(/[?#]/)[0]); } catch { return null; }
  const p = path.resolve(root, clean);
  if (!p.startsWith(root + path.sep)) return null;
  return exists(p) && fs.statSync(p).isFile() ? p : null;
}

function imageType(bytes, file) {
  if (bytes.length > 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'jpg';
  if (bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'png';
  if (bytes.length > 12 && bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP') return 'webp';
  throw new Error('Unrecognized image format: ' + file + '. Use a valid JPEG, PNG or WebP.');
}

function walk(dir) {
  const files = [];
  for (const item of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))) {
    if (item.name.startsWith('.')) continue;
    const p = path.join(dir,item.name);
    if (item.isSymbolicLink()) throw new Error('Remove the shortcut/symlink from uploads: ' + p);
    if (item.isDirectory()) files.push(...walk(p));
    else if (extensions.has(path.extname(item.name).toLowerCase())) files.push(p);
    else if (!item.name.endsWith('.json')) throw new Error('Unsupported upload: ' + p + '. Extract ZIPs first; use JPEG, PNG or WebP images.');
  }
  return files;
}

function metadata(file) {
  const sidecar = file + '.json';
  const values = exists(sidecar) ? json(fs.readFileSync(sidecar,'utf8')) : {};
  if (!values || Array.isArray(values) || typeof values !== 'object') throw new Error('Invalid metadata: ' + sidecar);
  const result = {};
  for (const field of ['title','medium','year','dimensions','description']) {
    const value = values[field];
    if (value !== undefined && typeof value !== 'string' && !(field === 'year' && typeof value === 'number')) {
      throw new Error(field + ' must be text in ' + sidecar);
    }
    result[field] = value === undefined ? '' : String(value).trim();
  }
  result.title ||= path.basename(file,path.extname(file)).replace(/[_-]+/g,' ').trim();
  if (!result.title) throw new Error('Give the painting a filename or a title: ' + file);
  return result;
}

function appendEndaroPictures(code, entries) {
  const marker = 'const pictures =';
  const location = code.indexOf(marker);
  const start = code.indexOf('[',location+marker.length);
  if (location < 0 || start < 0) throw new Error('Unsupported Endaro gallery format; nothing changed.');
  let depth = 0, quoted = false, escaped = false, finish = -1;
  for (let i = start; i < code.length; i++) {
    const c = code[i];
    if (quoted) {
      if (escaped) escaped=false;
      else if (c==='\\') escaped=true;
      else if (c==='"') quoted=false;
    } else if (c==='"') quoted=true;
    else if (c==='[') depth++;
    else if (c===']' && --depth===0) { finish=i+1; break; }
  }
  if (finish<0) throw new Error('Cannot locate Endaro picture list.');
  const pictures = json(code.slice(start,finish));
  for (const entry of entries) if (!pictures.some(p=>p.src===entry.full)) pictures.push({src:entry.full,title:entry.title});
  return code.slice(0,start)+JSON.stringify(pictures)+code.slice(finish);
}

function verifyRoutes(before, after) {
  for (const col of before.COLLECTIONS) {
    const oldWorks = before.getWorks(col.id);
    const newWorks = after.getWorks(col.id);
    for (const work of oldWorks) {
      if (JSON.stringify(before.workById(col.id,work.id).work) !== JSON.stringify(after.workById(col.id,work.id).work)) {
        throw new Error('Existing artwork route would change in ' + col.id + ': ' + work.id);
      }
      const index = work.legacyIndex;
      if (index !== undefined && JSON.stringify(before.workById(col.id,index).work) !== JSON.stringify(after.workById(col.id,index).work)) {
        throw new Error('Existing numeric artwork link would change: ' + col.id + '/' + index);
      }
    }
    if (newWorks.length < oldWorks.length) throw new Error('Existing artwork count decreased.');
  }
}

function main() {
  if (args.some(x=>!['--check','--no-build'].includes(x))) throw new Error('Options: --check or --no-build');
  const paths = ['data.js','content/artworks.json','artworks.html','artwork-details.json'];
  if (exists(path.join(root,'endaro-folder-gallery.js'))) paths.push('endaro-folder-gallery.js');
  const original = new Map(paths.map(p=>[p,fs.readFileSync(path.join(root,p))]));
  const data = original.get('data.js').toString('utf8');
  const catalogue = json(original.get('content/artworks.json').toString('utf8'));
  const details = json(original.get('artwork-details.json').toString('utf8'));
  const originalHtml = original.get('artworks.html').toString('utf8');
  const oldSite = loadSite(data);
  const collections = oldSite.COLLECTIONS;
  const ids = new Set(collections.map(c=>c.id));
  const newEntries = Object.fromEntries(collections.map(c=>[c.id,[]]));
  const imports = {};
  const blockStart = data.indexOf(begin);
  const blockEnd = data.indexOf(end);
  if ((blockStart < 0) !== (blockEnd < 0) || data.indexOf(begin,blockStart+begin.length) >= 0) {
    throw new Error('Upload block is damaged or duplicated in data.js.');
  }
  if (blockStart >= 0) {
    const block = data.slice(blockStart,blockEnd);
    const start = block.indexOf(recordBegin), stop = block.indexOf(recordEnd);
    if (start < 0 || stop < start) throw new Error('Upload records are missing from data.js.');
    Object.assign(imports,json(block.slice(start+recordBegin.length,stop)));
  }
  if (!catalogue.works || !Array.isArray(catalogue.collections)) throw new Error('Unsupported catalogue structure.');
  // Unassigned images and mistyped collection directories never get silently imported.
  for (const item of fs.readdirSync(inbox,{withFileTypes:true})) {
    if (item.isDirectory() && !item.name.startsWith('.') && !ids.has(item.name)) {
      throw new Error('Unknown collection folder: ' + item.name + '. Use one of: ' + [...ids].join(', '));
    }
    if (item.isFile() && extensions.has(path.extname(item.name).toLowerCase())) {
      throw new Error('Move ' + item.name + ' into its collection folder, e.g. uploads/abstract/.');
    }
  }
  const copies = [];
  let skipped = 0;
  const hashCache = new Map();
  const hashFile = p => {
    if (!hashCache.has(p)) hashCache.set(p,sha(fs.readFileSync(p)));
    return hashCache.get(p);
  };
  for (const col of collections) {
    const folder = path.join(inbox,col.id);
    if (!exists(folder)) continue;
    if (fs.lstatSync(folder).isSymbolicLink()) throw new Error('Upload collection must be a real folder: ' + folder);
    const incoming = walk(folder);
    if (!incoming.length) continue;
    if (!Array.isArray(catalogue.works[col.id])) throw new Error('Collection is missing from content/artworks.json: ' + col.id);
    const knownHashes = new Set();
    const existingWorks = oldSite.getWorks(col.id);
    for (const w of existingWorks) {
      for (const url of [w.full,w.thumb]) { const p = localImage(url); if (p) knownHashes.add(hashFile(p)); }
    }
    for (const file of incoming) {
      const bytes = fs.readFileSync(file);
      const ext = imageType(bytes,file);
      const digest = sha(bytes);
      if (knownHashes.has(digest)) { skipped++; continue; }
      const meta = metadata(file);
      const id = 'upload-' + digest.slice(0,24);
      const rel = 'assets/img/' + col.id + '/upload-' + digest + '.' + ext;
      const dest = path.join(root,rel);
      const duplicateId = existingWorks.some(w=>String(w.id)===id || w.explicitId===id);
      if (duplicateId) throw new Error('Artwork ID conflict: ' + col.id + '/' + id);
      if (exists(dest) && hashFile(dest) !== digest) throw new Error('Different image already exists at ' + dest);
      const entry = {id,explicitId:id,title:meta.title,full:rel,thumb:rel,medium:meta.medium,year:meta.year,dimensions:meta.dimensions};
      imports[col.id] ||= [];
      imports[col.id].push(entry);
      newEntries[col.id].push(entry);
      catalogue.works[col.id].push(entry);
      const key = col.id + '/' + id;
      if (Object.hasOwn(details,key)) throw new Error('Artwork detail key already exists: ' + key);
      details[key] = {title:meta.title,medium:meta.medium,year:meta.year,dimensions:meta.dimensions,description:meta.description};
      if (!exists(dest)) copies.push({file,dest,digest});
      knownHashes.add(digest);
      console.log('Add: ' + col.name + ' / ' + meta.title);
    }
  }
  const count = Object.values(newEntries).reduce((n,a)=>n+a.length,0);
  console.log(count + ' new artwork(s); ' + skipped + ' duplicate image(s) skipped.');
  let changed = [];
  if (count) {
    const block = begin + '\nvar folderUploadWorks =\n' + recordBegin + '\n' + JSON.stringify(imports,null,2) + '\n' + recordEnd + ';\n' +
      'Object.keys(folderUploadWorks).forEach(function(collectionId) {\n' +
      '  var list = WORKS[collectionId] || (WORKS[collectionId] = []);\n' +
      '  folderUploadWorks[collectionId].forEach(function(entry) {\n' +
      '    if (!list.some(function(w) { return String(w.id) === entry.id; })) list.push(entry);\n' +
      '  });\n});\n' + end;
    let nextData;
    if (blockStart >= 0) nextData = data.slice(0,blockStart) + block + data.slice(blockEnd+end.length);
    else {
      const anchor = data.includes('/* BEGIN SOUNDARYA_CATALOGUE_SYNC */') ? '/* BEGIN SOUNDARYA_CATALOGUE_SYNC */' : 'window.SITE_DATA = {';
      const offset = data.indexOf(anchor);
      if (offset < 0) throw new Error('Unsupported data.js structure: no insertion point.');
      nextData = data.slice(0,offset) + block + '\n' + data.slice(offset);
    }
    const nextSite = loadSite(nextData);
    verifyRoutes(oldSite,nextSite);
    let html = originalHtml;
    for (const col of collections) {
      if (!newEntries[col.id].length) continue;
      const e = htmlEscape;
      const cards = newEntries[col.id].map(w=>
        '<a class="art-card" href="work.html?collection=' + e(encodeURIComponent(col.id)) + '&amp;work=' + e(w.id) + '" data-category="' + e(col.id) + '" data-collection="' + e(col.id) + '" data-title="' + e(w.title) + '" data-year="' + e(w.year) + '">' +
        '<div class="art-card-media"><img src="' + e(w.thumb) + '" alt="' + e(w.title+' — '+col.name+' by Dr. Machiraju') + '" loading="lazy" decoding="async"></div>' +
        '<div class="art-card-meta"><p class="art-card-tag">' + e(col.name) + '</p><h3>' + e(w.title) + '</h3><p class="art-card-sub">' + e([w.medium,w.year].filter(Boolean).join(' · ')) + '</p></div></a>'
      ).join('\n');
      const anchors = [...html.matchAll(/<a\b[^>]*class="[^"]*\bart-card\b[^"]*"[^>]*>[\s\S]*?<\/a>/gi)];
      const inCollection = anchors.filter(m=>m[0].includes('data-collection="'+col.id+'"') || m[0].includes('data-category="'+col.id+'"'));
      const last = (inCollection.length ? inCollection : anchors).at(-1);
      if (!last) throw new Error('No artwork cards found. Cannot safely update artworks.html.');
      const offset = last.index+last[0].length;
      html = html.slice(0,offset) + '\n' + cards + '\n' + html.slice(offset);
      for (const w of newEntries[col.id]) {
        if (nextSite.workById(col.id,w.id).work?.full !== w.full) throw new Error('New artwork route failed: ' + col.id+'/'+w.id);
      }
    }
    const navs = s => [...s.matchAll(/<(header|nav)\b[^>]*>[\s\S]*?<\/\1>/gi)].map(m=>m[0]);
    if (JSON.stringify(navs(originalHtml)) !== JSON.stringify(navs(html))) throw new Error('Navigation changed during import.');
    const after = new Map([['data.js',nextData],['artworks.html',html],
      ['content/artworks.json',JSON.stringify(catalogue,null,2)+'\n'],['artwork-details.json',JSON.stringify(details,null,2)+'\n']]);
    if (newEntries.endaro?.length && original.has('endaro-folder-gallery.js')) {
      after.set('endaro-folder-gallery.js',appendEndaroPictures(original.get('endaro-folder-gallery.js').toString('utf8'),newEntries.endaro));
    }
    changed = [...after].filter(([p,t])=>!original.get(p).equals(Buffer.from(t)));
  }
  if (checkOnly) { console.log('Check only: no source files or image files changed.'); return; }
  if (count) {
    const backupRoot = path.join(os.homedir(),'Machiraju_Backups');
    fs.mkdirSync(backupRoot,{recursive:true});
    const backup = fs.mkdtempSync(path.join(backupRoot,'upload-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'));
    for (const [p,bytes] of original) {
      const dest = path.join(backup,p); fs.mkdirSync(path.dirname(dest),{recursive:true}); fs.writeFileSync(dest,bytes);
    }
    fs.writeFileSync(path.join(backup,'new-images.json'),JSON.stringify(copies.map(x=>path.relative(root,x.dest)),null,2));
    // Stop without restoring stale bytes if another process changed a source.
    for (const [p,bytes] of original) if (!fs.readFileSync(path.join(root,p)).equals(bytes)) throw new Error('Source changed during import: '+p);
    const writtenImages = [];
    try {
      for (const item of copies) {
        fs.mkdirSync(path.dirname(item.dest),{recursive:true});
        fs.copyFileSync(item.file,item.dest,fs.constants.COPYFILE_EXCL);
        writtenImages.push(item.dest);
        if (sha(fs.readFileSync(item.dest))!==item.digest) throw new Error('Image changed during copying: '+item.file);
      }
      for (const [p,t] of changed) fs.writeFileSync(path.join(root,p),t,'utf8');
    } catch(error) {
      for (const [p,bytes] of original) fs.writeFileSync(path.join(root,p),bytes);
      for (const p of writtenImages) fs.unlinkSync(p);
      throw error;
    }
    console.log('Imported ' + count + ' artwork(s). Backup: ' + backup);
  }
  if (noBuild) { console.log('Import complete. Build skipped by --no-build.'); return; }
  const result = spawnSync(process.platform==='win32'?'npm.cmd':'npm',['run','build'],
    {cwd:root,stdio:'inherit',shell:process.platform==='win32'});
  if (result.error || result.status!==0) {
    throw new Error('Import is saved, but the website build failed. Fix the build error above, then run this same command again.');
  }
  console.log('Ready: '+path.join(root,'_site'));
  console.log('Open http://localhost:8080/gallery.html and refresh. Publishing online is a separate step.');
}

try { main(); } catch(error) { console.error('\nStopped: '+error.message); process.exitCode=1; }
