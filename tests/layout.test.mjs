import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {readFile} from 'node:fs/promises';
import {newProject,makeSection,makeElement,normalizeProject,renderPage,websiteFiles,rootStyle} from '../builder/core.mjs';
import {descendantIds,canParent,layoutCells,ensureCell,applyGridPreset,gridArea,fitGridAreas,applyFlexLayout,flexContainerView,flexColumnWeights,containerStyle,normalizeCell,addFlexColumn,flexCellStyle} from '../builder/layout-containers.mjs';
import {areaFromDelta,bindGridAreas} from '../builder/grid-area-editor.mjs';
import {applyGridPlan} from '../builder/layout-editing.mjs';
import {placeGridArea,resizeGridArea} from '../builder/layout-containers.mjs';
import {bindContainerResizing,syncContainerGuides,syncFlexCellWidths} from '../builder/layout-container-ui.mjs';
import {setResponsive,responsiveCSS,responsiveSection} from '../builder/responsive.mjs';
import {normalizeFrame,frameCSS} from '../builder/box-model.mjs';
import {copyElementTrees,duplicateLayoutCell,removeLayoutCell} from '../builder/element-actions.mjs';
import {paddingCSS,marginCSS} from '../builder/box-model.mjs';
const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');

test('padding and margin retain fractional units on sections, elements and columns through responsive CSS and export',()=>{
 const p=newProject(),flex=makeElement('flex-container',{padding:1.25,paddingUnit:'rem',marginLeft:2.5,marginLeftUnit:'%'}),s=makeSection('Abstände',{padding:4.5,paddingUnit:'vh',marginBottom:2,marginBottomUnit:'em',elements:[flex]});p.pages[0].sections=[s];const cell=ensureCell(flex,0);Object.assign(cell,{paddingMode:'sides',paddingTop:1.25,paddingTopUnit:'rem',paddingRight:3.5,paddingRightUnit:'%',paddingBottom:.75,paddingBottomUnit:'em',paddingLeft:2,paddingLeftUnit:'vw',marginTop:1.5,marginTopUnit:'vmin'});setResponsive(s,'tablet','paddingUnit','vw');setResponsive(flex,'tablet','padding',.75);setResponsive(flex,'tablet','marginLeft',0);setResponsive(cell,'mobile','paddingTop',.375);setResponsive(cell,'mobile','paddingLeftUnit','vmax');
 assert.deepEqual(normalizeProject(p),p);assert.equal(paddingCSS(cell),'1.25rem 3.5% 0.75em 2vw');assert.equal(marginCSS(flex),'margin:0px 0px 0px 2.5%;');const responsive=responsiveCSS(p);assert.ok(responsive.includes('padding:4.5vw'));assert.ok(responsive.includes('padding:0.75rem'));assert.ok(responsive.includes('margin:0px 0px 0px 0%;'));assert.ok(responsive.includes('padding:0.375rem 3.5% 0.75em 2vmax'));
 const files=websiteFiles(p,css,''),styles=files['css/site.css'];assert.match(styles,/padding:\s*1.25rem/);assert.match(styles,/margin:\s*0px 0px 0px 2.5%/);assert.match(styles,/padding:\s*1.25rem 3.5% 0.75em 2vw/);
 const bad=normalizeCell({paddingUnit:'px;display:none',paddingTopUnit:'url(evil)',paddingTop:-20,marginLeft:Infinity});assert.equal(bad.paddingUnit,'px');assert.equal(bad.paddingTopUnit,'px');assert.equal(bad.paddingTop,0);assert.equal(bad.marginLeft,0);
});

test('column actions copy nested contents and styles and remove only that column without recreating empty slots',()=>{
 const p=newProject(),flex=makeElement('flex-container'),nested=makeElement('grid-container',{parentId:flex.id,slot:0}),text=makeElement('text',{parentId:nested.id,slot:0,text:'Original'}),other=makeElement('text',{parentId:flex.id,slot:1,text:'Andere Spalte'}),s=makeSection('Spalten',{elements:[flex,nested,text,other]});p.pages[0].sections=[s];Object.assign(ensureCell(flex,0),{background:'#abcdef',frameEnabled:true,frameWidth:4});ensureCell(nested,0);
 const slot=duplicateLayoutCell(s,flex,0);assert.equal(slot,1);assert.equal(layoutCells(flex).length,3);assert.equal(flex.containerCells[1].background,'#abcdef');assert.equal(other.slot,2);
 const copy=s.elements.find(e=>e.parentId===flex.id&&e.slot===slot&&e.type==='grid-container');assert.ok(copy);assert.notEqual(copy.id,nested.id);assert.equal(copy.containerCells[0].id,copy.id+'-cell-0');assert.equal(s.elements.find(e=>e.parentId===copy.id).text,'Original');assert.deepEqual(normalizeProject(p),p);
 assert.equal(removeLayoutCell(s,flex,slot),true);assert.ok(!s.elements.some(e=>e.id===copy.id||e.parentId===copy.id));assert.ok(s.elements.some(e=>e.id===nested.id));assert.equal(other.slot,1);
 removeLayoutCell(s,flex,0);assert.equal(layoutCells(flex).length,1);assert.equal(other.slot,0);removeLayoutCell(s,flex,0);assert.equal(layoutCells(flex).length,0);assert.equal(s.elements.length,1);assert.deepEqual(normalizeProject(p),p);assert.ok(!renderPage(p,p.pages[0],true).includes('data-container-cell="0"'));addFlexColumn(flex);assert.equal(layoutCells(flex).length,1);applyFlexLayout(flex,'desktop',[1,1,1],s.elements);assert.equal(layoutCells(flex).length,3);
 const tree=copyElementTrees(s,[flex.id]);assert.notEqual(tree.copies[0].id,flex.id);assert.equal(tree.mapping.get(flex.id),tree.copies[0].id);
});

test('grid column duplication finds space for the same area on every device',()=>{
 const p=newProject(),grid=makeElement('grid-container',{containerColumns:2,containerRows:1}),s=makeSection('Grid',{elements:[grid]});p.pages[0].sections=[s];Object.assign(ensureCell(grid,0),{background:'#123456',frameWidth:5});ensureCell(grid,1);
 const slot=duplicateLayoutCell(s,grid,0);assert.equal(slot,2);assert.equal(grid.containerRows,2);assert.equal(grid.containerCells[2].background,'#123456');assert.equal(grid.containerCells[2].cellRow,2);assert.deepEqual(normalizeProject(p),p);
 for(const device of ['desktop','tablet','mobile']){const view=responsiveSection(s,device).elements[0],cells=layoutCells(view);for(let i=0;i<cells.length;i++)for(let j=i+1;j<cells.length;j++){const a=gridArea(cells[i],view),b=gridArea(cells[j],view);assert.ok(a.cellColumn+a.cellWidth<=b.cellColumn||b.cellColumn+b.cellWidth<=a.cellColumn||a.cellRow+a.cellHeight<=b.cellRow||b.cellRow+b.cellHeight<=a.cellRow);}}
});

