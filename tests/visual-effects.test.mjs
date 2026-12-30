import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,makeSection,normalizeProject,websiteFiles,renderPage} from '../builder/core.mjs';
import {ensureCell} from '../builder/layout-containers.mjs';
import {setResponsive,responsiveCSS,responsiveSection} from '../builder/responsive.mjs';

const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
const image='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="2000"><rect width="4000" height="2000" fill="orange"/></svg>');

test('media frames and colored shadows retain independent device settings in projects and exports',()=>{
 const p=newProject(),grid=makeElement('grid-container'),photo=makeElement('image',{parentId:grid.id,src:image,mediaFrame:'1/1',objectFit:'cover',objectPositionX:80,shadowEnabled:true,shadowX:-12,shadowY:16,shadowColor:'#12345680'}),heading=makeElement('heading',{textShadowEnabled:true,textShadowX:-2,textShadowColor:'#11223366'}),button=makeElement('button',{shadowEnabled:true,shadowInset:true}),s=makeSection('Effekte',{elements:[grid,photo,heading,button]});p.pages[0].sections=[s];
 const cell=ensureCell(grid,0);cell.shadowEnabled=true;cell.textShadowEnabled=true;
 setResponsive(photo,'tablet','objectFit','contain');setResponsive(photo,'mobile','mediaFrame','16/9');setResponsive(photo,'mobile','shadowEnabled',false);setResponsive(heading,'mobile','textShadowEnabled',false);setResponsive(cell,'mobile','shadowEnabled',false);setResponsive(cell,'mobile','textShadowEnabled',false);setResponsive(button,'mobile','shadowEnabled',false);
 assert.deepEqual(normalizeProject(p),p);assert.equal(responsiveSection(s,'tablet').elements[1].objectFit,'contain');assert.equal(responsiveSection(s,'mobile').elements[1].objectFit,'cover');
 const styles=responsiveCSS(p);assert.ok(styles.includes('--media-fit:contain'));assert.ok(styles.includes('--media-box-ratio:16/9'));assert.ok(styles.includes('--element-shadow:none'));assert.ok(styles.includes(`.layout-cell-${grid.id}-0{box-shadow:none!important;text-shadow:none!important;}`));
 const files=websiteFiles(p,css,''),dom=new JSDOM(files['index.html']);assert.equal(dom.window.document.querySelectorAll('[style]').length,0);assert.equal(dom.window.document.querySelectorAll('.element-image img').length,1);assert.ok(files['css/site.css'].includes('-12px 16px 24px 0px #12345680'));assert.match(files['css/site.css'],/text-shadow:\s*-2px 2px 4px #11223366/);assert.match(files['css/site.css'],/--element-shadow:\s*inset 0px 8px 24px 0px #00000033/);assert.ok(!files['index.html'].includes('data-shadow-controls'));dom.window.close();
});

test('project imports sanitize hostile media and shadow values including nested cells',()=>{
 const p=newProject(),grid=makeElement('grid-container'),photo=makeElement('image',{objectFit:'cover;display:none',mediaFrame:'url(evil)',objectPositionX:Infinity,objectPositionY:-80,shadowColor:'red;position:fixed',shadowX:-900,shadowBlur:-10,shadowSpread:999,textShadowColor:'url(evil)',textShadowBlur:Infinity});p.pages[0].sections=[makeSection('Import',{elements:[grid,photo]})];ensureCell(grid,0).shadowColor='url(evil)';
 const clean=normalizeProject(p),e=clean.pages[0].sections[0].elements[1];assert.equal(e.objectFit,'auto');assert.equal(e.mediaFrame,'auto');assert.equal(e.objectPositionX,50);assert.equal(e.objectPositionY,0);assert.equal(e.shadowX,-200);assert.equal(e.shadowBlur,0);assert.equal(e.shadowSpread,100);assert.equal(e.shadowColor,'#00000033');assert.equal(e.textShadowColor,'#00000066');assert.equal(e.textShadowBlur,4);assert.equal(clean.pages[0].sections[0].elements[0].containerCells[0].shadowColor,'#00000033');assert.deepEqual(normalizeProject(clean),clean);
});

test('shadow controls and media fit do not change the original automatic image flow',()=>{
 const p=newProject(),flex=makeElement('flex-container'),photo=makeElement('image',{parentId:flex.id,src:image});p.pages[0].sections=[makeSection('Automatisch',{elements:[flex,photo]})];
 const dom=new JSDOM(renderPage(p,p.pages[0],true)),node=dom.window.document.querySelector('.nested-element.element-image');assert.equal(node.style.getPropertyValue('--media-image-position'),'initial');assert.equal(node.style.getPropertyValue('--media-fit'),'initial');assert.equal(node.style.boxShadow,'');assert.equal(node.style.textShadow,'');assert.ok(node.querySelector('[data-drag-element]'));dom.window.close();
});

test('new pictures in columns fill the column, shrink to fit whole and never collapse, other pictures keep their height',async()=>{
 const {startMediaInColumn,mediaStyle}=await import('../builder/visual-effects.mjs');
 const flex=makeElement('flex-container'),stack=makeElement('stack-container'),inColumn=makeElement('image',{parentId:flex.id}),inStack=makeElement('image',{parentId:stack.id}),text=makeElement('text',{parentId:flex.id});
 startMediaInColumn(inColumn,flex);startMediaInColumn(inStack,stack);startMediaInColumn(text,flex);
 assert.equal(inColumn.mediaFrame,'container');assert.equal(inStack.mediaFrame,'auto');assert.notEqual(text.mediaFrame,'container');
 const style=mediaStyle(inColumn);assert.match(style,/--media-fit:contain/);assert.match(style,/--media-box-min-height:160px/);assert.match(style,/--media-image-position:absolute/);
 assert.match(mediaStyle(makeElement('image',{mediaFrame:'container',objectFit:'cover'})),/--media-fit:cover/,'an own choice stays');
 assert.match(mediaStyle(makeElement('image')),/--media-box-min-height:initial/);
 assert.match(mediaStyle(makeElement('image',{mediaHeight:290})),/--media-fit:contain/,'a dragged height shrinks the picture instead of cropping it');assert.match(mediaStyle(makeElement('image',{mediaHeight:290,objectFit:'cover'})),/--media-fit:cover/);
});

test('a whole picture in a frame of another shape gets its fitted size so the rounding sits on the visible corners',async()=>{
 const {fittedMedia,fittedMargin}=await import('../builder/visual-effects.mjs'),{makeElement:make,makeSection:section,newProject:project,renderPage:render}=await import('../builder/core.mjs');
 const src='data:image/png;base64,iVBORw0KGgo=',stack={type:'stack-container'};
 assert.equal(fittedMedia(make('image',{src,mediaFrame:'container'})),true);assert.equal(fittedMedia(make('image',{src,mediaFrame:'1/1',objectFit:'contain'})),true);
 assert.equal(fittedMedia(make('image',{src,mediaFrame:'16/9'})),false,'automatic fit crops ratio frames');assert.equal(fittedMedia(make('image',{src,mediaFrame:'container',objectFit:'cover'})),false);assert.equal(fittedMedia(make('image',{src})),false,'the natural shape needs nothing');
 assert.equal(fittedMedia(make('image',{src,parentId:'s'}),stack),true,'layers show the whole picture');assert.equal(fittedMedia(make('image',{mediaFrame:'container'})),false,'no picture, no fitting');
 assert.equal(fittedMargin(50,50),'auto auto auto auto');assert.equal(fittedMargin(0,100),'auto auto 0 0');assert.equal(fittedMargin(100,0),'0 0 auto auto');
 const p=project(),img=make('image',{src,mediaFrame:'container',radius:24});p.pages[0].sections=[section('S',{elements:[img]})];assert.match(render(p,p.pages[0]),/element-image align-left media-fitted/);
});

test('blend mode mixes an element with the background and opens the containers around it', async () => {
  const {shadowStyle, elementBlends} = await import('../builder/visual-effects.mjs');
  const {projectCustomCSS} = await import('../builder/custom-css.mjs');
  const p = newProject('blank'),
    flex = makeElement('flex-container', {containerColumns: 2}),
    img = makeElement('image', {parentId: flex.id, slot: 0, blendMode: 'multiply'}),
    plain = makeElement('image', {parentId: flex.id, slot: 1});
  p.pages[0].sections = [makeSection('Blend', {elements: [flex, img, plain]})];
  const normal = normalizeProject(p),
    [, savedImg, savedPlain] = normal.pages[0].sections[0].elements;
  assert.equal(savedImg.blendMode, 'multiply');
  assert.equal(savedPlain.blendMode, 'normal');
  assert.equal(normalizeProject({...p, pages: [{...p.pages[0], sections: [makeSection('X', {elements: [{...img, blendMode: 'nonsense'}]})]}]}).pages[0].sections[0].elements[0].blendMode, 'normal');
  assert.match(shadowStyle(savedImg), /mix-blend-mode:multiply/);
  assert.doesNotMatch(shadowStyle(savedPlain), /mix-blend-mode/);
  // A device of its own may blend while desktop stays normal; the class still marks the element.
  setResponsive(savedPlain, 'mobile', 'blendMode', 'screen');
  assert.equal(elementBlends(savedPlain), true);
  const doc = new JSDOM(renderPage(normal, normal.pages[0])).window.document;
  assert.ok(doc.querySelector(`.raster-element-${img.id}`).classList.contains('has-blend'));
  assert.ok(!doc.querySelector(`.raster-element-${flex.id}`).classList.contains('has-blend'));
  // The site CSS lets the blend pass through isolated columns and containers.
  const css = await readFile(new URL('../builder/site.css', import.meta.url), 'utf8');
  assert.match(css, /:has\(\.has-blend\)\{isolation:auto\s*!important;z-index:auto\s*!important\}/);
  // Also with a background of their own, which must not slip behind the section then.
  assert.match(css, /:has\(\.has-blend\)>\.section-background\{z-index:0\}/);
  // A blend mode written in the element's own CSS gets the same pass-through rule.
  const own = projectCustomCSS({pages: [{sections: [{elements: [{id: 'a1', customCSS: '& { mix-blend-mode: multiply; }'}, {id: 'b2', customCSS: '&{mix-blend-mode:normal}'}]}]}]});
  assert.match(own, /:has\(\.raster-element-a1\)/);
  assert.match(own, /:has\(\.raster-element-a1\)\s*>\s*\.section-background\{z-index:0\}/);
  assert.doesNotMatch(own, /:has\(\.raster-element-b2\)/);
});
