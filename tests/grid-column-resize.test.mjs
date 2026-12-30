import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {makeElement,makeSection,newProject,normalizeProject,renderPage,websiteFiles} from '../builder/core.mjs';
import {ensureCell,normalizeCell} from '../builder/layout-containers.mjs';
import {bindGridAreas} from '../builder/grid-area-editor.mjs';
import {applyGridPlan} from '../builder/layout-editing.mjs';
import {responsiveSection} from '../builder/responsive.mjs';

function screenshot(t,vacant=false){
 let project=newProject(),commits=0;
 const grid=makeElement('grid-container',{containerColumns:vacant?4:3,containerRows:4,containerWeights:vacant?[2,1,1.5,1]:[2,1,1.5],containerFreeGrid:true});
 for(const [slot,[cellColumn,cellRow,cellWidth,cellHeight]] of [[1,1,1,3],[1,4,1,1],[2,1,1,1],[2,2,1,3],[3,1,1,1],[3,2,1,3]].entries())Object.assign(ensureCell(grid,slot),{cellColumn,cellRow,cellWidth,cellHeight});
 project.pages[0].sections=[makeSection('Versetzte Spalten',{elements:[grid,makeElement('text',{parentId:grid.id,slot:3,text:'Inhalt bleibt hier'})]})];
 const dom=new JSDOM('',{pretendToBeVisual:true}),doc=dom.window.document;t.after(()=>dom.window.close());
 const section=()=>project.pages[0].sections[0],view=()=>responsiveSection(section(),'tablet').elements[0];
 function mount(){
  doc.body.innerHTML=renderPage(project,project.pages[0],true,'','tablet');
  const layout=doc.querySelector('[data-container-layout]');
  layout.style.gridTemplateColumns=vacant?'200px 100px 150px 100px':'200px 100px 150px';layout.style.gridTemplateRows='80px 80px 80px 80px';
  layout.getBoundingClientRect=()=>({left:0,top:0,width:vacant?598:482,height:368});return layout;
 }
 bindGridAreas(doc,{view,begin:()=>structuredClone(project),select(){},update:(id,plan)=>applyGridPlan(section(),id,'tablet',plan),finish:()=>commits++,cancel:before=>{project=before;mount();}});
 const pointer=(node,type,x,y=50)=>{const event=new dom.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperty(event,'pointerId',{value:7});node.dispatchEvent(event);};
 return {doc,dom,mount,pointer,project:()=>project,view,commits:()=>commits};
}

test('resizing a lower grid cell leaves the upper cell and shared tracks unchanged',t=>{
 const s=screenshot(t),layout=s.mount(),before=structuredClone(s.project()),handle=layout.querySelector('[data-grid-resize="e"][data-slot="3"]');
 const upper=layout.querySelector('[data-container-cell="2"]'),upperStyle=upper.getAttribute('style');
 s.pointer(handle,'pointerdown',314);s.pointer(s.doc,'pointermove',294);
 assert.equal(layout.querySelector('[data-container-cell="3"]').style.width,'80%');
 assert.equal(upper.getAttribute('style'),upperStyle);assert.equal(layout.style.gridTemplateColumns,'200px 100px 150px');
 assert.deepEqual(s.project(),before);assert.equal(s.doc.querySelector('.editor-drag-feedback.is-limited'),null);
 s.pointer(s.doc,'pointerup',294);assert.equal(s.commits(),1);
 const saved=s.project().pages[0].sections[0].elements[0],original=before.pages[0].sections[0].elements[0];
 assert.equal(saved.containerCells[3].responsive.tablet.cellGridWidth,80);
 for(const cell of saved.containerCells.filter(cell=>![3,5].includes(cell.slot)))assert.deepEqual(cell,original.containerCells.find(other=>other.slot===cell.slot));
 assert.deepEqual(saved.containerWeights,original.containerWeights);assert.equal(saved.responsive.tablet.containerWeights,undefined);
 assert.deepEqual(s.project().pages[0].sections[0].elements[1],before.pages[0].sections[0].elements[1]);
 assert.deepEqual(normalizeProject(s.project()),s.project());
 const files=websiteFiles(s.project(),'','');assert.match(files['css/site.css'],/width:\s*80%\s*!important/);
 const reloaded=s.mount();assert.equal(reloaded.querySelector('[data-container-cell="3"]').style.width,'80%');assert.equal(reloaded.querySelector('[data-container-cell="2"]').style.width,'');
});

