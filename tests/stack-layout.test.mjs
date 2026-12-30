import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,makeSection,normalizeProject,renderPage,websiteFiles,projectWarnings} from '../builder/core.mjs';
import {enterStack,normalizeStackSection,stackStyle,stackDropPosition} from '../builder/stack-layout.mjs';
import {selectionPath} from '../builder/editor-selection.mjs';
import {layoutInspector} from '../builder/layout-inspector.mjs';
import {responsiveCSS} from '../builder/responsive.mjs';
import {stackPlacementControls} from '../builder/stack-ui.mjs';
const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
test('a stack owns a relative frame and only its direct children receive absolute geometry and z-index',()=>{
 const root=makeElement('stack-container'),image=makeElement('image',{parentId:root.id}),text=makeElement('text',{parentId:root.id,stackX:10,stackY:20,stackWidth:70,stackHeight:30}),section=makeSection('Ebenen',{elements:[root,image,text]});enterStack(image,root,section.elements);enterStack(text,root,section.elements);normalizeStackSection(section);assert.deepEqual(selectionPath(section,{kind:'element',id:text.id}).map(item=>item.kind),['section','element','element']);assert.equal(image.stackZ,2);assert.equal(text.stackZ,3);const p=newProject();p.pages[0].sections=[section];assert.deepEqual(normalizeProject(p),p);const dom=new JSDOM(renderPage(p,p.pages[0]));const layers=dom.window.document.querySelectorAll('.layer-element');assert.equal(layers.length,2);assert.equal(layers[1].style.position,'absolute');assert.equal(layers[1].style.left,'10%');assert.equal(layers[1].style.zIndex,'3');assert.ok(dom.window.document.querySelector('.layout-stack>.stack-stage'));assert.ok(!projectWarnings(p).some(message=>message.includes('überlappen')));const files=websiteFiles(p,css,'');assert.match(files['css/site.css'],/\.layout-stack/);assert.match(files['css/site.css'],/z-index:\s*3/);assert.ok(!files['index.html'].includes('data-stack-add'));dom.window.close();
});
test('ordinary elements cannot retain stack z-index or device overrides outside the stack area',()=>{
 const e=makeElement('text',{stackZ:999,stackX:50,responsive:{mobile:{stackZ:9,stackX:80}}}),section=makeSection('Text',{elements:[e]});normalizeStackSection(section);assert.equal(e.stackZ,undefined);assert.equal(e.responsive.mobile?.stackZ,undefined);assert.equal(stackStyle(e,[e]),'');const p=newProject();p.pages[0].sections=[section];assert.equal(normalizeProject(p).pages[0].sections[0].elements[0].stackZ,undefined);
});
test('moving a layer to another container clears stacking and nested stacks preserve both contexts',()=>{
 const outer=makeElement('stack-container'),inner=makeElement('stack-container',{parentId:outer.id}),text=makeElement('text',{parentId:inner.id}),section=makeSection('Verschachtelt',{elements:[outer,inner,text]});enterStack(inner,outer,section.elements);enterStack(text,inner,section.elements);normalizeStackSection(section);const p=newProject();p.pages[0].sections=[section];assert.deepEqual(normalizeProject(p),p);const flex=makeElement('flex-container');section.elements.push(flex);flex.parentId=outer.id;enterStack(flex,outer,section.elements);const controls=layoutInspector(flex,null,{field:(label,key,value)=>`<input data-field="${key}" value="${value}">`,select:()=>'',colorField:()=>'',active:'motion',device:'desktop',section});assert.ok(controls.includes('data-field="element.stackZ"'));text.parentId=flex.id;enterStack(text,flex,section.elements);normalizeStackSection(section);assert.equal(text.stackZ,undefined);assert.ok(!stackStyle(text,section.elements));const point=stackDropPosition({left:100,top:50,width:400,height:200},{x:240,y:130},{x:20,y:20},{stackWidth:60,stackHeight:40});assert.deepEqual(point,{stackX:30,stackY:30});inner.stackZ=4;enterStack(inner,outer,section.elements,{preserveOrder:true});assert.equal(inner.stackZ,4);
});
test('tablet and mobile stack geometry, z-order and clipping export independently',()=>{
 const root=makeElement('stack-container',{responsive:{mobile:{stackClip:false,containerMinHeight:260}}}),text=makeElement('text',{parentId:root.id,stackZ:4,responsive:{mobile:{stackX:5,stackY:10,stackWidth:90,stackHeight:40,stackZ:6}}}),section=makeSection('Responsive Ebenen',{elements:[root,text]}),p=newProject();normalizeStackSection(section);p.pages[0].sections=[section];assert.deepEqual(normalizeProject(p),p);const output=responsiveCSS(p);assert.match(output,/left:5%!important/);assert.match(output,/z-index:6!important/);assert.match(output,/--stack-overflow:visible!important/);const controls=new JSDOM(stackPlacementControls(text,{field:(label,key,value)=>`<input data-field="${key}" value="${value}">`}));assert.equal(controls.window.document.querySelector('[data-field="element.stackZ"]').value,'4');controls.window.close();
});

