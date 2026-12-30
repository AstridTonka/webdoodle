import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {newProject,normalizeProject,makeElement,websiteFiles,exportWebsiteFiles} from '../builder/core.mjs';
import {createImageVariants,imageSizes,variantPath} from '../builder/responsive-images.mjs';

const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const png2='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
// Fake canvas: each variant is a distinct tiny WebP-like data URI with the requested width.
const prepare=async(blob,{maxWidth})=>({data:'data:image/webp;base64,'+btoa(`variant-${blob.size}-${maxWidth}`),width:maxWidth});

test('variants are created only for photos and only below the original width',async()=>{
 const p=newProject('blank');p.pages[0].sections[0].elements.push(makeElement('image',{src:png}),makeElement('image',{src:png}),makeElement('image',{src:'data:image/gif;base64,R0lGODlhAQABAAAAACw='}));
 p.settings.logo=png2;
 const wide=await createImageVariants(p,{prepare,measure:async()=>2000});
 assert.equal(wide.size,1,'duplicates and GIFs and logos are skipped');assert.deepEqual(wide.get(png).variants.map(v=>v.width),[480,800,1200,1600]);assert.equal(wide.get(png).width,2000);
 const small=await createImageVariants(p,{prepare,measure:async()=>900});assert.deepEqual(small.get(png).variants.map(v=>v.width),[480,800]);
 const tiny=await createImageVariants(p,{prepare,measure:async()=>500});assert.equal(tiny.size,0);
});

test('exported images get srcset with readable variant files and a layout based sizes attribute',async()=>{
 const p=newProject('blank'),image=makeElement('image',{src:png,col:1,span:6,alt:'Testbild'});p.pages[0].sections[0].elements.push(image);
 const project=normalizeProject(p),variants=await createImageVariants(project,{prepare,measure:async()=>2000});
 const files=websiteFiles(project,'','',{imageVariants:variants}),img=new JSDOM(files['index.html']).window.document.querySelector('img');
 assert.equal(img.getAttribute('src'),'assets/images/image-001.png');
 assert.equal(img.getAttribute('srcset'),'assets/images/image-001.png 2000w, assets/images/image-001-480w.webp 480w, assets/images/image-001-800w.webp 800w, assets/images/image-001-1200w.webp 1200w, assets/images/image-001-1600w.webp 1600w');
 assert.equal(img.getAttribute('sizes'),'(max-width: 760px) 100vw, (max-width: 1024px) 50vw, (max-width: 1240px) 50vw, 620px');
 for(const width of [480,800,1200,1600])assert.ok(files[`assets/images/image-001-${width}w.webp`] instanceof Uint8Array,width);
 assert.doesNotMatch(files['index.html'],/data:image/);
});

test('without variants the export is unchanged',()=>{
 const p=newProject('blank');p.pages[0].sections[0].elements.push(makeElement('image',{src:png}));
 const html=websiteFiles(normalizeProject(p),'','')['index.html'];assert.doesNotMatch(html,/srcset|sizes=/);
});

test('sizes follow device spans, nested containers and boxed page width',()=>{
 const p=newProject('blank'),section=p.pages[0].sections[0],flex=makeElement('flex-container',{col:1,span:8}),child=makeElement('image',{src:png,parentId:flex.id});section.elements.push(flex,child);
 p.settings.pageLayout='boxed';p.settings.pageWidth=900;
 const project=normalizeProject(p),sec=project.pages[0].sections[0];
 assert.equal(imageSizes(project,sec,sec.elements.find(e=>e.id===child.id)),'(max-width: 760px) 100vw, (max-width: 1024px) 66.7vw, (max-width: 900px) 66.7vw, 601px');
});

test('the browser export asks for variants once and uses them',async()=>{
 const p=newProject('blank');p.pages[0].sections[0].elements.push(makeElement('image',{src:png}));let calls=0;
 const files=await exportWebsiteFiles(normalizeProject(p),'','',{fetcher:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(0),text:async()=>''}),createImageVariants:async snapshot=>{calls++;return createImageVariants(snapshot,{prepare,measure:async()=>1000});}});
 assert.equal(calls,1);assert.match(files['index.html'],/srcset="assets\/images\/image-001\.png 1000w, assets\/images\/image-001-480w\.webp 480w, assets\/images\/image-001-800w\.webp 800w"/);
});

test('variant file names sit next to the original',()=>{
 assert.equal(variantPath('assets/images/image-007.jpg',480,'data:image/webp;base64,AA'),'assets/images/image-007-480w.webp');
 assert.equal(variantPath('assets/images/image-007.png',800,'data:image/png;base64,AA'),'assets/images/image-007-800w.png');
});
