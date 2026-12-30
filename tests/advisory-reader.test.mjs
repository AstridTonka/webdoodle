import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
test('public advisory reader filters npm records locally and excludes withdrawn or unrelated advisories',{skip:process.platform!=='win32'},async()=>{
 const temporary=fileURLToPath(new URL('../.tmp/',import.meta.url));await mkdir(temporary,{recursive:true});const folder=await mkdtemp(path.join(temporary,'advisory-reader-'));
 try{
  const entries=path.join(folder,'database/advisories/github-reviewed');await mkdir(entries,{recursive:true});
  const record=(id,name,extra={})=>({id,affected:[{package:{name,ecosystem:'npm'},ranges:[{type:'SEMVER',events:[{introduced:'0'},{fixed:'2.0.0'}]}]}],...extra});
  for(const value of [record('GHSA-related','form-data'),record('GHSA-other','other-package'),record('GHSA-withdrawn','form-data',{withdrawn:'2026-11-01T00:00:00Z'})])await writeFile(path.join(entries,value.id+'.json'),JSON.stringify(value));
  const archive=path.join(folder,'database.zip'),inventory=path.join(folder,'inventory.json'),output=path.join(folder,'output.json');await writeFile(inventory,JSON.stringify([{name:'form-data',version:'1.0.0'}]));
  const zip=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','Compress-Archive -LiteralPath $env:WEBDOODLE_TEST_SOURCE -DestinationPath $env:WEBDOODLE_TEST_ZIP -ErrorAction Stop'],{encoding:'utf8',windowsHide:true,env:{...process.env,WEBDOODLE_TEST_SOURCE:path.join(folder,'database'),WEBDOODLE_TEST_ZIP:archive}});assert.equal(zip.status,0,zip.stderr);
  const read=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',fileURLToPath(new URL('../scripts/read-advisories.ps1',import.meta.url)),'-ArchivePath',archive,'-InventoryPath',inventory,'-OutputPath',output],{encoding:'utf8',windowsHide:true});assert.equal(read.status,0,read.stderr);
  const value=JSON.parse((await readFile(output,'utf8')).replace(/^\uFEFF/,''));assert.equal(value.reviewedRecords,3);assert.deepEqual(value.advisories.map(record=>record.id),['GHSA-related']);
 }finally{if(path.dirname(path.resolve(folder))!==path.resolve(temporary))throw Error('Unsafe cleanup');await rm(folder,{recursive:true,force:true,maxRetries:5,retryDelay:200});}
});
