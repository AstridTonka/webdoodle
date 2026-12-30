import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {makeElement,makeSection,newProject,normalizeProject,renderPage,websiteFiles,catalog} from '../builder/core.mjs';
import {bindPanels,panelItemName} from '../builder/content-panels.mjs';
import {paletteMarkup} from '../builder/palette.mjs';
import {addContentSlide} from '../builder/content-slider.mjs';

test('accordion, tabs and modal are free sliders with their own entries and appear under texts',()=>{
 const acc=makeElement('accordion'),tabs=makeElement('tabs'),modal=makeElement('modal');
 assert.deepEqual([acc,tabs,modal].map(e=>[e.type,e.panelMode]),[['content-slider','accordion'],['content-slider','tabs'],['content-slider','modal']]);
 assert.equal(tabs.containerCells.length,3);assert.equal(modal.containerCells.length,1);assert.equal(modal.modalLabel,'Mehr erfahren');assert.equal(makeElement('content-slider').panelMode,'slider');
 assert.equal(panelItemName(tabs,3),'Tab 4');const cell=addContentSlide(acc,[]);assert.equal(cell.name,'Eintrag 4');
 const palette=new JSDOM(paletteMarkup(catalog)).window.document,text=[...palette.querySelectorAll('[data-palette-group="text"] [data-type]')].map(b=>b.dataset.type);
 for(const type of ['accordion','tabs','modal'])assert.ok(text.includes(type),type);
 const p=newProject();p.pages[0].sections=[makeSection('P',{elements:[acc,tabs,modal]})];assert.deepEqual(normalizeProject(p),p);
 const broken=structuredClone(p);broken.pages[0].sections[0].elements[0].panelMode='zauber';assert.equal(normalizeProject(broken).pages[0].sections[0].elements[0].panelMode,'slider');
});

test('the website renders semantic tabs, details and a dialog, and the runtime switches, opens and closes them',()=>{
 const acc=makeElement('accordion',{accordionSingle:true}),tabs=makeElement('tabs',{row:12}),modal=makeElement('modal',{row:24,modalLabel:'Details ansehen'}),inner=makeElement('text',{parentId:modal.id,slot:0});
 const p=newProject();p.pages[0].sections=[makeSection('P',{elements:[acc,tabs,modal,inner]})];
 const html=renderPage(p,p.pages[0]),dom=new JSDOM(html),doc=dom.window.document;
 assert.equal(doc.querySelectorAll('.site-accordion > details.accordion-item').length,3);assert.equal(doc.querySelectorAll('.accordion-item[open]').length,1);assert.ok(doc.querySelector('[data-accordion-single]'));
 assert.equal(doc.querySelectorAll('[role="tab"]').length,3);assert.equal(doc.querySelectorAll('.tabs-panel:not([hidden])').length,1);assert.equal(doc.querySelector('[role="tab"]').getAttribute('aria-controls'),doc.querySelector('[role="tabpanel"]').id);
 const dialog=doc.querySelector('dialog.site-modal');assert.ok(dialog);assert.equal(doc.querySelector('[data-modal-open]').textContent,'Details ansehen');assert.ok(dialog.querySelector(`[data-element="${inner.id}"]`)||dialog.textContent.length>0);
 dialog.showModal=function(){this.setAttribute('open','');};dialog.close=function(){this.removeAttribute('open');this.dispatchEvent(new dom.window.Event('close'));};
 bindPanels(doc);doc.querySelectorAll('[data-tab-to]')[2].click();assert.deepEqual([...doc.querySelectorAll('.tabs-panel')].map(panel=>panel.hidden),[true,true,false]);
 doc.querySelectorAll('[data-tab-to]')[2].dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));assert.equal(doc.querySelectorAll('[data-tab-to]')[0].getAttribute('aria-selected'),'true','arrow keys wrap around');
 doc.querySelector('[data-modal-open]').click();assert.ok(dialog.hasAttribute('open'));doc.querySelector('[data-modal-close]').click();assert.ok(!dialog.hasAttribute('open'));
 const items=[...doc.querySelectorAll('.accordion-item')];items[1].open=true;items[1].dispatchEvent(new dom.window.Event('toggle'));assert.equal(items[0].open,false,'only one entry open');dom.window.close();
 const files=websiteFiles(p,readFileSync(new URL('../builder/site.css',import.meta.url),'utf8'),'');assert.match(files['js/site.js'],/data-tabs/);assert.match(files['css/site.css'],/\.site-accordion/);
});

test('in the editor the modal window shows below its button and every accordion entry is open for editing',()=>{
 const acc=makeElement('accordion'),modal=makeElement('modal',{row:12}),p=newProject();p.pages[0].sections=[makeSection('P',{elements:[acc,modal]})];
 const doc=new JSDOM(renderPage(p,p.pages[0],true)).window.document;
 assert.equal(doc.querySelectorAll('.accordion-item[open]').length,3);assert.equal(doc.querySelector('dialog'),null);assert.ok(doc.querySelector('.site-modal-preview [data-container-cell="0"]'));
});

