import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {makeElement,makeSection,newProject,renderPage} from '../builder/core.mjs';
import {selectionPath,parentSelection,isEditingTarget} from '../builder/editor-selection.mjs';
import {responsiveOrigin,resetResponsiveField} from '../builder/responsive-controls.mjs';
import {createFrameBatch} from '../builder/frame-batch.mjs';
import {syncFlexWidthChanges} from '../builder/layout-container-ui.mjs';
import {editGridArea} from '../builder/layout-editing.mjs';
import {ensureCell} from '../builder/layout-containers.mjs';
import {createElementToolbar} from '../builder/element-toolbar.mjs';

test('column actions stay above their container and leave its content and drag handles clear',()=>{
 const dom=new JSDOM('<div data-element="grid"><div data-container-layout="grid"><div data-container-cell="0" style="padding-top:40px"></div></div></div>'),doc=dom.window.document,owner=doc.querySelector('[data-element]'),cell=doc.querySelector('[data-container-cell]');
 owner.getBoundingClientRect=()=>({left:50,top:160,width:600,height:400});cell.getBoundingClientRect=()=>({left:50,top:300,width:300,height:100});
 const actions=createElementToolbar(doc,{anchor:cell,label:'Spalte 1',kind:'cell',onAction:()=>{}}),toolbar=doc.querySelector('[data-element-toolbar]');toolbar.getBoundingClientRect=()=>({width:350,height:40});actions.position();
 assert.equal(toolbar.style.top,'112px');assert.ok(parseFloat(toolbar.style.top)+40<owner.getBoundingClientRect().top);actions.destroy();dom.window.close();
});

test('selection paths preserve nested cells and return the immediate parent',()=>{
 const outer=makeElement('flex-container'),inner=makeElement('grid-container',{parentId:outer.id,slot:1}),text=makeElement('text',{parentId:inner.id,slot:0}),section=makeSection('Bereich',{elements:[outer,inner,text]}),target={kind:'element',id:text.id};
 assert.deepEqual(selectionPath(section,target).map(item=>item.kind),['section','element','cell','element','cell','element']);assert.deepEqual(parentSelection(section,target),{kind:'cell',id:inner.id,slot:0,label:'Spalte 1'});assert.equal(parentSelection(section,{kind:'section',id:section.id}),null);
});

test('editing targets and explicit zero device overrides remain distinguishable',()=>{
 const dom=new JSDOM('<input><div role="textbox"></div><button></button>'),doc=dom.window.document;assert.equal(isEditingTarget({target:doc.querySelector('input')}),true);assert.equal(isEditingTarget({target:doc.querySelector('[role=textbox]')}),true);assert.equal(isEditingTarget({target:doc.querySelector('button')}),false);assert.equal(isEditingTarget({isComposing:true}),true);dom.window.close();
 const target={padding:16,responsive:{tablet:{padding:0},mobile:{padding:8}}};assert.equal(responsiveOrigin(target,{padding:0},'tablet','padding'),'own');assert.equal(resetResponsiveField(target,'tablet','padding'),true);assert.equal(target.responsive.mobile.padding,8);assert.equal(target.responsive.tablet,undefined);assert.equal(responsiveOrigin(target,{padding:16},'tablet','padding'),'desktop');assert.equal(resetResponsiveField(target,'desktop','padding'),false);
});

test('geometry work coalesces to one frame and cancelled callbacks cannot affect a new interaction',()=>{
 const queue=[],values=[],batch=createFrameBatch(fn=>queue.push(fn),value=>values.push(value));for(let i=0;i<100;i++)batch.schedule(i);assert.equal(queue.length,1);queue.shift()();assert.deepEqual(values,[99]);batch.schedule('old');batch.cancel();batch.schedule('new');queue.shift()();assert.deepEqual(values,[99]);queue.shift()();assert.deepEqual(values,[99,'new']);
});

test('live flex resizing changes only the selected pair and does not rewrite identical geometry',()=>{
 const p=newProject(),first=makeElement('flex-container'),second=makeElement('flex-container');p.pages[0].sections=[makeSection('Layouts',{elements:[first,second]})];const dom=new JSDOM(renderPage(p,p.pages[0],true)),doc=dom.window.document,other=doc.querySelector(`[data-container-layout="${second.id}"]`).outerHTML;
 syncFlexWidthChanges(doc,first.id,[{slot:0,width:35},{slot:1,width:65}]);assert.match(doc.querySelector(`[data-container-layout="${first.id}"] > [data-container-cell="0"]`).style.getPropertyValue('--cell-flex-basis'),/0\.35/);assert.equal(doc.querySelector(`[data-container-layout="${second.id}"]`).outerHTML,other);
 const observer=new dom.window.MutationObserver(()=>{});observer.observe(doc.body,{attributes:true,subtree:true,attributeFilter:['style']});syncFlexWidthChanges(doc,first.id,[{slot:0,width:35},{slot:1,width:65}]);assert.equal(observer.takeRecords().length,0);observer.disconnect();dom.window.close();
});

test('numeric grid edits use the same shared boundary rules and preserve other devices and styling',()=>{
 const grid=makeElement('grid-container',{containerColumns:4,containerRows:2,containerFreeGrid:true}),left=ensureCell(grid,0),right=ensureCell(grid,1);Object.assign(left,{cellColumn:1,cellWidth:2,cellHeight:2});Object.assign(right,{cellColumn:3,cellWidth:2,cellHeight:2,background:'#123456',responsive:{mobile:{padding:8}}});const section=makeSection('Grid',{elements:[grid]});
 const actual=editGridArea(section,grid.id,0,'tablet','cellWidth',3);assert.equal(actual.cellWidth,3);assert.equal(left.cellWidth,2);assert.equal(left.responsive.tablet.cellWidth,3);assert.equal(right.responsive.tablet.cellColumn,4);assert.equal(right.responsive.tablet.cellWidth,1);assert.equal(right.background,'#123456');assert.equal(right.responsive.mobile.padding,8);
 assert.equal(editGridArea(section,grid.id,0,'tablet','cellWidth',4).cellWidth,4);assert.equal(right.responsive.tablet.cellRow,3);assert.equal(grid.responsive.tablet.containerRows,4);assert.equal(right.responsive.tablet.cellWidth,1);assert.equal(left.cellWidth,2);
});
