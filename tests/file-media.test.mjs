import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {IDBFactory} from 'fake-indexeddb';
import {fileType,inspectModel,normalizeFileMedia,fileMediaURL,resolveProjectAssets} from '../builder/file-media.mjs';
import {createAssetStore} from '../builder/asset-store.mjs';
import {newProject,makeElement,makeSection,normalizeProject,websiteFiles,exportWebsiteFiles,zipFiles,makeHTML} from '../builder/core.mjs';
import {modelViewerFiles} from '../builder/model-viewer.mjs';
import {renderHTMLEmbed} from '../builder/html-embed.mjs';

const file=(name,body,type='application/octet-stream')=>Object.assign(new Blob([body],{type}),{name});
const readData=async blob=>`data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`;
const projectWith=(...elements)=>{const p=newProject();p.pages[0].sections=[makeSection('Medien',{elements})];return p;};
const gltf={asset:{version:'2.0'},scenes:[{nodes:[]}],scene:0,animations:[{name:'Drehen'},{}]};
const glb=json=>{let body=JSON.stringify(json);body+=' '.repeat((4-body.length%4)%4);const bytes=new Uint8Array(20+Buffer.byteLength(body)),v=new DataView(bytes.buffer);v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,bytes.length,true);v.setUint32(12,bytes.length-20,true);v.setUint32(16,0x4e4f534a,true);bytes.set(Buffer.from(body),20);return bytes;};

test('local media validate file formats, size, URLs and bounded model options',()=>{
 for(const [name,kind,mime]of [['film.MP4','video','video/mp4'],['clip.ogv','video','video/ogg'],['musik.m4a','audio','audio/mp4'],['musik.wav','audio','audio/wav'],['modell.GLB','model','model/gltf-binary']])assert.equal(fileType(file(name,'body'),kind),mime);
 for(const f of [file('film.exe','x'),file('empty.mp4',''),{name:'huge.mp4',size:201*1024*1024}])assert.throws(()=>fileType(f,'video'));
 for(const unsafe of ['javascript:bad()','data:text/html;base64,eA==','file:///x.glb','https://user:password@example.org/a.glb'])assert.equal(fileMediaURL(unsafe,'model'),'');
 assert.equal(fileMediaURL('data:audio/mpeg;base64,bXVzaWs=','audio'),'data:audio/mpeg;base64,bXVzaWs=');
 assert.equal(fileMediaURL('asset:12345678-abcd','video'),'asset:12345678-abcd');
 const normalized=normalizeFileMedia({modelAnimationSpeed:900,modelRotationSpeed:-1,modelInteractive:false,modelAutoRotate:'yes',modelAnimations:['A',2],modelSrc:'javascript:bad()'});
 assert.equal(normalized.modelAnimationSpeed,400);assert.equal(normalized.modelRotationSpeed,1);assert.equal(normalized.modelInteractive,false);assert.equal(normalized.modelAutoRotate,false);assert.deepEqual(normalized.modelAnimations,['A']);assert.equal(normalized.modelSrc,'');
});

test('GLB and embedded glTF imports discover clips and reject missing sidecar files or broken headers',async()=>{
 for(const f of [file('model.glb',glb(gltf)),file('model.gltf',JSON.stringify({...gltf,buffers:[{uri:'data:application/octet-stream;base64,AAAA'}],images:[{uri:'data:image/png;base64,AAAA'}]}))])assert.deepEqual((await inspectModel(f)).animations,['Drehen','animation_1']);
 await assert.rejects(inspectModel(file('model.glb',glb(gltf).subarray(0,25))),/glTF-2.0/);
 await assert.rejects(inspectModel(file('model.gltf',JSON.stringify({...gltf,buffers:[{uri:'mesh.bin'}]}))),/weitere Dateien/);
 await assert.rejects(inspectModel(file('model.gltf',JSON.stringify({...gltf,images:[{uri:'https://example.org/image.png'}]}))),/weitere Dateien/);
 for(const value of [{asset:{version:'1.0'}},{...gltf,animations:{}},{...gltf,images:[null]}])await assert.rejects(inspectModel(file('model.gltf',JSON.stringify(value))));
});

