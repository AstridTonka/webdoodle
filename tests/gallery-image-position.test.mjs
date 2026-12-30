import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeImagePositions,galleryImagePosition,dragImagePosition} from '../builder/gallery-image-position.mjs';
import {makeElement,makeSection,newProject,normalizeProject,websiteFiles} from '../builder/core.mjs';
import {readFileSync as readSiteCSS} from 'node:fs';
// Real base styles: the export drops custom properties that no rule reads.
const siteCSS=readSiteCSS(new URL('../builder/site.css',import.meta.url),'utf8');

test('image dragging follows the visible crop and clamps to the image edges',()=>{
 const geometry={width:200,height:200,naturalWidth:400,naturalHeight:200,start:{x:50,y:50}};
 assert.deepEqual(dragImagePosition({...geometry,dx:50,dy:100}),{x:25,y:50,movable:true});
 assert.deepEqual(dragImagePosition({...geometry,dx:-999}),{x:100,y:50,movable:true});
 assert.deepEqual(dragImagePosition({...geometry,fit:'contain',dy:25}),{x:50,y:75,movable:true});
 assert.equal(dragImagePosition({...geometry,naturalWidth:200}).movable,false);
 assert.equal(dragImagePosition({...geometry,fit:'fill'}).movable,false);
 assert.equal(dragImagePosition({...geometry,naturalWidth:0}).movable,false);
});

test('per-image positions inherit across devices, sanitize imports and survive exports',()=>{
 const positions=normalizeImagePositions({desktop:{x:20,y:80},tablet:{x:-50,y:999},mobile:{x:Infinity,y:30},bad:{x:0,y:0}});
 assert.deepEqual(positions,{desktop:{x:20,y:80},tablet:{x:0,y:100}});
 assert.deepEqual(galleryImagePosition({imagePositions:positions},'mobile'),{x:0,y:100});
 assert.deepEqual(galleryImagePosition({},'mobile',{objectPositionX:10,objectPositionY:90}),{x:10,y:90});
 const p=newProject(),e=makeElement('slider',{galleryEnabled:true,galleryLayout:'grid',slides:['data:image/png;base64,YQ=='],slideCaptions:[{imagePositions:positions}]});p.pages[0].sections=[makeSection('Fotos',{elements:[e]})];
 assert.deepEqual(normalizeProject(p),p);const files=websiteFiles(p,siteCSS,'');assert.match(files['css/site.css'],/--gallery-image-desktop-position: 20% 80%/);assert.match(files['css/site.css'],/--gallery-image-tablet-position: 0% 100%/);assert.ok(!files['index.html'].includes('style='));
});
