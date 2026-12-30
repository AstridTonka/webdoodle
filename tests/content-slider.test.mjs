import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {makeElement,makeSection,newProject,normalizeProject,websiteFiles,renderPage} from '../builder/core.mjs';
import {layoutCells} from '../builder/layout-containers.mjs';
import {addContentSlide,moveContentSlide} from '../builder/content-slider.mjs';
import {duplicateLayoutCell,removeLayoutCell,copyElementTrees} from '../builder/element-actions.mjs';
import {bindSliders} from '../builder/slider-runtime.mjs';
import {responsiveSection} from '../builder/responsive.mjs';

function fixture(){
 const project=newProject('blank'),slider=makeElement('content-slider'),flex=makeElement('flex-container',{parentId:slider.id,slot:1}),quote=makeElement('html-blockquote',{parentId:slider.id,slot:0,text:'Großartige Zusammenarbeit!',quoteSource:'Anna'}),button=makeElement('button',{parentId:flex.id,slot:0,label:'Kontakt',href:'https://example.org/'});
 const section=makeSection('Stimmen',{elements:[slider,quote,flex,button]});project.pages[0].sections=[section];return {project,slider,section,quote,flex,button};
}
test('free slides retain arbitrary nested elements, styles and device values through import and standalone export',async()=>{
 const {project,slider}=fixture();slider.containerCells[1].responsive.mobile={padding:12};slider.sliderAutoplay=true;
 assert.deepEqual(normalizeProject(project),project);
 const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),files=websiteFiles(project,css,''),dom=new JSDOM(files['index.html'],{runScripts:'outside-only',pretendToBeVisual:true}),doc=dom.window.document;
 assert.ok(doc.querySelector('[data-content-slider]'));assert.equal(doc.querySelectorAll('.content-slide').length,2);assert.match(doc.querySelector('.content-slide').textContent,/Großartige Zusammenarbeit/);assert.equal(doc.querySelectorAll('.content-slide')[1].querySelector('a').textContent,'Kontakt');assert.ok(files['css/site.css'].includes('content-slider'));assert.match(files['css/site.css'],/padding: 12px/);
 dom.window.eval(files['js/site.js']);doc.querySelector('[data-next]').click();assert.equal(doc.querySelectorAll('.content-slide')[1].hidden,false);assert.equal(doc.querySelector('.content-slide').inert,true);assert.ok(doc.querySelector('[data-slider-playback]'));dom.window.close();
});
test('adding, moving, duplicating and removing slides preserve their complete content trees',()=>{
 const {project,slider,section,quote,flex,button}=fixture();
 moveContentSlide(slider,section.elements,1,-1);assert.equal(flex.slot,0);assert.equal(quote.slot,1);assert.equal(button.parentId,flex.id);
 const copied=duplicateLayoutCell(section,slider,0);assert.equal(copied,1);const copy=section.elements.find(e=>e.parentId===slider.id&&e.slot===1);assert.notEqual(copy.id,flex.id);assert.ok(section.elements.some(e=>e.parentId===copy.id&&e.label==='Kontakt'));
 assert.equal(removeLayoutCell(section,slider,1),true);assert.equal(section.elements.some(e=>e.id===copy.id||e.parentId===copy.id),false);assert.equal(quote.slot,1);
 addContentSlide(slider,section.elements);assert.equal(layoutCells(slider).length,3);assert.deepEqual(normalizeProject(project),project);
 const tree=copyElementTrees(section,[slider.id]);assert.equal(tree.copies.length,section.elements.length);assert.ok(tree.copies.every(e=>!e.parentId||tree.copies.some(p=>p.id===e.parentId)));
 removeLayoutCell(section,slider,2);removeLayoutCell(section,slider,1);assert.equal(removeLayoutCell(section,slider,0),false);assert.equal(layoutCells(slider).length,1);
});
test('nested sliders own their controls and leave interactive child keyboard events intact',()=>{
 const {project,slider,section}=fixture(),inner=makeElement('slider',{parentId:slider.id,slot:0,slides:['https://example.org/a.jpg','https://example.org/b.jpg']});section.elements.push(inner);
 const dom=new JSDOM(renderPage(project,project.pages[0])),doc=dom.window.document,controller=bindSliders(doc),outer=controller.controllers[0],nested=controller.controllers[1];
 assert.equal(controller.controllers.length,2);nested.slider.querySelector('[data-next]').click();assert.equal(nested.index,1);assert.equal(outer.index,0);
 outer.slider.querySelector(':scope > [data-next]').click();assert.equal(outer.index,1);assert.equal(nested.index,1);
 const input=doc.createElement('input');outer.slider.append(input);input.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Home',bubbles:true}));assert.equal(outer.index,1);
 controller.destroy();dom.window.close();
});
test('all slides keep their contents on mobile and editor cells accept existing elements',()=>{
 const {project,section,slider}=fixture();for(const device of ['desktop','tablet','mobile']){const view=responsiveSection(section,device);assert.equal(layoutCells(view.elements.find(e=>e.id===slider.id)).length,2);}
 const dom=new JSDOM(renderPage(project,project.pages[0],{editing:true}));assert.equal(dom.window.document.querySelectorAll('.content-slide-cell[data-container-cell]').length,2);assert.equal(dom.window.document.querySelectorAll('.content-slide-cell .editable-element').length,3);dom.window.close();
});

test('slides fill the slider height set with the grip or Stil → Größe',async()=>{
 const {readFileSync}=await import('node:fs'),css=readFileSync(new URL('../builder/site.css',import.meta.url),'utf8').replace(/\s+/g,'');
 assert.match(css,/\.content-slider>\.slider-viewport\{[^}]*flex:1 ?1 ?auto/);
 assert.match(css,/\.content-slider>\.slider-viewport>\.content-slide\{[^}]*display:flex;flex-direction:column/);
 assert.match(css,/\.content-slider\.content-slide-cell\{[^}]*flex:1 ?1 ?auto/);
});
