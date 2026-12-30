import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeSection,makeElement,normalizeProject,renderPage,websiteFiles,makeHTML} from '../builder/core.mjs';
import {optimizeProjectImages} from '../builder/image-optimization.mjs';
import {createImageVariants} from '../builder/responsive-images.mjs';
const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),first='data:image/png;base64,YWJj',second='data:image/png;base64,ZGVm';
const project=(...images)=>{const p=newProject('blank');p.pages[0].sections=[makeSection('Bild',{elements:images.map(extra=>makeElement(extra.type||'image',{src:first,alt:'Vorher',...extra}))})];return normalizeProject(p);};

test('a hover picture is saved, checked and rendered on top of the first picture',()=>{
 const p=project({hoverSrc:second},{hoverSrc:'javascript:alert(1)'},{src:'',hoverSrc:second},{type:'heading',hoverSrc:second}),[good,unsafe,,heading]=p.pages[0].sections[0].elements;
 assert.equal(good.hoverSrc,second);assert.equal(unsafe.hoverSrc,'');assert.equal(heading.hoverSrc,'');assert.deepEqual(normalizeProject(p),p);
 for(const editing of [false,true]){const doc=new JSDOM(renderPage(p,p.pages[0],editing)).window.document,hover=[...doc.querySelectorAll('.image-swap img.image-hover')];assert.equal(hover.length,1);assert.equal(hover[0].getAttribute('src'),second);assert.equal(hover[0].alt,'');assert.equal(hover[0].hasAttribute('data-inline-media'),false);}
});

test('the export ships the hover picture as a file with styles and script, other pages stay unchanged',()=>{
 const files=websiteFiles(project({hoverSrc:second}),css,''),src=/image-hover[^>]*src="([^"]+)"/.exec(files['index.html'])?.[1]||/src="([^"]+)"[^>]*image-hover/.exec(files['index.html'])?.[1];
 assert.ok(src&&!src.startsWith('data:')&&files[src]);assert.match(files['css/site.css'],/\.image-hover/);assert.ok(files['js/site.js'].includes('bindImageSwaps'));
 const plain=websiteFiles(project({}),css,'');assert.ok(!plain['index.html'].includes('image-swap'));assert.ok(!plain['js/site.js']?.includes('bindImageSwaps'));
});

test('a tap switches the picture without a mouse, with a lightbox the tap opens the lightbox',()=>{
 for(const [mouse,imageLightbox,swapped] of [[false,false,true],[true,false,false],[false,true,false]]){
  const p=project({hoverSrc:second,imageLightbox}),dom=new JSDOM(makeHTML(p,p.pages[0],'',''),{runScripts:'dangerously',beforeParse(window){window.matchMedia=()=>({matches:mouse,addEventListener(){}});}}),node=dom.window.document.querySelector('.image-swap');
  node.querySelector('img').click();assert.equal(node.classList.contains('is-swapped'),swapped);node.querySelector('img').click();assert.equal(node.classList.contains('is-swapped'),false);dom.window.close();
 }
});

test('hover pictures are optimized and get smaller sizes like every photo',async()=>{
 const p=project({hoverSrc:second}),{project:small}=await optimizeProjectImages(p,{fetcher:async()=>({ok:true,blob:async()=>new Blob(['xxxxxxxx'],{type:'image/png'})}),prepare:async()=>({data:'data:image/webp;base64,eA==',after:1})});
 assert.equal(small.pages[0].sections[0].elements[0].hoverSrc,'data:image/webp;base64,eA==');
 const variants=await createImageVariants(p,{measure:async()=>1000,prepare:async(_,{maxWidth})=>({width:maxWidth,data:'data:image/webp;base64,eA=='})});assert.ok(variants.has(second));
});
