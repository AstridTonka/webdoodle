import test from 'node:test';
import assert from 'node:assert/strict';
import {imageDimensions,imageRatioCSS} from '../builder/image-dimensions.mjs';
import {newProject,makeSection,makeElement,normalizeProject,websiteFiles} from '../builder/core.mjs';
const bytes=(...parts)=>Uint8Array.from(parts.flatMap(part=>typeof part==='string'?[...part].map(c=>c.charCodeAt(0)):part));
const png=bytes([137],'PNG',[13,10,26,10,0,0,0,13],'IHDR',[0,0,3,32,0,0,1,244,8,6,0,0,0]);

test('the size is read from the file header of every supported format',()=>{
 assert.deepEqual(imageDimensions(png,'png'),[800,500]);
 assert.deepEqual(imageDimensions(bytes('GIF89a',[64,1,240,0]),'gif'),[320,240]);
 assert.deepEqual(imageDimensions(bytes('RIFF',[0,0,0,0],'WEBPVP8X',[10,0,0,0,0,0,0,0],[164,5,0],[135,5,0]),'webp'),[1445,1416]);
 assert.deepEqual(imageDimensions(bytes('RIFF',[0,0,0,0],'WEBPVP8 ',[0,0,0,0],[0,0,0,157,1,42],[88,2,144,1]),'webp'),[600,400]);
 const lossless=599|(399<<14);
 assert.deepEqual(imageDimensions(bytes('RIFF',[0,0,0,0],'WEBPVP8L',[0,0,0,0,47],[lossless&255,lossless>>8&255,lossless>>16&255,lossless>>>24]),'webp'),[600,400]);
 assert.deepEqual(imageDimensions(bytes([255,216,255,224,0,4,0,0,255,192,0,17,8,1,144,2,88,3,0,0]),'jpg'),[600,400]);
 assert.deepEqual(imageDimensions(bytes('<svg xmlns="x" viewBox="0 0 1504 210">'),'svg'),[1504,210]);
});

test('unknown, broken and turned pictures get no size',()=>{
 assert.equal(imageDimensions(bytes('abc'),'png'),null);
 assert.equal(imageDimensions(bytes('<svg width="100%">'),'svg'),null);
 assert.equal(imageDimensions(bytes([255,216,255,225,0,10],'Exif',[0,0,255,192,0,17,8,1,144,2,88,3]),'jpg'),null);
 assert.equal(imageRatioCSS({'assets/images/image-001.png':bytes('abc')},'<img src="assets/images/image-001.png">'),'');
});

test('the export reserves the space of pictures without overruling chosen sizes',()=>{
 const p=newProject('blank');p.pages[0].sections=[makeSection('Bild',{elements:[makeElement('image',{src:'data:image/png;base64,'+Buffer.from(png).toString('base64'),alt:'Bild'})]})];
 const files=websiteFiles(normalizeProject(p),'',''),css=Object.entries(files).find(([name])=>name.endsWith('site.css'))[1];
 assert.match(css,/:where\(img\[src\$="assets\/images\/image-001\.png"\]\) \{\s*aspect-ratio: auto 800 \/ 500;/);
});
