import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {JSDOM} from 'jsdom';
import {bindSliders} from '../builder/slider-runtime.mjs';
const source=await readFile(new URL('../builder/runtime.js',import.meta.url),'utf8');

function target(extra={}){return {listeners:{},addEventListener(name,fn){this.listeners[name]=fn;},...extra};}
function downloadPage(t,href='https://files.example.org/Handbuch.pdf'){
 const dom=new JSDOM(`<a class="content-download" href="${href}" download="Handbuch.pdf" target="_blank">Herunterladen</a>`,{url:'https://example.org/',runScripts:'outside-only'}),win=dom.window,clicks=[],timers=[];
 t.after(()=>win.close());win.matchMedia=()=>({matches:false});
 win.setTimeout=(fn,ms)=>{timers.push({fn,ms});return timers.length;};win.clearTimeout=()=>{};
 win.URL.createObjectURL=blob=>{assert.ok(blob.size>0);return 'blob:download-test';};win.URL.revokeObjectURL=url=>clicks.push({revoked:url});
 win.HTMLAnchorElement.prototype.click=function(){clicks.push({href:this.href,name:this.download,target:this.target});};
 const link=win.document.querySelector('a');
 const click=()=>{const event=new win.MouseEvent('click',{bubbles:true,cancelable:true});link.dispatchEvent(event);return event;};
 return {win,link,click,clicks,timers,boot:()=>win.eval(source),settle:()=>new Promise(resolve=>setImmediate(resolve))};
}
const streamedDownload=(body='%PDF-1.7')=>({ok:true,headers:new Headers({'content-type':'application/pdf'}),body:new ReadableStream({start(controller){controller.enqueue(new TextEncoder().encode(body));controller.close();}})});

test('external attachments download as blobs without opening tabs and block duplicate requests',async t=>{
 const s=downloadPage(t);let resolve,requests=0;s.win.fetch=(url,options)=>{requests++;assert.equal(url,'https://files.example.org/Handbuch.pdf');assert.equal(options.credentials,'omit');return new Promise(done=>resolve=done);};s.boot();
 assert.equal(s.link.hasAttribute('target'),false);assert.equal(s.click().defaultPrevented,true);s.click();assert.equal(requests,1);assert.equal(s.link.getAttribute('aria-busy'),'true');
 resolve(streamedDownload());await s.settle();
 assert.deepEqual(s.clicks,[{href:'blob:download-test',name:'Handbuch.pdf',target:''}]);assert.equal(s.link.hasAttribute('aria-busy'),false);assert.equal(s.win.document.querySelector('[role="status"]').textContent,'');
 s.timers.at(-1).fn();assert.deepEqual(s.clicks.at(-1),{revoked:'blob:download-test'});
});

test('blocked external downloads stay on the page and allow a deliberate fallback or retry',async t=>{
 const s=downloadPage(t);s.win.fetch=async()=>{throw Error('CORS');};s.boot();assert.equal(s.click().defaultPrevented,true);await s.settle();
 assert.equal(s.clicks.length,0);const status=s.win.document.querySelector('[role="status"]');assert.match(status.textContent,/nicht möglich/);assert.equal(status.querySelector('a').href,'https://files.example.org/Handbuch.pdf');assert.equal(status.querySelector('a').target,'');assert.equal(s.link.hasAttribute('aria-busy'),false);
 s.win.fetch=async()=>streamedDownload('PDF');s.click();await s.settle();assert.equal(s.clicks.length,1);assert.equal(status.textContent,'');
});

test('external download limits reject oversized headers and cancel oversized streams without creating blobs',async t=>{
 for(const declared of [String(101*1024*1024),'1',null]){
  const s=downloadPage(t);let cancelled=false,reads=0;const chunk=new Uint8Array(1024*1024),headers=new Headers();if(declared!==null)headers.set('content-length',declared);
  const reader={read:async()=>{reads++;return {done:false,value:chunk};},cancel:async()=>{cancelled=true;},releaseLock(){}};
  s.win.fetch=async()=>({ok:true,headers,body:{cancel:async()=>{cancelled=true;},getReader:()=>reader}});s.boot();s.click();await s.settle();assert.equal(cancelled,true);assert.equal(s.clicks.length,0);assert.equal(s.link.hasAttribute('aria-busy'),false);assert.ok(s.win.document.querySelector('[role=status] a'));assert.equal(reads,declared===String(101*1024*1024)?0:101);
 }
});

test('browsers without response streaming offer a deliberate native fallback without buffering the body',async t=>{
 const s=downloadPage(t);s.win.fetch=async()=>({ok:true,blob:()=>assert.fail('An unbounded body must never be buffered')});s.boot();s.click();await s.settle();assert.equal(s.clicks.length,0);assert.ok(s.win.document.querySelector('[role=status] a'));
});

