import {get} from 'node:https';
import {createHash} from 'node:crypto';
import {createWriteStream} from 'node:fs';
import {mkdir,mkdtemp,readFile,rename,writeFile,realpath,rm} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import {Transform} from 'node:stream';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),version='24.22.2',checksum='ca1bff5d8ead13c9f2ea404a176db46bd430704d5b5113734049fa365e7799e2';
if(process.platform!=='win32'||process.arch!=='x64')throw Error('Für dieses System Node.js 24.22.2 oder neuer aus der 24er-LTS-Linie über nodejs.org installieren.');
const directory=path.join(root,'.runtime');await mkdir(directory,{recursive:true});
const actual=await realpath(directory),workspace=await realpath(root);if(!actual.startsWith(workspace+path.sep))throw Error('Unsicheres Laufzeitverzeichnis.');
const staging=await mkdtemp(path.join(directory,'setup-')),archive=path.join(staging,'node.zip'),hash=createHash('sha256');
try{
 const response=await new Promise((resolve,reject)=>{const request=get(`https://nodejs.org/dist/v${version}/node-v${version}-win-x64.zip`,res=>{if(res.statusCode!==200){res.resume();reject(Error('Die offizielle Node.js-Datei konnte nicht geladen werden.'));}else resolve(res);});request.setTimeout(60000,()=>request.destroy(Error('Node.js-Download hat zu lange gedauert.')));request.on('error',reject);});
 let size=0;await pipeline(response,new Transform({transform(chunk,encoding,done){size+=chunk.length;if(size>100*1024*1024)return done(Error('Die Laufzeit-Datei ist unerwartet groß.'));hash.update(chunk);done(null,chunk);}}),createWriteStream(archive,{flags:'wx'}));
 if(hash.digest('hex')!==checksum)throw Error('Die Node.js-Prüfsumme stimmt nicht mit der offiziellen Veröffentlichung überein.');
 const script='Expand-Archive -LiteralPath $env:WEBDOODLE_NODE_ARCHIVE -DestinationPath $env:WEBDOODLE_NODE_STAGE -ErrorAction Stop';
 const extraction=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{encoding:'utf8',windowsHide:true,env:{...process.env,WEBDOODLE_NODE_ARCHIVE:archive,WEBDOODLE_NODE_STAGE:staging}});
 if(extraction.status!==0)throw Error(extraction.stderr||'Die Laufzeit konnte nicht entpackt werden.');
 const unpacked=path.join(staging,`node-v${version}-win-x64`),node=path.join(unpacked,'node.exe'),probe=spawnSync(node,['--version'],{encoding:'utf8',windowsHide:true});
 if(probe.status!==0||probe.stdout.trim()!=='v'+version)throw Error('Die neue Laufzeit ließ sich nicht prüfen.');
 const destination=path.join(directory,'node');let previous;
 try{await realpath(destination);previous=path.join(staging,'previous');await rename(destination,previous);}catch(error){if(error.code!=='ENOENT')throw error;}
 try{await rename(unpacked,destination);}catch(error){if(previous)await rename(previous,destination);throw error;}
 await writeFile(path.join(directory,'manifest.json'),JSON.stringify({version,archiveSHA256:checksum,source:`https://nodejs.org/dist/v${version}/`},null,2));
 process.stdout.write(`Projekt-Laufzeit: Node.js v${version}. Start wie bisher mit npm run dev.\n`);
}finally{
 const target=await realpath(staging);if(path.dirname(target)!==actual||!path.basename(target).startsWith('setup-'))throw Error('Unsicheres temporäres Laufzeitverzeichnis.');await rm(target,{recursive:true,force:true});
}
