import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,makeSection,normalizeProject,renderContent,websiteFiles} from '../builder/core.mjs';
import {normalizeSlider} from '../builder/slider.mjs';
import {bindSliders} from '../builder/slider-runtime.mjs';

const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
const photos=['data:image/png;base64,YQ==','data:image/png;base64,Yg==','data:image/png;base64,Yw=='];

test('gallery image IDs survive caption edits, reordering, project files and duplicate sources',()=>{
 const e=makeElement('slider',{slides:[photos[0],photos[0],photos[1]]}),ids=e.slideCaptions.map(c=>c.id);assert.equal(new Set(ids).size,3);assert.ok(ids.every(Boolean));
 const normalized=normalizeSlider({...e,slideCaptions:e.slideCaptions.map(c=>({...c,title:'Bearbeitet'}))});assert.deepEqual(normalized.slideCaptions.map(c=>c.id),ids);
 [e.slides[0],e.slides[1]]=[e.slides[1],e.slides[0]];[e.slideCaptions[0],e.slideCaptions[1]]=[e.slideCaptions[1],e.slideCaptions[0]];const p=newProject();p.pages[0].sections=[makeSection('Fotos',{elements:[e]})];assert.deepEqual(normalizeProject(p),p);assert.equal(normalizeProject(p).pages[0].sections[0].elements[0].slideCaptions[1].id,ids[0]);
 const invalid=normalizeSlider({...e,slideCaptions:[{id:'same'},{id:'same'},{id:'bad"<'}]});assert.equal(new Set(invalid.slideCaptions.map(c=>c.id)).size,3);assert.ok(invalid.slideCaptions.every(c=>/^[\w-]+$/.test(c.id)));
});
function mount(t,extra={},options={}){
 const element=makeElement('slider',{slides:photos,...extra}),dom=new JSDOM(renderContent(element,newProject().settings),{pretendToBeVisual:true,runScripts:'outside-only'}),win=dom.window,doc=win.document;
 const media=new win.EventTarget();media.matches=options.reduced||false;win.matchMedia=()=>media;
 const controller=bindSliders(doc,options);t.after(()=>{controller.destroy();win.close();});return {element,win,doc,media,controller,slider:doc.querySelector('[data-slider]'),slides:[...doc.querySelectorAll('.slide')]};
}
test('slider captions, navigation styles and transitions survive import and standalone export',()=>{
 const p=newProject();p.navigation.tabletDisplay=p.navigation.mobileDisplay='links';
 p.pages[0].sections=[makeSection('Galerie',{elements:[makeElement('slider',{slides:photos,slideCaptions:[{title:'Titel & <Bild>',text:'Erste Zeile\nZweite Zeile',alt:'Sonnenuntergang',position:'top-right'},{title:'Zweiter Titel'}],sliderTransition:'slide',sliderDuration:850,sliderCaptionBackground:'gradient',sliderCaptionColor:'#12345680',sliderCaptionGradientEnd:'#65432100',sliderTextPaint:'gradient',sliderArrowColor:'#abcdef',sliderDotActiveColor:'#ff6600'})]})];
 assert.deepEqual(normalizeProject(p),p);const snapshot=JSON.stringify(p),files=websiteFiles(p,css,''),dom=new JSDOM(files['index.html'],{runScripts:'outside-only',pretendToBeVisual:true}),doc=dom.window.document;
 assert.equal(JSON.stringify(p),snapshot);assert.equal(doc.querySelector('.slider-caption-title').textContent,'Titel & <Bild>');assert.equal(doc.querySelector('.slide img').alt,'Sonnenuntergang');assert.equal(doc.querySelector('.slider-caption-position').dataset.captionPosition,'top-right');assert.ok(doc.querySelector('.has-gradient-text'));assert.equal(doc.querySelectorAll('[data-slide-to]').length,3);assert.equal(doc.querySelector('[data-slider]').dataset.sliderDuration,'850');
 for(const button of doc.querySelectorAll('.slider-arrow')){assert.equal(button.querySelector('svg').getAttribute('viewBox'),'0 0 24 24');assert.ok(button.querySelector('svg path'));assert.equal(button.querySelector('svg').getAttribute('aria-hidden'),'true');}
 assert.match(files['css/site.css'],/linear-gradient\(90deg,#12345680,#65432100\)/);assert.match(files['css/site.css'],/--slider-arrow-color: #abcdef/);assert.ok(!files['index.html'].includes('data-inline-media'));assert.ok(!files['js/site.js'].includes('import '));
 dom.window.eval(files['js/site.js']);doc.querySelector('[data-next]').click();assert.equal(doc.querySelectorAll('.slide')[1].hidden,false);assert.equal(doc.querySelectorAll('[data-slide-to]')[1].getAttribute('aria-current'),'true');dom.window.close();
});
test('legacy sliders gain defaults and unsafe or removed image captions stay aligned',()=>{
 const p=newProject(),e=makeElement('slider',{slides:photos});p.pages[0].sections=[makeSection('Galerie',{elements:[e]})];
 const legacy=JSON.parse(JSON.stringify(p));const old=legacy.pages[0].sections[0].elements[0];for(const key of Object.keys(normalizeSlider(old)))delete old[key];const restored=normalizeProject(legacy).pages[0].sections[0].elements[0];assert.equal(restored.sliderArrows,true);assert.equal(restored.sliderDots,true);assert.equal(restored.sliderTransition,'fade');assert.equal(restored.slideCaptions.length,3);
 assert.equal(restored.sliderCaptionInset,0);assert.equal(restored.sliderCaptionWidth,100);assert.equal(restored.sliderCaptionRadius,0);
 old.slides=['javascript:bad()',photos[1]];old.slideCaptions=[{title:'Nicht behalten'},{title:'Richtig'}];Object.assign(old,{sliderArrowColor:'red;position:fixed',sliderDuration:99999,sliderTextPaint:'bad',sliderCaptionPosition:'bad',sliderArrowSize:-1});const safe=normalizeProject(legacy).pages[0].sections[0].elements[0];assert.deepEqual(safe.slides,[photos[1]]);assert.equal(safe.slideCaptions[0].title,'Richtig');assert.equal(safe.sliderDuration,5000);assert.equal(safe.sliderArrowSize,24);assert.equal(safe.sliderArrowColor,'#ffffff');assert.equal(safe.sliderTextPaint,'color');assert.equal(safe.sliderCaptionPosition,'bottom-left');
});
test('dots, arrows and keyboard synchronize visible slides and screen reader state',t=>{
 const c=mount(t,{sliderCounter:true});c.doc.querySelector('[data-slide-to="2"]').click();assert.equal(c.controller.controllers[0].index,2);assert.equal(c.slides[0].hidden,true);assert.equal(c.slides[2].getAttribute('aria-hidden'),'false');assert.equal(c.slides[0].inert,true);assert.equal(c.doc.querySelector('[data-slide-count]').textContent,'3 / 3');
 c.doc.querySelector('[data-next]').click();assert.equal(c.slides[0].hidden,false);c.slider.dispatchEvent(new c.win.KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));assert.equal(c.slides[2].hidden,false);
 c.slider.dispatchEvent(new c.win.KeyboardEvent('keydown',{key:'Home',bubbles:true,cancelable:true}));assert.equal(c.slides[0].hidden,false);
 const input=c.doc.createElement('input');c.slider.append(input);input.dispatchEvent(new c.win.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));assert.equal(c.controller.controllers[0].index,0);
});
test('fade, slide and zoom use the selected duration and settle correctly after rapid navigation',async t=>{
 for(const kind of ['fade','slide','zoom']){
  const c=mount(t,{sliderTransition:kind,sliderDuration:900}),calls=[];
  c.win.HTMLElement.prototype.animate=function(frames,options){let resolve,reject;const finished=new Promise((yes,no)=>{resolve=yes;reject=no;}),animation={finished,cancel:()=>reject(Error('cancelled')),resolve};calls.push({frames,options,animation});return animation;};
  c.doc.querySelector('[data-next]').click();assert.equal(calls.length,2);assert.equal(calls[0].options.duration,900);if(kind==='slide')assert.equal(calls[1].frames[0].transform,'translateX(100%)');if(kind==='zoom')assert.equal(calls[1].frames[0].transform,'scale(.92)');if(kind==='fade')assert.equal(calls[1].frames[0].opacity,0);
  c.doc.querySelector('[data-slide-to="2"]').click();calls.forEach(call=>call.animation.resolve());await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(c.slides.map(slide=>slide.hidden),[true,true,false]);
 }
});
test('reduced motion disables transitions and autoplay while touch swipes still navigate',t=>{
 const c=mount(t,{sliderAutoplay:true},{reduced:true}),calls=[];c.win.HTMLElement.prototype.animate=()=>{calls.push(1);throw Error('Must not animate');};
 c.doc.querySelector('[data-next]').click();assert.equal(c.slides[1].hidden,false);assert.equal(calls.length,0);
 const pointer=(type,x)=>{const event=new c.win.Event(type,{bubbles:true});Object.defineProperties(event,{pointerType:{value:'touch'},clientX:{value:x},clientY:{value:100}});c.slider.dispatchEvent(event);};pointer('pointerdown',200);pointer('pointerup',100);assert.equal(c.slides[2].hidden,false);
});
test('autoplay pauses for hover, focus and playback controls and destroys its timers',t=>{
 const element=makeElement('slider',{slides:photos,sliderAutoplay:true,sliderInterval:4}),dom=new JSDOM(renderContent(element,newProject().settings),{pretendToBeVisual:true}),win=dom.window,doc=win.document,timers=new Map();let seq=0;win.setTimeout=(fn,delay)=>{timers.set(++seq,{fn,delay});return seq;};win.clearTimeout=id=>timers.delete(id);const controller=bindSliders(doc),slider=doc.querySelector('[data-slider]');t.after(()=>{controller.destroy();win.close();});
 assert.equal(timers.size,1);assert.equal([...timers.values()][0].delay,4000);[...timers.values()][0].fn();assert.equal(controller.controllers[0].index,1);assert.equal(timers.size,1);
 slider.dispatchEvent(new win.Event('pointerenter'));assert.equal(timers.size,0);slider.dispatchEvent(new win.Event('pointerleave'));assert.equal(timers.size,1);
 slider.dispatchEvent(new win.FocusEvent('focusin',{bubbles:true}));assert.equal(timers.size,0);slider.dispatchEvent(new win.FocusEvent('focusout',{bubbles:true,relatedTarget:doc.body}));assert.equal(timers.size,1);
 doc.querySelector('[data-slider-playback]').click();assert.equal(timers.size,0);assert.equal(doc.querySelector('[data-slider-playback]').getAttribute('aria-pressed'),'true');doc.querySelector('[data-slider-playback]').click();assert.equal(timers.size,1);controller.destroy();assert.equal(timers.size,0);
});
test('one image, empty sliders and disabled navigation render without inactive controls',t=>{
 const single=mount(t,{slides:[photos[0]]});assert.equal(single.doc.querySelector('[data-next]'),null);assert.equal(single.doc.querySelector('[data-slide-to]'),null);
 const empty=mount(t,{slides:[]});assert.ok(empty.doc.querySelector('.image-placeholder'));
 const hidden=mount(t,{sliderArrows:false,sliderDots:false,sliderCaptions:false,slideCaptions:[{title:'Nicht zeigen'}]});assert.equal(hidden.doc.querySelector('[data-prev]'),null);assert.equal(hidden.doc.querySelector('.slider-dots'),null);assert.equal(hidden.doc.querySelector('.slider-caption'),null);
});

test('a gallery in a column keeps the column width without dots, also in the export',async()=>{
 const {readFile}=await import('node:fs/promises'),core=await import('../builder/core.mjs'),css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
 const p=core.newProject('blank'),flex=core.makeElement('flex-container',{containerCells:[{slot:0,cellAlign:'center'}]}),src='data:image/png;base64,YWJj';
 p.pages[0].sections=[core.makeSection('Galerie',{elements:[flex,core.makeElement('slider',{parentId:flex.id,slot:0,slides:[src,src],sliderDots:false})]})];
 const files=core.websiteFiles(core.normalizeProject(p),css,'');assert.ok(!files['index.html'].includes('slider-dots'));
 assert.match(files['css/site.css'],/\.layout-cell:not\(\.cell-row,\s*\.stack-stage\)\s*>\s*\.nested-element\.element-slider\s*\{\s*align-self:\s*stretch/);
});
