import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {newProject,normalizeProject,normalizeSettings,fontStack,fontCSS,rootStyle,makeElement,websiteFiles} from '../builder/core.mjs';
import {frameCSS} from '../builder/box-model.mjs';
import {setResponsive,responsiveCSS} from '../builder/responsive.mjs';
import {createProjectFiles} from '../builder/project-files.mjs';
import {resolveProjectAssets} from '../builder/file-media.mjs';
import {createAssetStore} from '../builder/asset-store.mjs';

test('multiple custom fonts retain names and selections through project files and website exports',async()=>{
 const p=newProject();Object.assign(p.settings,{customFonts:[{id:'serif',name:'Brand Serif',data:'data:font/woff2;base64,d09GMg=='},{id:'sans',name:'Brand Sans',data:'data:font/woff;base64,d09GRg=='}],font:'custom-serif',headingFont:'custom-sans',buttonFont:'custom-serif'});
 const saved=normalizeProject(JSON.parse(JSON.stringify(p)));assert.deepEqual(saved.settings.customFonts,p.settings.customFonts);assert.equal(saved.settings.headingFont,'custom-sans');assert.match(fontStack('custom-serif',saved.settings),/RasterFont_serif/);assert.match(fontCSS(saved.settings),/RasterFont_sans/);assert.match(fontCSS(saved.settings),/d09GMg==/);
 const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),files=websiteFiles(saved,css,'');assert.ok(Object.keys(files).some(name=>/assets\/fonts\/.+\.woff2$/.test(name)));assert.ok(Object.keys(files).some(name=>/assets\/fonts\/.+\.woff$/.test(name)));
 const invalid=normalizeSettings({...p.settings,customFonts:[...p.settings.customFonts,{id:'bad"}',name:'Bad',data:'data:font/woff;base64,d09GRg=='},{id:'serif',name:'Duplicate',data:'data:font/woff;base64,d09GRg=='}]});assert.equal(invalid.customFonts.length,2);
});

test('text case and true small caps survive normalization and device specific overrides',async()=>{
 const p=newProject();Object.assign(p.settings,{bodyTextCase:'lowercase',buttonTextCase:'uppercase',h1TextCase:'small-caps',h2TextCase:'capitalize'});
 const e=makeElement('button',{textCase:'all-small-caps'});p.pages[0].sections[0].elements=[e];setResponsive(e,'mobile','textCase','lowercase');
 const saved=normalizeProject(p);assert.equal(saved.pages[0].sections[0].elements[0].textCase,'all-small-caps');assert.equal(saved.pages[0].sections[0].elements[0].responsive.mobile.textCase,'lowercase');assert.match(rootStyle(saved.settings),/--h1-caps:small-caps/);assert.match(rootStyle(saved.settings),/--button-transform:uppercase/);assert.match(responsiveCSS(saved),/--button-transform:lowercase!important/);
 const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');assert.ok(css.includes('font-synthesis:weight style'));assert.equal(normalizeSettings({bodyTextCase:'evil;display:none'}).bodyTextCase,'none');
});

