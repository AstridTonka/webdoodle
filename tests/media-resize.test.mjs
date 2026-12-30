import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,makeSection,normalizeProject,renderPage,websiteFiles} from '../builder/core.mjs';
import {setMediaHeight} from '../builder/media-resize.mjs';
import {responsiveSection,responsiveCSS} from '../builder/responsive.mjs';
import {mediaStyle} from '../builder/visual-effects.mjs';
import {enterStack} from '../builder/stack-layout.mjs';
import {readFileSync as readSiteCSS} from 'node:fs';
// Real base styles: the export drops custom properties that no rule reads.
const siteCSS=readSiteCSS(new URL('../builder/site.css',import.meta.url),'utf8');

test('image height is stored per device and controls both the image frame and grid footprint',()=>{
 const project=newProject(),photo=makeElement('image',{col:2,span:8}),section=makeSection('Foto',{elements:[photo]});project.pages[0].sections=[section];
 setMediaHeight(section,photo.id,300);assert.equal(photo.mediaHeight,300);assert.equal(photo.rows,8);assert.equal(photo.span,8);
 setMediaHeight(section,photo.id,150,'mobile');assert.equal(photo.mediaHeight,300);assert.equal(photo.responsive.mobile.mediaHeight,150);assert.equal(photo.responsive.mobile.rows,4);assert.equal(responsiveSection(section,'mobile').elements[0].mediaHeight,150);
 assert.ok(mediaStyle(photo).includes('--media-box-height:300px;'));assert.ok(mediaStyle(photo).includes('--media-image-height:100%;'));assert.ok(responsiveCSS(project).includes('--media-box-height:150px!important;'));
 assert.deepEqual(normalizeProject(project),project);const files=websiteFiles(project,siteCSS,'');assert.match(files['css/site.css'],/--media-box-height:\s*300px/);assert.ok(!files['index.html'].includes('data-resize-height'));
});

test('nested image height leaves its layout geometry unchanged and stack images resize in percent',()=>{
 const flex=makeElement('flex-container'),photo=makeElement('image',{parentId:flex.id,slot:0}),section=makeSection('Flex',{elements:[flex,photo]}),before=structuredClone(flex),rows=photo.rows;
 setMediaHeight(section,photo.id,420,'tablet');assert.deepEqual(flex,before);assert.equal(photo.rows,rows);assert.equal(photo.responsive.tablet.mediaHeight,420);
 const stack=makeElement('stack-container'),layer=makeElement('image',{parentId:stack.id,mediaHeight:350});section.elements.push(stack,layer);enterStack(layer,stack,section.elements);
 setMediaHeight(section,layer.id,200,'mobile',{stageHeight:500});assert.equal(layer.responsive.mobile.stackHeight,40);assert.equal(layer.responsive.mobile.mediaHeight,0);assert.equal(layer.mediaHeight,350);assert.equal(layer.stackHeight,100);
});

test('image height grips appear inside and outside containers and never appear in exported pages',()=>{
 const project=newProject(),flex=makeElement('flex-container'),photo=makeElement('image',{parentId:flex.id}),figure=makeElement('html-figure'),text=makeElement('text');project.pages[0].sections=[makeSection('Griffe',{elements:[flex,photo,figure,text]})];
 const doc=new JSDOM(renderPage(project,project.pages[0],true)).window.document;assert.ok(doc.querySelector(`[data-resize-height="${photo.id}"]`));assert.ok(doc.querySelector(`[data-resize-height="${figure.id}"]`));assert.ok(doc.querySelector(`[data-resize-height="${text.id}"]`));assert.ok(!renderPage(project,project.pages[0]).includes('data-resize-height'));
});

test('manual heights override aspect ratios and returning to zero restores automatic sizing',()=>{
 assert.ok(mediaStyle(makeElement('image',{mediaHeight:230,mediaFrame:'16/9'})).includes('--media-box-ratio:initial;'));
 assert.ok(mediaStyle(makeElement('image',{mediaHeight:0,mediaFrame:'16/9'})).includes('--media-box-ratio:16/9;'));
 const project=newProject(),photo=makeElement('image',{mediaHeight:Infinity});project.pages[0].sections=[makeSection('Import',{elements:[photo]})];assert.equal(normalizeProject(project).pages[0].sections[0].elements[0].mediaHeight,0);
});
