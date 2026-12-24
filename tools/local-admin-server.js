'use strict';
// Local-only admin API. Artwork saves run in-process: no Windows shell invocation.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const {initializeApp}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
initializeApp({projectId:'drmachiraju-d06c6'});
const allowedUids=new Set((process.env.ADMIN_UIDS||'').split(',').map(x=>x.trim()).filter(Boolean));
const engine=require('./catalogue-engine.cjs');
const root=path.resolve(__dirname,'..'),localDir=path.join(root,'_local'),host='127.0.0.1',port=Number(process.env.ADMIN_PORT||4177);
const files={site:'content/site.json',artist:'content/artist.json',recognition:'content/recognition.json',artworks:'content/artworks.json'};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.cjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.gif':'image/gif','.svg':'image/svg+xml','.avif':'image/avif','.ico':'image/x-icon','.woff2':'font/woff2'};
function send(res,status,value){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
function body(req){return new Promise((resolve,reject)=>{let size=0,chunks=[];req.on('data',b=>{size+=b.length;if(size>12*1024*1024){reject(new Error('Upload/request exceeds 12 MB'));req.destroy();}else chunks.push(b);});req.on('error',reject);req.on('end',()=>{try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}'));}catch(e){reject(new Error('Request is not valid JSON'));}});});}
function serve(req,res,base,relative){let decoded;try{decoded=decodeURIComponent(relative);}catch(_){send(res,400,{error:'Invalid URL'});return;}const file=path.resolve(base,decoded);if(!file.startsWith(path.resolve(base)+path.sep)){send(res,403,{error:'Forbidden'});return;}fs.readFile(file,(error,bytes)=>{if(error){send(res,404,{error:'File not found',path:relative});return;}res.writeHead(200,{'Content-Type':mime[path.extname(file).toLowerCase()]||'application/octet-stream','Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:bytes);});}
async function authorize(req,res){
 const match=/^Bearer (.+)$/.exec(req.headers.authorization||'');
 if(!match){send(res,401,{error:'Sign in first.'});return false;}
 try{
  const claims=await getAuth().verifyIdToken(match[1]);
  if(!allowedUids.has(claims.uid)){send(res,403,{error:'This account is not an approved admin. Ask the owner to add your Firebase UID: '+claims.uid});return false;}
  return true;
 }catch(_){send(res,401,{error:'Your session expired. Sign in again.'});return false;}
}
function backup(){const dest=path.join(localDir,'backups',new Date().toISOString().replace(/[:.]/g,'-'));fs.mkdirSync(dest,{recursive:true});for(const name of fs.readdirSync(root)){if(['.git','_site','node_modules','_local'].includes(name))continue;fs.cpSync(path.join(root,name),path.join(dest,name),{recursive:true});}return dest;}
function build(){return new Promise((resolve,reject)=>{
 // Invoke Eleventy's JS entry point using Node directly. Spaces in C:\Program Files are safe.
 const pkg=path.join(root,'node_modules','@11ty','eleventy','package.json');const meta=JSON.parse(fs.readFileSync(pkg,'utf8'));const bin=typeof meta.bin==='string'?meta.bin:meta.bin.eleventy;
 const child=spawn(process.execPath,[path.resolve(path.dirname(pkg),bin)],{cwd:root,shell:false});let output='';child.stdout.on('data',x=>output+=x);child.stderr.on('data',x=>output+=x);child.on('error',reject);child.on('close',code=>code===0?resolve(output):reject(new Error(output||'Build failed')));
});}
const server=http.createServer(async(req,res)=>{
 let url;try{url=new URL(req.url,'http://'+host+':'+port);}catch(_){send(res,400,{error:'Invalid URL'});return;}
 if(url.pathname==='/health'){send(res,200,{ok:true,canonicalCatalogue:true});return;}
 if(url.pathname.startsWith('/api/')){
  if(!(await authorize(req,res)))return;
  try{
   if(!['GET','HEAD'].includes(req.method)&&req.headers.origin){const origin=new URL(req.headers.origin);if(origin.origin!=='http://'+host+':'+port)throw new Error('Use this admin server origin to save content.');}
   if(req.method==='GET'&&url.pathname==='/api/content'){const result={};for(const [key,file] of Object.entries(files))result[key]=engine.readJson(path.join(root,file));send(res,200,result);return;}
   if(req.method==='PUT'&&url.pathname.startsWith('/api/content/')){
    const key=url.pathname.slice('/api/content/'.length);if(!files[key]){send(res,404,{error:'Unknown content file'});return;}
    const value=await body(req);
    if(key==='artworks'){const result=engine.save(root,value);send(res,200,{saved:key,visitorUpdated:true,count:result.count,missingImages:result.missing});}
    else if (key === 'recognition') {
     if (!Array.isArray(value?.records)) throw new Error('Expected a Recognition records list.');
     for (const record of value.records) {
      if (!record || typeof record !== 'object' || Array.isArray(record)) throw new Error('Invalid Recognition record.');
      if (record.url !== undefined && (typeof record.url !== 'string' || record.url.length > 2048 || (record.url.trim() && !/^https?:\/\/[^\s]+$/i.test(record.url.trim())))) throw new Error('Recognition article URLs must start with https:// or http://.');
     }
     const source = path.join(root, files.recognition);
     const preview = path.join(root, '_site', files.recognition);
     const previouslySaved = fs.readFileSync(source);
     const bytes = JSON.stringify(value, null, 2) + '\n';
     fs.mkdirSync(path.dirname(preview), {recursive: true});
     const temporary = preview + '.' + crypto.randomUUID() + '.tmp';
     fs.writeFileSync(temporary, bytes);
     try {
      fs.writeFileSync(source, bytes);
      fs.renameSync(temporary, preview);
     } catch (error) {
      fs.writeFileSync(source, previouslySaved);
      fs.rmSync(temporary, {force: true});
      throw error;
     }
     send(res, 200, {saved: key, visitorUpdated: true});
    }
    else{fs.writeFileSync(path.join(root,files[key]),JSON.stringify(value,null,2)+'\n');send(res,200,{saved:key});}
    return;
   }
   /* Recognition uploads */
   if (req.method === 'POST' && ['/api/upload', '/api/recognition/upload'].includes(url.pathname)) {
    const recognitionUpload = url.pathname === '/api/recognition/upload';
    const value=await body(req),match=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$/.exec(value.dataUrl||'');
    if(!match||(!recognitionUpload&&!value.collection)||!value.filename)throw new Error('Provide a JPEG, PNG or WebP image and its collection.');
    const catalog=engine.readJson(path.join(root,files.artworks));if(!recognitionUpload && !catalog.collections.some(c=>c.id===value.collection))throw new Error('Unknown collection.');
    const bytes=Buffer.from(match[2],'base64');let ext;
    if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)ext='jpg';
    else if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))ext='png';
    else if(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')ext='webp';
    else throw new Error('Image bytes do not match a supported image format.');
    const filename='upload-'+crypto.createHash('sha256').update(bytes).digest('hex')+'.'+ext;
    const relative='assets/img/'+(recognitionUpload?'recognition/uploads':value.collection)+'/'+filename,p=path.join(root,relative);fs.mkdirSync(path.dirname(p),{recursive:true});if(!fs.existsSync(p))fs.writeFileSync(p,bytes,{flag:'wx'});
    if (recognitionUpload) {
     const previewImage = path.join(root, '_site', relative);
     fs.mkdirSync(path.dirname(previewImage), {recursive: true});
     if (!fs.existsSync(previewImage)) fs.copyFileSync(p, previewImage, fs.constants.COPYFILE_EXCL);
    }
    send(res,200,{path:relative});return;
   }
   if(req.method==='POST'&&url.pathname==='/api/build'){engine.save(root,engine.readJson(path.join(root,files.artworks)));const output=await build();send(res,200,{built:true,output:'_site',log:output});return;}
   if(req.method==='POST'&&url.pathname==='/api/backup'){send(res,200,{backup:path.relative(root,backup())});return;}
   send(res,404,{error:'API endpoint not found'});
  }catch(error){if(!res.headersSent)send(res,400,{error:error.message});}
  return;
 }
 if(!['GET','HEAD'].includes(req.method)){send(res,405,{error:'Method not allowed'});return;}
 if(url.pathname==='/'||url.pathname==='/admin.html'){serve(req,res,localDir,'admin.html');return;}
 if(url.pathname.startsWith('/preview/')){serve(req,res,path.join(root,'_site'),url.pathname.slice('/preview/'.length)||'home.html');return;}
 if(url.pathname.startsWith('/assets/')){serve(req,res,path.join(root,'assets'),url.pathname.slice('/assets/'.length));return;}
 if(url.pathname.startsWith('/machiraju-website-archive/assets/artworks/')){serve(req,res,path.join(root,'machiraju-website-archive/assets/artworks'),url.pathname.slice('/machiraju-website-archive/assets/artworks/'.length));return;}
 if(url.pathname.startsWith('/backups/')||url.pathname.startsWith('/.')){send(res,403,{error:'Forbidden'});return;}
 serve(req,res,localDir,url.pathname.slice(1));
});
server.on('error',error=>{console.error(error.code==='EADDRINUSE'?'Admin port '+port+' is already in use. Stop the earlier server or set ADMIN_PORT.':error.message);process.exitCode=1;});
server.listen(port,host,()=>{console.log('Local admin: http://'+host+':'+server.address().port+'/');if(!allowedUids.size)console.warn('No ADMIN_UIDS configured; all API requests are denied.');});
