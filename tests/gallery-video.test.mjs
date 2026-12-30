import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {IDBFactory} from 'fake-indexeddb';
import {newProject,makeElement,makeSection,normalizeProject,renderContent,websiteFiles,exportWebsiteFiles} from '../builder/core.mjs';
import {galleryLayouts} from '../builder/gallery.mjs';
import {bindGalleries} from '../builder/gallery-runtime.mjs';
import {galleryPosterURL,prepareVideoPoster} from '../builder/gallery-media.mjs';
import {prepareGalleryFiles,applyGalleryFiles} from '../builder/gallery-upload.mjs';
import {createAssetStore} from '../builder/asset-store.mjs';
import {resolveProjectAssets} from '../builder/file-media.mjs';
import {normalizeSlider} from '../builder/slider.mjs';
import {optimizeProjectImages} from '../builder/image-optimization.mjs';

const image='data:image/png;base64,aW1hZ2U=',video='data:video/webm;base64,dmlkZW8=',poster='data:image/webp;base64,cG9zdGVy';
const file=(name,data,type)=>Object.assign(new Blob([data],{type}),{name});
const readData=async blob=>`data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const makeGallery=extra=>makeElement('slider',{galleryEnabled:true,galleryLayout:'slider',galleryLightbox:true,slides:[image,video,'data:video/webm;base64,c2Vjb25k',image],slideCaptions:[{title:'Foto'},{kind:'video',title:'Unser Film',alt:'Film mit Inhalt',fileName:'Mein Film.webm',fileSize:5,poster,videoWidth:1280,videoHeight:720},{kind:'video',fileName:'Zweiter Film.webm'}],...extra});
const projectWith=element=>{const p=newProject('blank');p.pages[0].sections=[makeSection('Galerie',{elements:[element]})];return p;};
function mockMedia(win){
 const states=new WeakMap(),state=video=>{if(!states.has(video))states.set(video,{paused:true,ended:false,plays:0,pauses:0,loads:0});return states.get(video);},proto=win.HTMLMediaElement.prototype;
 Object.defineProperty(proto,'paused',{configurable:true,get(){return state(this).paused;}});Object.defineProperty(proto,'ended',{configurable:true,get(){return state(this).ended;}});
 proto.play=function(){state(this).plays++;state(this).paused=false;this.dispatchEvent(new win.Event('play'));return Promise.resolve();};
 proto.pause=function(){if(!state(this).paused){state(this).pauses++;state(this).paused=true;this.dispatchEvent(new win.Event('pause'));}};
 proto.load=function(){state(this).loads++;};return state;
}
function mount(t,extra={},options={}){
 const element=makeGallery(extra),dom=new JSDOM(renderContent(element,newProject().settings,options.editing||false),{pretendToBeVisual:true}),doc=dom.window.document,state=mockMedia(dom.window),timers=new Map();let timer=0;
 dom.window.setTimeout=fn=>{timers.set(++timer,fn);return timer;};dom.window.clearTimeout=id=>timers.delete(id);
 const controller=bindGalleries(doc,options);t.after(()=>{controller.destroy();dom.window.close();});
 return {dom,doc,state,timers,controller,api:controller.controllers[0],videos:[...doc.querySelectorAll('[data-gallery-video]')],large:doc.querySelector('[data-gallery-large-video]')};
}

test('image-only slideshows keep the lightbox without adding a video player',t=>{
 const {doc}=mount(t,{slides:[image,image],slideCaptions:[{alt:'Erstes Bild'},{alt:'Zweites Bild'}]});
 assert.equal(doc.querySelector('video'),null);
 doc.querySelector('[data-gallery-open]').click();
 assert.equal(doc.querySelector('[data-gallery-large]').alt,'Erstes Bild');
 doc.querySelector('[data-gallery-lightbox-next]').click();
 assert.equal(doc.querySelector('[data-gallery-large]').alt,'Zweites Bild');
});

for(const [layout]of galleryLayouts)test(`mixed ${layout} galleries preserve video metadata, safe players, captions, posters and standalone export`,()=>{
 const p=projectWith(makeGallery({galleryLayout:layout})),normalized=normalizeProject(p);assert.deepEqual(normalized,p);
 const files=websiteFiles(p,'',''),dom=new JSDOM(files['index.html']),doc=dom.window.document,players=[...doc.querySelectorAll('[data-gallery-video]')];
 assert.equal(doc.querySelectorAll('[data-gallery-item]').length,4);assert.equal(players.length,2);assert.ok(players.every(player=>player.hasAttribute('controls')&&player.hasAttribute('playsinline')&&!player.hasAttribute('autoplay')&&player.preload==='none'));
 assert.equal(players[0].getAttribute('src'),'Medien/Mein-Film.webm');assert.equal(players[1].getAttribute('src'),'Medien/Zweiter-Film.webm');assert.equal(Buffer.from(files['Medien/Mein-Film.webm']).toString(),'video');
 assert.equal(players[0].getAttribute('aria-label'),'Film mit Inhalt');assert.match(players[0].getAttribute('poster'),/^assets\/images\//);assert.equal(doc.querySelectorAll('[data-gallery-video-play]').length,2);
 assert.ok(doc.querySelector('[data-gallery-large-video]'));assert.ok(files['js/site.js'].includes('startVideo'));assert.ok(!files['index.html'].includes('data:video'));assert.ok(!files['index.html'].includes('asset:'));
 if(layout==='thumbnails'){assert.equal(doc.querySelectorAll('.gallery-video-thumbnail-play').length,2);assert.equal(doc.querySelector('[data-gallery-to="1"]').getAttribute('aria-label'),'Video 2 anzeigen');}
 if(layout==='fluid')assert.match(files['css/site.css'],/--gallery-fluid-width:\s*427px/);
 dom.window.close();
});
test('legacy image sliders keep their renderer while a mixed slider always enables the mixed gallery runtime',()=>{
 const source=makeGallery({galleryEnabled:false,galleryLightbox:false}),doc=new JSDOM(renderContent(source,newProject().settings)).window.document;assert.ok(doc.querySelector('[data-gallery]'));assert.equal(doc.querySelector('[data-slider]'),null);doc.defaultView.close();
 source.slides=[image];source.slideCaptions=[];const old=new JSDOM(renderContent(source,newProject().settings)).window.document;assert.ok(old.querySelector('[data-slider]'));old.defaultView.close();
});
test('gallery video validation rejects executable sources, invalid covers and oversized metadata without changing image captions',()=>{
 const p=projectWith(makeGallery());const e=p.pages[0].sections[0].elements[0];e.slides.push('javascript:alert(1)','data:text/html;base64,YWJj');e.slideCaptions.push({kind:'video'},{kind:'video'});e.slideCaptions[1].poster='javascript:bad()';e.slideCaptions[1].fileSize=Infinity;e.slideCaptions[1].videoWidth=1e9;
 const safe=normalizeProject(p).pages[0].sections[0].elements[0];assert.equal(safe.slides.length,4);assert.equal(safe.slideCaptions[1].poster,'');assert.equal(safe.slideCaptions[1].fileSize,200*1024*1024);assert.equal(safe.slideCaptions[1].videoWidth,16384);assert.equal(safe.slideCaptions[0].kind,undefined);
 for(const url of ['javascript:x','data:image/svg+xml;base64,YWJj','https://user:pass@example.org/a.jpg','file:///cover.jpg'])assert.equal(galleryPosterURL(url),'');
});
test('gallery videos survive IndexedDB, portable saves, re-import, hydration and exact-byte exports with one stored copy',async()=>{
 const store=createAssetStore({indexedDB:new IDBFactory(),readData,URL:{createObjectURL:()=> 'blob:gallery-video',revokeObjectURL(){}}}),ref=await store.put(file('Original.webm','original bytes','video/webm'),'video/webm'),p=projectWith(makeGallery({slides:[image,ref,ref],slideCaptions:[{},{kind:'video',fileName:'Original.webm'},{kind:'video',fileName:'Original.webm'}]}));
 assert.deepEqual(normalizeProject(p),p);assert.throws(()=>websiteFiles(p,'',''),/vollständigen/);await assert.rejects(resolveProjectAssets(p),/geladen/);
 const saved=await resolveProjectAssets(p,key=>store.data(key));assert.equal(saved.pages[0].sections[0].elements[0].slides[1],'data:video/webm;base64,b3JpZ2luYWwgYnl0ZXM=');assert.equal(p.pages[0].sections[0].elements[0].slides[1],ref);
 const importedStore=createAssetStore({indexedDB:new IDBFactory(),readData,URL:{createObjectURL:()=> 'blob:imported-video',revokeObjectURL(){}}}),loaded=await importedStore.ingest(normalizeProject(saved)),slides=loaded.pages[0].sections[0].elements[0].slides;assert.ok(slides[1].startsWith('asset:'));assert.equal(slides[1],slides[2]);
 const doc=new JSDOM(renderContent(loaded.pages[0].sections[0].elements[0],loaded.settings)).window.document;await importedStore.hydrate(doc);assert.equal(doc.querySelector('[data-gallery-video]').getAttribute('src'),'blob:imported-video');
 const exported=await exportWebsiteFiles(loaded,'','',{assetResolver:key=>importedStore.data(key)});assert.equal(Buffer.from(exported['Medien/Original.webm']).toString(),'original bytes');assert.equal(Object.keys(exported).filter(path=>path.endsWith('.webm')).length,1);
 await assert.rejects(resolveProjectAssets(p,async()=>image),/fehlt/);doc.defaultView.close();store.destroy();importedStore.destroy();
});
test('image optimization processes video covers and never requests or decodes gallery video URLs',async()=>{
 const calls=[],p=projectWith(makeGallery({slides:['https://example.org/film.webm'],slideCaptions:[{kind:'video',poster:'https://example.org/cover.jpg'}]}));
 const result=await optimizeProjectImages(p,{fetcher:async url=>{calls.push(url);return {ok:true,blob:async()=>new Blob(['image'],{type:'image/jpeg'})};},prepare:async()=>({data:poster,before:5,after:2})});
 assert.deepEqual(calls,['https://example.org/cover.jpg']);assert.equal(result.project.pages[0].sections[0].elements[0].slides[0],'https://example.org/film.webm');assert.equal(result.project.pages[0].sections[0].elements[0].slideCaptions[0].poster,poster);
});
test('mixed uploads keep file order and preserve captions on image/video replacement',async()=>{
 const files=[file('A.png','a','image/png'),file('B.webm','b','video/webm'),file('C.png','c','image/png')],progress=[];
 const entries=await prepareGalleryFiles(files,{put:async()=> 'asset:12345678-abcd',prepareImage:async f=>({data:f.name==='A.png'?image:poster}),preparePoster:async()=>({poster,videoWidth:640,videoHeight:360}),onProgress:done=>progress.push(done)});
 assert.deepEqual(entries.map(entry=>entry.metadata.kind||'image'),['image','video','image']);assert.deepEqual(progress,[0,1,1,2,2,3]);
 const e=makeGallery({slides:[image],slideCaptions:[{id:'caption-stays',title:'My caption'}]});applyGalleryFiles(e,[entries[1]],{replaceId:'caption-stays'});Object.assign(e,normalizeSlider(e));assert.equal(e.slideCaptions[0].title,'My caption');assert.equal(e.slideCaptions[0].kind,'video');assert.equal(e.slideCaptions[0].poster,poster);
 applyGalleryFiles(e,[entries[0]],{replaceId:'caption-stays'});Object.assign(e,normalizeSlider(e));assert.equal(e.slideCaptions[0].id,'caption-stays');assert.equal(e.slideCaptions[0].kind,undefined);assert.equal(e.slideCaptions[0].poster,undefined);
 await assert.rejects(prepareGalleryFiles([{name:'huge.mp4',size:201*1024*1024,type:'video/mp4'}],{put:()=>assert.fail('Must validate before storage')}),/200 MB/);
});
test('poster extraction creates a cover, preserves dimensions and releases temporary media resources',async()=>{
 const revoked=[],loads=[];let player;
 const doc={createElement:tag=>tag==='video'?(player={videoWidth:1920,videoHeight:1080,duration:10,removeAttribute(){},load(){loads.push(this.src);if(this.onloadedmetadata)queueMicrotask(()=>this.onloadedmetadata?.());},set currentTime(value){queueMicrotask(()=>this.onseeked?.());}}):{getContext:()=>({drawImage(){}}),toDataURL:()=>poster}};
 const result=await prepareVideoPoster(file('movie.webm','x','video/webm'),{document:doc,URL:{createObjectURL:()=> 'blob:temporary-video',revokeObjectURL:url=>revoked.push(url)}});assert.deepEqual(result,{poster,videoWidth:1920,videoHeight:1080});assert.deepEqual(revoked,['blob:temporary-video']);assert.equal(player.onseeked,null);assert.equal(loads.length,2);
 const fallback=await prepareVideoPoster({}, {document:doc,URL:{}});assert.deepEqual(fallback,{poster:'',videoWidth:0,videoHeight:0});
});
test('inline video playback pauses the slideshow, other videos, navigation and tab hiding stop playback',async t=>{
 const c=mount(t,{galleryLightbox:false,sliderAutoplay:true});assert.equal(c.timers.size,1);c.api.go(1,false);c.doc.querySelector('[data-gallery-item="1"] [data-gallery-video-play]').click();await tick();assert.equal(c.state(c.videos[0]).paused,false);assert.equal(c.timers.size,0);
 c.doc.querySelector('[data-gallery-item="2"] [data-gallery-video-play]').click();await tick();assert.equal(c.state(c.videos[0]).paused,true);assert.equal(c.state(c.videos[1]).paused,false);assert.equal(c.timers.size,0);
 c.api.go(3,false);assert.equal(c.state(c.videos[1]).paused,true);assert.equal(c.timers.size,1);
 c.api.go(1,false);await c.videos[0].play();Object.defineProperty(c.doc,'hidden',{value:true,configurable:true});c.doc.dispatchEvent(new c.dom.window.Event('visibilitychange'));assert.equal(c.videos[0].paused,true);assert.equal(c.timers.size,0);
});
test('lightbox switches between images and video, plays on click and pauses and unloads on navigation and close',async t=>{
 const c=mount(t,{galleryLayout:'grid',sliderAutoplay:true}),trigger=c.doc.querySelector('[data-gallery-item="1"] [data-gallery-video-play]');trigger.focus();trigger.click();await tick();assert.equal(c.doc.querySelector('dialog').open,true);assert.equal(c.large.hidden,false);assert.equal(c.doc.querySelector('[data-gallery-large]').hidden,true);assert.equal(c.large.getAttribute('poster'),poster);assert.equal(c.large.paused,false);assert.equal(c.videos[0].paused,true);
 c.doc.querySelector('[data-gallery-lightbox-next]').click();assert.equal(c.large.paused,true);assert.equal(c.large.hidden,false);
 c.doc.querySelector('[data-gallery-lightbox-next]').click();assert.equal(c.large.hidden,true);assert.equal(c.large.hasAttribute('src'),false);assert.equal(c.doc.querySelector('[data-gallery-large]').hidden,false);
 c.doc.querySelector('[data-gallery-close]').click();assert.equal(c.doc.body.style.overflow,'');assert.equal(c.doc.activeElement,trigger);assert.equal(c.large.hasAttribute('src'),false);
});
test('native video keys are not swallowed by gallery navigation and failed play leaves a useful error',async t=>{
 const c=mount(t,{galleryLightbox:false});c.api.go(1,false);const event=new c.dom.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true});c.videos[0].dispatchEvent(event);assert.equal(event.defaultPrevented,false);assert.equal(c.api.index,1);
 c.videos[0].play=()=>Promise.reject(Error('Codec unavailable'));c.doc.querySelector('[data-gallery-item="1"] [data-gallery-video-play]').click();await tick();assert.match(c.doc.querySelector('[data-gallery-item="1"] [data-gallery-video-status]').textContent,/Dateiformat/);assert.equal(c.doc.querySelector('[data-gallery-item="1"] [data-gallery-video-play]').hidden,false);
});

test('consent withdrawal unloads video lightboxes and blocks stale media sources',async t=>{
 const c=mount(t,{galleryLayout:'grid'}),video=c.videos[0];c.doc.querySelector('[data-gallery-item="1"] [data-gallery-video-play]').click();await tick();assert.equal(c.large.paused,false);
 video.setAttribute('data-consent-blocked','');Object.defineProperty(video,'currentSrc',{value:'https://media.example.org/stale.webm',configurable:true});video.removeAttribute('src');c.doc.dispatchEvent(new c.dom.window.Event('webdoodle-consent-change'));
 assert.equal(c.doc.querySelector('dialog').open,false);assert.equal(c.large.paused,true);assert.equal(c.large.hasAttribute('src'),false);assert.equal(c.large.hasAttribute('poster'),false);
 c.doc.querySelector('[data-gallery-item="1"] [data-gallery-video-play]').click();await tick();assert.equal(c.large.hasAttribute('src'),false);assert.equal(c.large.paused,true);
});
test('cancelled local video resolution and destroyed galleries cannot start late playback or leak timers',async t=>{
 let finish;const c=mount(t,{galleryLightbox:false,sliderAutoplay:true,slides:['asset:12345678-abcd',image],slideCaptions:[{kind:'video'},{}]},{resolveAsset:()=>new Promise(resolve=>finish=resolve)});
 c.doc.querySelector('[data-gallery-video-play]').click();await tick();c.api.go(1,false);finish('blob:late-source');await tick();assert.equal(c.state(c.videos[0]).plays,0);
 c.controller.destroy();assert.equal(c.timers.size,0);assert.equal(c.videos[0].paused,true);
});
test('editing previews select video entries without playing or opening dialogs',async t=>{
 const changes=[],c=mount(t,{galleryLayout:'mosaic'},{editing:true,onChange:(_,index)=>changes.push(index)});c.doc.querySelector('[data-gallery-item="1"] [data-gallery-video-play]').click();await tick();assert.equal(c.api.index,1);assert.equal(c.state(c.videos[0]).plays,0);assert.equal(c.doc.querySelector('dialog'),null);assert.deepEqual(changes,[1]);
});
test('exported mixed gallery runtime plays video without editor dependencies',async()=>{
 const files=websiteFiles(projectWith(makeGallery({galleryLayout:'grid'})),'',''),dom=new JSDOM(files['index.html'],{pretendToBeVisual:true,runScripts:'outside-only'}),state=mockMedia(dom.window);dom.window.eval(files['js/site.js']);dom.window.document.querySelector('[data-gallery-video-play]').click();await tick();const large=dom.window.document.querySelector('[data-gallery-large-video]');assert.equal(state(large).paused,false);dom.window.document.querySelector('[data-gallery-close]').click();assert.equal(state(large).paused,true);dom.window.close();
});
test('gallery video styles include all layout geometries and accessible mobile playback controls',async()=>{
 const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');assert.match(css,/\.gallery-video-play/);assert.match(css,/\.gallery-lightbox-stage>video/);assert.match(css,/\.gallery-video>video/);assert.match(css,/\.gallery-lightbox \[hidden\]/);
});
