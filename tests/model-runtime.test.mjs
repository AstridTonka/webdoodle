import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM,VirtualConsole} from 'jsdom';
import {bindModels,modelRuntime} from '../builder/model-runtime.mjs';
import {renderModel} from '../builder/model-viewer.mjs';

function setup(t,options={},reduced=false){
 const dom=new JSDOM(renderModel({modelSrc:'asset:12345678-abcd',...options}),{url:'https://example.org/site/'}),win=dom.window;
 const media=new win.EventTarget();media.matches=reduced;win.matchMedia=()=>media;
 class Viewer extends win.HTMLElement{
  constructor(){super();this.paused=true;this.availableAnimations=['Idle','Turn'];this.calls=[];}
  play(options){this.paused=false;this.calls.push(options);this.dispatchEvent(new win.Event('play'));}
  pause(){this.paused=true;this.dispatchEvent(new win.Event('pause'));}
 }
 win.customElements.define('model-viewer',Viewer);t.after(()=>win.close());return {doc:win.document,win,Viewer,media,node:win.document.querySelector('model-viewer'),button:win.document.querySelector('button')};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('bundled model viewer registers and accepts the shipped local decoder paths',async t=>{
 const errors=[],console=new VirtualConsole();console.on('jsdomError',error=>errors.push(error));
 const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'https://example.org/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:console}),w=dom.window;t.after(()=>w.close());
 w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});w.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};w.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};w.TextDecoder=TextDecoder;w.TextEncoder=TextEncoder;
 w.eval(await readFile(new URL('../builder/vendor/model-viewer/model-viewer.min.js',import.meta.url),'utf8'));const Viewer=w.customElements.get('model-viewer');assert.ok(Viewer);
 for(const [key,path]of [['dracoDecoderLocation','draco/'],['ktx2TranscoderLocation','basis/'],['meshoptDecoderLocation','meshopt_decoder.js']]){const url=`https://example.org/Medien/3D/${path}`;Viewer[key]=url;assert.equal(Viewer[key],url);}assert.deepEqual(errors,[]);
});

test('model runtime configures local decoders before loading, clip speed, rotation and playback',async t=>{
 const s=setup(t,{modelAnimationName:'Turn',modelAnimationSpeed:175,modelAutoRotate:true,modelAnimationLoop:false});
 const controller=bindModels(s.doc,{decoderBase:'Medien/3D/',resolveAsset:async ref=>{assert.equal(ref,'asset:12345678-abcd');assert.equal(s.Viewer.dracoDecoderLocation,'https://example.org/site/Medien/3D/draco/');return 'blob:model';}});
 await tick();assert.equal(s.node.src,'blob:model');assert.equal(s.Viewer.ktx2TranscoderLocation,'https://example.org/site/Medien/3D/basis/');assert.match(s.Viewer.meshoptDecoderLocation,/Medien\/3D\/meshopt_decoder.js$/);
 s.node.dispatchEvent(new s.win.Event('load'));assert.equal(s.node.timeScale,1.75);assert.equal(s.node.animationName,'Turn');assert.equal(s.button.hidden,false);assert.deepEqual(s.node.calls,[{repetitions:1}]);assert.ok(s.node.hasAttribute('auto-rotate'));assert.equal(s.doc.querySelector('[role="status"]').hidden,true);
 s.button.click();assert.equal(s.node.paused,true);assert.equal(s.button.textContent,'Animation starten');s.button.click();assert.equal(s.node.paused,false);assert.equal(s.button.getAttribute('aria-pressed'),'true');
 s.media.matches=true;s.media.dispatchEvent(new s.win.Event('change'));assert.equal(s.node.paused,true);assert.equal(s.node.hasAttribute('auto-rotate'),false);
 controller.destroy();const count=s.node.calls.length;s.button.click();assert.equal(s.node.calls.length,count);
});

test('models respect reduced motion, disabled animation and models without animation clips',async t=>{
 for(const options of [{},{modelAnimationEnabled:false}]){
  const s=setup(t,{...options,modelAutoRotate:true},true),c=bindModels(s.doc);await tick();s.node.dispatchEvent(new s.win.Event('load'));
  assert.equal(s.node.paused,true);assert.equal(s.node.hasAttribute('auto-rotate'),false);assert.equal(s.button.hidden,options.modelAnimationEnabled===false);
  if(!s.button.hidden){s.button.click();assert.equal(s.node.paused,false);assert.equal(s.node.calls[0].repetitions,Infinity);}c.destroy();
 }
 const s=setup(t),c=bindModels(s.doc);await tick();s.node.availableAnimations=[];s.node.dispatchEvent(new s.win.Event('load'));assert.equal(s.button.hidden,true);assert.equal(s.node.calls.length,0);s.node.dispatchEvent(new s.win.Event('error'));assert.equal(s.doc.querySelector('[role="status"]').hidden,false);assert.match(s.doc.querySelector('[role="status"]').textContent,/nicht dargestellt/);c.destroy();
});

test('destroyed model bindings do not attach late assets and generated runtime is self-contained',async t=>{
 const s=setup(t);let finish;const c=bindModels(s.doc,{resolveAsset:()=>new Promise(resolve=>{finish=resolve;})});await tick();c.destroy();finish('blob:late');await tick();assert.equal(s.node.src,undefined);
 const script=modelRuntime({viewerURL:'viewer.js'});assert.doesNotThrow(()=>new Function(script));assert.ok(script.includes('viewer.js'));
});
