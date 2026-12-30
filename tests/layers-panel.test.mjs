import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {makeElement,makeSection,newProject,normalizeProject,renderPage,sectionRowCount} from '../builder/core.mjs';
import {layerTree,layerListMarkup,renderLayersWindow,loadLayersWindow} from '../builder/layers-panel.mjs';
import {setSectionRows} from '../builder/element-resize.mjs';
import {responsiveCSS} from '../builder/responsive.mjs';

test('the layer overview nests elements below their containers in slot order',()=>{
 const grid=makeElement('grid-container'),b=makeElement('text',{parentId:grid.id,slot:1,name:'B'}),a=makeElement('text',{parentId:grid.id,slot:0,name:'A'}),inner=makeElement('stack-container',{parentId:grid.id,slot:2}),deep=makeElement('image',{parentId:inner.id,name:'Tief'}),top=makeElement('heading'),orphan=makeElement('text',{parentId:'gone',name:'Waise'});
 const section=makeSection('S',{elements:[grid,b,a,inner,deep,top,orphan]});
 assert.deepEqual(layerTree(section).map(({element,cell,depth})=>[element?element.id:`${cell.name}:${cell.slot}`,depth]),[[grid.id,0],['Spalte 1:0',1],[a.id,2],['Spalte 2:1',1],[b.id,2],['Spalte 3:2',1],[inner.id,2],[deep.id,3],[top.id,0],[orphan.id,0]],'columns are their own level, Ebenen hold their layers directly');
 const empty=makeElement('flex-container'),slider=makeElement('content-slider');assert.deepEqual(layerTree(makeSection('L',{elements:[empty,slider]})).filter(row=>row.cell).map(row=>row.cell.name.split(' ')[0]),[...layerTree(makeSection('X',{elements:[empty]})).filter(row=>row.cell).map(()=>'Spalte'),...layerTree(makeSection('Y',{elements:[slider]})).filter(row=>row.cell).map(()=>'Folie')],'empty columns and slides are listed too');assert.ok(layerTree(makeSection('X',{elements:[empty]})).some(row=>row.cell));
 const page={sections:[section]},html=layerListMarkup(page,{selected:deep.id,sectionId:section.id,icon:()=>'▦'});
 assert.match(html,new RegExp(`data-layer-drag="${deep.id}" style="--layer-depth:3" aria-current="true"`));assert.match(html,new RegExp(`data-action="select-layer-cell" data-id="${grid.id}" data-slot="1"`));assert.match(layerListMarkup(page,{cell:{id:grid.id,slot:2}}),/layer-cell active[^>]*data-slot="2"/);assert.match(html,new RegExp(`is-container" data-action="select-element" data-id="${grid.id}"`));assert.match(html,/layer-section active/);
});

test('the detached layer window opens, keeps its place inside the viewport and closes',()=>{
 const dom=new JSDOM('<body></body>',{pretendToBeVisual:true}),doc=dom.window.document,state={open:true,x:5000,y:-40,width:300,height:400};
 const root=renderLayersWindow(doc,state,'<div class="layer-list">Liste</div>');
 assert.ok(root.isConnected);assert.equal(root.querySelector('.layers-window-body').textContent,'Liste');assert.ok(parseInt(root.style.left)<dom.window.innerWidth);assert.equal(root.style.top,'8px');
 assert.ok(root.querySelector('[data-action="layers-dock"]'));assert.ok(root.querySelector('[data-action="layers-close"]'));
 renderLayersWindow(doc,state,'<div>Neu</div>');assert.equal(doc.querySelectorAll('#layers-window').length,1);assert.equal(root.querySelector('.layers-window-body').textContent,'Neu');
 state.open=false;renderLayersWindow(doc,state,'');assert.equal(doc.querySelector('#layers-window'),null);
 const stored={getItem:()=>'{"open":true,"x":20,"y":30}'};assert.deepEqual(loadLayersWindow(stored),{open:true,docked:false,x:20,y:30,width:280,height:460});assert.equal(loadLayersWindow({getItem:()=>'{"docked":true}'}).docked,true);assert.equal(loadLayersWindow({getItem:()=>'kaputt'}).open,false);dom.window.close();
});

