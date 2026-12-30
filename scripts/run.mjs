import {existsSync,realpathSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export const root=fileURLToPath(new URL('../',import.meta.url));
export const minimumNode='24.22.2';
export const supportedNode=version=>{const [major,minor,patch]=version.split('.').map(Number);return major>24||major===24&&(minor>22||minor===22&&patch>=2);};
export function runtimeExecutable(){
 const local=path.join(root,'.runtime','node',process.platform==='win32'?'node.exe':'bin/node');
 if(existsSync(local)){
  const actual=realpathSync(local),allowed=realpathSync(root);
  if(!actual.startsWith(allowed+path.sep))throw Error('Die Projekt-Laufzeit liegt außerhalb dieses Projekts.');
  const result=spawnSync(actual,['-p','process.versions.node'],{encoding:'utf8',windowsHide:true});
  if(result.status===0&&supportedNode(result.stdout.trim()))return actual;
 }
 if(supportedNode(process.versions.node))return process.execPath;
 throw Error(`webdoodle needs Node.js ${minimumNode} or newer: https://nodejs.org\nwebdoodle braucht Node.js ${minimumNode} oder neuer. Unter Windows genügt „start-windows.cmd“.`);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try{
 const args=process.argv.slice(2),node=runtimeExecutable();
 if(!args.length)throw Error('Ein Projektbefehl fehlt.');
 const target=args.shift();
 const command=target==='--sass-watch'?[path.join(root,'node_modules/sass/sass.js'),'--watch','--style=compressed','--no-source-map','assets/scss/site.scss:builder/site.css','assets/scss/studio-theme.scss:builder/editor-theme.css','assets/scss/studio.scss:builder/studio.css']:[path.join(root,'scripts',target),...args];
 if(target!=='--sass-watch'&&!/^[\w-]+\.mjs$/.test(target))throw Error('Ungültiger Projektbefehl.');
 const result=spawnSync(node,command,{cwd:root,stdio:'inherit',windowsHide:true,env:{...process.env,PATH:path.dirname(node)+path.delimiter+process.env.PATH}});
 if(result.error)throw result.error;process.exitCode=result.status??1;
}catch(error){process.stderr.write(error.message+'\n');process.exitCode=1;}
