import {randomBytes,timingSafeEqual} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createStaticServer} from './static-server.mjs';
import {createBackupStore} from './backups.mjs';
const defaultRoot=fileURLToPath(new URL('../',import.meta.url)),limit=512*1024*1024;
export async function createLocalServices({root=defaultRoot,backupRoot=root,editorPort}){
 const secret=randomBytes(32).toString('hex'),documents=new Map(),backups=createBackupStore(backupRoot);let total=0;
 const reply=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'});res.end(JSON.stringify(value));};
 const body=async req=>{if(Number(req.headers['content-length'])>limit){req.resume();throw Error('Die Datei überschreitet 512 MB.');}const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>limit)throw Error('Die Datei überschreitet 512 MB.');chunks.push(chunk);}return Buffer.concat(chunks);};
 const server=createStaticServer({root,previewAssets:true});
 const staticHandler=server.listeners('request')[0];server.removeAllListeners('request');
 server.on('request',(req,res)=>{
  let url;try{url=new URL(req.url,'http://'+req.headers.host);}catch{res.writeHead(400);res.end();return;}
  if(!url.pathname.startsWith('/p/'))return staticHandler(req,res);
  if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||Number(url.port)!==server.address().port||req.headers['sec-fetch-site']==='cross-site'){res.writeHead(403);res.end();return;}
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
  const record=documents.get(url.pathname.slice(3));if(!record){res.writeHead(404);res.end('Die Vorschau ist abgelaufen. Bitte erneut öffnen.');return;}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':record.bytes.length,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':`frame-ancestors ${record.parent}; base-uri 'self'; object-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https:; worker-src 'self' blob:`});res.end(req.method==='HEAD'?undefined:record.bytes);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const origin='http://127.0.0.1:'+server.address().port;
 return {
  server,close:()=>new Promise(resolve=>{documents.clear();total=0;server.close(resolve);}),
  async handle(req,res,base){
   const pathname=new URL(req.url,base).pathname;if(!pathname.startsWith('/__local/'))return false;
   res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
   const parent=base.origin,site=req.headers['sec-fetch-site'],requestOrigin=req.headers.origin;
   if(Number(base.port)!==editorPort()||site&&!['same-origin','none'].includes(site)||requestOrigin&&requestOrigin!==parent||req.headers['sec-fetch-dest']&&req.headers['sec-fetch-dest']!=='empty'){reply(res,403,{error:'Lokaler Zugriff nicht erlaubt.'});return true;}
   if(pathname==='/__local/config'&&req.method==='GET'){reply(res,200,{previewOrigin:origin,token:secret});return true;}
   const supplied=Buffer.from(String(req.headers.authorization||'')),expected=Buffer.from('Bearer '+secret);
   if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected)){reply(res,403,{error:'Lokaler Zugriff nicht erlaubt.'});return true;}
   try{
    if(pathname==='/__local/preview'&&req.method==='POST'){
     if(!/^text\/html(?:;|$)/i.test(req.headers['content-type']||''))throw Error('Ungültiges Vorschauformat.');
     const bytes=await body(req),id=randomBytes(24).toString('hex');while(documents.size&&(total+bytes.length>limit||documents.size>=128)){const [key,old]=documents.entries().next().value;documents.delete(key);total-=old.bytes.length;}
     documents.set(id,{bytes,parent});total+=bytes.length;reply(res,200,{url:origin+'/p/'+id});
    }else if(pathname==='/__local/backups'&&req.method==='GET')reply(res,200,await backups.list());
    else if(pathname==='/__local/backups'&&req.method==='POST'){
     if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw Error('Ungültiges Sicherungsformat.');
     reply(res,200,await backups.save(await body(req),{projectID:req.headers['x-webdoodle-project'],name:decodeURIComponent(req.headers['x-webdoodle-name']||'Mein Projekt')}));
    }else if(pathname.startsWith('/__local/backups/')&&req.method==='GET'){
     const {bytes,record}=await backups.load(pathname.slice('/__local/backups/'.length));res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Content-Length':bytes.length,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','X-Content-SHA256':record.sha256});res.end(bytes);
    }else reply(res,404,{error:'Lokaler Befehl nicht gefunden.'});
   }catch(error){if(!res.headersSent)reply(res,400,{error:error.message});else res.destroy();}
   return true;
  }
 };
}