test('gradient frames preserve rounded transparent containers, independent sides and CSS-only exports',()=>{
 const p=newProject(),flex=makeElement('flex-container',{frameEnabled:true,framePaint:'gradient',frameMode:'sides',frameTopWidth:2,frameRightWidth:4,frameBottomWidth:6,frameLeftWidth:8,radius:24,frameGradientAngle:90,frameGradientStart:'#ff000080',frameGradientEnd:'#0000ff',frameGradientStops:[{id:'start',color:'#ff000080',position:0},{id:'middle',color:'#00ff00',position:45},{id:'end',color:'#0000ff',position:100}]}),s=makeSection('Rahmen',{elements:[flex]});p.pages[0].sections=[s];
 const cell=ensureCell(flex,0);Object.assign(cell,{frameEnabled:true,framePaint:'gradient',frameWidth:3,frameGradientMode:'radial'});setResponsive(cell,'mobile','framePaint','color');setResponsive(flex,'tablet','frameGradientAngle',225);setResponsive(flex,'mobile','frameEnabled',false);
 assert.deepEqual(normalizeProject(p),p);
 const style=frameCSS(flex);assert.match(style,/border-top:2px solid transparent/);assert.match(style,/--frame-gradient-widths:2px 4px 6px 8px/);assert.match(style,/linear-gradient\(90deg,#ff000080 0%,#00ff00 45%,#0000ff 100%\)/);assert.ok(!style.includes('background:'));
 const responsive=responsiveCSS(p);assert.match(responsive,/linear-gradient\(225deg/);assert.match(responsive,/--frame-gradient-content:none/);assert.match(responsive,/border-top:3px solid #dedce5/);
 p.navigation.tabletDisplay=p.navigation.mobileDisplay='links';const files=websiteFiles(p,css,''),dom=new JSDOM(files['index.html']);assert.equal(dom.window.document.querySelectorAll('[style]').length,0);assert.match(files['css/site.css'],/mask-composite:\s*exclude/);assert.match(files['css/site.css'],/border-radius:\s*inherit/);assert.match(files['css/site.css'],/--frame-gradient-widths:\s*2px 4px 6px 8px/);assert.equal(files['js/site.js'],undefined);dom.window.close();
});

test('frame gradient imports sanitize stops and retain canonical cell and responsive values',()=>{
 const input={frameEnabled:true,framePaint:'gradient',frameWidth:400,frameGradientAngle:-90,frameGradientStart:'red;background:url(evil)',frameGradientStops:[{id:'a',color:'#12345680',position:100},{id:'b',color:'#abcdef',position:-20},{id:'bad',color:'red;display:none',position:50}]};
 const f=normalizeFrame(input);assert.equal(f.frameWidth,40);assert.equal(f.frameGradientAngle,0);assert.deepEqual(f.frameGradientStops.map(stop=>stop.position),[0,100]);assert.equal(f.frameGradientStart,'#abcdef');assert.deepEqual(normalizeFrame(f),f);
 const cell=normalizeCell({...input,responsive:{tablet:{framePaint:'gradient',frameGradientStops:f.frameGradientStops,frameGradientAngle:225}}});assert.deepEqual(normalizeCell(cell),cell);assert.equal(cell.responsive.tablet.frameGradientAngle,225);assert.deepEqual(cell.responsive.tablet.frameGradientStops,f.frameGradientStops);
});

test('choosing a flex layout replaces individual widths on that device and retains contents and styles',()=>{
 const p=newProject(),flex=makeElement('flex-container',{containerColumns:2,containerCellCount:4}),text=makeElement('text',{parentId:flex.id,slot:3,text:'Bleibt erhalten'}),s=makeSection('Neue Aufteilung',{elements:[flex,text]});p.pages[0].sections=[s];
 for(const [slot,width]of [35,65,70,30].entries())ensureCell(flex,slot).cellFlexWidth=width;
 const styled=ensureCell(flex,3);styled.padding=24;styled.background='#abcdef';setResponsive(styled,'tablet','cellFlexWidth',80);setResponsive(styled,'mobile','cellFlexWidth',100);
 applyFlexLayout(flex,'desktop',[1,1,1],s.elements);assert.equal(flex.containerColumns,3);assert.deepEqual(flex.containerWeights,[1,1,1]);assert.equal(layoutCells(flex).length,4);assert.ok(flex.containerCells.every(c=>c.cellFlexWidth===0));assert.equal(flex.containerCells[3].padding,24);assert.equal(flex.containerCells[3].background,'#abcdef');assert.equal(text.slot,3);assert.equal(flex.containerCells[3].responsive.tablet.cellFlexWidth,80);
 flex.containerCells[0].cellFlexWidth=60;applyFlexLayout(flex,'tablet',[1,2],s.elements);const tablet=responsiveSection(s,'tablet').elements[0];assert.equal(tablet.containerColumns,2);assert.deepEqual(tablet.containerWeights,[1,2]);assert.ok(tablet.containerCells.every(c=>c.cellFlexWidth===0));assert.equal(flex.containerCells[0].cellFlexWidth,60);assert.equal(flex.containerCells[3].responsive.mobile.cellFlexWidth,100);
 assert.deepEqual(normalizeProject(p),p);assert.match(responsiveCSS(p),/--cell-flex-basis:initial/);
});

test('every flex row has local drag handles with stable pair totals, reverse order and cancellation',()=>{
 for(const reverse of [false,true]){
  const flex=makeElement('flex-container',{id:'flex',containerColumns:3,containerGap:24,containerReverse:reverse}),s=makeSection('Ziehen',{elements:[flex]});addFlexColumn(flex);addFlexColumn(flex);
  for(const [slot,width]of [50,50,33.333,33.333,33.333].entries())ensureCell(flex,slot).cellFlexWidth=width;
  const p=newProject();p.pages[0].sections=[s];const dom=new JSDOM(renderPage(p,p.pages[0],true)),doc=dom.window.document,layout=doc.querySelector('[data-container-layout="flex"]');
  layout.style.display='flex';layout.style.flexDirection='row';layout.style.columnGap='24px';layout.getBoundingClientRect=()=>({left:0,top:0,right:600,bottom:180,width:600,height:180});
  const cells=[...layout.querySelectorAll(':scope > .layout-cell')];
  for(const [slot,node]of cells.entries())node.getBoundingClientRect=()=>{
   const row=slot<2?[0,1]:[2,3,4],order=reverse?[...row].reverse():row,size=i=>(600+24)*flex.containerCells[i].cellFlexWidth/100-24,left=order.slice(0,order.indexOf(slot)).reduce((sum,i)=>sum+size(i)+24,0),top=slot<2?0:slot===2?120:100,height=slot===2?40:80;
   return {left,right:left+size(slot),width:size(slot),top,bottom:top+height,height};
  };
  const refresh=()=>{syncFlexCellWidths(doc,flex);syncContainerGuides(doc);};refresh();
  const handles=[...layout.querySelectorAll(':scope > [data-container-cell-a]')];assert.deepEqual(handles.map(h=>h.hidden),[false,true,false,false]);assert.equal(handles[2].style.top,'120px');assert.equal(handles[2].style.height,'40px');
  let commits=0,cancels=0;const original=structuredClone(flex.containerCells);
  bindContainerResizing(doc,{view:()=>flex,begin:()=>structuredClone(flex.containerCells),updateCells:(id,changes)=>{assert.equal(id,'flex');for(const {slot,width}of changes)flex.containerCells[slot].cellFlexWidth=width;refresh();},update:()=>assert.fail('Flex drag must not change shared weights'),finish:()=>commits++,cancel:before=>{flex.containerCells=before;cancels++;refresh();}});
  const pointer=(target,type,x)=>{const event=new dom.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,button:0});Object.defineProperty(event,'pointerId',{value:7});target.dispatchEvent(event);};
  pointer(handles[1],'pointerdown',300);pointer(doc,'pointermove',330);pointer(doc,'pointerup',330);assert.equal(commits,0);assert.deepEqual(flex.containerCells,original);
  pointer(handles[2],'pointerdown',300);pointer(doc,'pointermove',330);assert.equal(flex.containerCells[0].cellFlexWidth,50);assert.equal(flex.containerCells[1].cellFlexWidth,50);assert.equal(flex.containerCells[4].cellFlexWidth,33.333);assert.equal(flex.containerCells[2].cellFlexWidth>33.333,!reverse);assert.ok(Math.abs(flex.containerCells[2].cellFlexWidth+flex.containerCells[3].cellFlexWidth-66.666)<.00001);pointer(doc,'pointerup',330);assert.equal(commits,1);assert.deepEqual(flex.containerWeights,[1,1,1]);
  const beforeCancel=structuredClone(flex.containerCells);pointer(handles[3],'pointerdown',300);pointer(doc,'pointermove',350);doc.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.deepEqual(flex.containerCells,beforeCancel);assert.equal(cancels,1);assert.equal(commits,1);
  handles[2].dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));assert.equal(commits,2);assert.equal(Math.round((flex.containerCells[2].cellFlexWidth-beforeCancel[2].cellFlexWidth)*1000),reverse?-1000:1000);
  const beforePointerCancel=structuredClone(flex.containerCells);pointer(handles[2],'pointerdown',300);pointer(doc,'pointermove',-10000);assert.ok(flex.containerCells[2].cellFlexWidth>0);assert.ok(flex.containerCells[3].cellFlexWidth>0);pointer(doc,'pointercancel',-10000);assert.deepEqual(flex.containerCells,beforePointerCancel);assert.equal(cancels,2);
  handles[2].dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true,bubbles:true,cancelable:true}));assert.equal(Math.round((flex.containerCells[2].cellFlexWidth-beforePointerCancel[2].cellFlexWidth)*1000),reverse?-5000:5000);
  const beforeLostCapture=structuredClone(flex.containerCells);pointer(handles[2],'pointerdown',300);pointer(doc,'pointermove',350);pointer(handles[2],'lostpointercapture',350);assert.deepEqual(flex.containerCells,beforeLostCapture);assert.equal(cancels,3);
  layout.style.flexDirection='column';syncContainerGuides(doc);assert.ok(handles.every(handle=>handle.hidden));dom.window.close();
 }
});