test('the section grip adds empty rows, shrinks back to the content and keeps devices apart',()=>{
 const heading=makeElement('heading',{row:1,rows:6}),section=makeSection('Höhe',{elements:[heading]}),project=newProject();project.pages[0].sections=[section];
 assert.equal(sectionRowCount(section),6);
 setSectionRows(section,12);assert.equal(section.minRows,12);assert.equal(sectionRowCount(section),12);
 const html=renderPage(project,project.pages[0],true);assert.match(html,/--rows:12/);assert.match(html,/data-resize-section="[^"]+"[^>]*aria-valuenow="12"/);assert.ok(!renderPage(project,project.pages[0]).includes('data-resize-section'));
 setSectionRows(section,9,'mobile');assert.equal(section.responsive.mobile.minRows,9);assert.equal(section.minRows,12);assert.match(responsiveCSS(project),/grid-template-rows:repeat\(9,/);
 assert.deepEqual(normalizeProject(project),project);
 setSectionRows(section,3);assert.equal(Object.hasOwn(section,'minRows'),false,'back to automatic when pulled up to the content');assert.equal(sectionRowCount(section),6);
 setSectionRows(section,2,'mobile');assert.equal(section.responsive.mobile.minRows,0);assert.deepEqual(normalizeProject(project),project);
});

test('layers move between sections, into containers and next to other layers with everything inside them',async()=>{
 const {moveLayer,layerDropAllowed}=await import('../builder/layer-move.mjs');
 const grid=makeElement('grid-container',{row:1,rows:8}),slider=makeElement('content-slider',{parentId:grid.id,slot:1}),inner=makeElement('heading',{parentId:slider.id,slot:0}),text=makeElement('text',{row:10,rows:3});
 const stack=makeElement('stack-container',{row:1,rows:10}),layer=makeElement('image',{parentId:stack.id,stackX:5,stackY:5,stackWidth:50,stackHeight:50,stackZ:1});
 const project=newProject(),a=makeSection('A',{elements:[grid,slider,inner,text]}),b=makeSection('B',{elements:[stack,layer]});project.pages[0].sections=[a,b];const page=project.pages[0];
 assert.equal(layerDropAllowed(page,grid.id,{kind:'into',id:slider.id}),false,'a container cannot go into itself');assert.equal(layerDropAllowed(page,text.id,{kind:'into',id:inner.id}),false,'only containers take layers');
 // Slider with its slide content into the Ebenen area of section B.
 assert.deepEqual(moveLayer(page,slider.id,{kind:'into',id:stack.id}),{sectionId:b.id,id:slider.id});
 assert.ok(!a.elements.some(e=>[slider.id,inner.id].includes(e.id)));assert.equal(slider.parentId,stack.id);assert.equal(inner.parentId,slider.id);assert.ok(b.elements.some(e=>e.id===inner.id));assert.ok(Number.isFinite(slider.stackZ)&&slider.stackZ>layer.stackZ,'new layers come to the front');
 // Out of the Ebenen area to the top level of section A, at its end, without stack values.
 moveLayer(page,layer.id,{kind:'section',sectionId:a.id});assert.equal(layer.parentId,'');assert.equal(layer.stackX,undefined);assert.ok(layer.row>=13,'placed below the existing content');
 // Next to a nested layer: same parent and column.
 moveLayer(page,text.id,{kind:'before',id:inner.id});assert.equal(text.parentId,slider.id);assert.equal(text.slot,inner.slot);assert.equal(b.elements.indexOf(text),b.elements.indexOf(inner)-1);
 // Into a grid: a free column, or the column named by a column row.
 moveLayer(page,inner.id,{kind:'into',id:grid.id});assert.equal(inner.parentId,grid.id);assert.equal(inner.slot,0);
 moveLayer(page,inner.id,{kind:'into',id:grid.id,slot:1});assert.equal(inner.slot,1);
 assert.equal(moveLayer(page,grid.id,{kind:'into',id:grid.id}),null);
 const empty=makeSection('Leer');page.sections.push(empty);moveLayer(page,text.id,{kind:'section',sectionId:empty.id});assert.equal(text.row,1,'an empty section takes the layer at the top');
 assert.deepEqual(normalizeProject(project).pages[0].sections.map(s=>s.elements.map(e=>e.id)),project.pages[0].sections.map(s=>s.elements.map(e=>e.id)));
});

test('columns reorder inside flex containers and slides, and grid areas swap places with their content',async()=>{
 const {moveColumn,columnDropAllowed}=await import('../builder/layer-move.mjs'),{layoutCells}=await import('../builder/layout-containers.mjs');
 const flex=makeElement('flex-container',{containerColumns:3,containerWeights:[1,2,3]}),a=makeElement('heading',{parentId:flex.id,slot:0}),c=makeElement('image',{parentId:flex.id,slot:2});
 const grid=makeElement('grid-container',{containerColumns:2,containerRows:1}),g0=makeElement('text',{parentId:grid.id,slot:0}),other=makeElement('flex-container');
 const project=newProject(),section=makeSection('S',{elements:[flex,a,c,grid,g0,other]});project.pages[0].sections=[section];const page=project.pages[0];
 assert.equal(columnDropAllowed(page,flex.id,0,{kind:'before',id:other.id,slot:0}),false,'only inside the own container');assert.equal(columnDropAllowed(page,flex.id,0,{kind:'after',id:flex.id,slot:0}),false);
 // Spalte 3 (image, width 3) before Spalte 1.
 assert.deepEqual(moveColumn(page,flex.id,2,{kind:'before',id:flex.id,slot:0}),{slot:0});
 assert.equal(c.slot,0);assert.equal(a.slot,1);assert.deepEqual(flex.containerWeights,[3,1,2]);assert.deepEqual(layoutCells(flex,section.elements).map(cell=>cell.name),['Spalte 1','Spalte 2','Spalte 3'],'automatic names follow the new order');
 layoutCells(flex,section.elements);flex.containerCells.find(cell=>cell.slot===0).name='Bild';moveColumn(page,flex.id,0,{kind:'after',id:flex.id,slot:2});assert.equal(c.slot,2);assert.equal(flex.containerCells.find(cell=>cell.slot===2).name,'Bild','own names travel with the column');
 // Grid: area 1 and 2 swap places; the text keeps its column but sits where column 2 was.
 const before=layoutCells(grid,section.elements).map(cell=>[cell.cellColumn,cell.cellRow]);assert.deepEqual(moveColumn(page,grid.id,0,{kind:'swap',id:grid.id,slot:1}),{slot:0});
 const after=layoutCells(grid,section.elements);assert.deepEqual([after[0].cellColumn,after[0].cellRow],before[1]);assert.deepEqual([after[1].cellColumn,after[1].cellRow],before[0]);assert.equal(g0.slot,0);
 const slider=makeElement('content-slider'),s2=makeElement('heading',{parentId:slider.id,slot:1});section.elements.push(slider,s2);moveColumn(page,slider.id,1,{kind:'before',id:slider.id,slot:0});assert.equal(s2.slot,0);assert.equal(layoutCells(slider,section.elements)[0].name,'Folie 1');
 assert.deepEqual(normalizeProject(project).pages[0].sections[0].elements.map(e=>[e.id,e.slot]),section.elements.map(e=>[e.id,e.slot]));
});

test('whole sections can be dragged in the layer list before or after another section',async()=>{
 const {moveSectionTo,sectionDropAllowed}=await import('../builder/layer-move.mjs'),{bindLayerDrag,sectionDropTarget}=await import('../builder/layers-panel.mjs');
 const [a,b,c]=['A','B','C'].map(name=>makeSection(name,{elements:[makeElement('text')]})),page={sections:[a,b,c]},order=()=>page.sections.map(s=>s.name).join('');
 assert.equal(sectionDropAllowed(page,a.id,{kind:'before',sectionId:b.id}),false,'dropping next to itself changes nothing');
 assert.equal(sectionDropAllowed(page,a.id,{kind:'before',sectionId:a.id}),false);
 assert.ok(moveSectionTo(page,a.id,{kind:'after',sectionId:c.id}));assert.equal(order(),'BCA');
 assert.ok(moveSectionTo(page,a.id,{kind:'before',sectionId:b.id}));assert.equal(order(),'ABC');
 assert.equal(page.sections[0].elements.length,1,'the elements move with their section');
 const markup=layerListMarkup(page);
 assert.match(markup,new RegExp(`draggable="true" data-action="select-section" data-id="${a.id}" data-layer-section="${a.id}" data-layer-section-move="${a.id}"`));
 const dom=new JSDOM(`<div class="layer-list">${markup}</div>`),doc=dom.window.document,moves=[];
 bindLayerDrag(doc,{move(){},moveSection:(id,target)=>moves.push([id,target]),sectionAllowed:(id,target)=>sectionDropAllowed(page,id,target)});
 const blocks=[...doc.querySelectorAll('.layer-section')];
 blocks.forEach((block,i)=>block.getBoundingClientRect=()=>({top:i*100,height:100,left:0,width:200}));
 const fire=(type,node,clientY)=>{const event=new dom.window.Event(type,{bubbles:true,cancelable:true});event.clientY=clientY;event.dataTransfer={setData(){},effectAllowed:'',dropEffect:''};node.dispatchEvent(event);return event;};
 fire('dragstart',blocks[0].querySelector('[data-layer-section-move]'),10);
 assert.ok(blocks[0].classList.contains('is-layer-dragging'));
 const over=fire('dragover',blocks[2].querySelector('.layer-element'),290);
 assert.ok(over.defaultPrevented,'a section block (also its element rows) takes the dragged section');
 assert.ok(blocks[2].classList.contains('layer-drop-after'));
 fire('drop',blocks[2].querySelector('.layer-element'),290);
 assert.deepEqual(moves,[[a.id,{kind:'after',sectionId:c.id}]]);
 assert.deepEqual(sectionDropTarget(blocks[1],120),{kind:'before',sectionId:b.id});
 assert.equal(doc.querySelectorAll('.is-layer-dragging,.layer-drop-after').length,0,'marks are cleared after the drop');
 dom.window.close();
});

test('sections, containers and columns can be collapsed in the layer list to move them more easily',async()=>{
 const {layerKey,toggleLayer,collapseAllLayers,expandAllLayers,loadLayersCollapsed,saveLayersCollapsed}=await import('../builder/layers-panel.mjs');
 const flex=makeElement('flex-container',{containerColumns:2,name:'Reihe'}),inner=makeElement('heading',{parentId:flex.id,slot:0,name:'Titel'}),deep=makeElement('flex-container',{parentId:flex.id,slot:1,name:'Innen'}),leaf=makeElement('text',{parentId:deep.id,slot:0,name:'Blatt'});
 const section=makeSection('Inhalt',{elements:[flex,inner,deep,leaf]}),empty=makeSection('Leer'),page={sections:[section,empty]};
 const names=collapsed=>layerTree(section,collapsed).map(row=>row.element?.name||row.cell.name);
 assert.deepEqual(names(new Set()),['Reihe','Spalte 1','Titel','Spalte 2','Innen','Spalte 1','Blatt','Spalte 2']);
 assert.deepEqual(names(new Set([layerKey.element(flex.id)])),['Reihe'],'a collapsed container hides everything inside it');
 assert.deepEqual(names(new Set([layerKey.cell(flex.id,1)])),['Reihe','Spalte 1','Titel','Spalte 2'],'a collapsed column hides its content only');
 const rows=layerTree(section);
 assert.deepEqual(rows.filter(row=>row.collapsible).map(row=>row.element?.name||row.cell.name),['Reihe','Spalte 1','Spalte 2','Innen','Spalte 1'],'only rows with something inside get an arrow');
 const set=new Set();
 let markup=layerListMarkup(page,{collapsed:set});
 assert.match(markup,/class="layer-tools">.*data-action="layers-collapse-all".*data-action="layers-expand-all"/);
 assert.match(markup,new RegExp(`data-action="layer-toggle" data-layer-key="s:${section.id}" aria-expanded="true"`));
 assert.doesNotMatch(markup,new RegExp(`data-layer-key="s:${empty.id}"`),'an empty section has nothing to collapse');
 assert.match(markup,new RegExp(`<div class="layer-row" style="--layer-depth:0"><button type="button" class="layer-toggle"[^>]*data-layer-key="e:${flex.id}"[^>]*>▾</button><button type="button" draggable="true" class="layer-element`),'the arrow is its own button next to the draggable row');
 toggleLayer(set,layerKey.section(section.id));
 markup=layerListMarkup(page,{collapsed:set});
 assert.match(markup,/is-collapsed/);assert.match(markup,/4 Elemente<\/em>/);assert.doesNotMatch(markup,/data-layer-drag/,'a collapsed section shows only its title');
 assert.match(markup,new RegExp(`data-layer-section-move="${section.id}"`),'and can still be dragged');
 toggleLayer(set,layerKey.section(section.id));assert.equal(set.size,0);
 set.add(layerKey.cell(flex.id,1));set.add(layerKey.element(deep.id));set.add('e:fremd');
 collapseAllLayers(page,set);assert.ok(set.has(layerKey.section(section.id))&&set.has(layerKey.section(empty.id)));
 expandAllLayers(page,set);assert.deepEqual([...set],['e:fremd'],'opens everything of this page, keeps other pages');
 const storage=new Map(),store={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
 saveLayersCollapsed(new Set(['s:1','e:2']),store);assert.deepEqual([...loadLayersCollapsed(store)],['s:1','e:2']);
 assert.deepEqual([...loadLayersCollapsed({getItem:()=>'kaputt'})],[]);
});
