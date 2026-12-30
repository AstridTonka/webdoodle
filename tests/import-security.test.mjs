import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory} from 'fake-indexeddb';
import {assertProjectBudget,base64Size,readProjectImport,importLimits,validateEmbeddedFiles} from '../builder/project-import.mjs';
import {newProject,makeElement,normalizeProject} from '../builder/core.mjs';
import {createAssetStore} from '../builder/asset-store.mjs';

const projectWith=(...elements)=>{const p=newProject('blank');p.pages[0].sections[0].elements=elements;return p;};
const data=(mime,body)=>`data:${mime};base64,${Buffer.from(body).toString('base64')}`;
const readData=async blob=>data(blob.type,Buffer.from(await blob.arrayBuffer()));

test('project file size is rejected before reading and global budgets precede normalization',async()=>{
 let read=false,normalized=false;
 await assert.rejects(readProjectImport({size:importLimits.file+1,text:async()=>{read=true;return '{}';}},()=>{normalized=true;}),/512 MB/);assert.equal(read,false);assert.equal(normalized,false);
 const p=projectWith(makeElement('text'),makeElement('text')),text=JSON.stringify(p);
 await assert.rejects(readProjectImport({size:text.length,text:async()=>text},()=>{normalized=true;},{limits:{...importLimits,elements:1}}),/zu viele Elemente/);assert.equal(normalized,false);
 assert.throws(()=>assertProjectBudget({...p,ignored:[data('application/pdf','%PDF-123'),data('application/pdf','%PDF-456')]},{...importLimits,media:10}),/Gesamtbudget/);
 assert.throws(()=>assertProjectBudget({...p,ignored:data('video/mp4','12345678')},{...importLimits,asset:7}),/Datei ist zu groß/);
 await assert.rejects(readProjectImport({size:30,text:async()=>'{"ignored":"too much text"}'},()=>{normalized=true;},{limits:{...importLimits,text:10}}),/16 MB/);assert.equal(normalized,false);
 const deep={};let node=deep;for(let i=0;i<70;i++)node=node.next={};assert.throws(()=>assertProjectBudget(deep),/verschachtelt/);
 const cyclic={};cyclic.self=cyclic;assert.throws(()=>assertProjectBudget(cyclic),/zyklisch/);
 const shared={label:'allowed'};assert.doesNotThrow(()=>assertProjectBudget({a:shared,b:shared}));
 const tooMany=projectWith();tooMany.pages[0].sections=Array.from({length:26},()=>({elements:Array(200).fill({type:'text'})}));assert.throws(()=>normalizeProject(tooMany),/zu viele Elemente/);
});

test('base64 accounting handles padding and rejects malformed input before decoding',()=>{
 for(const body of ['a','ab','abc','abcd','abcde'])assert.equal(base64Size(Buffer.from(body).toString('base64')),body.length);
 for(const invalid of ['A','A===','A=AA','AA=','====','AA!!'])assert.throws(()=>base64Size(invalid),/Base64/);
});

test('embedded SVG, custom font and raster image budgets also cover ignored fields and local project restoration',()=>{
 const uri=(mime,bytes)=>'data:'+mime+';base64,'+'A'.repeat(Math.ceil(bytes/3)*4);
 for(const [mime,bytes,path]of [['image/svg+xml',2*1024*1024+3,'image'],['font/woff2',2*1024*1024+3,'customFont'],['image/png',25*1024*1024+3,'image']]){
  const p=projectWith(makeElement('image',{src:uri(mime,bytes)}));assert.throws(()=>normalizeProject(p),/Dateityp/);assert.throws(()=>assertProjectBudget({...newProject('blank'),ignored:uri(mime,bytes)}),/Dateityp/,path);
 }
 assert.doesNotThrow(()=>assertProjectBudget({settings:{googleFonts:[{faces:[{data:uri('font/woff2',3*1024*1024)}]}]}}));
 assert.doesNotThrow(()=>assertProjectBudget({downloadSrc:uri('image/png',26*1024*1024)}));
});

