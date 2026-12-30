import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createStaticServer} from './static-server.mjs';
import {createLocalServices} from './local-services.mjs';
import {supportedNode,minimumNode} from './run.mjs';
export {createStaticServer};
export async function startStudio({root,backupRoot,host='127.0.0.1',port=4173}={}){
 if(!['127.0.0.1','localhost','::1'].includes(host))throw Error('Das lokale Studio darf nur an eine Loopback-Adresse gebunden werden.');
 let services;const server=createStaticServer({root,host,api:(...args)=>services.handle(...args)});
 services=await createLocalServices({root,backupRoot,editorPort:()=>server.address()?.port});
 try{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve);});}catch(error){await services.close();throw error;}
 return {server,previewServer:services.server,close:async()=>{await Promise.all([new Promise(resolve=>server.close(resolve)),services.close()]);}};
}
function openBrowser(address){
 const [command,...args]=process.platform==='win32'?['rundll32','url.dll,FileProtocolHandler',address]:process.platform==='darwin'?['open',address]:['xdg-open',address];
 spawn(command,args,{stdio:'ignore',detached:true}).on('error',()=>{}).unref();
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try{
 if(!supportedNode(process.versions.node))throw Error('Node.js '+minimumNode+' or newer is required / oder neuer erforderlich.');
 const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||4173),address=port=>'http://'+(host.includes(':')?'['+host+']':host)+':'+port,open=process.argv.includes('--open');
 let studio;try{studio=await startStudio({host,port});}catch(error){
  if(error.code!=='EADDRINUSE')throw error;
  // A second double-click opens the studio that is already running. Another program on the port gets a clear message.
  const running=await fetch(address(port)+'/',{signal:AbortSignal.timeout(3000)}).then(response=>response.text()).then(html=>html.includes('webdoodle'),()=>false);
  if(!running)throw Error(`Port ${port} is used by another program. / Port ${port} wird von einem anderen Programm benutzt. (PORT=4180)`);
  process.stdout.write('webdoodle is already running / läuft schon: '+address(port)+'\n');if(open)openBrowser(address(port));process.exit();
 }
 process.stdout.write('webdoodle: '+address(studio.server.address().port)+'\n');if(open)openBrowser(address(studio.server.address().port));
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{await studio.close();process.exit();});
}catch(error){process.stderr.write(error.message+'\n');process.exitCode=1;}