test('uploaded and same-origin attachments keep native streaming downloads',t=>{
 const s=downloadPage(t,'/Downloads/Handbuch.pdf');s.win.fetch=()=>assert.fail('Local downloads must not fetch the file again');s.boot();let native;
 s.link.addEventListener('click',event=>{native=!event.defaultPrevented;event.preventDefault();});s.click();assert.equal(native,true);assert.equal(s.link.download,'Handbuch.pdf');assert.equal(s.link.target,'');assert.equal(s.clicks.length,0);
});
function boot({sliders=[],forms=[],scenes=[],reduceMotion=false}={}){
 const window={location:{href:''},matchMedia:()=>({matches:reduceMotion})};
 const context={document:{querySelectorAll:selector=>({'[data-slider]':sliders,'[data-contact]':forms,'[data-scene]':scenes}[selector]||[])},window,encodeURIComponent,FormData:class{constructor(form){this.form=form;}get(name){return this.form.values[name];}}};
 vm.runInNewContext(source,context);return window;
}
test('dialog buttons open their associated native dialog once',()=>{
 const button=target({dataset:{openDialog:'example'}}),dialog={open:false,calls:0,showModal(){this.open=true;this.calls++;}};
 vm.runInNewContext(source,{document:{querySelectorAll:selector=>selector==='[data-open-dialog]'?[button]:[],getElementById:id=>id==='example'?dialog:null},window:{matchMedia:()=>({matches:false})}});button.listeners.click();button.listeners.click();assert.equal(dialog.calls,1);assert.equal(dialog.open,true);
});

test('slider wraps forwards and backwards and supports keyboard controls',()=>{
 const dom=new JSDOM('<div data-slider tabindex="0"><div class="slider-viewport"><div class="slide"></div><div class="slide" hidden></div><div class="slide" hidden></div></div><button data-prev></button><button data-next></button><span data-slide-count></span></div>'),doc=dom.window.document,slider=doc.querySelector('[data-slider]'),slides=doc.querySelectorAll('.slide'),controller=bindSliders(doc);
 doc.querySelector('[data-prev]').click();assert.equal(slides[2].hidden,false);assert.equal(slides[0].hidden,true);assert.equal(doc.querySelector('[data-slide-count]').textContent,'3 / 3');
 doc.querySelector('[data-next]').click();assert.equal(slides[0].hidden,false);const event=new dom.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true});slider.dispatchEvent(event);assert.ok(event.defaultPrevented);assert.equal(slides[1].hidden,false);assert.equal(doc.querySelector('[data-slide-count]').textContent,'2 / 3');controller.destroy();dom.window.close();
});
test('legacy contact sections in the preview prevent native POSTs and mailto navigation',()=>{
 for(const [action,recipient] of [['https://forms.example.org/test',''],['','test@example.org'],['','']]){
  const status={},form=target({dataset:{recipient},getAttribute:()=>action,querySelector:()=>status});
  const window=boot({forms:[form]});window.webdoodlePreview=true;
  let prevented=false;
  form.listeners.submit({preventDefault(){prevented=true;}});
  assert.ok(prevented);assert.equal(window.location.href,'');
  assert.match(status.textContent,action||recipient?/keine Nachricht verschickt/:/noch nicht eingerichtet/);
 }
});
test('unconnected forms show a useful error and never fake a successful send',()=>{
 const status={textContent:''},form=target({dataset:{recipient:''},hasAttribute:()=>false,querySelector:()=>status});const window=boot({forms:[form]});let prevented=false;
 form.listeners.submit({preventDefault(){prevented=true;}});assert.ok(prevented);assert.equal(window.location.href,'');assert.match(status.textContent,/noch nicht verbunden/);
});
test('mailto forms encode user text and explain that sending is still required',()=>{
 const status={textContent:''},form=target({dataset:{recipient:'hallo@example.de'},hasAttribute:()=>false,querySelector:()=>status,values:{name:'A & B',email:'kunde@example.de',message:'Hallo? Grüße & Danke!'}});const window=boot({forms:[form]});
 form.listeners.submit({preventDefault(){}});assert.ok(window.location.href.startsWith('mailto:hallo%40example.de?subject='));assert.ok(decodeURIComponent(window.location.href).includes('Hallo? Grüße & Danke!'));assert.match(status.textContent,/Sende dort/);
});
test('configured POST forms keep native browser submission',()=>{
 const form=target({dataset:{},hasAttribute:()=>true,querySelector:()=>({})});boot({forms:[form]});let prevented=false;form.listeners.submit({preventDefault(){prevented=true;}});assert.equal(prevented,false);
});
test('3D keyboard interaction rotates the object and respects reduced motion',()=>{
 const make=()=>{const object={style:{}},scene=target({querySelector:()=>object,getBoundingClientRect:()=>({left:0,top:0,width:300,height:300})});return{scene,object};};
 const {scene,object}=make();boot({scenes:[scene]});scene.listeners.keydown({key:'ArrowRight',preventDefault(){}});assert.match(object.style.transform,/rotateY\(-22deg\)/);
 scene.listeners.pointerleave();assert.equal(object.style.animation,'');
 const reduced=make();boot({scenes:[reduced.scene],reduceMotion:true});reduced.scene.listeners.keydown({key:'ArrowRight',preventDefault(){}});assert.equal(reduced.object.style.transform,undefined);
});