test('dragging standard flex columns creates local widths without changing other rows or presets',()=>{
 const flex=makeElement('flex-container',{id:'standard-flex',containerColumns:3,containerWeights:[1,2,1],containerCellCount:6,containerGap:24}),s=makeSection('Standard',{elements:[flex]}),p=newProject();p.pages[0].sections=[s];flex.containerCells=layoutCells(flex);
 const dom=new JSDOM(renderPage(p,p.pages[0],true)),doc=dom.window.document,layout=doc.querySelector('[data-container-layout="standard-flex"]'),nodes=[...layout.querySelectorAll(':scope > .layout-cell')];layout.style.display='flex';layout.style.flexDirection='row';layout.style.columnGap='24px';layout.getBoundingClientRect=()=>({left:0,top:0,right:600,bottom:180,width:600,height:180});
 for(const [slot,node]of nodes.entries())node.getBoundingClientRect=()=>{const index=slot%3,left=[0,162,462][index],width=[138,276,138][index],top=slot<3?0:100;return{left,right:left+width,top,bottom:top+80,width,height:80};};syncContainerGuides(doc);
 const handles=[...layout.querySelectorAll('[data-container-cell-a]')];assert.deepEqual(handles.map(h=>h.hidden),[false,false,true,false,false]);let commits=0;
 bindContainerResizing(doc,{view:()=>flex,begin:()=>structuredClone(flex),updateCells:(id,changes)=>{for(const {slot,width}of changes)flex.containerCells[slot].cellFlexWidth=width;},update:()=>assert.fail('Shared presets must remain intact'),finish:()=>commits++,cancel:()=>assert.fail('Unexpected cancellation')});
 const pointer=(target,type,x)=>{const event=new dom.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,button:0});Object.defineProperty(event,'pointerId',{value:1});target.dispatchEvent(event);};pointer(handles[0],'pointerdown',150);pointer(doc,'pointermove',180);pointer(doc,'pointerup',180);
 assert.equal(commits,1);assert.equal(flex.containerCells[0].cellFlexWidth,30.769);assert.equal(flex.containerCells[1].cellFlexWidth,43.269);assert.ok(flex.containerCells.slice(2).every(cell=>cell.cellFlexWidth===0));assert.deepEqual(flex.containerWeights,[1,2,1]);assert.deepEqual(normalizeProject(p),p);dom.window.close();
});