test('import verifies actual embedded sizes, MIME, PDF signatures and model resources',async()=>{
 const pdf=makeElement('pdf',{documentSrc:data('application/pdf','%PDF-1.7\nbody'),documentFileName:'Anleitung.pdf',documentFileSize:1}),p=projectWith(pdf),text=JSON.stringify(p);
 const normalized=await readProjectImport({size:Buffer.byteLength(text),text:async()=>text},normalizeProject),store=createAssetStore({indexedDB:null,readData});await store.ingest(normalized);const imported=normalized.pages[0].sections[0].elements[0];assert.equal(imported.documentFileSize,13);assert.equal(await store.data(imported.documentSrc),pdf.documentSrc);
 await assert.rejects(validateEmbeddedFiles(projectWith(makeElement('pdf',{documentSrc:data('application/pdf','<html>bad</html>'),documentFileName:'fake.pdf'}))),/gültiges PDF/);
 await assert.rejects(validateEmbeddedFiles(projectWith(makeElement('html-video',{mediaSrc:data('audio/mpeg','audio'),mediaFileName:'wrong.mp4'}))),/Typ/);
 await assert.rejects(validateEmbeddedFiles(projectWith(makeElement('download',{downloadSrc:data('application/x-msdownload','MZ'),downloadFileName:'bad.exe'}))),/Typ/);
 await assert.rejects(validateEmbeddedFiles(projectWith(makeElement('html-video',{mediaSrc:'data:video/mp4;base64,A',mediaFileName:'bad.mp4'}))),/Base64/);
 const model={asset:{version:'2.0'},buffers:[{uri:'https://evil.invalid/mesh.bin'}]};await assert.rejects(validateEmbeddedFiles(projectWith(makeElement('scene',{modelSrc:data('model/gltf+json',JSON.stringify(model)),modelFileName:'bad.gltf'}))),/weitere Dateien/);
 model.buffers=[];assert.equal((await validateEmbeddedFiles(projectWith(makeElement('scene',{modelSrc:data('model/gltf+json',JSON.stringify(model)),modelFileName:'ok.gltf'})))).length,1);
 // Byte limits are independent of the file's claimed size; no large allocation is needed.
 const oversized='data:application/pdf;base64,'+'A'.repeat(50*1024*1024*4/3+4);await assert.rejects(validateEmbeddedFiles(projectWith(makeElement('pdf',{documentSrc:oversized,documentFileSize:1}))),/50 MB/);
 store.destroy();
});

test('data URI scheme casing and whitespace cannot bypass PDF or model validation',async()=>{
 const invalidModel=Buffer.from(JSON.stringify({asset:{version:'2.0'},buffers:[{uri:'https://media.example.org/hidden.bin',byteLength:4}]})).toString('base64');
 for(const prefix of ['DATA:','DaTa:','  DATA:']){
  for(const element of [makeElement('scene',{modelSrc:prefix+'model/gltf+json;base64,'+invalidModel,modelFileName:'bad.gltf'}),makeElement('pdf',{documentSrc:prefix+'application/pdf;base64,'+Buffer.from('not a PDF').toString('base64'),documentFileName:'fake.pdf'})]){
   const p=projectWith(element),text=JSON.stringify(p);await assert.rejects(readProjectImport({size:Buffer.byteLength(text),text:async()=>text},normalizeProject),/weitere Dateien|gültiges PDF/);await assert.rejects(createAssetStore({indexedDB:null}).ingest(p),/weitere Dateien|gültiges PDF/);
  }
 }
 const p=projectWith(makeElement('pdf',{documentSrc:'DATA:application/pdf;base64,'+Buffer.from('%PDF-1.7').toString('base64'),documentFileName:'valid.pdf'})),store=createAssetStore({indexedDB:null,readData});await store.ingest(p);assert.match(p.pages[0].sections[0].elements[0].documentSrc,/^asset:/);store.destroy();
});

test('failed media ingestion rolls back new IndexedDB assets and leaves the project intact',async()=>{
 const indexedDB=new IDBFactory(),p=projectWith(makeElement('html-video',{mediaSrc:data('video/mp4','one'),mediaFileName:'one.mp4'}),makeElement('html-video',{mediaSrc:data('video/mp4','two'),mediaFileName:'two.mp4'})),before=JSON.stringify(p),store=createAssetStore({indexedDB,readData});
 const original=store.put;let puts=0;store.put=async(...args)=>{if(++puts===2)throw Error('simulated storage failure');return original(...args);};
 await assert.rejects(store.ingest(p),/simulated storage failure/);assert.equal(JSON.stringify(p),before);
 const request=indexedDB.open('raster-studio-media-v1',1),db=await new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
 const count=await new Promise((resolve,reject)=>{const tx=db.transaction('files'),query=tx.objectStore('files').count();query.onsuccess=()=>resolve(query.result);query.onerror=()=>reject(query.error);});assert.equal(count,0);db.close();store.destroy();
});

test('abandoned project imports remove only the assets created for that import',async()=>{
 const store=createAssetStore({indexedDB:null,readData}),existing=await store.put(new Blob(['existing']),'video/mp4'),p=projectWith(makeElement('html-video',{mediaSrc:data('video/mp4','imported'),mediaFileName:'movie.mp4'}));await store.ingest(p);const ref=p.pages[0].sections[0].elements[0].mediaSrc;
 assert.equal(await store.data(ref),data('video/mp4','imported'));await store.discardImport(p);await assert.rejects(store.data(ref),/fehlt/);assert.equal(await store.data(existing),data('video/mp4','existing'));store.destroy();
});
