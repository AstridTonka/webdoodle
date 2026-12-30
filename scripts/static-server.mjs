import http from 'node:http';
import {readFile,stat,realpath} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const workspace=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.wasm':'application/wasm','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.oga':'audio/ogg','.ogv':'video/ogg','.m4a':'audio/mp4','.aac':'audio/aac','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf','.pdf':'application/pdf','.zip':'application/zip','.txt':'text/plain; charset=utf-8'};
const within=(root,target)=>target===root||target.startsWith(root+path.sep);
export const editorCSP="frame-ancestors 'self'; base-uri 'self'; object-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:";
export function createStaticServer({root=workspace,host='127.0.0.1',api,previewAssets=false}={}){
 root=path.resolve(root);const resolvedRoot=realpath(root),hosts=new Set(['127.0.0.1','localhost','[::1]',host.toLowerCase()]);
 return http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',editorCSP);
  const reject=(code,message)=>{res.writeHead(code,{'Content-Type':'text/plain; charset=utf-8'});res.end(message);};
  try{
   if(!req.headers.host||!/^[\w.:[\]-]+$/.test(req.headers.host))return reject(403,'Forbidden');
   const base=new URL('http://'+req.headers.host);
   if(!hosts.has(base.hostname.toLowerCase())||req.headers['sec-fetch-site']==='cross-site')return reject(403,'Forbidden');
   if(api&&await api(req,res,base))return;
   if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return reject(405,'Method Not Allowed');}
   let decoded;try{decoded=decodeURIComponent(new URL(req.url,base).pathname).replace(/\\/g,'/');}catch{return reject(400,'Bad Request');}
   if(decoded.includes('\0')||decoded.split('/').some(part=>part.startsWith('.')||part.includes(':')))return reject(403,'Forbidden');
   if(previewAssets?!/^\/(?:builder\/vendor\/model-viewer|assets|img)\//.test(decoded):decoded!=='/'&&decoded!=='/index.html'&&!/^\/(builder|assets|img)\//.test(decoded))return reject(403,'Forbidden');
   const target=path.resolve(root,'.'+decoded);if(!within(root,target))return reject(403,'Forbidden');
   const info=await stat(target),file=info.isDirectory()?path.join(target,'index.html'):target,actual=await realpath(file);
   if(!within(await resolvedRoot,actual))return reject(403,'Forbidden');
   const type=types[path.extname(file).toLowerCase()];if(!type)return reject(404,'Datei nicht gefunden.');
   const bytes=await readFile(actual);res.writeHead(200,{'Content-Type':type,'Content-Length':bytes.length});res.end(req.method==='HEAD'?undefined:bytes);
  }catch{return reject(404,'Datei nicht gefunden.');}
 });
}