test('independent flex widths allow halves followed by thirds and export only CSS sizing',()=>{
 const p=newProject(),flex=makeElement('flex-container',{containerColumns:3,containerGap:24}),s=makeSection('Freie Breiten',{elements:[flex]});p.pages[0].sections=[s];p.navigation.tabletDisplay=p.navigation.mobileDisplay='links';addFlexColumn(flex);addFlexColumn(flex);
 for(const [slot,width]of [50,50,33.333,33.333,33.333].entries())ensureCell(flex,slot).cellFlexWidth=width;
 const text=makeElement('text',{parentId:flex.id,slot:4,text:'Bleibt in der fünften Spalte'}),nested=makeElement('flex-container',{parentId:flex.id,slot:2});s.elements.push(text,nested);
 assert.deepEqual(normalizeProject(p),p);assert.deepEqual(flex.containerWeights,[1,1,1]);
 const dom=new JSDOM(renderPage(p,p.pages[0],true)),doc=dom.window.document,layout=doc.querySelector(`[data-container-layout="${flex.id}"]`),cells=[...layout.querySelectorAll(':scope > .layout-cell')];
 assert.equal(cells.length,5);assert.equal(layout.querySelectorAll(':scope > [data-container-cell-a]').length,4);
 assert.match(cells[0].style.getPropertyValue('--cell-flex-basis'),/\* 0\.5 - var\(--container-gap\)/);assert.match(cells[2].style.getPropertyValue('--cell-flex-basis'),/\* 0\.33333 - var\(--container-gap\)/);assert.equal(cells[4].style.getPropertyValue('--cell-flex-shrink'),'0');
 for(const [width,gap]of [[360,16],[1100,24],[600,80]]){
  const sizes=cells.map(cell=>{const share=Number(cell.style.getPropertyValue('--cell-flex-basis').match(/\* ([\d.]+)/)[1]);return Math.max(0,(width+gap)*share-gap);});
  assert.ok(Math.abs(sizes[0]+sizes[1]+gap-width)<.001);assert.ok(sizes.slice(2).reduce((a,b)=>a+b,0)+2*gap<=width);assert.ok(Math.abs(sizes.slice(2).reduce((a,b)=>a+b,0)+2*gap-width)<.1);
 }
 assert.equal(doc.querySelector(`[data-container-layout="${nested.id}"] > .layout-cell`).style.getPropertyValue('--cell-flex-basis'),'');dom.window.close();
 const exported=websiteFiles(p,css,''),out=new JSDOM(exported['index.html']);assert.equal(out.window.document.querySelectorAll('[style]').length,0);assert.equal(out.window.document.querySelector('.element-text p').textContent,text.text);assert.equal(out.window.document.querySelector('[data-container-divider]'),null);assert.equal(exported['js/site.js'],undefined);out.window.close();
 assert.match(exported['css/site.css'],/--cell-flex-basis:\s*max\(0px,calc\(\(100% \+ var\(--container-gap\)\)/);assert.match(exported['css/site.css'],/--cell-flex-basis:\s*initial/);
});

test('independent widths inherit on tablet, stack on mobile and reset without exporting unrelated cell styles',()=>{
 const p=newProject(),flex=makeElement('flex-container'),s=makeSection('Geräte',{elements:[flex]});p.pages[0].sections=[s];const cell=ensureCell(flex,0);cell.cellFlexWidth=66.667;
 assert.equal(responsiveSection(s,'tablet').elements[0].containerCells[0].cellFlexWidth,66.667);assert.equal(responsiveSection(s,'mobile').elements[0].containerCells[0].cellFlexWidth,0);
 const initial=responsiveCSS(p),mobileRule=initial.match(new RegExp('\\.layout-cell-'+flex.id+'-0\\{([^}]+)\\}'))?.[1];// The desktop width is an inline style, so the device width must be !important to take effect.
 assert.ok(mobileRule.includes('--cell-flex-basis:initial!important'));assert.doesNotMatch(mobileRule,/padding:|border-|color:/);
 setResponsive(cell,'tablet','cellFlexWidth',25);setResponsive(cell,'mobile','cellFlexWidth',50);assert.equal(responsiveSection(s,'tablet').elements[0].containerCells[0].cellFlexWidth,25);assert.equal(responsiveSection(s,'mobile').elements[0].containerCells[0].cellFlexWidth,50);assert.equal(cell.cellFlexWidth,66.667);
 assert.match(responsiveCSS(p),/--cell-flex-basis:max\(0px,calc\(\(100% \+ var\(--container-gap\)\) \* 0\.25 - var\(--container-gap\)\)\)!important/);
 setResponsive(cell,'mobile','cellFlexWidth',0);assert.equal(responsiveSection(s,'mobile').elements[0].containerCells[0].cellFlexWidth,0);assert.match(responsiveCSS(p),/--cell-flex-basis:initial/);assert.deepEqual(normalizeProject(p),p);
 assert.equal(flexCellStyle(cell,{...flex,containerDirection:'column'}),'');assert.equal(flexCellStyle(cell,makeElement('grid-container')),'');
 for(const [value,expected]of [[999,100],[-12,0],[33.3334,33.333],[Infinity,0],['50%;position:fixed',0]])assert.equal(normalizeCell({cellFlexWidth:value}).cellFlexWidth,expected);
});

test('additional flex columns retain the per-row count, wrap, and survive layout changes and export',()=>{
 const p=newProject(),flex=makeElement('flex-container',{containerColumns:3}),s=makeSection('Mehr Spalten',{elements:[flex]});p.pages[0].sections=[s];
 const added=addFlexColumn(flex,s.elements);assert.equal(added.slot,3);assert.equal(added.name,'Spalte 4');assert.equal(flex.containerColumns,3);assert.equal(flex.containerWrap,'wrap');assert.equal(layoutCells(flex).length,4);
 applyFlexLayout(flex,'desktop',[1,2,1],s.elements);assert.equal(layoutCells(flex).length,4);assert.deepEqual(normalizeProject(p),p);
 assert.match(containerStyle(flex),/--container-slot-weight-3:1;/);
 const editor=new JSDOM(renderPage(p,p.pages[0],true));assert.equal(editor.window.document.querySelectorAll('[data-flex-add]').length,1);assert.equal(editor.window.document.querySelectorAll('.layout-flex > .layout-cell').length,4);editor.window.close();
 const files=websiteFiles(p,css,''),dom=new JSDOM(files['index.html']);assert.equal(dom.window.document.querySelectorAll('.layout-flex > .layout-cell').length,4);assert.equal(dom.window.document.querySelector('[data-flex-add]'),null);assert.match(files['css/site.css'],/--container-wrap:\s*wrap/);dom.window.close();
 flex.containerCellCount=96;assert.equal(addFlexColumn(flex),null);
});

test('height units and separate text colors survive responsive projection, sanitization and export',()=>{
 const p=newProject(),flex=makeElement('flex-container',{containerMinHeight:80.5,containerMinHeightUnit:'vh',color:'#123456',headingColor:'#654321',linkColor:'#007788',linkHoverColor:'#aa3355'}),heading=makeElement('heading',{parentId:flex.id,slot:0}),text=makeElement('text',{parentId:flex.id,slot:0,text:'Text mit Link',richText:{text:[{text:'Text mit '},{text:'Link',href:'https://example.com'}]}}),s=makeSection('Farben',{elements:[flex,heading,text]});p.pages[0].sections=[s];
 const cell=ensureCell(flex,1,s.elements);cell.headingColor='#abcdef';cell.linkColor='#aabbcc';cell.linkHoverColor='#223344';setResponsive(cell,'mobile','headingColor','#010203');
 setResponsive(flex,'tablet','containerMinHeightUnit','rem');setResponsive(flex,'tablet','containerMinHeight',12.75);setResponsive(flex,'mobile','containerMinHeightUnit','%');setResponsive(flex,'mobile','containerMinHeight',50);setResponsive(flex,'mobile','headingColor','#8899aa');
 setResponsive(flex,'mobile','color','#995511');setResponsive(flex,'mobile','padding',12);
 assert.deepEqual(normalizeProject(p),p);assert.match(containerStyle(flex),/--container-min-height:80.5vh/);assert.match(containerStyle(flexContainerView(flex,'tablet')),/--container-min-height:12.75rem/);assert.equal(flexContainerView(flex,'mobile').color,'#995511');assert.equal(flexContainerView(flex,'mobile').padding,12);assert.equal(flex.color,'#123456');
 const doc=new JSDOM(renderPage(p,p.pages[0])).window.document,wrapper=doc.querySelector('.element-flex-container');assert.equal(wrapper.classList.contains('has-custom-color'),false);assert.equal(wrapper.style.getPropertyValue('--ink'),'#123456');assert.equal(wrapper.style.getPropertyValue('--heading'),'#654321');assert.equal(wrapper.style.getPropertyValue('--link-hover'),'#aa3355');assert.equal(doc.querySelector('.layout-cell-'+flex.id+'-1').style.getPropertyValue('--heading'),'#abcdef');doc.defaultView.close();
 const exported=websiteFiles(p,css,'')['css/site.css'];assert.match(exported,/--container-min-height:\s*12.75rem/);assert.match(exported,/--container-min-height:\s*50%/);assert.match(exported,/--heading:\s*#010203/);assert.match(exported,/--link-hover:\s*#223344/);assert.ok(exported.includes(':hover'));
 flex.containerMinHeightUnit='px;position:fixed';flex.linkColor='red;background:url(https://example.com)';const safe=normalizeProject(p).pages[0].sections[0].elements[0];assert.equal(safe.containerMinHeightUnit,'px');assert.equal(safe.linkColor,'');assert.ok(!containerStyle(safe).includes('position:fixed'));
 for(const unit of ['px','vh','%','rem','em'])assert.ok(containerStyle(makeElement('flex-container',{containerMinHeight:10.25,containerMinHeightUnit:unit})).includes(`--container-min-height:10.25${unit}`));
});

test('flex layouts preserve every column and its content across independent device layouts and exports',()=>{
 const p=newProject(),flex=makeElement('flex-container',{containerColumns:3,containerWeights:[1,2,1]}),text=makeElement('text',{parentId:flex.id,slot:2,text:'Dritte Spalte'}),s=makeSection('Flex',{elements:[flex,text]});p.pages[0].sections=[s];
 const cell=ensureCell(flex,2,s.elements);cell.padding=17;cell.background='#aabbcc';
 applyFlexLayout(flex,'tablet',[1,3],s.elements);setResponsive(flex,'tablet','containerReverse',true);
 assert.equal(flexContainerView(flex,'mobile').containerColumns,1);assert.equal(flexContainerView(flex,'mobile').containerReverse,false);
 assert.equal(layoutCells(responsiveSection(s,'mobile').elements[0],s.elements).length,3);
 applyFlexLayout(flex,'mobile',[3,1],s.elements);setResponsive(flex,'mobile','containerMinHeight',240);
 const mobile=responsiveSection(s,'mobile').elements[0],tablet=responsiveSection(s,'tablet').elements[0];
 assert.deepEqual(mobile.containerWeights,[3,1]);assert.deepEqual(tablet.containerWeights,[1,3]);assert.deepEqual(flex.containerWeights,[1,2,1]);
 assert.match(containerStyle(mobile),/--container-slot-weight-2:3;/);assert.match(containerStyle(tablet),/--container-order-direction:-1;/);
 assert.equal(mobile.containerCells[2].padding,17);assert.equal(text.slot,2);assert.equal(normalizeCell({name:'Div 2'},1).name,'Spalte 2');
 applyFlexLayout(flex,'desktop',[1],s.elements);assert.equal(layoutCells(flex,s.elements).length,3);assert.equal(flex.containerCells[2].background,'#aabbcc');
 assert.deepEqual(normalizeProject(p),p);
 const files=websiteFiles(p,css,''),dom=new JSDOM(files['index.html']);assert.equal(dom.window.document.querySelectorAll('.layout-flex > .layout-cell').length,3);assert.equal(dom.window.document.querySelector('.element-text p').textContent,'Dritte Spalte');
 assert.match(files['css/site.css'],/--container-slot-weight-2:\s*3/);assert.match(files['css/site.css'],/--container-min-height:\s*240px/);assert.match(files['css/site.css'],/--container-order-direction:\s*-1/);dom.window.close();
});

test('custom flex widths redistribute the remaining columns proportionally',()=>{
 const weights=flexColumnWeights([1,2,1],1,60),total=weights.reduce((a,b)=>a+b,0);
 assert.ok(Math.abs(weights[1]/total-.6)<.005);assert.equal(weights[0],weights[2]);
 const limited=flexColumnWeights([1,1,1,1,1,1],0,99);assert.ok(limited[0]/limited.reduce((a,b)=>a+b,0)<=.755);
 assert.deepEqual(flexColumnWeights([1],0,25),[1]);assert.deepEqual(flexColumnWeights([1,1],0,NaN),[1,1]);
 const empty=makeElement('flex-container');applyFlexLayout(empty,'desktop',[1]);assert.equal(layoutCells(empty).length,1);
});

test('reversed flex column dividers follow visual movement and cancel safely',()=>{
 const dom=new JSDOM('<div data-container-layout="flex" style="display:flex;flex-direction:row;--container-columns:2"><div class="layout-cell" data-container-cell="0"></div><div class="layout-cell" data-container-cell="1"></div><button class="container-divider" data-container-id="flex" data-container-divider="0"></button></div>'),doc=dom.window.document,layout=doc.querySelector('[data-container-layout]'),handle=doc.querySelector('button'),cells=doc.querySelectorAll('.layout-cell');
 layout.getBoundingClientRect=()=>({left:0,top:0,width:216,height:80});cells[0].getBoundingClientRect=()=>({left:116,right:216,top:0,width:100,height:80});cells[1].getBoundingClientRect=()=>({left:0,right:100,top:0,width:100,height:80});
 syncContainerGuides(doc);assert.equal(handle.hidden,false);assert.equal(handle.style.left,'108px');
 let weights=[1,1],commits=0;const view=()=>({type:'flex-container',containerColumns:2,containerGap:16,containerDirection:'row',containerReverse:true,containerWeights:weights});
 bindContainerResizing(doc,{view,begin:()=>[...weights],update:(id,value)=>{weights=value;},finish:()=>commits++,cancel:before=>{weights=before;}});
 const pointer=(target,type,x)=>{const event=new dom.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,button:0});Object.defineProperty(event,'pointerId',{value:1});target.dispatchEvent(event);};
 pointer(handle,'pointerdown',108);pointer(doc,'pointermove',128);assert.ok(weights[0]<1);pointer(doc,'pointercancel',128);assert.deepEqual(weights,[1,1]);assert.equal(commits,0);
 handle.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));assert.ok(weights[0]<1);assert.equal(commits,1);dom.window.close();
});

