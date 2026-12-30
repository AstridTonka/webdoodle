import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeSection,makeElement,normalizeProject,renderPage,websiteFiles} from '../builder/core.mjs';
import {mediaStyle} from '../builder/visual-effects.mjs';
import {rotateImage} from '../builder/media.mjs';
const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),png='data:image/png;base64,iVBORw0KGgo=';

test('a picture can be tilted per device without touching its file',()=>{
 const p=newProject('blank');p.pages[0].sections=[makeSection('Start',{elements:[makeElement('image',{src:png,mediaRotation:-6,responsive:{mobile:{mediaRotation:0}}}),makeElement('image',{src:png}),makeElement('image',{src:png,mediaRotation:999})]})];
 const clean=normalizeProject(p),[tilted,plain,wild]=clean.pages[0].sections[0].elements;assert.equal(tilted.mediaRotation,-6);assert.equal(tilted.responsive.mobile.mediaRotation,0);assert.equal(plain.mediaRotation,0);assert.equal(wild.mediaRotation,180);assert.equal(tilted.src,png);assert.deepEqual(normalizeProject(clean),clean);
 assert.match(mediaStyle(tilted),/--media-rotate:-6deg;/);assert.match(mediaStyle(plain),/--media-rotate:initial;/);assert.doesNotMatch(mediaStyle({...makeElement('slider'),mediaRotation:9}),/media-rotate/);
 const files=websiteFiles(clean,css,''),dom=new JSDOM(files['index.html']);assert.equal(dom.window.document.querySelectorAll('.media-tilted').length,2);dom.window.close();
 assert.match(files['css/site.css'],/--media-rotate:\s*-6deg/);assert.match(files['css/site.css'],/@media \(max-width:760px\)[\s\S]*--media-rotate:\s*initial\s*!important/);assert.match(files['css/site.css'],/rotate:\s*var\(--media-rotate,\s*none\)/);
 assert.ok(renderPage(clean,clean.pages[0],true,'','mobile').includes('media-tilted'));
});

test('quarter turns refuse drawings, animations and pictures that cannot be loaded',async()=>{
 for(const type of ['gif','svg+xml'])await assert.rejects(rotateImage(`data:image/${type};base64,AAAA`,90),/Neigung/);
 await assert.rejects(rotateImage('https://example.org/a.jpg',90,{fetcher:async()=>{throw Error('CORS');}}),/verlinkt/);
 await assert.rejects(rotateImage('https://example.org/a',90,{fetcher:async()=>({ok:true,blob:async()=>new Blob(['x'],{type:'image/gif'})})}),/Neigung/);
});
