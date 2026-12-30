import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {makeElement,makeSection,newProject,normalizeProject,renderPage,websiteFiles} from '../builder/core.mjs';
import {ensureCell,gridArea,layoutCells} from '../builder/layout-containers.mjs';
import {gridColumnGeometry,placeVisibleGridArea} from '../builder/grid-area-placement.mjs';
import {bindGridAreas} from '../builder/grid-area-editor.mjs';
import {applyGridPlan} from '../builder/layout-editing.mjs';
import {responsiveSection} from '../builder/responsive.mjs';

const columns=[400,300,400],gap=20,geometry=gridColumnGeometry(columns,gap);
function screenshot(){
 const grid=makeElement('grid-container',{containerColumns:3,containerRows:5,containerWeights:[4,3,4],containerGap:gap,containerMinRow:100,containerFreeGrid:true});
 for(const [slot,[cellColumn,cellRow,cellWidth,cellHeight,cellGridWidth,cellGridOffset]] of [[1,1,1,1,140,0],[2,3,1,2,90,50],[1,2,1,4,100,0],[3,1,1,3,100,0]].entries())Object.assign(ensureCell(grid,slot),{cellColumn,cellRow,cellWidth,cellHeight,cellGridWidth,cellGridOffset});
 return grid;
}
const areaOf=(plan,slot)=>plan.cells.find(cell=>cell.slot===slot);
const boxOf=(plan,slot)=>{const cell=areaOf(plan,slot);return geometry.box(cell,cell);};

test('the screenshot cell snaps into the visible gap below the wide top cell without carrying its old offset',()=>{
 const grid=screenshot(),before=structuredClone(grid),plan=placeVisibleGridArea(grid,1,{left:427,cellRow:2},columns,gap);
 assert.equal(plan.placement,true);assert.equal(areaOf(plan,1).cellRow,2);assert.equal(areaOf(plan,1).cellColumn,2);
 assert.equal(areaOf(plan,1).cellGridOffset,0);assert.equal(areaOf(plan,1).cellGridWidth,90);assert.equal(boxOf(plan,1).left,420);assert.equal(boxOf(plan,1).width,270);
 assert.equal(plan.rows,5);assert.deepEqual(grid,before);
 for(const slot of [0,2,3])assert.deepEqual(boxOf(plan,slot),geometry.box(gridArea(grid.containerCells[slot],grid),grid.containerCells[slot]));
});

test('visually free space inside a logically occupied track accepts a cell and preserves gaps',()=>{
 const grid=screenshot();grid.containerCells[2].cellGridWidth=60;
 const plan=placeVisibleGridArea(grid,1,{left:267,cellRow:2},columns,gap),box=boxOf(plan,1);
 assert.equal(box.left,260);assert.equal(box.width,270);assert.equal(areaOf(plan,1).cellColumn,1);assert.equal(areaOf(plan,1).cellGridOffset,65);
 assert.equal(box.left-boxOf(plan,2).left-boxOf(plan,2).width,gap);
});

test('moving across unequal tracks preserves visible size and snaps either edge to neighbouring cells',()=>{
 const grid=screenshot();grid.containerCells[2].cellGridWidth=60;
 const leftAligned=placeVisibleGridArea(grid,1,{left:558,cellRow:4},columns,gap);
 assert.ok(Math.abs(boxOf(leftAligned,1).left-560)<.01,'align to the right edge of the top cell');
 assert.equal(boxOf(leftAligned,1).width,270);
 const edgeAligned=placeVisibleGridArea(grid,1,{left:863,cellRow:4},columns,gap);
 assert.equal(boxOf(edgeAligned,1).left,870);assert.equal(boxOf(edgeAligned,1).width,270);
});

test('a visible collision is blocked even when the logical track looks empty',()=>{
 const grid=screenshot();grid.containerCells[0].cellGridWidth=180;
 assert.equal(placeVisibleGridArea(grid,1,{left:430,cellRow:1},columns,gap),null);
 assert.equal(placeVisibleGridArea(grid,1,{left:430,cellRow:25},columns,gap),null);
 assert.equal(placeVisibleGridArea({...grid,containerOverlap:true},1,{left:430,cellRow:1},columns,gap).placement,true);
});

test('a narrow cell can use a free gap in a wider track without changing its visible width',()=>{
 const grid=screenshot();grid.containerCells[1].cellGridWidth=5;grid.containerCells[2].cellGridWidth=60;
 const plan=placeVisibleGridArea(grid,1,{left:266,cellRow:2},columns,gap);
 assert.ok(plan);assert.ok(Math.abs(boxOf(plan,1).left-260)<.01);assert.equal(boxOf(plan,1).width,15);
 assert.ok(areaOf(plan,1).cellGridWidth>=5);assert.ok(Math.abs(areaOf(plan,1).cellGridOffset)<=1200);
});