test('accordion and tab headers and content get their own colors, gap and corners',()=>{
 const acc=makeElement('accordion',{panelHeaderBackground:'#F28C28',panelHeaderColor:'#ffffff',panelActiveBackground:'#d9731a',panelContentBackground:'#fff7ee',panelContentColor:'#333333',panelGap:8,panelRadius:12}),tabs=makeElement('tabs',{row:12,panelHeaderBackground:'#eeeeee',panelActiveColor:'#f28c28',panelContentBackground:'#fafafa'});
 const inner=makeElement('text',{parentId:acc.id,slot:0}),p=newProject();p.pages[0].sections=[makeSection('P',{elements:[acc,tabs,inner]})];
 assert.equal(acc.panelHeaderBackground,'#f28c28');assert.deepEqual(normalizeProject(p),p);
 const doc=new JSDOM(renderPage(p,p.pages[0])).window.document,root=doc.querySelector('.site-accordion'),panel=doc.querySelector('.accordion-panel');
 assert.match(root.getAttribute('style'),/--panel-head-bg:#f28c28;--panel-head-color:#ffffff;--panel-active-bg:#d9731a;/);assert.match(root.getAttribute('style'),/--panel-gap:8px;--panel-radius:12px;--panel-pad-x:18px;/);assert.ok(root.classList.contains('has-gap'));
 assert.match(panel.getAttribute('style'),/background:#fff7ee;color:#333333;--ink:#333333;/,'the content color reaches the text inside');
 assert.match(doc.querySelector('.site-tabs').getAttribute('style'),/--panel-active-color:#f28c28;--panel-marker:#f28c28;/);assert.match(doc.querySelector('.tabs-panel').getAttribute('style'),/background:#fafafa/);
 const broken=structuredClone(p);Object.assign(broken.pages[0].sections[0].elements[0],{panelHeaderBackground:'red;background:url(x)',panelGap:999});const clean=normalizeProject(broken).pages[0].sections[0].elements[0];assert.equal(clean.panelHeaderBackground,'');assert.equal(clean.panelGap,48);
 const css=readFileSync(new URL('../builder/site.css',import.meta.url),'utf8');assert.match(css,/var\(--panel-head-bg/);assert.match(css,/var\(--panel-active-bg/);
});

test('tabs get their own corners: rounded on top or all round as buttons, up to a pill',()=>{
 const top=makeElement('tabs',{panelTabRadius:12}),pill=makeElement('tabs',{row:12,panelTabRadius:999}),round=makeElement('tabs',{row:24,panelTabRadius:8,panelTabCorners:'all',panelRadius:16});
 assert.equal(pill.panelTabRadius,999);assert.equal(makeElement('tabs',{panelTabRadius:500}).panelTabRadius,40);assert.equal(makeElement('tabs',{panelTabCorners:'diagonal'}).panelTabCorners,'top');
 const p=newProject();p.pages[0].sections=[makeSection('T',{elements:[top,pill,round]})];assert.deepEqual(normalizeProject(p),p);
 const styles=[...new JSDOM(renderPage(p,p.pages[0])).window.document.querySelectorAll('.site-tabs')].map(node=>node.getAttribute('style'));
 assert.match(styles[0],/--panel-tab-radius:12px 12px 0 0;/);assert.doesNotMatch(styles[0],/--panel-list-line/);
 assert.match(styles[1],/--panel-tab-radius:999px;--panel-tab-indicator:transparent;--panel-list-line:none;/,'a pill is all round and drops the underline');
 assert.match(styles[2],/--panel-radius:16px;/);assert.match(styles[2],/--panel-tab-radius:8px;/);
 const q=newProject();q.pages[0].sections=[makeSection('A',{elements:[makeElement('accordion',{panelTabRadius:12})]})];const accordionHTML=renderPage(q,q.pages[0]);assert.match(accordionHTML,/site-accordion/);assert.doesNotMatch(accordionHTML,/panel-tab-radius/,'only tabs use tab corners');
});

test('accordion and tabs round their entries and tabs only, never the container box',async()=>{
 const {quickControls}=await import('../builder/inspector-quick.mjs');
 const acc=makeElement('accordion'),tabs=makeElement('tabs',{row:12}),slider=makeElement('content-slider',{row:24});
 Object.assign(acc,{radius:48,radiusMode:'individual',radiusTopLeft:30,responsive:{mobile:{radius:20}}});tabs.radius=30;slider.radius=24;
 const p=newProject();p.pages[0].sections=[makeSection('R',{elements:[acc,tabs,slider]})];const clean=normalizeProject(p).pages[0].sections[0].elements;
 assert.deepEqual(clean.map(e=>e.radius),[0,0,24],'the free slider keeps its rounding');assert.equal(clean[0].radiusMode,'all');assert.equal(clean[0].radiusTopLeft,0);assert.equal(clean[0].responsive.mobile?.radius,undefined);
 const chips=html=>[...new JSDOM(html).window.document.querySelectorAll('[data-quick]')].map(b=>JSON.parse(b.dataset.quick));
 const settings=newProject().settings;assert.ok(!chips(quickControls(clean[0],{settings})).some(v=>Object.hasOwn(v,'radius')));assert.ok(chips(quickControls(clean[0],{settings})).some(v=>Object.hasOwn(v,'panelRadius')),'entries keep their corners');
 assert.ok(chips(quickControls(clean[2],{settings})).some(v=>Object.hasOwn(v,'radius')));
});

test('the plus of closed accordion entries uses the header color, the open entry keeps the active color',()=>{
 const accordion=makeElement('accordion',{panelHeaderColor:'#22232b',panelActiveBackground:'#7764df',panelActiveColor:'#ffffff'});
 const p=newProject();p.pages[0].sections=[makeSection('FAQ',{elements:[accordion]})];
 const html=renderPage(normalizeProject(p),normalizeProject(p).pages[0]);
 assert.match(html,/--panel-marker:#ffffff;--panel-marker-closed:#22232b;/,'a white active color no longer makes the closed markers invisible');
 const css=readFileSync(new URL('../builder/site.css',import.meta.url),'utf8');
 assert.match(css,/\.accordion-marker::before,\s*\.site-root \.accordion-marker::after\{[^}]*background:var\(--panel-marker-closed, ?var\(--primary\)\)/);
 assert.match(css,/\.accordion-item\[open\]>\.accordion-summary \.accordion-marker::before[^{]*\{background:var\(--panel-marker, ?var\(--primary\)\)\}/);
});