test('the last cell of every flex row resizes into free space without wrapping its neighbours',()=>{
 for(const reverse of [false,true]){
  const dom=new JSDOM(`<div data-container-layout="flex" style="display:flex;flex-direction:${reverse?'row-reverse':'row'};column-gap:24px">${[0,1,2].map(slot=>`<div data-container-cell="${slot}"></div><button class="container-divider" data-container-divider="edge-${slot}" data-container-cell-edge="${slot}" data-container-id="flex"></button>`).join('')}</div>`),doc=dom.window.document,layout=doc.querySelector('div'),cells=[...layout.querySelectorAll('[data-container-cell]')],handles=[...layout.querySelectorAll('button')];
  let width=33.333,commits=0;const changed=[];layout.getBoundingClientRect=()=>({left:10,top:20,width:600,height:180});
  cells.forEach((node,slot)=>node.getBoundingClientRect=()=>{const size=slot===1?624*width/100-24:184,left=slot===1?(reverse?402-size:218):(reverse?426:10),top=slot===2?120:20;return {left,right:left+size,top,bottom:top+80,width:size,height:80};});
  bindContainerResizing(doc,{view:()=>({containerDirection:reverse?'row-reverse':'row',containerGap:24}),begin:()=>width,updateCells:(id,changes)=>{assert.equal(changes.length,1);assert.equal(changes[0].slot,1);width=changes[0].width;changed.push(changes[0].slot);syncContainerGuides(doc);},finish:()=>commits++,cancel:before=>{width=before;syncContainerGuides(doc);}});
  syncContainerGuides(doc);assert.deepEqual(handles.map(handle=>handle.hidden),[true,false,false]);assert.equal(handles[1].getAttribute('aria-valuemax'),'66.666');
  const pointer=(type,x)=>{const event=new dom.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,button:0});Object.defineProperty(event,'pointerId',{value:1});(type==='pointerdown'?handles[1]:doc).dispatchEvent(event);};
  pointer('pointerdown',300);pointer('pointermove',reverse?-1000:1000);assert.equal(width,66.666);const end=cells[1].getBoundingClientRect();assert.ok(reverse?end.left>=10:end.right<=610);pointer('pointercancel',300);assert.equal(width,33.333);assert.equal(commits,0);
  pointer('pointerdown',300);pointer('pointermove',reverse?-1000:1000);pointer('pointerup',300);assert.equal(width,66.666);assert.equal(commits,1);handles[1].dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:reverse?'ArrowRight':'ArrowLeft',shiftKey:true,bubbles:true,cancelable:true}));assert.equal(width,61.666);assert.equal(commits,2);
  cells[0].style.marginRight='20px';cells[1].style.marginLeft='10px';syncContainerGuides(doc);assert.equal(handles[1].getAttribute('aria-valuemax'),'61.858');assert.ok(changed.every(slot=>slot===1));layout.style.flexDirection='column';syncContainerGuides(doc);assert.ok(handles.every(handle=>handle.hidden));dom.window.close();
 }
});

