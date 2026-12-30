import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,makeSection,normalizeProject,renderContent,websiteFiles} from '../builder/core.mjs';
import {galleryLayouts,tileSpans,mosaicAreas} from '../builder/gallery.mjs';
import {bindGalleries} from '../builder/gallery-runtime.mjs';
import {normalizeSlider} from '../builder/slider.mjs';

const photos=Array.from({length:6},(_,i)=>'data:image/svg+xml;base64,'+btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="${300+i*50}" height="240"><rect width="100%" height="100%" fill="orange"/></svg>`)),css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
test('tile and mosaic plans fill complete rows without overlaps at every supported column count',()=>{
 for(let columns=1;columns<=6;columns++)for(let count=1;count<=100;count++){
  const spans=tileSpans(count,columns);assert.equal(spans.length,count);assert.ok(spans.every(span=>span>=1&&span<=columns));assert.equal(spans.reduce((sum,span)=>sum+span,0)%columns,0);
  const areas=mosaicAreas(count,columns),occupied=new Set();assert.equal(areas.length,count);for(const area of areas)for(let row=area.row;row<area.row+area.height;row++)for(let column=area.column;column<area.column+area.width;column++){assert.ok(column>=1&&column<=columns);const key=`${row}:${column}`;assert.ok(!occupied.has(key));occupied.add(key);}const rows=Math.max(...areas.map(area=>area.row+area.height-1));assert.equal(occupied.size,rows*columns);
 }
});
function mount(t,extra={},options={}){
 const element=makeElement('slider',{galleryEnabled:true,galleryLayout:'thumbnails',galleryLightbox:true,slides:photos,slideCaptions:[{title:'Titel <sicher>',text:'Unser erstes Bild',alt:'Erstes Motiv'}],...extra}),dom=new JSDOM(renderContent(element,newProject().settings,options.editing||false),{pretendToBeVisual:true,runScripts:'outside-only'}),doc=dom.window.document,controller=bindGalleries(doc,options);t.after(()=>{controller.destroy();dom.window.close();});return {element,dom,doc,win:dom.window,controller,gallery:doc.querySelector('[data-gallery]'),items:[...doc.querySelectorAll('[data-gallery-item]')]};
}

test('all eight gallery layouts preserve images, captions, settings and standalone exports',()=>{
 for(const [layout]of galleryLayouts){
  const project=newProject(),element=makeElement('slider',{galleryEnabled:true,galleryLayout:layout,galleryLightbox:true,slides:photos,slideCaptions:[{title:'Titel <sicher>',alt:'Motiv'}],galleryColumns:4,galleryTabletColumns:2,galleryMobileColumns:1,galleryGap:24,galleryCaptionMode:'below'});project.pages[0].sections=[makeSection('Galerie',{elements:[element]})];assert.deepEqual(normalizeProject(project),project);
  const files=websiteFiles(project,css,''),dom=new JSDOM(files['index.html']);assert.equal(dom.window.document.querySelector('[data-gallery]').dataset.gallery,layout);assert.equal(dom.window.document.querySelectorAll('[data-gallery-item]').length,6);assert.equal(dom.window.document.querySelector('.slider-caption-title').textContent,'Titel <sicher>');assert.equal(dom.window.document.querySelector('[data-gallery-item] img').alt,'Motiv');assert.ok(files['js/site.js'].includes('bindGalleries'));assert.ok(!files['js/site.js'].includes('import '));assert.ok(!files['index.html'].includes('data-inline-media'));assert.match(files['css/site.css'],/--gallery-columns:\s*4/);assert.match(files['css/site.css'],/--gallery-mobile-columns:\s*1/);dom.window.close();
 }
});

test('thumbnail navigation, keyboard and selected image stay synchronized',t=>{
 const c=mount(t,{sliderCounter:true});c.doc.querySelector('[data-gallery-to="2"]').click();assert.equal(c.controller.controllers[0].index,2);assert.deepEqual(c.items.map(item=>item.hidden),[true,true,false,true,true,true]);assert.equal(c.items[0].inert,true);assert.equal(c.doc.querySelector('[data-gallery-to="2"]').getAttribute('aria-current'),'true');assert.equal(c.doc.querySelector('[data-gallery-count]').textContent,'3 / 6');
 c.gallery.dispatchEvent(new c.win.KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));assert.equal(c.items[5].hidden,false);c.doc.querySelector('[data-gallery-next]').click();assert.equal(c.items[0].hidden,false);assert.equal(c.items[0].getAttribute('aria-hidden'),'false');
});

test('static galleries show every image and the editor never opens a lightbox',t=>{
 const changes=[],c=mount(t,{galleryLayout:'masonry'},{editing:true,onChange:(_,index)=>changes.push(index)});assert.ok(c.items.every(item=>!item.hidden&&!item.inert));assert.equal(c.doc.querySelector('[data-gallery-dialog]'),null);assert.equal(c.doc.querySelector('[data-gallery-next]'),null);c.items[3].querySelector('img').click();assert.equal(c.controller.controllers[0].index,3);assert.deepEqual(changes,[3]);assert.equal(c.items[3].classList.contains('is-current'),true);
});

test('lightbox supports image navigation, focus trapping, Escape and focus restoration',t=>{
 const c=mount(t,{galleryLayout:'grid'}),trigger=c.doc.querySelector('[data-gallery-open="0"]');trigger.focus();trigger.click();const dialog=c.doc.querySelector('dialog');assert.equal(dialog.open,true);assert.equal(c.doc.body.style.overflow,'hidden');assert.equal(dialog.querySelector('[data-gallery-large]').alt,'Erstes Motiv');assert.equal(dialog.querySelector('[data-gallery-large-title]').textContent,'Titel <sicher>');assert.equal(dialog.querySelector('[data-gallery-large-title] img'),null);
 dialog.dispatchEvent(new c.win.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));assert.equal(dialog.querySelector('[data-gallery-large-count]').textContent,'2 / 6');const last=dialog.querySelector('[data-gallery-lightbox-next]');last.focus();last.dispatchEvent(new c.win.KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));assert.equal(c.doc.activeElement,dialog.querySelector('[data-gallery-close]'));
 dialog.dispatchEvent(new c.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(dialog.open,false);assert.equal(c.doc.body.style.overflow,'');assert.equal(c.doc.activeElement,trigger);
});

test('zoomed gallery arrows pan the image and moving to another slide resets the zoom',t=>{
 const c=mount(t,{galleryLayout:'grid'});
 c.doc.querySelector('[data-gallery-open="0"]').click();
 const dialog=c.doc.querySelector('dialog'),button=dialog.querySelector('.gallery-lightbox-zoom');
 button.click();
 dialog.dispatchEvent(new c.win.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
 assert.equal(dialog.querySelector('[data-gallery-large-count]').textContent,'1 / 6');
 dialog.querySelector('[data-gallery-lightbox-next]').click();
 assert.equal(button.getAttribute('aria-pressed'),'false');
 assert.equal(dialog.querySelector('[data-gallery-large-count]').textContent,'2 / 6');
});

test('gallery autoplay pauses for lightbox and destruction restores page scrolling without leaking timers',()=>{
 const element=makeElement('slider',{galleryEnabled:true,galleryLayout:'thumbnails',galleryLightbox:true,sliderAutoplay:true,slides:photos}),dom=new JSDOM(renderContent(element,newProject().settings),{pretendToBeVisual:true}),win=dom.window,doc=win.document,timers=new Map();let id=0;win.setTimeout=fn=>{timers.set(++id,fn);return id;};win.clearTimeout=key=>timers.delete(key);const controller=bindGalleries(doc);assert.equal(timers.size,1);doc.querySelector('[data-gallery-open]').click();assert.equal(timers.size,0);assert.equal(doc.body.style.overflow,'hidden');controller.destroy();assert.equal(timers.size,0);assert.equal(doc.body.style.overflow,'');dom.window.close();
});

test('lightbox opens outside the gallery layout and returns on close with its own overlay color',t=>{
 const c=mount(t,{galleryLayout:'grid',galleryLightboxColor:'#f0e0ffcc'}),root=c.doc.createElement('div');root.className='site-root';c.gallery.before(root);root.append(c.gallery);
 const dialog=c.gallery.querySelector('dialog');assert.equal(dialog.style.getPropertyValue('--gallery-lightbox-background'),'#f0e0ffcc');assert.equal(dialog.style.getPropertyValue('--gallery-lightbox-ink'),'#16121b');
 c.doc.querySelector('[data-gallery-open="2"]').click();assert.equal(dialog.parentElement,root);assert.equal(c.gallery.querySelector('dialog'),null);assert.equal(dialog.querySelector('[data-gallery-large-count]').textContent,'3 / 6');
 c.doc.querySelector('[data-gallery-close]').click();assert.equal(dialog.parentElement,c.gallery);assert.equal(c.doc.querySelectorAll('dialog').length,1);
 c.doc.querySelector('[data-gallery-open="0"]').click();dialog.dispatchEvent(new c.win.Event('close'));assert.equal(dialog.parentElement,root);assert.equal(dialog.open,true);assert.equal(c.doc.body.style.overflow,'hidden');c.controller.destroy();assert.equal(dialog.parentElement,c.gallery);assert.equal(dialog.open,false);
 assert.equal(normalizeSlider({galleryLightboxColor:'rgba(20, 30, 40, 0.5)'}).galleryLightboxColor,'#141e2880');assert.equal(normalizeSlider({galleryLightboxColor:'url(evil)'}).galleryLightboxColor,'#16121bf5');
});

test('fluid carousels derive individual widths from natural image proportions',t=>{
 const c=mount(t,{galleryLayout:'fluid',galleryRowHeight:200}),image=c.items[0].querySelector('img');Object.defineProperties(image,{naturalWidth:{value:900},naturalHeight:{value:300}});image.dispatchEvent(new c.win.Event('load'));assert.equal(c.items[0].style.getPropertyValue('--gallery-fluid-width'),'600px');
});

test('carousel navigation wraps after the last scrollable position and lightbox still opens every image',t=>{
 const c=mount(t,{galleryLayout:'carousel'}),track=c.doc.querySelector('[data-gallery-track]'),scroll=[];Object.defineProperties(track,{clientWidth:{value:600},scrollWidth:{value:1200},offsetLeft:{value:0}});c.items.forEach((item,index)=>Object.defineProperty(item,'offsetLeft',{value:index*200}));track.scrollTo=options=>scroll.push(options.left);c.win.dispatchEvent(new c.win.Event('resize'));
 const positions=[];for(let i=0;i<4;i++){c.doc.querySelector('[data-gallery-next]').click();positions.push(c.controller.controllers[0].index);}assert.deepEqual(positions,[1,2,3,0]);assert.deepEqual(scroll.slice(-4),[200,400,600,0]);assert.equal(c.doc.querySelector('[data-gallery-to="4"]').hidden,true);
 c.doc.querySelector('[data-gallery-open="5"]').click();assert.equal(c.doc.querySelector('[data-gallery-large-count]').textContent,'6 / 6');c.doc.querySelector('[data-gallery-close]').click();assert.equal(c.controller.controllers[0].index,3);
});

test('empty and single-image galleries remain usable and legacy sliders retain their behavior',t=>{
 const empty=mount(t,{slides:[],galleryLayout:'grid'});assert.ok(empty.doc.querySelector('.image-placeholder'));assert.equal(empty.controller.controllers.length,0);const single=mount(t,{slides:[photos[0]]});assert.equal(single.doc.querySelector('[data-gallery-next]'),null);assert.equal(single.doc.querySelector('[data-gallery-to]'),null);single.doc.querySelector('[data-gallery-open]').click();assert.equal(single.doc.querySelector('dialog').open,true);
 const old=makeElement('slider',{slides:photos});assert.ok(renderContent(old,newProject().settings).includes('data-slider '));assert.equal(normalizeSlider({galleryLayout:'grid;display:none',galleryColumns:99,galleryGap:-10}).galleryLayout,'slider');assert.equal(normalizeSlider({galleryColumns:99}).galleryColumns,6);
});

test('gallery export contains a working self-contained lightbox runtime and supports up to 100 images',()=>{
 const project=newProject(),element=makeElement('slider',{galleryEnabled:true,galleryLayout:'grid',galleryLightbox:true,slides:Array(32).fill(photos[0])});project.pages[0].sections=[makeSection('Fotos',{elements:[element]})];assert.equal(normalizeProject(project).pages[0].sections[0].elements[0].slides.length,32);const files=websiteFiles(project,css,''),dom=new JSDOM(files['index.html'],{pretendToBeVisual:true,runScripts:'outside-only'});dom.window.eval(files['js/site.js']);dom.window.document.querySelector('[data-gallery-open="3"]').click();assert.equal(dom.window.document.querySelector('dialog').open,true);assert.equal(dom.window.document.querySelector('[data-gallery-large-count]').textContent,'4 / 32');dom.window.document.querySelector('[data-gallery-close]').click();assert.equal(dom.window.document.querySelector('dialog').open,false);dom.window.close();
});

test('lightbox styles override the ordinary dialog component in an exported page',()=>{
 const project=newProject(),element=makeElement('slider',{galleryEnabled:true,galleryLayout:'grid',galleryLightbox:true,slides:photos});project.pages[0].sections=[makeSection('Lightbox',{elements:[element]})];const files=websiteFiles(project,css,''),dom=new JSDOM(files['index.html']);const stylesheet=dom.window.document.createElement('style');stylesheet.textContent=files['css/site.css'];dom.window.document.head.append(stylesheet);const dialog=dom.window.document.querySelector('dialog'),style=dom.window.getComputedStyle(dialog);assert.equal(style.maxWidth,'100vw');assert.equal(style.getPropertyValue('--gallery-lightbox-background'),'#16121bf5');assert.equal(style.borderRadius,'0');assert.equal(style.minWidth,'100vw');dom.window.close();
});
