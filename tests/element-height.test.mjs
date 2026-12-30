import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {makeElement,makeSection,newProject,normalizeProject,renderPage,websiteFiles} from '../builder/core.mjs';
import {setElementHeight} from '../builder/element-resize.mjs';
import {elementHeightKind,elementHeightStyle,elementHeightContentCSS,gridHeight} from '../builder/element-height.mjs';
import {responsiveCSS} from '../builder/responsive.mjs';
import {ensureCell} from '../builder/layout-containers.mjs';

test('height handles cover useful areas including Grid containers while intrinsic controls keep their existing behavior',()=>{
 const project=newProject(),types=['flex-container','stack-container','scene','image','html-video','pdf','embed','html-svg','html-canvas','card','hero','text','heading','list','table','form','spacer','grid-container','button','icon','input-text','html-audio','html-hr'],elements=types.map(type=>makeElement(type));project.pages[0].sections=[makeSection('Griffe',{elements})];
 const dom=new JSDOM(renderPage(project,project.pages[0],true)),doc=dom.window.document;
 for(const element of elements)assert.equal(!!doc.querySelector(`[data-resize-height="${element.id}"]`),!['button','icon','input-text','html-audio','html-hr'].includes(element.type),element.type);
 assert.equal(doc.querySelectorAll('[data-grid-resize]').length,6);assert.ok(!renderPage(project,project.pages[0]).includes('data-resize-height'));assert.equal(elementHeightKind(makeElement('slider',{galleryLayout:'masonry'})),'');dom.window.close();
});

test('Flex, Grid, 3D and card heights persist per device; a Grid keeps its cells and scales its row height',()=>{
 const project=newProject(),flex=makeElement('flex-container'),scene=makeElement('scene'),card=makeElement('card'),grid=makeElement('grid-container',{row:60}),photo=makeElement('image',{parentId:grid.id}),section=makeSection('Höhen',{elements:[flex,scene,card,grid,photo]});ensureCell(grid,0).cellHeight=2;project.pages[0].sections=[section];const originalGrid=structuredClone(grid),title=card.title;
 setElementHeight(section,flex.id,460);setElementHeight(section,scene.id,540,'tablet');setElementHeight(section,card.id,600,'mobile');setElementHeight(section,photo.id,380,'mobile');setElementHeight(section,grid.id,900);
 assert.equal(flex.containerMinHeight,460);assert.equal(flex.containerMinHeightUnit,'px');assert.equal(flex.elementHeight,0);assert.equal(scene.elementHeight,0);assert.equal(scene.responsive.tablet.elementHeight,540);assert.equal(card.responsive.mobile.elementHeight,600);assert.equal(photo.responsive.mobile.mediaHeight,380);assert.equal(card.title,title);assert.ok(grid.containerMinRow>100,'the rows grow with the grip');assert.equal(grid.containerMinHeight,0,'no minimum height that would block dragging up');assert.deepEqual(grid.containerCells,originalGrid.containerCells,'the cells keep their geometry');assert.equal(grid.containerRows,originalGrid.containerRows);assert.equal(grid.elementHeight||0,0);
 assert.ok(elementHeightStyle({...flex,elementHeight:460}).startsWith('height:auto;min-height:460px;'),'older px minimum heights keep applying');assert.ok(elementHeightStyle({...card,elementHeight:600}).includes('min-height:600px;'));assert.ok(!elementHeightStyle({...card,elementHeight:600}).startsWith('height:'));assert.deepEqual(normalizeProject(project),project);
 const css=responsiveCSS(project);assert.ok(css.includes('height:540px!important;'));assert.ok(css.includes('min-height:600px!important;'));const files=websiteFiles(project,readFileSync(new URL('../builder/site.css',import.meta.url),'utf8'),'');assert.match(files['css/site.css'],/--container-min-height:\s*460px/);assert.match(files['css/site.css'],/height:\s*540px\s*!important/);
});

test('visual children fill their resized areas and a device reset restores their natural sizing',()=>{
 const scene=makeElement('scene',{elementHeight:500,responsive:{mobile:{elementHeight:0}}}),project=newProject();project.pages[0].sections=[makeSection('3D',{elements:[scene]})];
 assert.ok(elementHeightContentCSS(scene,'.scene-box').includes('.scene-box > .scene{height:100%;min-height:0px;'));const css=responsiveCSS(project);assert.ok(css.includes('height:auto!important;'));assert.ok(css.includes('min-height:320px!important;'));assert.ok(css.includes('height:100%;min-height:320px;'));
 for(const type of ['embed','pdf','html-video','html-svg','html-canvas']){const element=makeElement(type,{elementHeight:400}),rules=elementHeightContentCSS(element,'.box');assert.ok(rules.includes('height:100%'),type);}
});