test('single flex cells resize from their free edge with limits, keyboard and cancellation',()=>{
 const dom=new JSDOM('<div data-container-layout="flex" style="display:flex;flex-direction:row;column-gap:24px"><div data-container-cell="0"></div><div data-container-cell="1"></div><button class="container-divider" data-container-divider="edge-1" data-container-cell-edge="1" data-container-id="flex"></button></div>'),doc=dom.window.document,layout=doc.querySelector('div'),cells=layout.querySelectorAll('[data-container-cell]'),handle=doc.querySelector('button');
 let width=33.333,reverse=false,sameRow=false,commits=0;
 layout.getBoundingClientRect=()=>({left:10,top:20,width:600,height:180});
 cells[0].getBoundingClientRect=()=>({left:10,right:194,top:20,width:184,height:80});
 cells[1].getBoundingClientRect=()=>{const pixels=624*width/100-24,left=reverse?610-pixels:10;return {left,right:left+pixels,top:sameRow?20:120,width:pixels,height:80};};
 bindContainerResizing(doc,{view:()=>({containerDirection:reverse?'row-reverse':'row',containerGap:24}),begin:()=>width,updateCells:(id,changes)=>{assert.equal(id,'flex');assert.equal(changes.length,1);assert.equal(changes[0].slot,1);width=changes[0].width;syncContainerGuides(doc);},finish:()=>commits++,cancel:before=>{width=before;syncContainerGuides(doc);}});
 const pointer=(type,x)=>{const event=new dom.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,button:0});Object.defineProperty(event,'pointerId',{value:1});(type==='pointerdown'?handle:doc).dispatchEvent(event);};
 syncContainerGuides(doc);assert.equal(handle.hidden,false);assert.equal(handle.style.top,'100px');assert.ok(Math.abs(parseFloat(handle.style.left)-184)<.01);
 pointer('pointerdown',194);pointer('pointermove',298);assert.ok(Math.abs(width-50)<.001);pointer('pointercancel',298);assert.equal(width,33.333);assert.equal(commits,0);
 pointer('pointerdown',194);pointer('pointermove',1000);assert.equal(width,100);pointer('pointerup',1000);assert.equal(commits,1);
 handle.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowLeft',shiftKey:true,bubbles:true,cancelable:true}));assert.equal(width,95);assert.equal(commits,2);
 reverse=true;layout.style.flexDirection='row-reverse';syncContainerGuides(doc);handle.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));assert.equal(width,94);
 pointer('pointerdown',10);pointer('pointermove',10000);assert.ok(width>0&&width<10);doc.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(width,94);
 sameRow=true;syncContainerGuides(doc);assert.equal(handle.hidden,true);sameRow=false;layout.style.flexDirection='column';syncContainerGuides(doc);assert.equal(handle.hidden,true);dom.window.close();
});

test('semantic sections remain empty, have stable anchors and avoid nesting main landmarks',()=>{
 const p=newProject(),s=makeSection('Hauptinhalt',{semanticTag:'main',anchor:'inhalt'});p.pages[0].sections=[s];
 const dom=new JSDOM(renderPage(p,p.pages[0])),doc=dom.window.document;assert.equal(doc.querySelectorAll('main').length,1);assert.ok(doc.querySelector('main#inhalt.site-section'));assert.equal(doc.querySelector('main#inhalt').textContent,'');assert.deepEqual(normalizeProject(p),p);dom.window.close();
});

test('nested flex/grid cells preserve content, backgrounds, frames and spacing in standalone exports',()=>{
 const p=newProject(),flex=makeElement('flex-container',{containerColumns:3,containerWeights:[1,2,1],paddingMode:'sides',paddingTop:12,paddingRight:20,paddingBottom:18,paddingLeft:20,marginTop:8,frameEnabled:true,frameMode:'sides',frameBottomWidth:4,frameBottomColor:'#123456'}),grid=makeElement('grid-container',{parentId:flex.id,slot:1,containerColumns:2,containerRows:2,containerWeights:[2,1],backgroundType:'gradient',backgroundGradientStops:[{id:'a',color:'#ff0000',position:0},{id:'b',color:'#00ff00',position:40},{id:'c',color:'#0000ff',position:100}]}),text=makeElement('text',{parentId:grid.id,slot:3,text:'Verschachtelter Inhalt'}),s=makeSection('Layout',{elements:[flex,grid,text]});p.pages[0].sections=[s];
 assert.deepEqual(normalizeProject(p),p);assert.deepEqual([...descendantIds(s,flex.id)],[flex.id,grid.id,text.id]);assert.equal(canParent(s,flex.id,grid.id),false);
 const files=websiteFiles(p,css,''),dom=new JSDOM(files['index.html']),doc=dom.window.document,style=doc.createElement('style');style.textContent=files['css/site.css'];doc.head.append(style);
 assert.equal(doc.querySelectorAll('.layout-flex').length,1);assert.equal(doc.querySelectorAll('.layout-grid').length,1);assert.equal(doc.querySelectorAll('.layout-grid > .layout-cell').length,4);assert.equal(doc.querySelectorAll('.element-text').length,1);assert.equal(doc.querySelector('.layout-grid > .layout-cell:last-child p').textContent,'Verschachtelter Inhalt');
 const box=dom.window.getComputedStyle(doc.querySelector('.element-flex-container'));assert.equal(box.padding,'12px 20px 18px');assert.equal(box.borderBottomWidth,'4px');assert.equal(box.borderBottomColor,'rgb(18, 52, 86)');assert.equal(box.marginTop,'8px');assert.match(files['css/site.css'],/#00ff00 40%/);assert.ok(!files['index.html'].includes('data-container-divider'));assert.ok(!files['index.html'].includes('empty-cell'));dom.window.close();
});

test('layout imports reject cyclic parents, hostile frame styles and malformed geometry',()=>{
 const p=newProject(),a=makeElement('grid-container'),b=makeElement('flex-container',{parentId:a.id});a.parentId=b.id;a.frameEnabled=true;a.frameTopColor='red;position:fixed';a.frameTopStyle='solid;background:red';a.containerColumns=999;a.containerWeights=[0,-1,Infinity];p.pages[0].sections=[makeSection('Test',{semanticTag:'script',elements:[a,b]})];
 a.containerCells=[{slot:0,backgroundType:'image',backgroundImage:'data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')}];
 const result=normalizeProject(p),section=result.pages[0].sections[0],first=section.elements[0];assert.equal(section.semanticTag,'section');assert.equal(first.parentId,'');assert.equal(first.frameTopColor,'#dedce5');assert.equal(first.frameTopStyle,'solid');assert.equal(first.containerColumns,12);assert.equal(first.containerCells[0].backgroundImage,'');assert.ok(!renderPage(result,result.pages[0]).includes('position:fixed'));
});