test('new layers keep the stack reachable: text starts smaller with automatic height, pictures fill the stage',async()=>{
 const stack=makeElement('stack-container'),image=makeElement('image',{parentId:stack.id}),heading=makeElement('heading',{parentId:stack.id}),elements=[stack,image,heading];
 enterStack(image,stack,elements);enterStack(heading,stack,elements);
 assert.deepEqual([image.stackX,image.stackY,image.stackWidth,image.stackHeight],[0,0,100,100]);
 assert.deepEqual([heading.stackX,heading.stackY,heading.stackWidth,heading.stackHeight],[10,10,80,0]);assert.ok(heading.stackZ>image.stackZ);
 assert.match(stackStyle(heading,elements),/height:auto;/);assert.match(stackStyle(image,elements),/height:100%;/);
 const moved=makeElement('text',{parentId:stack.id,stackX:30,stackY:40,stackWidth:50,stackHeight:20});enterStack(moved,stack,[...elements,moved]);assert.deepEqual([moved.stackX,moved.stackY,moved.stackWidth,moved.stackHeight],[30,40,50,20],'existing positions stay');
 const {createInlineToolbar}=await import('../builder/inline-toolbar.mjs'),dom=new JSDOM('<div data-element="s"><div data-element="h"><h2 contenteditable>Webdoodle</h2></div></div><div data-element="t"><p contenteditable>Text</p></div>'),doc=dom.window.document;
 const nested=createInlineToolbar(doc,{node:doc.querySelector('h2'),save(){},onAction(){}});assert.ok(doc.querySelector('[data-inline-toolbar] [data-canvas-action="parent"]'));nested.destroy?.();
 for(const bar of doc.querySelectorAll('[data-inline-toolbar]'))bar.remove();createInlineToolbar(doc,{node:doc.querySelector('p'),save(){},onAction(){}});assert.equal(doc.querySelector('[data-inline-toolbar] [data-canvas-action="parent"]'),null);dom.window.close();
});

test('layers sit freely or at one of nine anchored places, and fill the area or the width in one step',async()=>{
 const {stackPlacement,normalizeStack}=await import('../builder/stack-layout.mjs');
 assert.deepEqual(stackPlacement({stackWidth:80,stackHeight:0},'fill'),{stackAnchor:'free',stackX:0,stackY:0,stackWidth:100,stackHeight:100});
 assert.deepEqual(stackPlacement({stackX:12,stackWidth:80},'width'),{stackX:0,stackWidth:100});
 assert.equal(normalizeStack({}).stackAnchor,'free');assert.equal(normalizeStack({stackAnchor:'quer'}).stackAnchor,'free');
 const owner=makeElement('stack-container'),layer={parentId:owner.id,stackX:10,stackY:20,stackWidth:80,stackHeight:0},elements=[owner];
 assert.match(stackStyle({...layer,stackAnchor:'middle-center'},elements),/left:50%;right:auto;top:50%;bottom:auto;translate:-50% -50%;/);
 assert.match(stackStyle({...layer,stackAnchor:'bottom-right'},elements),/left:auto;right:0;top:auto;bottom:0;translate:none;/);
 assert.match(stackStyle({...layer,stackAnchor:'top-center'},elements),/left:50%;right:auto;top:0;bottom:auto;translate:-50% 0;/);
 assert.match(stackStyle(layer,elements),/left:10%;right:auto;top:20%;bottom:auto;translate:none;/);
 assert.match(stackStyle({...layer,type:'image',stackWidth:100,stackHeight:100,stackAnchor:'bottom-center'},elements),/--media-position:50% 100%;/,'a picture filling its layer still moves');assert.ok(!stackStyle({...layer,type:'heading',stackAnchor:'bottom-center'},elements).includes('--media-position'));assert.ok(!stackStyle({...layer,type:'image'},elements).includes('--media-position'));
 const field=(label,key,value)=>`<input data-field="${key}" value="${value}">`,controls=state=>new JSDOM(stackPlacementControls({...layer,parentId:'p',...state},{field})).window.document;
 let doc=controls({stackAnchor:'bottom-center'});assert.equal(doc.querySelectorAll('[data-action="stack-anchor"][data-anchor]').length,10);assert.equal(doc.querySelector('[data-anchor="bottom-center"]').getAttribute('aria-pressed'),'true');assert.equal(doc.querySelector('[data-field="element.stackX"]'),null,'anchored layers need no X/Y');
 doc=controls({stackAnchor:'free'});assert.ok(doc.querySelector('[data-field="element.stackX"]'));assert.deepEqual([...doc.querySelectorAll('[data-action="stack-place"]')].map(button=>button.dataset.place),['fill','width']);
 const responsive=responsiveCSS((()=>{const p=newProject(),stack=makeElement('stack-container'),text=makeElement('text',{parentId:stack.id,stackAnchor:'top-left',responsive:{mobile:{stackAnchor:'bottom-center'}}});p.pages[0].sections=[makeSection('E',{elements:[stack,text]})];return normalizeProject(p);})());
 assert.match(responsive,/translate:-50% 0!important/);
 const {createInlineToolbar}=await import('../builder/inline-toolbar.mjs'),dom=new JSDOM('<div data-element="h"><button data-drag-element="h" draggable="true">⠿ <span>Überschrift</span></button><h2 contenteditable>Webdoodle</h2></div>'),tdoc=dom.window.document;
 createInlineToolbar(tdoc,{node:tdoc.querySelector('h2'),save(){},onAction(){}});const grip=tdoc.querySelector('[data-inline-toolbar] .inline-text-tools').firstElementChild;
 assert.equal(grip.className,'canvas-drag-handle');assert.equal(grip.dataset.dragElement,'h');assert.match(grip.textContent,/Überschrift/);dom.window.close();
});
