import {readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url)),require=createRequire(import.meta.url);
let semver;for(const candidate of [path.join(root,'.runtime/node/node_modules/npm/node_modules/semver'),path.join(path.dirname(process.execPath),'node_modules/npm/node_modules/semver'),'semver'])try{semver=require(candidate);break;}catch{}
if(!semver)throw Error('Die SemVer-Prüfung fehlt. npm run runtime:setup ausführen.');
const snapshot=JSON.parse(await readFile(path.join(root,'docs/local-advisories.json'),'utf8')),lock=JSON.parse(await readFile(path.join(root,'package-lock.json'),'utf8')),installed=[];
for(const [directory,entry]of Object.entries(lock.packages))if(directory.startsWith('node_modules/')){
 const filename=path.join(root,directory,'package.json');if(!existsSync(filename)){if(entry.optional)continue;throw Error('Paket fehlt: '+directory+'. Abhängigkeiten mit der Projekt-Laufzeit installieren.');}
 const actual=JSON.parse(await readFile(filename,'utf8'));if(actual.version!==entry.version)throw Error('Installiertes Paket weicht vom Lockfile ab: '+directory);installed.push({name:actual.name,version:actual.version});
}
const known=new Set(snapshot.inventory.map(entry=>entry.name+'@'+entry.version));for(const item of installed)if(!known.has(item.name+'@'+item.version))throw Error('Der Paketstand hat sich seit dem geprüften Snapshot geändert. npm run security:refresh ausführen.');
if(Date.now()-Date.parse(snapshot.date+'T00:00:00Z')>31*86400000)throw Error('Der Sicherheits-Snapshot ist älter als 31 Tage. npm run security:refresh ausführen.');
function affected(version,record){
 if(record.versions?.includes(version))return true;
 for(const range of record.ranges||[]){if(!['SEMVER','ECOSYSTEM'].includes(range.type))throw Error('Unbekannter Versionsbereich.');let start;for(const event of range.events){if(event.introduced!==undefined)start=event.introduced;const end=event.fixed||event.last_affected||event.limit;if(end!==undefined){if(start!==undefined&&(start==='0'||semver.gte(version,start))&&(event.last_affected?semver.lte(version,end):semver.lt(version,end)))return true;start=undefined;}}if(start!==undefined&&(start==='0'||semver.gte(version,start)))return true;}return false;
}
if(!affected('4.0.0',{ranges:[{type:'SEMVER',events:[{introduced:'4.0.0'},{fixed:'4.0.4'}]}]})||affected('4.0.4',{ranges:[{type:'SEMVER',events:[{introduced:'4.0.0'},{fixed:'4.0.4'}]}]}))throw Error('Die positive Kontrolle des Paketabgleichs ist fehlgeschlagen.');
const matches=[];for(const advisory of snapshot.advisories)for(const record of advisory.affected)for(const item of installed.filter(entry=>entry.name===record.package.name))if(affected(item.version,record))matches.push({package:item.name,version:item.version,id:advisory.id});
if(matches.length){process.stderr.write(JSON.stringify(matches,null,2)+'\n');process.exitCode=1;}else process.stdout.write(`${installed.length} installierte Paketeinträge: Lockfile unverändert, keine Treffer im lokal geprüften Advisory-Snapshot vom ${snapshot.date}. Kein Upload und keine Online-Abfrage.\n`);