test('line gradients retain multiple stops and responsive layouts export per-device box values',()=>{
 const p=newProject(),line=makeElement('html-hr',{linePaint:'gradient',lineGradientStops:[{id:'a',color:'#ff0000',position:0},{id:'b',color:'#00ff0080',position:35},{id:'c',color:'#0000ff',position:100}]}),grid=makeElement('grid-container');p.pages[0].sections=[makeSection('Test',{elements:[line,grid]})];
 setResponsive(grid,'mobile','containerColumns',2);setResponsive(grid,'mobile','containerWeights',[1,3]);setResponsive(grid,'mobile','paddingMode','sides');setResponsive(grid,'mobile','paddingTop',9);setResponsive(grid,'mobile','marginBottom',25);setResponsive(grid,'mobile','frameEnabled',true);setResponsive(grid,'mobile','frameWidth',3);
 assert.deepEqual(normalizeProject(p),p);const files=websiteFiles(p,css,'');assert.match(files['css/site.css'],/#00ff0080 35%/);assert.match(responsiveCSS(p),/--container-mobile-template:minmax\(0,1fr\) minmax\(0,3fr\)/);assert.match(responsiveCSS(p),/padding:9px 0px 0px 0px/);assert.match(responsiveCSS(p),/border-top:3px solid/);
 p.settings.frameEnabled=true;p.settings.frameMode='sides';p.settings.frameLeftWidth=5;p.settings.buttonFrameEnabled=true;p.settings.buttonFrameColor='#112233';assert.ok(rootStyle(p.settings).includes('--page-frame-left:5px solid'));assert.ok(rootStyle(p.settings).includes('--button-frame-top:1px solid #112233'));
});

test('free areas snap across unequal tracks and resize from the existing edge',()=>{
 const area={cellColumn:2,cellRow:2,cellWidth:1,cellHeight:1},columns=[116,216,96],rows=[96,156,76];
 assert.deepEqual(areaFromDelta(area,columns,rows,216,156),{...area,cellColumn:3,cellRow:3});
 assert.deepEqual(areaFromDelta(area,columns,rows,-116,-96),{...area,cellColumn:1,cellRow:1});
 assert.deepEqual(areaFromDelta(area,columns,rows,96,76,true),{...area,cellWidth:2,cellHeight:2});
 assert.deepEqual(areaFromDelta(area,columns,rows,999,999,true),{...area,cellWidth:2,cellHeight:2});
 const fit=fitGridAreas([{slot:0,...area},{slot:1,...area}],1,1);assert.equal(fit.rows,2);assert.equal(fit.cells[1].cellRow,2);assert.equal(fit.cells[0].cellWidth,1);
});

test('grid edges resize independently and leading edges preserve the opposite boundary',()=>{
 const area={cellColumn:2,cellRow:2,cellWidth:2,cellHeight:2},tracks=[100,100,100,100,100];
 for(const [edge,dx,dy,expected]of [
  ['e',100,100,{cellWidth:3}],['s',100,100,{cellHeight:3}],
  ['w',-100,100,{cellColumn:1,cellWidth:3}],['n',100,-100,{cellRow:1,cellHeight:3}],
  ['nw',-100,-100,{cellColumn:1,cellRow:1,cellWidth:3,cellHeight:3}],
  ['ne',100,-100,{cellRow:1,cellWidth:3,cellHeight:3}],
  ['sw',-100,100,{cellColumn:1,cellWidth:3,cellHeight:3}],['se',100,100,{cellWidth:3,cellHeight:3}]
 ])assert.deepEqual(areaFromDelta(area,tracks,tracks,dx,dy,edge),{...area,...expected},edge);
 assert.deepEqual(areaFromDelta(area,tracks,tracks,999,999,'nw'),{cellColumn:3,cellRow:3,cellWidth:1,cellHeight:1});
});

test('grid tracks stay fixed while only inner areas expose resize handles',()=>{
 const p=newProject(),grid=makeElement('grid-container',{containerColumns:3,containerRows:2,containerMinRow:80,containerRowWeights:[1,2]});p.pages[0].sections=[makeSection('Festes Raster',{elements:[grid]})];
 const dom=new JSDOM(renderPage(p,p.pages[0],true)),doc=dom.window.document,layout=doc.querySelector(`[data-container-layout="${grid.id}"]`);
 assert.equal(layout.style.getPropertyValue('--container-row-template'),'80px 160px');assert.equal(layout.querySelector(':scope > [data-container-divider]'),null);assert.equal(layout.querySelector(':scope > [data-container-row-divider]'),null);assert.equal(layout.querySelectorAll('[data-container-cell="0"] > [data-grid-resize]').length,3);
 const files=websiteFiles(p,css,'');assert.match(files['css/site.css'],/--container-row-template:\s*80px 160px/);assert.ok(!files['index.html'].includes('data-grid-resize'));dom.window.close();
});

test('grid placement pushes only colliding neighbours down, grows rows and respects the row limit',()=>{
 const grid=makeElement('grid-container',{containerColumns:3,containerRows:2,containerFreeGrid:true});
 Object.assign(ensureCell(grid,0),{cellColumn:1,cellRow:1});Object.assign(ensureCell(grid,1),{cellColumn:2,cellRow:1});Object.assign(ensureCell(grid,2),{cellColumn:1,cellRow:2,cellWidth:3});
 const before=JSON.stringify(grid),area={cellColumn:1,cellRow:1,cellWidth:2,cellHeight:2},plan=placeGridArea(grid,0,area);
 assert.equal(plan.rows,4);assert.deepEqual(plan.cells.map(cell=>[cell.slot,cell.cellColumn,cell.cellRow,cell.cellWidth,cell.cellHeight]),[[0,1,1,2,2],[1,2,3,1,1],[2,1,4,3,1]]);assert.equal(JSON.stringify(grid),before);
 assert.equal(placeGridArea(grid,0,{...area,cellHeight:24}),null);assert.equal(placeGridArea(grid,0,{...area,cellWidth:4}),null);
 const overlapping=placeGridArea({...grid,containerOverlap:true},0,area);assert.equal(overlapping.rows,2);assert.equal(overlapping.cells.find(cell=>cell.slot===1).cellRow,1);
});

test('wide grid areas resize locally beside single-track neighbours across T junctions',()=>{
 let project=newProject();const grid=makeElement('grid-container',{containerColumns:6,containerRows:8,containerFreeGrid:true}),id=grid.id;
 // Eight areas as in the reported layout; the tall sixth track borders several rows.
 const areas=[[1,1,2,1],[3,1,1,3],[1,2,2,2],[4,1,2,1],[6,1,1,7],[4,2,2,2],[1,4,1,3],[2,4,4,5]];
 for(const [slot,[cellColumn,cellRow,cellWidth,cellHeight]]of areas.entries())Object.assign(ensureCell(grid,slot),{cellColumn,cellRow,cellWidth,cellHeight});
 project.pages[0].sections=[makeSection('Gemischtes Grid',{elements:[grid,makeElement('text',{parentId:id,slot:7,text:'Inhalt bleibt in Spalte 8'})]})];
 const dom=new JSDOM('',{pretendToBeVisual:true}),doc=dom.window.document,section=()=>project.pages[0].sections[0],view=()=>responsiveSection(section(),'tablet').elements[0];let commits=0;
 const mount=()=>{doc.body.innerHTML=renderPage(project,project.pages[0],true,'','tablet');const layout=doc.querySelector(`[data-container-layout="${id}"]`);layout.style.gridTemplateColumns=view().containerWeights.map(weight=>`${weight*100}px`).join(' ');layout.style.gridTemplateRows=Array(8).fill('80px').join(' ');layout.getBoundingClientRect=()=>({left:0,top:0,width:680,height:752});return layout;};
 bindGridAreas(doc,{view,begin:()=>structuredClone(project),select(){},update:(id,plan)=>applyGridPlan(section(),id,'tablet',plan),finish:()=>commits++,cancel:before=>{project=before;mount();}});
 const pointer=(node,type,x,y=500)=>{const event=new dom.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperty(event,'pointerId',{value:1});node.dispatchEvent(event);};
 let layout=mount();const before=structuredClone(project),handle=()=>layout.querySelector('[data-grid-resize="e"][data-slot="7"]');
 pointer(handle(),'pointerdown',564);assert.equal(doc.activeElement,handle());pointer(doc,'pointermove',680);assert.equal(doc.querySelector('.editor-drag-feedback.is-limited'),null);assert.equal(layout.querySelector('[data-container-cell="7"]').style.gridColumn,'2/span 5');assert.equal(layout.querySelector('[data-container-cell="4"]').style.gridRow,'9/span 7');assert.equal(layout.style.gridTemplateColumns,'100px 100px 100px 100px 100px 100px');assert.deepEqual(project,before);
 pointer(doc,'pointermove',448);assert.equal(doc.querySelector('.editor-drag-feedback.is-limited'),null);pointer(doc,'pointerup',448);
 assert.equal(commits,1);assert.equal(view().containerCells.find(c=>c.slot===7).cellWidth,3);assert.deepEqual(view().containerWeights,[1,1,1,1,1,1]);assert.equal(section().elements[0].containerCells[7].cellWidth,4);assert.equal(section().elements[1].slot,7);
 const committed=structuredClone(project);layout=mount();pointer(handle(),'pointerdown',448);pointer(doc,'pointermove',564);doc.body.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.deepEqual(project,committed);
 layout=mount();handle().dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));assert.equal(view().containerCells.find(c=>c.slot===7).cellWidth,4);
 const afterKey=structuredClone(project);layout=mount();pointer(handle(),'pointerdown',448);pointer(doc,'pointermove',564);pointer(doc,'pointercancel',564);assert.deepEqual(project,afterKey);
 assert.deepEqual(normalizeProject(project),project);assert.match(websiteFiles(project,css,'')['css/site.css'],/grid-column:\s*2\/span 4/);dom.window.close();
});

