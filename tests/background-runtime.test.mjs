import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {bindSectionBackgrounds,backgroundRuntime} from '../builder/background-runtime.mjs';

test('background slideshows rotate, pause, respect visibility and clean up their timers',t=>{
 const dom=new JSDOM('<section class="site-section"><div data-background-slideshow data-interval="4000"><div class="section-background-slide is-active"></div><div class="section-background-slide"></div></div><button data-background-toggle></button></section>',{pretendToBeVisual:true});t.after(()=>dom.window.close());const {document:doc}=dom.window,timers=new Map();let next=0;dom.window.setTimeout=(fn,delay)=>{timers.set(++next,{fn,delay});return next;};dom.window.clearTimeout=id=>timers.delete(id);dom.window.matchMedia=()=>({matches:false});
 const binding=bindSectionBackgrounds(doc),button=doc.querySelector('button'),slides=[...doc.querySelectorAll('.section-background-slide')];assert.equal(timers.size,1);assert.equal([...timers.values()][0].delay,4000);[...timers.values()][0].fn();assert.ok(slides[1].classList.contains('is-active'));assert.equal(timers.size,1);button.click();assert.equal(timers.size,0);assert.equal(button.getAttribute('aria-pressed'),'true');button.click();assert.equal(timers.size,1);
 Object.defineProperty(doc,'hidden',{value:true,configurable:true});doc.dispatchEvent(new dom.window.Event('visibilitychange'));assert.equal(timers.size,0);Object.defineProperty(doc,'hidden',{value:false,configurable:true});doc.dispatchEvent(new dom.window.Event('visibilitychange'));assert.equal(timers.size,1);binding.destroy();assert.equal(timers.size,0);button.click();assert.equal(timers.size,0);assert.ok(backgroundRuntime().includes('bindSectionBackgrounds'));
});

test('background video starts muted, honours reduced motion and permits explicit playback',t=>{
 const dom=new JSDOM('<section class="site-section"><video data-background-video loop playsinline></video><button data-background-toggle></button></section>',{pretendToBeVisual:true});t.after(()=>dom.window.close());const doc=dom.window.document,video=doc.querySelector('video'),button=doc.querySelector('button');let plays=0,pauses=0;video.play=()=>{plays++;return Promise.resolve();};video.pause=()=>pauses++;dom.window.matchMedia=()=>({matches:true});
 const binding=bindSectionBackgrounds(doc);assert.equal(plays,0);assert.equal(video.muted,true);assert.equal(button.getAttribute('aria-pressed'),'true');button.click();assert.equal(plays,1);assert.ok(video.classList.contains('is-playing'));button.click();assert.equal(button.getAttribute('aria-pressed'),'true');assert.ok(!video.classList.contains('is-playing'));binding.destroy();assert.ok(pauses>=3);
});

test('failed video playback reveals the poster and offers a retry',async t=>{
 const dom=new JSDOM('<section class="site-section"><video data-background-video></video><button data-background-toggle></button></section>',{pretendToBeVisual:true});t.after(()=>dom.window.close());const doc=dom.window.document,video=doc.querySelector('video'),button=doc.querySelector('button');let reject=true;video.play=()=>reject?Promise.reject(new Error('Autoplay blockiert')):Promise.resolve();video.pause=()=>{};dom.window.matchMedia=()=>({matches:false});const binding=bindSectionBackgrounds(doc);await Promise.resolve();assert.ok(!video.classList.contains('is-playing'));assert.equal(button.getAttribute('aria-pressed'),'true');reject=false;button.click();assert.ok(video.classList.contains('is-playing'));video.dispatchEvent(new dom.window.Event('error'));assert.ok(!video.classList.contains('is-playing'));binding.destroy();
});

test('phones and data saver show the poster instead of loading the background video',t=>{
 const dom=new JSDOM('<section class="site-section"><video data-background-video poster="bild.jpg" preload="none"></video><button data-background-toggle></button></section>',{pretendToBeVisual:true});t.after(()=>dom.window.close());const doc=dom.window.document,video=doc.querySelector('video'),button=doc.querySelector('button');let plays=0;video.play=()=>{plays++;return Promise.resolve();};video.pause=()=>{};
 const listeners=[];let phone=true;dom.window.matchMedia=query=>({get matches(){return query.includes('max-width')&&phone;},addEventListener:(type,fn)=>listeners.push(fn),removeEventListener(){}});
 const binding=bindSectionBackgrounds(doc);assert.equal(plays,0);assert.ok(!video.classList.contains('is-playing'));assert.equal(button.hidden,true);
 phone=false;for(const fn of listeners)fn();assert.ok(plays>=1);assert.ok(video.classList.contains('is-playing'));assert.equal(button.hidden,false);binding.destroy();
});
