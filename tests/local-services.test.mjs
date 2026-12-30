import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,readdir,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {startStudio} from '../scripts/serve.mjs';
import {createBackupStore} from '../scripts/backups.mjs';
import {newProject,makeElement,normalizeProject} from '../builder/core.mjs';
import {createAssetStore} from '../builder/asset-store.mjs';

async function fixture(t){const temporary=fileURLToPath(new URL('../.tmp/',import.meta.url));await mkdir(temporary,{recursive:true});const root=await mkdtemp(path.join(temporary,'local-services-'));t.after(async()=>{if(path.dirname(path.resolve(root))!==path.resolve(temporary))throw Error('Unsafe cleanup');await rm(root,{recursive:true,force:true});});return root;}
const content=title=>Buffer.from(JSON.stringify({...newProject('blank'),settings:{...newProject('blank').settings,brand:title}}));

test('local studio isolates preview documents and protects local APIs from cross-origin requests',async t=>{
 const root=await fixture(t);await mkdir(path.join(root,'assets'));await mkdir(path.join(root,'builder'));await writeFile(path.join(root,'index.html'),'EDITOR');await writeFile(path.join(root,'assets','test.txt'),'FONT');await writeFile(path.join(root,'builder','app.mjs'),'PRIVATE EDITOR CODE');
 const studio=await startStudio({root,port:0});t.after(()=>studio.close());const origin='http://127.0.0.1:'+studio.server.address().port;
 const configResponse=await fetch(origin+'/__local/config'),config=await configResponse.json(),auth={Authorization:'Bearer '+config.token};assert.notEqual(config.previewOrigin,origin);assert.equal(configResponse.headers.get('cross-origin-resource-policy'),'same-origin');
 for(const headers of [{Origin:config.previewOrigin},{Origin:'null'},{'Sec-Fetch-Site':'same-site'},{'Sec-Fetch-Site':'cross-site'},{'Sec-Fetch-Dest':'script'}])assert.equal((await fetch(origin+'/__local/config',{headers})).status,403);
 assert.equal((await fetch(origin+'/__local/preview',{method:'POST',body:'<p>x</p>'})).status,403);
 assert.equal((await fetch(origin+'/__local/preview',{method:'POST',headers:{...auth,Origin:config.previewOrigin,'Content-Type':'text/html'},body:'<p>x</p>'})).status,403);
 const response=await fetch(origin+'/__local/preview',{method:'POST',headers:{...auth,'Content-Type':'text/html'},body:'<h1>ISOLATED</h1><script>parent.__probe=true</script>'}),published=await response.json();assert.equal(new URL(published.url).origin,config.previewOrigin);
 const preview=await fetch(published.url);assert.match(await preview.text(),/ISOLATED/);assert.ok(preview.headers.get('content-security-policy').includes('frame-ancestors '+origin));assert.equal(preview.headers.get('referrer-policy'),'no-referrer');assert.equal((await fetch(config.previewOrigin+'/index.html')).status,403);assert.equal((await fetch(config.previewOrigin+'/builder/app.mjs')).status,403);assert.equal(await (await fetch(config.previewOrigin+'/assets/test.txt')).text(),'FONT');
 assert.equal((await fetch(origin+'/.backups/file.json')).status,403);assert.equal((await fetch(origin+'/.runtime/node/node.exe')).status,403);
 for(let i=0;i<128;i++)await fetch(origin+'/__local/preview',{method:'POST',headers:{...auth,'Content-Type':'text/html'},body:'<p>'+i+'</p>'});assert.equal((await fetch(published.url)).status,404);
 const saved=await (await fetch(origin+'/__local/backups',{method:'POST',headers:{...auth,'Content-Type':'application/json','X-Webdoodle-Project':'project-a','X-Webdoodle-Name':encodeURIComponent('Mein Projekt')},body:content('Gesichert')})).json();assert.ok(saved.file);
 assert.equal((await fetch(origin+'/__local/backups')).status,403);const restored=await fetch(origin+'/__local/backups/'+saved.file,{headers:auth});assert.equal((await restored.json()).settings.brand,'Gesichert');assert.notEqual((await fetch(origin+'/__local/backups/../../package.json',{headers:auth})).status,200);
});

test('portable disk backups retain five distinct versions, survive reopening and detect corruption',async t=>{
 const invalidRoot=await fixture(t),invalid=createBackupStore(invalidRoot);for(const projectID of [undefined,null,123,'../escape'])await assert.rejects(invalid.save(content('Ungültig'),{projectID,name:'Website'}),/Projektkennung/);assert.deepEqual(await invalid.list(),[]);
 const root=await fixture(t),store=createBackupStore(root),original=content('Stand 0');const first=await store.save(original,{projectID:'one',name:'Website'});assert.equal((await store.save(original,{projectID:'one',name:'Website'})).file,first.file);
 for(let i=1;i<=6;i++)await store.save(content('Stand '+i),{projectID:'one',name:'Website'});
 const other=await store.save(content('Anderes Projekt'),{projectID:'two',name:'Andere Website'}),reopened=createBackupStore(root),list=await reopened.list();assert.equal(list.filter(entry=>entry.projectID==='one').length,5);assert.equal(list.filter(entry=>entry.projectID==='two').length,1);assert.ok(!list.some(entry=>entry.file===first.file));assert.equal((await readdir(path.join(root,'.backups'))).filter(file=>!file.includes('.meta.')).length,6);
 const loaded=await reopened.load(other.file);assert.equal(JSON.parse(loaded.bytes).settings.brand,'Anderes Projekt');await assert.rejects(reopened.load('../index.html'),/Ungültige/);
 await writeFile(path.join(root,'.backups',other.file),'changed');await assert.rejects(reopened.load(other.file),/verändert|beschädigt/);
});

test('portable backup restores embedded media in a new asset store without relying on the original browser',async t=>{
 const root=await fixture(t),p=newProject('blank'),pdf='data:application/pdf;base64,'+Buffer.from('%PDF-1.7\nexample').toString('base64');p.pages[0].sections[0].elements=[makeElement('pdf',{documentSrc:pdf,documentFileName:'Info.pdf'})];const saved=await createBackupStore(root).save(Buffer.from(JSON.stringify(p)),{projectID:'portable',name:'Mit Medien'}),bytes=(await createBackupStore(root).load(saved.file)).bytes;
 const normalized=normalizeProject(JSON.parse(bytes)),assets=createAssetStore({indexedDB:null,readData:async blob=>'data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64')});await assets.ingest(normalized);assert.equal(await assets.data(normalized.pages[0].sections[0].elements[0].documentSrc),pdf);assets.destroy();
});