test('resizing a grid seam exchanges space then reflows neighbours at their minimum width',()=>{
 const grid=makeElement('grid-container',{containerColumns:6,containerRows:2,containerFreeGrid:true});
 Object.assign(ensureCell(grid,0),{cellColumn:1,cellRow:1,cellWidth:3});Object.assign(ensureCell(grid,1),{cellColumn:4,cellRow:1,cellWidth:3});Object.assign(ensureCell(grid,2),{cellColumn:1,cellRow:2,cellWidth:6});
 const before=JSON.stringify(grid),area=gridArea(grid.containerCells[0],grid),plan=resizeGridArea(grid,0,{...area,cellWidth:5});
 assert.equal(plan.rows,2);assert.deepEqual(plan.cells.map(cell=>[cell.slot,cell.cellColumn,cell.cellRow,cell.cellWidth,cell.cellHeight]),[[0,1,1,5,1],[1,6,1,1,1],[2,1,2,6,1]]);assert.equal(JSON.stringify(grid),before);
 const full=resizeGridArea(grid,0,{...area,cellWidth:6});assert.equal(full.cells[0].cellWidth,6);assert.equal(full.cells[1].cellWidth,3);assert.equal(full.cells[1].cellRow,2);assert.equal(full.cells[2].cellRow,3);assert.equal(full.rows,3);
 const smaller=resizeGridArea(grid,0,{...area,cellWidth:2});assert.equal(smaller.cells[1].cellColumn,3);assert.equal(smaller.cells[1].cellWidth,4);assert.equal(smaller.cells[1].cellRow,1);
 const overlapping=resizeGridArea({...grid,containerOverlap:true},0,{...area,cellWidth:5});assert.equal(overlapping.cells[1].cellColumn,4);assert.equal(overlapping.cells[1].cellWidth,3);
});

test('corner resizing follows shared T junctions while keeping the outer grid footprint fixed',()=>{
 const grid=makeElement('grid-container',{containerColumns:4,containerRows:4,containerFreeGrid:true});
 Object.assign(ensureCell(grid,0),{cellColumn:1,cellRow:1,cellWidth:2,cellHeight:2});Object.assign(ensureCell(grid,1),{cellColumn:3,cellRow:1,cellWidth:2,cellHeight:2});Object.assign(ensureCell(grid,2),{cellColumn:1,cellRow:3,cellWidth:4,cellHeight:2});
 const plan=resizeGridArea(grid,0,{cellColumn:1,cellRow:1,cellWidth:3,cellHeight:3});assert.equal(plan.rows,4);
 assert.deepEqual(plan.cells.map(cell=>[cell.slot,cell.cellColumn,cell.cellRow,cell.cellWidth,cell.cellHeight]),[[0,1,1,3,3],[1,4,1,1,3],[2,1,4,4,1]]);
 const restored={...grid,containerCells:plan.cells};assert.deepEqual(resizeGridArea(restored,0,{cellColumn:1,cellRow:1,cellWidth:2,cellHeight:2}).cells,grid.containerCells.map(cell=>({slot:cell.slot,...gridArea(cell,grid)})));
});

test('grid presets preserve stable div slots and contents while responsive cell styles export independently',()=>{
 const p=newProject(),grid=makeElement('grid-container'),text=makeElement('text',{parentId:grid.id,slot:1,text:'Bleibt im selben Div'}),s=makeSection('Freies Layout',{elements:[grid,text]});p.pages[0].sections=[s];
 const cell=ensureCell(grid,1,s.elements);cell.cellDirection='row';cell.padding=18;cell.marginBottom=20;cell.frameEnabled=true;cell.frameWidth=3;cell.backgroundType='slideshow';cell.backgroundSlides=['https://example.com/a.jpg','https://example.com/b.jpg'];
 applyGridPreset(grid,'bento',s.elements);const after=grid.containerCells.find(c=>c.slot===1);assert.equal(after.cellDirection,'row');assert.equal(after.cellColumn,3);assert.equal(text.slot,1);
 setResponsive(after,'mobile','padding',6);setResponsive(after,'mobile','marginBottom',0);setResponsive(after,'mobile','frameEnabled',false);assert.deepEqual(normalizeProject(p),p);
 const mobile=responsiveSection(s,'mobile'),mobileCells=layoutCells(mobile.elements[0],mobile.elements);assert.equal(mobile.elements[0].containerColumns,1);assert.equal(mobileCells[1].padding,6);assert.equal(mobileCells[1].cellWidth,1);assert.equal(mobileCells[1].cellRow,2);assert.equal(grid.containerColumns,4);
 const files=websiteFiles(p,css,''),dom=new JSDOM(files['index.html']),doc=dom.window.document;assert.equal(doc.querySelectorAll('.element-text').length,1);assert.equal(doc.querySelectorAll('.layout-grid > .layout-cell').length,4);assert.ok(files['js/site.js'].includes('data-background-slideshow'));assert.ok(!files['index.html'].includes('data-grid-move'));
 assert.match(responsiveCSS(p),/padding:6px/);assert.match(responsiveCSS(p),/margin:0px 0px 0px 0px/);assert.match(responsiveCSS(p),/border-top:none/);assert.deepEqual(gridArea(grid.containerCells[0],grid),{cellColumn:1,cellRow:1,cellWidth:2,cellHeight:2});dom.window.close();
});

test('a duplicate lands directly below the original, in a column and at the top level',async()=>{
 const {duplicateElementBelow}=await import('../builder/element-actions.mjs');
 const flex=makeElement('flex-container',{row:1,rows:4}),a=makeElement('heading',{parentId:flex.id,slot:0,name:'A'}),b=makeElement('text',{parentId:flex.id,slot:0,name:'B'}),c=makeElement('button',{parentId:flex.id,slot:0,name:'C'});
 const below=makeElement('image',{row:5,rows:6,name:'Bild',responsive:{mobile:{row:9}}}),top=makeElement('heading',{row:11,rows:2,name:'Unten'});
 const s=makeSection('Inhalt',{elements:[flex,a,b,c,below,top]});
 const copy=duplicateElementBelow(s,a.id);
 assert.deepEqual(s.elements.filter(e=>e.parentId===flex.id).map(e=>e.name),['A','A Kopie','B','C'],'in a column the copy follows the original');
 assert.equal(copy.slot,0);
 const box=duplicateElementBelow(s,flex.id);
 assert.equal(box.row,5,'a top-level copy takes the rows right below the original');
 assert.deepEqual([below.row,top.row],[9,15],'everything further down moves down by its height');
 assert.equal(s.elements.filter(e=>e.parentId===box.id).length,4,'the copy brings its content');
 assert.equal(below.responsive.mobile.row,9,'own phone rows are only moved when the original has own phone rows');
 const mobileOriginal=makeElement('text',{row:1,rows:2,responsive:{mobile:{row:3,rows:2}}}),mobileBelow=makeElement('text',{row:3,rows:2,responsive:{mobile:{row:6}}}),m=makeSection('Mobil',{elements:[mobileOriginal,mobileBelow]});
 const mobileCopy=duplicateElementBelow(m,mobileOriginal.id);
 assert.deepEqual([mobileCopy.row,mobileCopy.responsive.mobile.row,mobileBelow.responsive.mobile.row],[3,5,8]);
});
