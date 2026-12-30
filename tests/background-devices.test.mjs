import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeSection,makeElement,normalizeProject,renderPage,websiteFiles} from '../builder/core.mjs';
import {normalizeCell} from '../builder/layout-containers.mjs';
const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
const image=name=>'data:image/png;base64,'+Buffer.from(name).toString('base64');
const wide=image('desktop-bild'),tall=image('handy-bild');

test('sections, containers and columns keep an own background picture, fit and position per device',()=>{
 const p=newProject('blank'),background={backgroundType:'image',backgroundImage:wide,responsive:{tablet:{backgroundPosition:'left'},mobile:{backgroundImage:tall,backgroundMode:'contain'}}};
 const container=makeElement('flex-container',{...structuredClone(background)});container.containerCells=[{...normalizeCell({},0),...structuredClone(background)}];
 p.pages[0].sections=[makeSection('Start',{...structuredClone(background),elements:[container]})];
 const clean=normalizeProject(p),section=clean.pages[0].sections[0],box=section.elements[0];
 for(const target of [section,box,box.containerCells[0]])assert.deepEqual(target.responsive,background.responsive);
 assert.deepEqual(normalizeProject(clean),clean);
 const files=websiteFiles(clean,css,''),dom=new JSDOM(files['index.html']),pictures=[...dom.window.document.querySelectorAll('.section-background-image')];
 assert.deepEqual(pictures.map(node=>node.dataset.deviceImage),Array(3).fill(['desktop tablet','mobile']).flat());dom.window.close();
 const style=files['css/site.css'];assert.match(style,/data-device-image\]:not\(\[data-device-image~="?mobile"?\]\)/);assert.match(style,/>\s*\.section-background\s*>\s*\*\s*\{[^}]*background-position:\s*left\s*!important/);assert.match(style,/background-size:\s*contain\s*!important/);
 assert.equal(Object.keys(files).filter(name=>name.startsWith('assets/images/')).length,2,'every picture is exported once');
 const editor=new JSDOM(renderPage(clean,clean.pages[0],true,'','mobile'));const shown=[...editor.window.document.querySelectorAll('.section-background-image')];
 assert.equal(shown.length,3);for(const node of shown){assert.ok(node.getAttribute('style').includes(tall));assert.ok(node.getAttribute('style').includes('contain'));}editor.window.close();
});

test('a background can be hidden on one device and unsafe device values are dropped',()=>{
 const p=newProject('blank');p.pages[0].sections=[makeSection('Start',{backgroundType:'image',backgroundImage:wide,responsive:{mobile:{backgroundMode:'none'},tablet:{backgroundImage:'javascript:alert(1)',backgroundPosition:'url(x)'}},elements:[makeElement('text',{responsive:{mobile:{backgroundMode:'none'}}})]})];
 const clean=normalizeProject(p),section=clean.pages[0].sections[0];assert.ok(!section.responsive.tablet?.backgroundImage);assert.equal(section.responsive.tablet?.backgroundPosition,undefined);assert.equal(section.elements[0].responsive.mobile,undefined);
 assert.match(websiteFiles(clean,css,'')['css/site.css'],/\.section-background-toggle\s*\{\s*display:\s*none\s*!important/);
 assert.ok(!renderPage(clean,clean.pages[0],true,'','mobile').includes('section-background-image'));assert.ok(renderPage(clean,clean.pages[0],true,'','desktop').includes('section-background-image'));
});

test('the picture behind the whole page follows the desktop until a device sets its own',()=>{
 const p=newProject('blank');Object.assign(p.settings,{backgroundImage:wide});let clean=normalizeProject(p);assert.equal(clean.settings.backgroundImageMobile,'');
 assert.ok(!websiteFiles(clean,css,'')['css/site.css'].match(/--page-image:[^;]*!important/));
 Object.assign(p.settings,{backgroundImageMobile:tall,backgroundPositionMobile:'top',backgroundModeTablet:'none',backgroundPositionTablet:'evil'});clean=normalizeProject(p);assert.equal(clean.settings.backgroundPositionTablet,'');assert.deepEqual(normalizeProject(clean),clean);
 const files=websiteFiles(clean,css,'');assert.match(files['css/site.css'],/--page-image:\s*url\([^)]*image-002\.png[^)]*\)\s*!important/);assert.match(files['css/site.css'],/--page-image-position:\s*top\s*!important/);assert.match(files['css/site.css'],/--page-image:\s*none\s*!important/);
});