test('spacers use their existing height field and resizing a layer retains percentage positioning',()=>{
 const stack=makeElement('stack-container'),scene=makeElement('scene',{parentId:stack.id,stackHeight:50,stackWidth:100,stackX:0,stackY:0,stackZ:1}),spacer=makeElement('spacer',{spacerHeightUnit:'rem',spacerHeight:2}),section=makeSection('Ebenen',{elements:[stack,scene,spacer]});
 setElementHeight(section,scene.id,350,'mobile',{stageHeight:500});assert.equal(scene.responsive.mobile.stackHeight,70);assert.equal(scene.elementHeight,0);setElementHeight(section,spacer.id,180,'tablet');assert.equal(spacer.responsive.tablet.spacerHeight,180);assert.equal(spacer.responsive.tablet.spacerHeightUnit,'px');assert.equal(spacer.spacerHeightUnit,'rem');assert.equal(spacer.rows,1);
});

test('imports sanitize heights and never apply the element height property to Grid',()=>{
 const project=newProject(),scene=makeElement('scene',{elementHeight:Infinity}),grid=makeElement('grid-container',{elementHeight:900,responsive:{mobile:{elementHeight:700}}});project.pages[0].sections=[makeSection('Import',{elements:[scene,grid]})];const clean=normalizeProject(project).pages[0].sections[0].elements;assert.equal(clean[0].elementHeight,0);assert.equal(clean[1].elementHeight,undefined);assert.equal(clean[1].responsive.mobile,undefined);
});

test('the Grid grip scales all rows together from the measured start, in both directions',()=>{
 const grid=makeElement('grid-container',{containerRows:2,containerRowWeights:[1,1],containerMinRow:100}),section=makeSection('Grid',{elements:[grid]});
 assert.equal(elementHeightKind(grid),'grid');assert.equal(gridHeight({...grid,containerRowGap:16}),216);
 // Element 300 px tall with 200 px of row tracks: 100 px more makes 300 px of tracks, so 150 px per row.
 setElementHeight(section,grid.id,400,'desktop',{grid:{height:300,tracks:200}});assert.equal(grid.containerMinRow,150);
 setElementHeight(section,grid.id,500,'desktop',{grid:{height:300,tracks:200,row:100}});assert.equal(grid.containerMinRow,200,'each move starts from the row height at the beginning of the drag');
 setElementHeight(section,grid.id,120,'desktop',{grid:{height:400,tracks:300}});assert.equal(grid.containerMinRow,24,'dragging up shrinks the rows down to the smallest row height');
 setElementHeight(section,grid.id,260,'mobile',{grid:{height:200,tracks:48}});assert.equal(grid.responsive.mobile.containerMinRow,54);assert.equal(grid.containerMinRow,24);
 assert.equal(grid.containerMinHeight,0);assert.equal(elementHeightStyle(grid),'');
});

test('framed elements have one height setting whose automatic value is explained per element',async()=>{
 const {automaticFrameHeight}=await import('../builder/element-height.mjs'),{elementHeightControls}=await import('../builder/element-height-ui.mjs');
 const field=(label,key,value,type,extra="")=>`<label><span>${label}</span><input data-field="${key}" value="${value}" ${extra}></label>`;
 assert.equal(automaticFrameHeight(makeElement('pdf',{embedHeight:900})),'900 px');
 assert.equal(automaticFrameHeight(makeElement('pdf')),'600 px');
 assert.equal(automaticFrameHeight(makeElement('embed',{embedRatio:'16/9'})),'Seitenverhältnis 16:9');
 const html=elementHeightControls(makeElement('pdf',{embedHeight:900}),{field});
 assert.match(html,/element\.elementHeight/);assert.match(html,/Automatisch: 900 px\./);assert.match(html,/data-auto-value="0"/);assert.doesNotMatch(html,/embedHeight/);
});

test('a top-level element with a height keeps its full width on phones, where sections stack in a column',()=>{
 const stack=makeElement('stack-container',{elementHeight:600});
 assert.match(elementHeightStyle(stack),/align-self:start/,'desktop grid: the row does not stretch the box');
 assert.match(elementHeightStyle(stack,{device:'mobile'}),/align-self:stretch/,'phone column: align-self is horizontal there');
 const css=readFileSync(new URL('../builder/site.css',import.meta.url),'utf8'),mobile=css.slice(css.indexOf('@media(max-width: 760px){.site-header'));
 assert.match(mobile,/\.site-grid>\.site-element\{align-self:stretch ?!important\}/,'the desktop "start" never shrinks an element on phones (a stack would get width 0)');
});
