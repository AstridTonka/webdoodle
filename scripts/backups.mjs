import {mkdir,realpath,readdir,readFile,writeFile,unlink} from 'node:fs/promises';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {assertProjectBudget} from '../builder/project-import.mjs';
const checksum=content=>createHash('sha256').update(content).digest('hex');
export function createBackupStore(root){
 const directory=path.join(root,'.backups');let queue=Promise.resolve();
 const ready=async()=>{await mkdir(directory,{recursive:true});const actual=await realpath(directory),workspace=await realpath(root);if(!actual.startsWith(workspace+path.sep))throw Error('Das Sicherungsverzeichnis liegt außerhalb des Projekts.');return actual;};
 const nameOK=name=>/^backup-[\da-f-]{36}\.json$/.test(name);
 const list=async()=>{const folder=await ready(),files=await readdir(folder),records=[];for(const name of files.filter(file=>/^backup-[\da-f-]{36}\.meta\.json$/.test(file))){const actual=await realpath(path.join(folder,name));if(path.dirname(actual)!==folder)throw Error('Unsicherer Sicherungspfad.');const value=JSON.parse(await readFile(actual,'utf8'));if(!nameOK(value.file)||name!==value.file.replace('.json','.meta.json')||typeof value.projectID!=='string'||!/^[\w-]{1,100}$/.test(value.projectID)||!Number.isSafeInteger(value.size)||value.size<1||!/^[a-f\d]{64}$/.test(value.sha256)||typeof value.createdAt!=='string'||!Number.isFinite(Date.parse(value.createdAt)))throw Error('Die Sicherungsinformationen sind beschädigt.');records.push(value);}return records.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));};
 const load=async file=>{if(!nameOK(file))throw Error('Ungültige Sicherung.');const folder=await ready(),records=await list(),record=records.find(entry=>entry.file===file);if(!record)throw Error('Sicherung nicht gefunden.');const actual=await realpath(path.join(folder,file));if(path.dirname(actual)!==folder)throw Error('Unsicherer Sicherungspfad.');const bytes=await readFile(actual);if(checksum(bytes)!==record.sha256)throw Error('Die Sicherung wurde verändert oder ist beschädigt.');const value=JSON.parse(bytes.toString('utf8'));if(value.version!==1||!Array.isArray(value.pages)||!value.pages.length)throw Error('Die Sicherung enthält kein Projekt.');return {record,bytes};};
 return {
  list,load,
  save(bytes,{projectID,name}){const task=queue.catch(()=>{}).then(async()=>{
   if(typeof projectID!=='string'||!/^[\w-]{1,100}$/.test(projectID))throw Error('Ungültige Projektkennung.');
   const value=JSON.parse(bytes.toString('utf8'));if(value.version!==1||!Array.isArray(value.pages)||!value.pages.length)throw Error('Die Sicherung enthält kein Projekt.');
   assertProjectBudget(value);
   const folder=await ready(),records=await list(),digest=checksum(bytes),same=records.filter(entry=>entry.projectID===projectID);
   if(same[0]?.sha256===digest)return same[0];
   const obsolete=same.slice(4),used=records.filter(entry=>!obsolete.includes(entry)).reduce((total,entry)=>total+entry.size,0);
   if(used+bytes.length>2*1024*1024*1024)throw Error('Der lokale Sicherungsspeicher ist voll. Alte Sicherungen im Ordner .backups archivieren.');
   const file='backup-'+randomUUID()+'.json',record={file,projectID,name:String(name||'Mein Projekt').slice(0,100),createdAt:new Date().toISOString(),size:bytes.length,sha256:digest};
   await writeFile(path.join(folder,file),bytes,{flag:'wx'});try{await writeFile(path.join(folder,file.replace('.json','.meta.json')),JSON.stringify(record,null,2),{flag:'wx'});}catch(error){await unlink(path.join(folder,file));throw error;}
   for(const old of obsolete){if(!nameOK(old.file))throw Error('Ungültige alte Sicherung.');await unlink(path.join(folder,old.file));await unlink(path.join(folder,old.file.replace('.json','.meta.json')));}
   return record;
  });queue=task;return task;}
 };
}
