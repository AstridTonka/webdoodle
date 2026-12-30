import {mkdtemp,mkdir,readFile,writeFile,rm,rename,open} from 'node:fs/promises';
import {createWriteStream,createReadStream} from 'node:fs';
import {Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url)),temporary=path.join(root,'.tmp');
if(process.platform!=='win32')throw Error('Die lokale Advisory-Aufbereitung benötigt Windows PowerShell.');
await mkdir(temporary,{recursive:true});const folder=await mkdtemp(path.join(temporary,'advisory-refresh-'));
try{
 const lock=JSON.parse(await readFile(path.join(root,'package-lock.json'),'utf8')),inventory=[];
 for(const [directory,entry]of Object.entries(lock.packages))if(directory.startsWith('node_modules/')){
  let actual;try{actual=JSON.parse(await readFile(path.join(root,directory,'package.json'),'utf8'));}catch(error){if(entry.optional&&error.code==='ENOENT')continue;throw error;}
  if(actual.version!==entry.version)throw Error('Paket weicht vom Lockfile ab: '+directory);inventory.push({name:actual.name,version:actual.version});
 }
 const archive=path.join(folder,'database.zip'),inventoryPath=path.join(folder,'inventory.json'),output=path.join(folder,'filtered.json');await writeFile(inventoryPath,JSON.stringify(inventory));
 process.stdout.write('Lade die vollständige öffentliche GitHub Advisory Database. Die Paketliste bleibt auf diesem Rechner.\n');
 const response=await fetch('https://codeload.github.com/github/advisory-database/zip/refs/heads/main',{signal:AbortSignal.timeout(600000)});if(!response.ok)throw Error('Download fehlgeschlagen: HTTP '+response.status);
 let size=0;await pipeline(response.body,new Transform({transform(chunk,encoding,callback){size+=chunk.length;callback(size>1024**3?Error('Die öffentliche Datenbank überschreitet 1 GiB.'):null,chunk);}}),createWriteStream(archive,{flags:'wx'}));
 const hash=createHash('sha256');for await(const chunk of createReadStream(archive))hash.update(chunk);
 const handle=await open(archive,'r');let commit;try{const length=Math.min(size,65557),buffer=Buffer.alloc(length);await handle.read(buffer,0,length,size-length);for(let i=length-22;i>=0;i--)if(buffer.readUInt32LE(i)===0x06054b50){const comment=buffer.subarray(i+22,i+22+buffer.readUInt16LE(i+20)).toString();if(/^[a-f\d]{40}$/.test(comment))commit=comment;break;}}finally{await handle.close();}
 if(!commit)throw Error('Der Commit des öffentlichen Datenbankarchivs fehlt.');
 process.stdout.write('Werte die Meldungen lokal aus …\n');
 const result=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(root,'scripts/read-advisories.ps1'),'-ArchivePath',archive,'-InventoryPath',inventoryPath,'-OutputPath',output],{encoding:'utf8',windowsHide:true,timeout:600000});
 if(result.status!==0)throw Error(result.stderr||result.error||'Die lokale Auswertung ist fehlgeschlagen.');
 const filtered=JSON.parse((await readFile(output,'utf8')).replace(/^\uFEFF/,''));if(filtered.reviewedRecords<30000||!Array.isArray(filtered.advisories))throw Error('Die öffentliche Datenbank ist unvollständig. Der vorhandene Snapshot bleibt erhalten.');
 const snapshot={date:new Date().toISOString().slice(0,10),source:'https://github.com/github/advisory-database',commit,sha256:hash.digest('hex'),inventory,...filtered};
 const destination=path.join(root,'docs/local-advisories.json'),staged=path.join(folder,'snapshot.json');await writeFile(staged,JSON.stringify(snapshot,null,2)+'\n');await rename(staged,destination);
 process.stdout.write(`${filtered.reviewedRecords} Meldungen lokal gelesen; Snapshot aktualisiert.\n`);
 const check=spawnSync(process.execPath,[path.join(root,'scripts/audit-dependencies.mjs')],{cwd:root,stdio:'inherit',windowsHide:true});process.exitCode=check.status??1;
}finally{
 if(path.dirname(path.resolve(folder))!==path.resolve(temporary))throw Error('Unsicherer temporärer Pfad.');await rm(folder,{recursive:true,force:true});
}