function canvas(t){
 let project=newProject(),commits=0;const grid=screenshot();project.pages[0].sections=[makeSection('Lücken',{elements:[grid,makeElement('text',{parentId:grid.id,slot:1,text:'Bleibt in Spalte 2'})]})];
 const dom=new JSDOM('',{pretendToBeVisual:true}),doc=dom.window.document;t.after(()=>dom.window.close());
 const section=()=>project.pages[0].sections[0],view=()=>responsiveSection(section(),'tablet').elements[0];
 const mount=()=>{doc.body.innerHTML=renderPage(project,project.pages[0],true,'','tablet');const layout=doc.querySelector('[data-container-layout]');layout.style.gridTemplateColumns='400px 300px 400px';layout.style.gridTemplateRows=Array(5).fill('100px').join(' ');layout.getBoundingClientRect=()=>({left:0,top:0,width:1140,height:580});return layout;};
 bindGridAreas(doc,{view,begin:()=>structuredClone(project),select(){},update:(id,plan)=>applyGridPlan(section(),id,'tablet',plan),finish:()=>commits++,cancel:before=>{project=before;mount();}});
 const pointer=(node,type,x,y)=>{const event=new dom.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperty(event,'pointerId',{value:11});node.dispatchEvent(event);};
 return {doc,dom,mount,pointer,project:()=>project,view,commits:()=>commits};
}

test('dragging within one logical track updates the snap preview and persists the visible placement per device',t=>{
 const s=canvas(t),layout=s.mount(),before=structuredClone(s.project()),upperStyle=layout.querySelector('[data-container-cell="0"]').getAttribute('style'),handle=layout.querySelector('[data-grid-move][data-slot="1"]');
 s.pointer(handle,'pointerdown',575,245);s.pointer(s.doc,'pointermove',515,125);
 const node=layout.querySelector('[data-container-cell="1"]');assert.equal(node.style.left,'10%');assert.equal(node.style.gridRow,'2/span 2');
 s.pointer(s.doc,'pointermove',432,125);assert.equal(node.style.left,'auto');assert.equal(node.style.width,'90%');
 assert.equal(layout.querySelector('[data-container-cell="0"]').getAttribute('style'),upperStyle);assert.deepEqual(s.project(),before);
 assert.equal(s.doc.querySelector('.editor-drag-feedback').textContent,'Hier ablegen');
 s.pointer(s.doc,'pointerup',432,125);assert.equal(s.commits(),1);
 const saved=s.project().pages[0].sections[0].elements[0];assert.equal(saved.containerCells[1].cellGridOffset,50);assert.equal(saved.containerCells[1].responsive.tablet.cellGridOffset,0);assert.equal(saved.containerCells[1].responsive.tablet.cellRow,2);
 for(const slot of [0,2,3])assert.deepEqual(saved.containerCells[slot],before.pages[0].sections[0].elements[0].containerCells[slot]);
 assert.deepEqual(saved.containerWeights,[4,3,4]);assert.equal(s.project().pages[0].sections[0].elements[1].slot,1);assert.deepEqual(normalizeProject(s.project()),s.project());
 const reloaded=s.mount().querySelector('[data-container-cell="1"]');assert.equal(reloaded.style.left,'auto');assert.equal(reloaded.style.width,'90%');assert.equal(reloaded.style.gridRow,'2/span 2');
 const files=websiteFiles(s.project(),'','');assert.match(files['css/site.css'],/left:\s*auto\s*!important/);assert.ok(!files['index.html'].includes('data-grid-move'));
});

test('cancelling a move into a visible gap restores the original position and all neighbours',t=>{
 const s=canvas(t),before=structuredClone(s.project());
 for(const cancel of ['Escape','pointercancel','lostpointercapture']){
  const layout=s.mount();s.pointer(layout.querySelector('[data-grid-move][data-slot="1"]'),'pointerdown',575,245);s.pointer(s.doc,'pointermove',432,125);
  if(cancel==='Escape')s.doc.body.dispatchEvent(new s.dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));else s.pointer(s.doc,cancel,432,125);
  assert.deepEqual(s.project(),before);assert.equal(s.doc.querySelector('.editor-drag-feedback'),null);assert.equal(s.doc.body.classList.contains('is-grid-dragging'),false);
 }
});

test('keyboard movement uses visible gaps for independently resized cells',t=>{
 const s=canvas(t),layout=s.mount(),before=structuredClone(s.project());
 layout.querySelector('[data-grid-move][data-slot="1"]').dispatchEvent(new s.dom.window.KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true,cancelable:true}));
 assert.equal(s.view().containerCells[1].cellRow,2);assert.deepEqual(s.project().pages[0].sections[0].elements[0].containerCells[0],before.pages[0].sections[0].elements[0].containerCells[0]);
});

test('grid rows follow the areas: growing an area adds rows and shrinking it removes the empty rows below',async()=>{
 const {resizeGridArea,placeGridArea,usedGridRows}=await import('../builder/layout-containers.mjs');
 const view={containerColumns:2,containerRows:1,containerOverlap:false},cells=[{slot:0,cellColumn:1,cellRow:1,cellWidth:1,cellHeight:1},{slot:1,cellColumn:2,cellRow:1,cellWidth:1,cellHeight:1}];
 const grown=resizeGridArea(view,0,{cellColumn:1,cellRow:1,cellWidth:1,cellHeight:3},cells);assert.equal(grown.rows,3);
 const tall={...view,containerRows:3},shrunk=resizeGridArea(tall,0,{cellColumn:1,cellRow:1,cellWidth:1,cellHeight:1},grown.cells);assert.equal(shrunk.rows,1,'no empty rows stay behind');
 assert.equal(placeGridArea(tall,1,{cellColumn:2,cellRow:1,cellWidth:1,cellHeight:2},grown.cells).rows,3);
 assert.equal(usedGridRows([]),1);assert.equal(usedGridRows([{cellRow:20,cellHeight:9}]),24);
});