test('page, normal button and hover borders retain independent gradients and simulate hover frames',async()=>{
 const s=normalizeSettings({frameEnabled:true,framePaint:'gradient',frameWidth:6,buttonFrameEnabled:true,buttonFramePaint:'gradient',buttonFrameGradientAngle:90,buttonHoverFrameEnabled:true,buttonHoverFramePaint:'gradient',buttonHoverFrameGradientMode:'radial',buttonHoverFrameWidth:4});
 const style=rootStyle(s);assert.match(style,/--page-frame-gradient:linear-gradient/);assert.match(style,/--button-frame-gradient:linear-gradient\(90deg/);assert.match(style,/--button-hover-frame-gradient:radial-gradient/);assert.match(frameCSS(s,'buttonHoverFrame',{variable:'button-hover-frame'}),/--button-hover-frame-top:4px solid transparent/);
 const inherited=rootStyle({...s,buttonHoverFrameEnabled:false,buttonHoverBorder:'#ff0000'});assert.match(inherited,/--button-hover-frame-top:1px solid #ff0000/);assert.match(inherited,/--button-hover-frame-gradient-content:none/);
 const css=await readFile(new URL('../builder/editor-theme.css',import.meta.url),'utf8');assert.match(css,/is-hover-preview[^{}]*\{[^}]*border-top:var\(--button-hover-frame-top/);assert.ok(css.includes('mask-composite:exclude'));
 const project=newProject();project.settings=s;const source=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),files=websiteFiles(project,source,'');assert.ok(files['css/site.css'].includes('.site-root .site-button:hover::after'));assert.ok(files['css/site.css'].includes('--button-hover-frame-gradient'));assert.ok(files['css/site.css'].includes('--page-frame-gradient'));
});

test('Save As remembers a separate target per project and regular Save updates only that file',async()=>{
 const writes=[],picked=[],handles=['a.json','b.json','copy.json'].map(name=>({name,createWritable:async()=>({write:async content=>writes.push([name,content]),close:async()=>{}})}));
 const files=createProjectFiles({window:{showSaveFilePicker:async options=>{picked.push(options);return handles.shift();}},download:()=>assert.fail('Native save must not download')});
 await files.save({id:'a',name:'website.json',serialize:async()=>'A1'});await files.save({id:'a',name:'website.json',serialize:async()=>'A2'});await files.save({id:'b',name:'website.json',serialize:async()=>'B'});await files.save({id:'a',name:'website.json',saveAs:true,serialize:async()=>'Copy'});await files.save({id:'a',name:'website.json',serialize:async()=>'Copy2'});
 assert.equal(picked.length,3);assert.deepEqual(writes,[['a.json','A1'],['a.json','A2'],['b.json','B'],['copy.json','Copy'],['copy.json','Copy2']]);
});

test('cancelled pickers and failed writes preserve the old target, and imported files can be saved back',async()=>{
 let aborted=false,serialized=false;const writes=[],good={name:'good.json',createWritable:async()=>({write:async data=>writes.push(data),close:async()=>{}})},bad={name:'bad.json',createWritable:async()=>({write:async()=>{throw Error('Disk full');},close:async()=>assert.fail('Do not commit failed writes'),abort:async()=>{aborted=true;}})};
 const win={showSaveFilePicker:async()=>{throw Object.assign(Error('Cancelled'),{name:'AbortError'});}},files=createProjectFiles({window:win,download:()=>assert.fail()});
 await assert.rejects(files.save({id:'a',name:'a.json',serialize:async()=>{serialized=true;return 'A';}}),{name:'AbortError'});assert.equal(serialized,false);
 await files.attach('a',good);win.showSaveFilePicker=async()=>bad;await assert.rejects(files.save({id:'a',name:'a.json',saveAs:true,serialize:async()=>'B'}),/Disk full/);assert.equal(aborted,true);await files.save({id:'a',name:'a.json',serialize:async()=>'A'});assert.deepEqual(writes,['A']);
});

test('granted project files save directly without prompting or reopening the picker',async()=>{
 const writes=[],queries=[],handle={name:'existing.json',queryPermission:async options=>{queries.push(options);return 'granted';},requestPermission:()=>assert.fail('Saving must not explicitly request permission'),createWritable:async()=>({write:async content=>writes.push(content),close:async()=>{}})};
 const files=createProjectFiles({window:{showSaveFilePicker:()=>assert.fail('Granted targets save directly')},download:()=>assert.fail()});await files.attach('project',handle);
 await files.save({id:'project',name:'website.json',serialize:async()=>'First'});await files.save({id:'project',name:'website.json',serialize:async()=>'Second'});
 assert.deepEqual(writes,['First','Second']);assert.deepEqual(queries,[{mode:'readwrite'},{mode:'readwrite'}]);
});

test('expired project file permissions open the save picker in the previous directory and retain the chosen target',async()=>{
 for(const state of ['prompt','denied','error']){
  const picked=[],writes=[],previous={name:'existing.json',queryPermission:async()=>{if(state==='error')throw Error('Expired');return state;},requestPermission:()=>assert.fail('Expired permissions use the picker'),createWritable:()=>assert.fail('Do not write without permission')},target={name:'chosen.json',queryPermission:async()=>'granted',requestPermission:()=>assert.fail(),createWritable:async()=>({write:async content=>writes.push(content),close:async()=>{}})};
  const files=createProjectFiles({window:{showSaveFilePicker:async options=>{picked.push(options);return target;}},download:()=>assert.fail()});await files.attach('project',previous);
  await files.save({id:'project',name:'website.json',serialize:async()=>'First'});await files.save({id:'project',name:'website.json',serialize:async()=>'Second'});
  assert.equal(picked.length,1);assert.equal(picked[0].startIn,previous);assert.equal(picked[0].suggestedName,'existing.json');assert.equal(picked[0].id,'webdoodle-project-file');assert.deepEqual(writes,['First','Second']);
 }
});

test('cancelling renewed file selection leaves the existing target intact without serializing or prompting',async()=>{
 let permission='prompt',writes=0;const handle={name:'existing.json',queryPermission:async()=>permission,requestPermission:()=>assert.fail(),createWritable:async()=>({write:async()=>{writes++;},close:async()=>{}})};
 const files=createProjectFiles({window:{showSaveFilePicker:async()=>{throw Object.assign(Error('Cancelled'),{name:'AbortError'});}},download:()=>assert.fail()});await files.attach('project',handle);
 await assert.rejects(files.save({id:'project',name:'website.json',serialize:()=>assert.fail('Cancellation must not serialize')}),{name:'AbortError'});
 permission='granted';await files.save({id:'project',name:'website.json',serialize:async()=>'Saved'});assert.equal(writes,1);
});

test('portable JSON embeds uploaded files and multiple fonts and reopens in a new media store',async()=>{
 const readData=async blob=>`data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`,store=createAssetStore({indexedDB:null,readData}),p=newProject(),png='data:image/png;base64,iVBORw0KGgo=';
 Object.assign(p.settings,{logo:png,backgroundImage:png,customFonts:[{id:'one',name:'One',data:'data:font/woff;base64,d09GRg=='},{id:'two',name:'Two',data:'data:font/woff2;base64,d09GMg=='}],font:'custom-one',buttonFont:'custom-two'});
 const entries=[['html-video','mediaSrc','video/mp4','movie'],['html-audio','mediaSrc','audio/mpeg','song'],['pdf','documentSrc','application/pdf','%PDF-1.7'],['download','downloadSrc','application/zip','archive']];p.pages[0].sections[0].elements=[];
 for(const [type,key,mime,content]of entries){const ref=await store.put(new Blob([content]),mime);p.pages[0].sections[0].elements.push(makeElement(type,{[key]:ref}));}
 const portable=JSON.stringify(await resolveProjectAssets(p,ref=>store.data(ref)));assert.ok(!portable.includes('asset:'));assert.ok(portable.includes('d09GRg=='));assert.ok(portable.includes(png));
 const importedStore=createAssetStore({indexedDB:null,readData}),imported=await importedStore.ingest(normalizeProject(JSON.parse(portable)));
 for(const [index,[,key,mime,content]]of entries.entries())assert.equal(await importedStore.data(imported.pages[0].sections[0].elements[index][key]),`data:${mime};base64,${Buffer.from(content).toString('base64')}`);
 let downloaded;const fallback=createProjectFiles({window:{},download:content=>{downloaded=content;}});assert.equal((await fallback.save({id:'a',name:'a.json',serialize:async()=>portable})).kind,'download');assert.equal(downloaded,portable);store.destroy();importedStore.destroy();
});

test('two uploaded fonts with the same extension keep distinct files and CSS references',()=>{
 const p=newProject('blank');
 Object.assign(p.settings,{font:'custom-body',headingFont:'custom-display',buttonFont:'custom-body',
  customFonts:[{id:'body',name:'Body',data:'data:font/ttf;base64,YQ=='},{id:'display',name:'Display',data:'data:font/ttf;base64,Yg=='}]});
 const files=websiteFiles(normalizeProject(p),'','');
 assert.deepEqual(Object.keys(files).filter(name=>name.endsWith('.ttf')).sort(),['assets/fonts/custom-2.ttf','assets/fonts/custom.ttf']);
 assert.deepEqual([...files['assets/fonts/custom.ttf']],[97]);
 assert.deepEqual([...files['assets/fonts/custom-2.ttf']],[98]);
 for(const name of ['custom.ttf','custom-2.ttf'])assert.ok(files['css/site.css'].includes('../assets/fonts/'+name));
});
