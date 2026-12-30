import test from 'node:test';
import assert from 'node:assert/strict';
import {makeElement,makeSection,newProject,normalizeProject,websiteFiles} from '../builder/core.mjs';
import {ensureCell,gridArea,resizeGridArea,areasOverlap} from '../builder/layout-containers.mjs';
import {applyGridPlan} from '../builder/layout-editing.mjs';
import {responsiveSection} from '../builder/responsive.mjs';

function screenshotGrid(){
 const grid=makeElement('grid-container',{containerColumns:3,containerWeights:[1,2,1],containerRows:3,containerFreeGrid:true});
 for(const [slot,[cellColumn,cellRow,cellWidth,cellHeight]] of [[1,1,1,1],[1,2,1,1],[1,3,1,1],[2,1,1,2],[2,3,1,1],[3,1,1,1]].entries())Object.assign(ensureCell(grid,slot),{cellColumn,cellRow,cellWidth,cellHeight});
 return grid;
}
const geometry=plan=>plan.cells.map(({slot,cellColumn,cellRow,cellWidth,cellHeight})=>[slot,cellColumn,cellRow,cellWidth,cellHeight]).sort((a,b)=>a[0]-b[0]);
function noOverlap(plan){for(const [i,cell] of plan.cells.entries())for(const other of plan.cells.slice(i+1))assert.equal(areasOverlap(cell,other),false);}

test('screenshot layout grows a one-row column past one-row neighbours without changing other columns',()=>{
 const grid=screenshotGrid(),before=structuredClone(grid),next={...gridArea(grid.containerCells[0],grid),cellHeight:2},plan=resizeGridArea(grid,0,next);
 assert.deepEqual(geometry(plan),[[0,1,1,1,2],[1,1,3,1,1],[2,1,4,1,1],[3,2,1,1,2],[4,2,3,1,1],[5,3,1,1,1]]);assert.equal(plan.rows,4);noOverlap(plan);assert.deepEqual(grid,before);
});

test('width and corner growth reflow from original sizes instead of partially shrinking neighbours',()=>{
 const grid=screenshotGrid(),area=gridArea(grid.containerCells[0],grid);
 for(const cellHeight of [1,2]){const plan=resizeGridArea(grid,0,{...area,cellWidth:2,cellHeight});assert.equal(plan.cells[0].cellWidth,2);assert.equal(plan.cells[0].cellHeight,cellHeight);for(const cell of plan.cells.slice(1)){const original=grid.containerCells.find(c=>c.slot===cell.slot);assert.equal(cell.cellWidth,original.cellWidth);assert.equal(cell.cellHeight,original.cellHeight);}noOverlap(plan);}
});

test('reflow persists per device, preserves content and styles and exports the grown rows',()=>{
 const project=newProject(),grid=screenshotGrid();grid.containerCells[1].background='#123456';grid.containerCells[1].responsive.mobile={padding:8};
 const text=makeElement('text',{parentId:grid.id,slot:1,text:'Bleibt in Spalte 2'}),section=makeSection('Screenshot',{elements:[grid,text]});project.pages[0].sections=[section];const before=structuredClone(grid);
 const plan=resizeGridArea(grid,0,{...gridArea(grid.containerCells[0],grid),cellHeight:2});assert.equal(applyGridPlan(section,grid.id,'tablet',plan),true);
 assert.equal(grid.containerRows,3);assert.equal(grid.responsive.tablet.containerRows,4);assert.equal(grid.containerCells[0].cellHeight,1);assert.equal(grid.containerCells[0].responsive.tablet.cellHeight,2);assert.equal(grid.containerCells[1].responsive.tablet.cellRow,3);assert.equal(grid.containerCells[1].background,'#123456');assert.deepEqual(grid.containerCells[1].responsive.mobile,{padding:8});assert.equal(text.slot,1);assert.deepEqual(grid.containerWeights,before.containerWeights);
 assert.deepEqual(normalizeProject(project),project);assert.equal(responsiveSection(section,'tablet').elements[0].containerRows,4);assert.match(websiteFiles(project,'','')['css/site.css'],/grid-row:\s*1\/span 2\s*!important/);
});

test('row limit still blocks impossible reflow and overlap mode leaves neighbours in place',()=>{
 const grid=screenshotGrid(),area=gridArea(grid.containerCells[0],grid),limited=resizeGridArea(grid,0,{...area,cellHeight:24});assert.equal(limited.rows,3);assert.equal(limited.cells[0].cellHeight,1);noOverlap(limited);
 const overlapping=resizeGridArea({...grid,containerOverlap:true},0,{...area,cellHeight:2});assert.equal(overlapping.cells[0].cellHeight,2);assert.equal(overlapping.cells[1].cellRow,2);
});
