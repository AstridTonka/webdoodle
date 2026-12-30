import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,renderPage,websiteFiles} from '../builder/core.mjs';
import {bindConsent} from '../builder/consent-runtime.mjs';
import {bindModels} from '../builder/model-runtime.mjs';
import {ensureCell} from '../builder/layout-containers.mjs';

const tick=()=>new Promise(resolve=>setImmediate(resolve));
function setup(t,{resolveAsset,exported=false,savedChoice}={}){
 const p=newProject('blank');p.settings.cookieNoticeEnabled=true;p.pages[0].sections[0].elements=[makeElement('scene',{modelSrc:'https://media.example.org/model.glb'}),makeElement('html-video',{mediaSrc:'https://media.example.org/video.mp4',poster:'https://media.example.org/poster.jpg'})];
 // gallery/background videos use the same gate as ordinary video elements.
 let html=exported?websiteFiles(p,'','')['index.html']:renderPage(p,p.pages[0]);
 const dom=new JSDOM(html,{url:'https://example.org/'}),win=dom.window,doc=win.document;t.after(()=>win.close());
 const calls=[];class Viewer extends win.HTMLElement{constructor(){super();this.paused=true;}set src(value){this.source=value;if(value)calls.push(value);}get src(){return this.source;}pause(){this.paused=true;}play(){this.paused=false;}}
 win.customElements.define('model-viewer',Viewer);for(const node of doc.querySelectorAll('video,audio')){node.pause=()=>{};node.load=()=>{};}
 if(savedChoice)win.localStorage.setItem('webdoodle-consent:/:'+doc.querySelector('[data-consent-wall]').dataset.consentVersion,savedChoice);
 bindConsent(doc);const binding=bindModels(doc,{resolveAsset});t.after(()=>binding.destroy());
 return {p,html,doc,win,calls,node:doc.querySelector('model-viewer'),choice:choice=>doc.querySelector(`[data-consent-choice="${choice}"]`).click()};
}

test('external model sources remain inactive until consent, including export and saved refusal',async t=>{
 for(const exported of [false,true]){
  const s=setup(t,{exported});await tick();assert.equal(s.node.hasAttribute('data-model-src'),false);assert.deepEqual(s.calls,[]);s.choice('necessary');await tick();assert.deepEqual(s.calls,[]);
  s.choice('all');await tick();assert.deepEqual(s.calls,['https://media.example.org/model.glb']);assert.equal(s.node.hidden,false);
  s.choice('necessary');assert.equal(s.node.src,null);assert.equal(s.node.getAttribute('src'),null);assert.equal(s.node.hasAttribute('data-model-src'),false);assert.equal(s.node.hidden,true);s.node.dispatchEvent(new s.win.Event('load'));assert.equal(s.node.paused,true);
  s.choice('all');await tick();assert.equal(s.calls.length,2);
 }
});

test('withdrawal during model resolution cancels late source attachment',async t=>{
 let finish;const s=setup(t,{resolveAsset:()=>new Promise(resolve=>{finish=resolve;})});await tick();assert.equal(finish,undefined);s.choice('all');await tick();assert.equal(typeof finish,'function');s.choice('necessary');finish('https://media.example.org/late.glb');await tick();assert.deepEqual(s.calls,[]);assert.equal(s.node.getAttribute('src'),null);
});

test('remembered consent choices apply before any model source is resolved',async t=>{
 const rejected=setup(t,{savedChoice:'necessary'});await tick();assert.deepEqual(rejected.calls,[]);assert.equal(rejected.doc.querySelector('[data-consent-wall]').hidden,true);
 const accepted=setup(t,{savedChoice:'all'});await tick();assert.deepEqual(accepted.calls,['https://media.example.org/model.glb']);assert.equal(accepted.node.hidden,false);
});

test('CSS background posters remain inactive through export and refusal and unload on withdrawal',t=>{
 for(const exported of [false,true]){
  const p=newProject('blank');p.settings.cookieNoticeEnabled=true;const box=makeElement('flex-container');Object.assign(ensureCell(box,0),{backgroundType:'video',backgroundVideo:'https://media.example.org/video.mp4',backgroundPoster:'https://media.example.org/poster.jpg'});p.pages[0].sections[0].elements=[box];
  const html=exported?websiteFiles(p,'','')['index.html']:renderPage(p,p.pages[0]),dom=new JSDOM(html,{url:'https://example.org/'});t.after(()=>dom.window.close());const doc=dom.window.document,poster=doc.querySelector('.section-background-image');for(const video of doc.querySelectorAll('video')){video.load=()=>{};video.pause=()=>{};}
  assert.equal(poster.hasAttribute('style'),false);assert.ok(poster.dataset.consentStyle.includes('https://media.example.org/poster.jpg'));bindConsent(doc);doc.querySelector('[data-consent-choice=necessary]').click();assert.equal(poster.hasAttribute('style'),false);
  doc.querySelector('[data-consent-choice=all]').click();assert.ok(poster.style.backgroundImage.includes('https://media.example.org/poster.jpg'));assert.equal(poster.hidden,false);doc.querySelector('[data-consent-choice=necessary]').click();assert.equal(poster.hasAttribute('style'),false);assert.equal(poster.hidden,true);
 }
});

test('external posters are deferred alongside sources and removed after withdrawal',async t=>{
 const {gateExternalContent,renderCookieNotice}=await import('../builder/consent.mjs'),settings={...newProject().settings,cookieNoticeEnabled:true};
 const html=gateExternalContent('<div class="site-root"><video src="local.mp4" poster="https://media.example.org/poster.jpg"></video><video><source src="https://media.example.org/clip.mp4"></video>'+renderCookieNotice(settings)+'</div>',settings),dom=new JSDOM(html,{url:'https://example.org/'});t.after(()=>dom.window.close());const doc=dom.window.document,videos=[...doc.querySelectorAll('video')];let loads=0,pauses=0;for(const video of videos){video.load=()=>loads++;video.pause=()=>pauses++;}
 assert.equal(videos[0].hasAttribute('poster'),false);assert.equal(doc.querySelector('source').hasAttribute('src'),false);bindConsent(doc);doc.querySelector('[data-consent-choice="necessary"]').click();assert.equal(videos[0].hasAttribute('poster'),false);
 doc.querySelector('[data-consent-choice="all"]').click();assert.equal(videos[0].getAttribute('poster'),'https://media.example.org/poster.jpg');assert.equal(doc.querySelector('source').getAttribute('src'),'https://media.example.org/clip.mp4');doc.querySelector('[data-consent-choice="necessary"]').click();assert.equal(videos[0].hasAttribute('poster'),false);assert.equal(doc.querySelector('source').hasAttribute('src'),false);assert.ok(loads>0);assert.ok(pauses>0);
});
