'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),engine=require(path.join(root,'tools/catalogue-engine.cjs'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function local(url){if(!url||/^[a-z]+:|^\/\//i.test(url))return null;const p=path.resolve(root,decodeURIComponent(url.split(/[?#]/)[0]));return p.startsWith(root+path.sep)&&fs.existsSync(p)?p:null;}
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(x=>{const p=path.join(dir,x.name);if(x.name.startsWith('.'))return [];if(x.isSymbolicLink())throw new Error('Use regular image files, not shortcuts: '+p);if(x.isDirectory())return walk(p);if(/\.(?:jpe?g|png|webp)$/i.test(x.name))return [p];if(x.name.endsWith('.json'))return [];throw new Error('Unsupported upload: '+p);});}
try{
 const c=engine.readJson(path.join(root,'content/artworks.json')),copy=[],check=process.argv.includes('--check');let skipped=0;
 const valid=new Set(c.collections.map(x=>x.id));
 for(const item of fs.readdirSync(__dirname,{withFileTypes:true}))if(item.isDirectory()&&!item.name.startsWith('.')&&!valid.has(item.name))throw new Error('Unknown collection folder: '+item.name);
 for(const col of c.collections){const folder=path.join(__dirname,col.id);if(!fs.existsSync(folder))continue;
  const seen=new Set();for(const w of c.works[col.id]||[])for(const url of [w.full,w.thumb]){const p=local(url);if(p)seen.add(hash(fs.readFileSync(p)));}
  for(const file of walk(folder)){const bytes=fs.readFileSync(file),digest=hash(bytes);if(seen.has(digest)){skipped++;continue;}let ext;
   if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)ext='jpg';else if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))ext='png';else if(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')ext='webp';else throw new Error('Invalid image: '+file);
   const meta=fs.existsSync(file+'.json')?engine.readJson(file+'.json'):{};
   const id=col.id+'-'+digest.slice(0,24),relative='assets/img/'+col.id+'/upload-'+digest+'.'+ext,dest=path.join(root,relative);
   if(fs.existsSync(dest)&&hash(fs.readFileSync(dest))!==digest)throw new Error('Existing image conflict: '+dest);
   const w={id,explicitId:id,title:String(meta.title||path.basename(file,path.extname(file)).replace(/[_-]+/g,' ')),full:relative,thumb:relative};
   for(const field of ['medium','year','dimensions','description'])if(meta[field]!==undefined)w[field]=String(meta[field]);
   c.works[col.id].push(w);copy.push({file,dest,exists:fs.existsSync(dest)});seen.add(digest);
  }
 }
 console.log(copy.length+' new picture(s); '+skipped+' duplicate(s) skipped.');
 if(check){console.log('Check only. No files changed.');process.exit(0);}
 const written=[];
 try{for(const item of copy)if(!item.exists){fs.mkdirSync(path.dirname(item.dest),{recursive:true});fs.copyFileSync(item.file,item.dest,fs.constants.COPYFILE_EXCL);written.push(item.dest);}const result=engine.save(root,c);console.log('Catalogue and visitor preview updated. Backup: '+(result.backup||'No changes needed.'));if(result.missing.length)console.log('Missing image files: '+result.missing.length);}
 catch(error){for(const p of written)if(fs.existsSync(p))fs.unlinkSync(p);throw error;}
}catch(error){console.error('Stopped: '+error.message);process.exitCode=1;}