test('IndexedDB media survive a new store, hydrate players and produce portable project files',async()=>{
 let created=0;const indexedDB=new IDBFactory(),revoked=[],URL={createObjectURL:()=>{created++;return 'blob:media-test';},revokeObjectURL:url=>revoked.push(url)};
 const first=createAssetStore({indexedDB,readData,URL}),ref=await first.put(file('Mein Film.mp4','video-bytes'),'video/mp4');
 const p=projectWith(makeElement('html-video',{mediaSrc:ref,mediaFileName:'Mein Film.mp4',mediaFileSize:11}));
 assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(p))),p);assert.ok(!JSON.stringify(p).includes('video-bytes'));
 const reloaded=createAssetStore({indexedDB,readData,URL}),doc=new JSDOM(`<video data-local-asset="${ref}"></video>`).window.document;
 await Promise.all([reloaded.hydrate(doc),reloaded.url(ref)]);assert.equal(doc.querySelector('video').getAttribute('src'),'blob:media-test');assert.equal(created,1);
 const portable=await resolveProjectAssets(p,ref=>reloaded.data(ref));assert.equal(portable.pages[0].sections[0].elements[0].mediaSrc,'data:video/mp4;base64,dmlkZW8tYnl0ZXM=');assert.equal(p.pages[0].sections[0].elements[0].mediaSrc,ref);
 const importedStore=createAssetStore({indexedDB:new IDBFactory(),readData,URL}),imported=await importedStore.ingest(normalizeProject(portable));const newRef=imported.pages[0].sections[0].elements[0].mediaSrc;assert.notEqual(newRef,ref);assert.equal(await importedStore.data(newRef),await reloaded.data(ref));
 await assert.rejects(reloaded.data('asset:missing-12345678'),/fehlt/);await assert.rejects(resolveProjectAssets(p),/geladen/);
 const emptyDoc=new JSDOM('<audio data-local-asset="asset:missing-12345678"></audio>').window.document;await reloaded.hydrate(emptyDoc);assert.match(emptyDoc.querySelector('.media-load-error').textContent,/fehlt/);
 reloaded.destroy();assert.deepEqual(revoked,['blob:media-test']);first.destroy();importedStore.destroy();doc.defaultView.close();emptyDoc.defaultView.close();
});

test('media exports keep original names, separate colliding filenames and include exact bytes in Medien',async()=>{
 const a=await readData(file('a','one','video/mp4')),b=await readData(file('b','two','video/mp4')),c=await readData(file('c','sound','audio/mpeg'));
 const p=projectWith(makeElement('html-video',{mediaSrc:a,mediaFileName:'../Mein Film.mp4'}),makeElement('html-video',{mediaSrc:b,mediaFileName:'Mein Film.mp4'}),makeElement('html-audio',{mediaSrc:c,mediaFileName:'Musik.mp3'}));
 const files=websiteFiles(p,'',''),doc=new JSDOM(files['index.html']).window.document;
 assert.deepEqual([...doc.querySelectorAll('video,audio')].map(n=>n.getAttribute('src')),['Medien/Mein-Film.mp4','Medien/Mein-Film-2.mp4','Medien/Musik.mp3']);
 assert.equal(Buffer.from(files['Medien/Mein-Film.mp4']).toString(),'one');assert.equal(Buffer.from(files['Medien/Mein-Film-2.mp4']).toString(),'two');assert.equal(Buffer.from(files['Medien/Musik.mp3']).toString(),'sound');
 assert.ok(!files['index.html'].includes('data:video'));assert.ok(doc.querySelector('audio').hasAttribute('controls'));assert.ok(zipFiles(files).size>1000);doc.defaultView.close();
});

