import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM,VirtualConsole} from 'jsdom';
import {newProject,makeSection,makeElement,normalizeProject} from '../builder/core.mjs';

test('editor translation applies atomically, persists all languages and supports undo and redo without saving the session key',async t=>{
 const errors=[],virtualConsole=new VirtualConsole();virtualConsole.on('jsdomError',error=>errors.push(error));
 const dom=new JSDOM(await readFile(new URL('../index.html',import.meta.url),'utf8'),{url:'http://localhost:5500/index.html',pretendToBeVisual:true,virtualConsole}),window=dom.window;
 const initial=newProject('blank');initial.settings.brand='Sprachtest';initial.settings.title='Hallo';initial.pages[0].sections=[makeSection('Start',{elements:[makeElement('text',{text:'Guten Tag'})]})];window.localStorage.setItem('raster-studio-project-v1',JSON.stringify(initial));
 const names=['window','document','localStorage','FormData','Event','FileReader','DOMParser','XMLSerializer','Image','getComputedStyle','requestAnimationFrame','fetch','setTimeout','clearTimeout'];
 const originals=Object.fromEntries(names.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)])),timers=new Set(),nativeSetTimeout=globalThis.setTimeout,nativeClearTimeout=globalThis.clearTimeout;let requests=0;
 const timeout=(fn,ms,...args)=>{const timer=nativeSetTimeout(fn,ms,...args);timers.add(timer);return timer;};
 const globals={window,document:window.document,localStorage:window.localStorage,FormData:window.FormData,Event:window.Event,FileReader:window.FileReader,DOMParser:window.DOMParser,XMLSerializer:window.XMLSerializer,Image:window.Image,getComputedStyle:window.getComputedStyle.bind(window),requestAnimationFrame:fn=>timeout(fn,0),setTimeout:timeout,clearTimeout:nativeClearTimeout,fetch:async(url,options)=>{
  if(String(url).startsWith('https://api.openai.com/')){requests++;const input=JSON.parse(JSON.parse(options.body).input);return {ok:true,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({translations:input.map(entry=>({id:entry.id,text:'EN '+entry.text}))})}]}]})};}
  return {ok:true,text:()=>readFile(url,'utf8'),arrayBuffer:async()=>{const buffer=await readFile(url);return buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength);}};
 }};
 for(const [key,value]of Object.entries(globals))Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
 t.after(()=>{for(const timer of timers)nativeClearTimeout(timer);window.close();for(const key of names){if(originals[key])Object.defineProperty(globalThis,key,originals[key]);else delete globalThis[key];}});
 await import('../builder/app.mjs?translation-editor-test');
 const doc=window.document,click=selector=>{const node=doc.querySelector(selector);assert.ok(node,selector);node.click();},stored=()=>{const value=JSON.parse(window.localStorage.getItem('raster-studio-project-v1'));return value?.project||value;};
 click('[data-tab="ai"]');click('[data-action="ai-translate"]');const form=doc.querySelector('#ai-assistant');assert.equal(form.elements.mode.value,'translate');form.elements.apiKey.value='sk-test-only-not-a-real-credential';form.elements.translationPosition.value='footer';
 await form.onsubmit({preventDefault(){},stopPropagation(){}});assert.equal(requests,1);assert.equal(stored().pages.length,1);
 click('[data-ai-apply]');assert.equal(doc.querySelector('#ai-assistant'),null);const result=stored();assert.equal(result.pages.length,2);assert.equal(result.pages[1].sections[0].elements[0].text,'EN Guten Tag');assert.equal(result.localizations[0].position,'footer');assert.deepEqual(normalizeProject(result),result);assert.ok(!JSON.stringify(result).includes('sk-test'));
 assert.equal(doc.querySelector('#page-select').value,result.pages[1].id);const canvas=new JSDOM(doc.querySelector('#canvas').srcdoc);assert.equal(canvas.window.document.querySelectorAll('.site-language-switcher a').length,2);canvas.window.close();
 click('[data-action="undo"]');assert.equal(stored().pages.length,1);assert.equal(stored().localizations,undefined);
 click('[data-action="redo"]');assert.equal(stored().pages.length,2);assert.equal(stored().localizations[0].lang,'en');assert.deepEqual(errors,[]);
});