test('a lower cell grows into vacant space without widening the cell above it',t=>{
 const s=screenshot(t,true),layout=s.mount(),before=structuredClone(s.project()),upper=layout.querySelector('[data-container-cell="4"]'),upperStyle=upper.getAttribute('style');
 s.pointer(layout.querySelector('[data-grid-resize="e"][data-slot="5"]'),'pointerdown',480);s.pointer(s.doc,'pointermove',510);
 assert.equal(layout.querySelector('[data-container-cell="5"]').style.width,'120%');assert.equal(upper.getAttribute('style'),upperStyle);
 assert.equal(layout.style.gridTemplateColumns,'200px 100px 150px 100px');s.pointer(s.doc,'pointerup',510);
 assert.equal(s.view().containerCells[5].cellGridWidth,120);assert.deepEqual(s.project().pages[0].sections[0].elements[0].containerCells[4],before.pages[0].sections[0].elements[0].containerCells[4]);
});

test('an upper spanning cell remains fixed when the single-track cell below grows',t=>{
 const s=screenshot(t,true);s.project().pages[0].sections[0].elements[0].containerCells[4].cellWidth=2;
 const layout=s.mount(),upper=layout.querySelector('[data-container-cell="4"]'),upperStyle=upper.getAttribute('style');
 s.pointer(layout.querySelector('[data-grid-resize="e"][data-slot="5"]'),'pointerdown',480);s.pointer(s.doc,'pointermove',510);
 assert.equal(layout.querySelector('[data-container-cell="5"]').style.width,'120%');assert.equal(upper.getAttribute('style'),upperStyle);
 s.pointer(s.doc,'pointerup',510);assert.equal(s.view().containerCells[4].cellWidth,2);assert.equal(s.view().containerCells[4].cellGridWidth,100);
});

test('independent widths cancel safely and stop at neighbours and the minimum width',t=>{
 const s=screenshot(t),before=structuredClone(s.project());
 for(const cancel of ['Escape','pointercancel','lostpointercapture']){
  const layout=s.mount();s.pointer(layout.querySelector('[data-grid-resize="e"][data-slot="3"]'),'pointerdown',314);s.pointer(s.doc,'pointermove',294);
  if(cancel==='Escape')s.doc.body.dispatchEvent(new s.dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));else s.pointer(s.doc,cancel,294);
  assert.deepEqual(s.project(),before);assert.equal(s.doc.body.classList.contains('is-grid-dragging'),false);assert.equal(s.doc.querySelector('.editor-drag-feedback'),null);
 }
 let layout=s.mount();s.pointer(layout.querySelector('[data-grid-resize="e"][data-slot="3"]'),'pointerdown',314);s.pointer(s.doc,'pointermove',10000);
 assert.equal(layout.querySelector('[data-container-cell="3"]').style.width,'226%');assert.ok(s.doc.querySelector('.editor-drag-feedback.is-limited'));s.pointer(s.doc,'pointerup',10000);
 layout=s.mount();s.pointer(layout.querySelector('[data-grid-resize="e"][data-slot="3"]'),'pointerdown',314);s.pointer(s.doc,'pointermove',-10000);
 assert.ok(s.doc.querySelector('.editor-drag-feedback.is-limited'));s.pointer(s.doc,'pointerup',-10000);assert.equal(s.view().containerCells[3].cellGridWidth,24);
 layout=s.mount();layout.querySelector('[data-grid-resize="e"][data-slot="3"]').dispatchEvent(new s.dom.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
 assert.equal(s.view().containerCells[3].cellGridWidth,25);assert.deepEqual(s.view().containerWeights,[2,1,1.5]);
});

test('independent grid widths normalize safely and reset for automatically stacked mobile cells',t=>{
 const s=screenshot(t),grid=s.project().pages[0].sections[0].elements[0];grid.containerCells[3].cellGridWidth=75.125;
 assert.deepEqual(normalizeProject(s.project()),s.project());
 assert.equal(normalizeCell({cellGridWidth:'url(evil)'}).cellGridWidth,100);assert.equal(normalizeCell({cellGridWidth:Infinity}).cellGridWidth,100);
 assert.equal(normalizeCell({cellGridWidth:-40}).cellGridWidth,5);assert.equal(normalizeCell({cellGridWidth:99999}).cellGridWidth,1200);
 const section=s.project().pages[0].sections[0];assert.equal(responsiveSection(section,'mobile').elements[0].containerCells[3].cellGridWidth,100);
 grid.containerCells[3].responsive.mobile={cellGridWidth:90};assert.equal(responsiveSection(section,'mobile').elements[0].containerCells[3].cellGridWidth,90);
 const files=websiteFiles(s.project(),'','');assert.match(files['css/site.css'],/width:\s*90%\s*!important/);assert.ok(!files['index.html'].includes('grid-area-resize-icon'));
});

