import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,makeSection,normalizeProject,websiteFiles,renderPage,renderContent,projectWarnings} from '../builder/core.mjs';
import {paletteMarkup} from '../builder/palette.mjs';
import {catalog} from '../builder/core.mjs';
import {addButtonBeside} from '../builder/button-groups.mjs';
import {ensureCell} from '../builder/layout-containers.mjs';
import {bindFormAreas} from '../builder/form-area-runtime.mjs';
import {createElementToolbar} from '../builder/element-toolbar.mjs';
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('palette presents the requested text and media order with an independent PDF element',()=>{
 const dom=new JSDOM(paletteMarkup(catalog)),doc=dom.window.document;
 assert.deepEqual([...doc.querySelectorAll('[data-palette-group="text"]>.palette-items>[data-type]')].map(n=>n.dataset.type),['heading','text','html-hr','list','button','accordion','tabs','modal','download','table']);
 assert.deepEqual([...doc.querySelectorAll('[data-palette-group="media"] [data-type]')].map(n=>n.dataset.type),['image','slider','content-slider','icon','html-video','html-audio','scene','pdf','embed']);assert.equal(doc.querySelector('[data-type="scene"]').draggable,true);dom.window.close();
 const pdf=makeElement('pdf',{documentSrc:'data:application/pdf;base64,JVBERi0xLjc=',documentFileName:'Anleitung.pdf'}),p=newProject();p.pages[0].sections=[makeSection('PDF',{elements:[pdf]})];assert.deepEqual(normalizeProject(p),p);const files=websiteFiles(p,'','');assert.ok(files['Downloads/Anleitung.pdf']);assert.ok(files['index.html'].includes('Downloads/Anleitung.pdf'));assert.ok(renderPage(p,p.pages[0],true).includes('PDF ersetzen'));
});

test('plus creates a wrapping button row, reuses it and preserves independent links and styles',()=>{
 const first=makeElement('button',{label:'Kontakt',href:'https://example.org',buttonIcon:'mail',buttonNewTab:true}),section=makeSection('Buttons',{elements:[first]}),next=addButtonBeside(section,first.id);assert.equal(section.elements.length,3);const group=section.elements.find(e=>e.type==='flex-container');assert.equal(first.parentId,group.id);assert.equal(next.parentId,group.id);assert.equal(ensureCell(group,0).cellWrap,'wrap');assert.equal(next.href,'');assert.equal(next.buttonFullWidth,false);assert.equal(first.href,'https://example.org');const third=addButtonBeside(section,next.id);assert.equal(third.parentId,group.id);assert.equal(section.elements.filter(e=>e.type==='flex-container').length,1);
 const project=newProject();project.pages[0].sections=[section];assert.deepEqual(normalizeProject(project),project);assert.ok(!projectWarnings(project).some(w=>w.includes('überlappen')));const files=websiteFiles(project,'','');assert.ok(files['index.html'].includes('target="_blank"'));assert.ok(files['index.html'].includes('button-icon'));assert.ok(!files['index.html'].includes('data-button-add'));assert.ok(files['css/site.css'].includes('flex-wrap: wrap'));
});

test('adding a button inside a content column preserves other content and creates a nested row',()=>{
 const parent=makeElement('flex-container'),text=makeElement('text',{parentId:parent.id,slot:0}),button=makeElement('button',{parentId:parent.id,slot:0}),section=makeSection('Inhalte',{elements:[parent,text,button]}),next=addButtonBeside(section,button.id);assert.equal(text.parentId,parent.id);assert.equal(ensureCell(parent,0).cellDirection,'column');const group=section.elements.find(e=>e.id===button.parentId);assert.equal(group.parentId,parent.id);assert.equal(next.parentId,group.id);
});

test('selected element toolbar includes the draggable name above table actions',()=>{
 const table=makeElement('table'),p=newProject();p.pages[0].sections=[makeSection('Tabelle',{elements:[table]})];const dom=new JSDOM(renderPage(p,p.pages[0],true)),doc=dom.window.document,anchor=doc.querySelector('[data-element]');anchor.getBoundingClientRect=()=>({top:150,left:100});const binding=createElementToolbar(doc,{anchor,label:'Tabelle',onAction(){}}),toolbar=doc.querySelector('[data-element-toolbar]');assert.ok(toolbar.querySelector('[data-drag-element="'+table.id+'"]'));assert.ok(anchor.classList.contains('has-floating-actions'));assert.equal(toolbar.style.top,'98px');assert.ok(anchor.querySelector('[data-table-action="add-row"]'));binding.destroy();assert.equal(anchor.classList.contains('has-floating-actions'),false);dom.window.close();
});

test('form uploads export multipart fields and validate size, type and provider support without losing files',async()=>{
 const formElement=makeElement('form',{formFields:[{id:'file',name:'attachment',label:'Anhang',type:'file',accept:'.pdf',maxFileSize:1,multiple:true,maxFiles:2}]}),settings={...newProject().settings,formDeliveryMode:'endpoint',formEndpoint:'https://formspree.io/f/abcdefgh'},dom=new JSDOM(renderContent(formElement,settings),{url:'https://example.org'}),doc=dom.window.document,form=doc.querySelector('form'),input=doc.querySelector('[type=file]');assert.equal(form.enctype,'multipart/form-data');assert.equal(input.multiple,true);assert.equal(input.accept,'.pdf');form.reportValidity=()=>true;let files=[new dom.window.File(['x'],'image.png',{type:'image/png'})],calls=0;Object.defineProperty(input,'files',{get:()=>files});const Native=dom.window.FormData;dom.window.FormData=class extends Native{constructor(form){super(form);this.delete('attachment');files.forEach(file=>this.append('attachment',file));}};let result={errors:[{code:'NO_FILE_UPLOADS'}]};dom.window.fetch=async(url,options)=>{calls++;assert.equal(options.body.get('attachment').name,'handbuch.pdf');return {ok:!result.errors,json:async()=>result};};bindFormAreas(doc);const submit=async()=>{form.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await tick();};await submit();assert.equal(calls,0);assert.match(doc.querySelector('.form-status').textContent,/Dateityp/);files=[new dom.window.File([new Uint8Array(2*1024*1024)],'handbuch.pdf',{type:'application/pdf'})];await submit();assert.equal(calls,0);assert.match(doc.querySelector('.form-status').textContent,/zu groß/);files=[new dom.window.File(['%PDF'],'handbuch.pdf',{type:'application/pdf'})];await submit();assert.equal(calls,1);assert.match(doc.querySelector('.form-status').textContent,/Freischaltung/);assert.equal(files.length,1);result={ok:true};await submit();assert.match(doc.querySelector('.form-status').textContent,/Danke/);dom.window.close();
});
