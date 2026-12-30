import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {makeElement,makeSection,newProject,normalizeProject,renderPage} from '../builder/core.mjs';
import {ensureCell,gridArea,layoutCells,resizeGridArea} from '../builder/layout-containers.mjs';
import {gridColumnGeometry,resolveVisibleGridPlan} from '../builder/grid-area-placement.mjs';
import {bindGridAreas} from '../builder/grid-area-editor.mjs';
import {applyGridPlan} from '../builder/layout-editing.mjs';

const columns=[300,300,300],gap=16,geometry=gridColumnGeometry(columns,gap);
function boxes(plan,cells){return plan.cells.map(area=>{const original=cells.find(cell=>cell.slot===area.slot);return {area,...geometry.box(area,{...original,...area})};});}
function collisions(plan,cells){const entries=boxes(plan,cells),result=[];for(const [i,a]of entries.entries())for(const b of entries.slice(i+1))if(a.area.cellRow<b.area.cellRow+b.area.cellHeight&&b.area.cellRow<a.area.cellRow+a.area.cellHeight&&a.left<b.left+b.width-.5&&b.left<a.left+a.width-.5)result.push([a.area.slot,b.area.slot]);return result;}

test('height resizing after a local width change reflows every visually colliding neighbour',()=>{
 const grid=makeElement('grid-container',{containerColumns:3,containerRows:2,containerFreeGrid:true});
 for(let slot=0;slot<6;slot++)ensureCell(grid,slot);
 grid.containerCells[1].cellGridWidth=140;grid.containerCells[2].cellGridWidth=60;grid.containerCells[2].cellGridOffset=40;
 const before=structuredClone(grid),cells=layoutCells(grid),logical=resizeGridArea(grid,1,{...gridArea(cells[1],grid),cellHeight:2},cells);
 assert.ok(collisions(logical,cells).length,'logical tracks miss the collision with the lower right cell');
 const plan=resolveVisibleGridPlan(grid,logical,columns,gap,cells,1);
 assert.deepEqual(collisions(plan,cells),[]);assert.equal(plan.cells.find(cell=>cell.slot===1).cellHeight,2);assert.equal(plan.cells.find(cell=>cell.slot===1).cellGridWidth,140);
 assert.equal(plan.cells.find(cell=>cell.slot===5).cellRow,3);assert.equal(plan.cells.find(cell=>cell.slot===0).cellRow,1);assert.deepEqual(grid,before);
});

test('the reported three-column overlap is repaired without losing widths, slots or content',()=>{
 const project=newProject(),grid=makeElement('grid-container',{containerColumns:3,containerRows:1,containerFreeGrid:true});
 for(let slot=0;slot<3;slot++)ensureCell(grid,slot);grid.containerCells[1].cellGridWidth=140;
 const text=makeElement('text',{parentId:grid.id,slot:2,text:'Bleibt erhalten'}),section=makeSection('Überlappung',{elements:[grid,text]});project.pages[0].sections=[section];
 const cells=layoutCells(grid),initial={cells:cells.map(cell=>({slot:cell.slot,...gridArea(cell,grid)})),rows:1};
 assert.deepEqual(collisions(initial,cells),[[1,2]]);
 const plan=resolveVisibleGridPlan(grid,initial,columns,gap,cells);
 assert.equal(plan.repaired,true);assert.deepEqual(collisions(plan,cells),[]);assert.equal(plan.cells.find(cell=>cell.slot===2).cellRow,2);assert.equal(plan.cells.find(cell=>cell.slot===1).cellGridWidth,140);
 assert.equal(applyGridPlan(section,grid.id,'desktop',plan),true);assert.equal(grid.containerRows,2);assert.equal(text.parentId,grid.id);assert.equal(text.slot,2);assert.equal(text.text,'Bleibt erhalten');
 const stable=resolveVisibleGridPlan(grid,{cells:layoutCells(grid).map(cell=>({slot:cell.slot,...gridArea(cell,grid)})),rows:2},columns,gap);
 assert.equal(stable.repaired,false);assert.deepEqual(collisions(stable,layoutCells(grid)),[]);assert.deepEqual(normalizeProject(project),project);
});

test('repair honours intentional overlaps and refuses an impossible row overflow',()=>{
 const grid=makeElement('grid-container',{containerColumns:3,containerRows:24,containerFreeGrid:true});
 Object.assign(ensureCell(grid,0),{cellWidth:3,cellHeight:24});Object.assign(ensureCell(grid,1),{cellColumn:2,cellRow:1,cellHeight:24});
 const cells=layoutCells(grid),plan={cells:cells.map(cell=>({slot:cell.slot,...gridArea(cell,grid)})),rows:24};
 assert.equal(resolveVisibleGridPlan(grid,plan,columns,gap,cells),null);assert.equal(resolveVisibleGridPlan({...grid,containerOverlap:true},plan,columns,gap,cells),plan);
});

test('an overlapping saved grid is repaired once and its cells remain resizable and movable',async t=>{
 let project=newProject(),repairs=0,commits=0;const grid=makeElement('grid-container',{containerColumns:3,containerRows:1,containerFreeGrid:true});for(let slot=0;slot<3;slot++)ensureCell(grid,slot);grid.containerCells[1].cellGridWidth=140;project.pages[0].sections=[makeSection('Kaputtes Raster',{elements:[grid]})];
 const dom=new JSDOM('',{pretendToBeVisual:true}),doc=dom.window.document;t.after(()=>dom.window.close());
 const section=()=>project.pages[0].sections[0],view=()=>section().elements[0];
 const mount=()=>{doc.body.innerHTML=renderPage(project,project.pages[0],true);const layout=doc.querySelector('[data-container-layout]');layout.style.gridTemplateColumns='300px 300px 300px';layout.style.gridTemplateRows=Array(view().containerRows).fill('100px').join(' ');layout.getBoundingClientRect=()=>({left:0,top:0,width:932,height:116*view().containerRows-16});return layout;};
 const api={view,begin:()=>structuredClone(project),select(){},update:(id,plan)=>applyGridPlan(section(),id,'desktop',plan),finish:()=>{commits++;mount();bindGridAreas(doc,api);},cancel:before=>{project=before;mount();},recover:(id,plan)=>{repairs++;applyGridPlan(section(),id,'desktop',plan);mount();bindGridAreas(doc,api);}};
 mount();bindGridAreas(doc,api);await new Promise(resolve=>queueMicrotask(resolve));assert.equal(repairs,1);assert.equal(view().containerRows,2);
 const pointer=(node,type,x,y)=>{const event=new dom.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperty(event,'pointerId',{value:13});node.dispatchEvent(event);};
 let layout=doc.querySelector('[data-container-layout]');pointer(layout.querySelector('[data-grid-resize="e"][data-slot="1"]'),'pointerdown',734,45);pointer(doc,'pointermove',694,45);pointer(doc,'pointerup',694,45);
 assert.equal(commits,1);assert.ok(view().containerCells[1].cellGridWidth<140);
 layout=doc.querySelector('[data-container-layout]');pointer(layout.querySelector('[data-grid-move][data-slot="1"]'),'pointerdown',321,5);pointer(doc,'pointermove',321,237);pointer(doc,'pointerup',321,237);
 assert.equal(commits,2);assert.equal(view().containerCells[1].cellRow,3);assert.equal(repairs,1);
 const cells=layoutCells(view());assert.deepEqual(collisions({cells:cells.map(cell=>({slot:cell.slot,...gridArea(cell,view())})),rows:view().containerRows},cells),[]);
});