test('complete model export resolves local storage and bundles the viewer, decoders and licenses',async()=>{
 const indexedDB=new IDBFactory(),store=createAssetStore({indexedDB,readData}),model=file('Produkt.glb',glb(gltf)),ref=await store.put(model,'model/gltf-binary');
 const p=projectWith(makeElement('scene',{modelSrc:ref,modelFileName:model.name,modelAnimationName:'Drehen',modelAutoRotate:true,modelInteractive:false,modelZoom:false,modelAnimationSpeed:150,modelAnimationLoop:false})),before=JSON.stringify(p),requests=[];
 assert.throws(()=>websiteFiles(p,'',''),/vollständigen/);
 const fetcher=async url=>{requests.push(String(url));const bytes=await readFile(url);return {ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
 const files=await exportWebsiteFiles(p,'','',{fetcher,assetResolver:ref=>store.data(ref)});
 assert.equal(JSON.stringify(p),before);assert.equal(requests.length,modelViewerFiles.length);assert.ok(requests.every(url=>url.startsWith('file:')));
 for(const name of modelViewerFiles)assert.ok(files[`Medien/3D/${name}`]?.byteLength>100,name);
 assert.deepEqual(files['Medien/Produkt.glb'],glb(gltf));assert.ok(files['js/site.js'].includes('Medien/3D/model-viewer.min.js'));
 const doc=new JSDOM(files['index.html']).window.document,node=doc.querySelector('model-viewer');assert.equal(node.dataset.modelSrc,'Medien/Produkt.glb');assert.equal(node.hasAttribute('camera-controls'),false);assert.ok(node.hasAttribute('disable-zoom'));assert.equal(node.dataset.modelSpeed,'150');assert.equal(node.dataset.modelLoop,'false');assert.equal(node.dataset.modelClip,'Drehen');assert.equal(node.dataset.modelRotate,'true');assert.ok(!files['index.html'].includes('asset:'));
 assert.match(makeHTML(await resolveProjectAssets(p,ref=>store.data(ref)),p.pages[0],'','',{modelViewer:{viewerURL:'https://local.example/viewer.js'}}),/https:\/\/local.example\/viewer.js/);
 await assert.rejects(exportWebsiteFiles(p,'','',{fetcher:async()=>({ok:false}),assetResolver:ref=>store.data(ref)}),/3D-Datei/);doc.defaultView.close();store.destroy();
});

test('HTML text embeds preserve Microsoft Forms URLs, escape attributes and isolate arbitrary scripts',()=>{
 const code='<iframe width="640" height="480" src="https://forms.office.com/Pages/ResponsePage.aspx?id=test&amp;embed=true" onload="bad()" style="border:0" allowfullscreen></iframe>';
 const e=makeElement('text',{text:'Originaler Text',textMode:'html',htmlContent:code,embedTitle:'Anmeldung',embedHeight:720}),p=projectWith(e);
 assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(p))),p);
 const edit=new JSDOM(renderHTMLEmbed(e,{editing:true})).window.document;assert.ok(edit.querySelector('[data-media-settings]'));assert.equal(edit.querySelector('iframe').getAttribute('src'),'https://forms.office.com/Pages/ResponsePage.aspx?id=test&embed=true');assert.equal(edit.querySelector('iframe').hasAttribute('onload'),false);assert.ok(edit.querySelector('iframe').getAttribute('sandbox').includes('allow-same-origin'));assert.equal(edit.querySelector('div').style.height,'720px');
 const files=websiteFiles(p,'',''),doc=new JSDOM(files['index.html']).window.document;assert.equal(doc.querySelector('[data-media-settings]'),null);assert.equal(doc.querySelector('iframe').title,'Anmeldung');assert.ok(files['css/site.css'].includes('height: 720px'));assert.equal(doc.querySelector('iframe').getAttribute('src'),edit.querySelector('iframe').getAttribute('src'));
 const raw='<div>Hallo</div><script>parent.document.body.textContent="bad";</script>',custom=new JSDOM(renderHTMLEmbed({...e,htmlContent:raw,embedTitle:'" onload="bad()'})).window.document;
 assert.equal(custom.querySelectorAll('script').length,0);assert.ok(custom.querySelector('iframe').getAttribute('srcdoc').includes(raw));assert.ok(!custom.querySelector('iframe').getAttribute('sandbox').includes('allow-same-origin'));assert.equal(custom.querySelector('iframe').hasAttribute('onload'),false);
 for(const d of [edit,doc,custom])d.defaultView.close();
});
