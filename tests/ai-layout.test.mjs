import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {createAIClient} from '../builder/ai-client.mjs';
import {buildLayout,parseLayout,insertLayout,layoutContext,layoutSchema} from '../builder/ai-layout.mjs';
import {newProject,normalizeProject,websiteFiles,renderPage,clone} from '../builder/core.mjs';
import {layoutFixture} from './fixtures/ai-layout.mjs';
import {containerStyle,gridRowTemplate} from '../builder/layout-containers.mjs';

test('AI layout requests use strict structured output and send only selected project context',async()=>{
 const project=newProject();project.settings.brand='Teststudio';project.settings.fontData='private-font';let request;
 const client=createAIClient({fetcher:async(url,options)=>{request={url,options,body:JSON.parse(options.body)};return {ok:true,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(layoutFixture())}]}]})};}});
 client.setKey('sk-test-only-not-a-real-credential');
 const value=await client.layout({prompt:'Eine Fotostudio-Seite',context:layoutContext(project,project.pages[0].id)});
 assert.deepEqual(value,layoutFixture());assert.equal(request.url,'https://api.openai.com/v1/responses');assert.equal(request.body.store,false);assert.equal(request.body.text.format.strict,true);assert.deepEqual(request.body.text.format.schema,layoutSchema);assert.equal(JSON.parse(request.body.input).project.brand,'Teststudio');assert.ok(!request.body.input.includes('private-font'));assert.ok(!request.body.input.includes('sk-test'));assert.ok(!request.body.input.includes('elements'));
});

test('AI page and section generation reject incomplete, refused and malformed output',async()=>{
 let data;const client=createAIClient({fetcher:async()=>({ok:true,json:async()=>data})});client.setKey('sk-test-only-not-a-real-credential');
 data={status:'incomplete'};await assert.rejects(client.layout({prompt:'Seite'}),/nicht vollständig/);
 data={output:[{type:'message',content:[{type:'refusal',refusal:'No'}]}]};await assert.rejects(client.layout({prompt:'Seite'}),/kein Layout/);
 data={output:[{type:'message',content:[{type:'output_text',text:'{'}]}]};await assert.rejects(client.layout({prompt:'Seite'}),/nicht gelesen/);
 data={output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(layoutFixture())}]}]};await assert.rejects(client.layout({prompt:'Abschnitt',scope:'section'}),/ungültige/);
 assert.throws(()=>parseLayout({...layoutFixture(),sections:[]}),/ungültige/);
 const hostile=layoutFixture();hostile.sections[0].elements[0].cells[0].elements[0]={type:'embed',htmlContent:'<script>alert(1)</script>'};assert.throws(()=>parseLayout(hostile),/ungültige/);
 const extra=layoutFixture();extra.sections[0].elements[0].customCSS='body{display:none}';assert.throws(()=>parseLayout(extra),/ungültige/);
 const deep=layoutFixture();let current=deep.sections[0].elements;for(let i=0;i<10;i++){const children=[];current.push({type:'flex-container',gap:16,cells:[{name:'Tief',weight:1,elements:children}]});current=children;}current.push({type:'image',alt:'Bild'});assert.throws(()=>parseLayout(deep),/ungültige/);
});

test('generated layouts contain editable nested blocks, responsive columns and safe export without AI code',async()=>{
 const project=newProject(),source=layoutFixture();source.sections[0].elements[0].cells[0].elements[1].text='<script>example</script>';
 const draft=buildLayout(source,project.settings);assert.equal(draft.sections.length,3);
 const elements=draft.sections[0].elements,flex=elements[0],image=elements.find(e=>e.type==='image');
 assert.deepEqual(flex.containerWeights,[3,2]);assert.equal(image.parentId,flex.id);assert.equal(image.slot,1);assert.equal(image.src,'');assert.equal(image.mediaFrame,'4/3');assert.equal(flex.responsive.mobile.containerDirection,'column');assert.equal(elements.find(e=>e.type==='heading').headingLevel,'h1');
 const inserted=insertLayout(project,project.pages[0].id,draft,{name:'Mein Fotostudio'});
 const grid=draft.sections[1].elements.find(e=>e.type==='grid-container');assert.equal(grid.containerAutoRows,true);assert.equal(gridRowTemplate(grid),'minmax(32px,auto)');assert.match(containerStyle(grid),/--container-row-template:minmax\(32px,auto\)/);
 assert.equal(inserted.page.slug,'mein-fotostudio');assert.deepEqual(normalizeProject(project),project);
 const editor=new JSDOM(renderPage(project,inserted.page,true));assert.equal(editor.window.document.querySelectorAll('[data-element]').length,draft.sections.reduce((count,section)=>count+section.elements.length,0));editor.window.close();
 const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),files=websiteFiles(project,css,'');
 assert.ok(files['mein-fotostudio.html'].includes('&lt;script&gt;example&lt;/script&gt;'));assert.ok(!files['mein-fotostudio.html'].includes('api.openai.com'));assert.ok(!files['mein-fotostudio.html'].includes('data-container-cell'));assert.match(files['css/site.css'],/@media/);
});

test('inserting layouts keeps existing pages, remaps anchors and IDs, preserves replaced section links and checks limits before mutation',()=>{
 const project=newProject(),current=project.pages[0],before=clone(current),draft=buildLayout(layoutFixture(),project.settings);
 const added=insertLayout(project,current.id,draft);assert.deepEqual(current,before);const duplicate=insertLayout(project,current.id,draft);assert.equal(duplicate.page.slug,'fotostudio-2');
 const ids=project.pages.flatMap(page=>[page.id,...page.sections.flatMap(section=>[section.id,...section.elements.map(e=>e.id)])]);assert.equal(new Set(ids).size,ids.length);
 insertLayout(project,added.page.id,draft,{placement:'append'});assert.equal(added.page.sections.length,6);assert.equal(added.page.sections[5].anchor,'kontakt-2');assert.equal(added.page.sections[3].elements.find(e=>e.type==='button').href,'#kontakt-2');
 const sectionDraft=buildLayout({...layoutFixture(),sections:[layoutFixture().sections[2]]},project.settings,{scope:'section'}),target=added.page.sections[0];
 insertLayout(project,added.page.id,sectionDraft,{placement:'replace-section',sectionID:target.id});assert.equal(added.page.sections[0].anchor,'start');assert.equal(added.page.sections[0].id,target.id);
 const signature=JSON.stringify(project);assert.throws(()=>insertLayout(project,added.page.id,draft,{placement:'replace-section',sectionID:'missing'}),/verändert/);assert.equal(JSON.stringify(project),signature);
 assert.throws(()=>insertLayout(project,added.page.id,draft,{name:' '}),/Namen/);assert.equal(JSON.stringify(project),signature);
 const hostile=layoutFixture();hostile.sections[0].elements[0].cells[0].elements[2].href='javascript:alert(1)';assert.equal(buildLayout(hostile,project.settings).sections[0].elements.find(e=>e.type==='button').href,'');
 const oldID=current.id,oldSlug=current.slug;insertLayout(project,current.id,draft,{placement:'replace-page'});assert.equal(current.id,oldID);assert.equal(current.slug,oldSlug);assert.equal(current.sections.length,3);
 assert.deepEqual(normalizeProject(project),project);
});
