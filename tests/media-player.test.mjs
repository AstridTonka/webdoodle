import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,makeSection,normalizeProject,renderContent,renderPage,makeHTML,websiteFiles} from '../builder/core.mjs';
import {normalizeMediaPlayer} from '../builder/media-player.mjs';
import {bindMediaPlayers} from '../builder/media-player-runtime.mjs';

const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function player(t,{type='html-audio',...extra}={}){
 const e=makeElement(type,{mediaSrc:'https://example.org/medium.mp4',...extra}),dom=new JSDOM(renderContent(e,newProject().settings)),doc=dom.window.document,root=doc.querySelector('[data-media-player]'),media=root.querySelector('audio,video');let plays=0,pauses=0;
 Object.defineProperties(media,{paused:{value:true,writable:true,configurable:true},duration:{value:120,writable:true,configurable:true},ended:{value:false,writable:true,configurable:true}});
 media.play=()=>{plays++;media.paused=false;media.dispatchEvent(new dom.window.Event('play'));return Promise.resolve();};media.pause=()=>{pauses++;media.paused=true;media.dispatchEvent(new dom.window.Event('pause'));};
 const controller=bindMediaPlayers(doc);t.after(()=>{controller.destroy();dom.window.close();});
 return {dom,doc,root,media,controller,plays:()=>plays,pauses:()=>pauses,click:selector=>root.querySelector(selector).click(),input:(selector,value)=>{const input=root.querySelector(selector);input.value=value;input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));}};
}

test('audio and video playback and appearance survive import, standalone HTML and ZIP file generation',()=>{
 const p=newProject();for(const key of ['desktopDisplay','tabletDisplay','mobileDisplay'])p.navigation[key]='links';
 p.pages[0].sections=[makeSection('Medien',{elements:['audio','video'].map(kind=>makeElement('html-'+kind,{mediaSrc:`data:${kind}/${kind==='video'?'mp4':'mpeg'};base64,YQ==`,mediaFileName:kind+'.'+(kind==='video'?'mp4':'mp3'),mediaLoop:true,mediaMuted:true,mediaAutoplay:true,mediaControlBackground:'#112233',mediaControlColor:'#eeeeee',mediaControlAccent:'#ff660080',mediaControlTrack:'#444444',mediaControlRadius:19,mediaControlSize:48,responsive:{mobile:{mediaControlSize:28,mediaControlAccent:'#abcdef'}}}))})];
 assert.deepEqual(normalizeProject(p),p);
 const files=websiteFiles(p,css,''),dom=new JSDOM(files['index.html'],{runScripts:'outside-only'}),doc=dom.window.document;
 for(const media of doc.querySelectorAll('audio,video'))for(const attr of ['loop','muted','autoplay','controls'])assert.ok(media.hasAttribute(attr));
 assert.ok(doc.querySelector('video').hasAttribute('playsinline'));assert.equal(doc.querySelectorAll('[data-media-controls]').length,2);assert.equal(doc.querySelectorAll('[data-media-fullscreen]').length,1);
 assert.ok(files['Medien/audio.mp3']);assert.ok(files['Medien/video.mp4']);assert.match(files['css/site.css'],/--player-accent:\s*#ff660080/);assert.match(files['css/site.css'],/--player-size:\s*28px!important/);assert.ok(!files['js/site.js'].includes('import '));
 dom.window.eval(files['js/site.js']);assert.equal(doc.querySelector('[data-media-controls]').hidden,false);assert.equal(doc.querySelector('audio').controls,false);assert.equal(doc.querySelector('audio').muted,true);
 assert.ok(!files['index.html'].includes('data-replace-media'));assert.ok(!files['index.html'].includes('data-media-settings'));dom.window.close();
 const standalone=new JSDOM(makeHTML(p,p.pages[0],css,''),{runScripts:'outside-only'});standalone.window.eval(standalone.window.document.querySelector('script').textContent);assert.ok(standalone.window.document.querySelector('[data-media-enhanced]'));standalone.window.close();
 const edited=new JSDOM(renderPage(p,p.pages[0],true));assert.equal(edited.window.document.querySelectorAll('[data-replace-media]').length,2);assert.equal(edited.window.document.querySelector('audio').hasAttribute('autoplay'),false);edited.window.close();
});

test('media options validate booleans, colors, modes and numeric limits while preserving native fallbacks',()=>{
 const value=normalizeMediaPlayer({mediaLoop:'yes',mediaMuted:true,mediaControlsStyle:'bad',mediaPreload:'bad',mediaControlBackground:'red;display:none',mediaControlAccent:'rgba(1, 2, 3, 0.5)',mediaControlSize:1000,mediaControlPadding:-9});
 assert.equal(value.mediaLoop,false);assert.equal(value.mediaMuted,true);assert.equal(value.mediaControlsStyle,'custom');assert.equal(value.mediaPreload,'metadata');assert.equal(value.mediaControlBackground,'');assert.equal(value.mediaControlAccent,'#01020380');assert.equal(value.mediaControlSize,64);assert.equal(value.mediaControlPadding,0);
 for(const extra of [{mediaControlsStyle:'native'},{mediaControls:false}]){
  const e=makeElement('html-audio',extra),dom=new JSDOM(renderContent(e,newProject().settings)),doc=dom.window.document;bindMediaPlayers(doc);assert.equal(doc.querySelector('[data-media-controls]'),null);assert.equal(doc.querySelector('audio').controls,extra.mediaControls!==false);dom.window.close();
 }
});

test('custom players play, pause, seek, show time and control mute and volume independently',async t=>{
 const p=player(t,{mediaMuted:true});assert.equal(p.media.controls,false);assert.equal(p.media.muted,true);assert.equal(p.root.querySelector('[data-media-controls]').hidden,false);
 p.click('[data-media-play]');await tick();assert.equal(p.plays(),1);assert.equal(p.root.querySelector('[data-media-play]').getAttribute('aria-label'),'Pausieren');p.click('[data-media-play]');assert.equal(p.pauses(),1);
 p.input('[data-media-seek]',500);assert.equal(p.media.currentTime,60);assert.equal(p.root.querySelector('[data-media-time]').textContent,'1:00 / 2:00');
 p.input('[data-media-volume]',30);assert.equal(p.media.volume,.3);assert.equal(p.media.muted,false);p.click('[data-media-mute]');assert.equal(p.media.muted,true);p.click('[data-media-mute]');assert.equal(p.media.muted,false);
 p.input('[data-media-volume]',0);assert.equal(p.root.querySelector('[data-media-mute]').getAttribute('aria-pressed'),'true');p.click('[data-media-mute]');assert.equal(p.media.volume,1);assert.equal(p.media.muted,false);
 p.media.duration=NaN;p.media.dispatchEvent(new p.dom.window.Event('durationchange'));assert.equal(p.root.querySelector('[data-media-seek]').disabled,true);assert.ok(!p.root.querySelector('[data-media-time]').textContent.includes('NaN'));
});

test('media hydration enables playback, failures are reported, and cleanup prevents duplicate listeners',async t=>{
 const p=player(t,{mediaSrc:''});assert.equal(p.root.querySelector('[data-media-play]').disabled,true);p.media.src='data:audio/mpeg;base64,YQ==';await tick();assert.equal(p.root.querySelector('[data-media-play]').disabled,false);
 p.media.play=()=>Promise.reject(new Error('NotAllowedError'));p.click('[data-media-play]');await tick();assert.match(p.root.querySelector('[data-media-status]').textContent,/nicht gestartet/);
 p.media.dispatchEvent(new p.dom.window.Event('error'));assert.match(p.root.querySelector('[data-media-status]').textContent,/nicht geladen/);
 p.controller.destroy();assert.equal(p.media.controls,true);assert.equal(p.root.querySelector('[data-media-controls]').hidden,true);
 p.media.play=()=>{throw Error('Removed listener was called');};p.click('[data-media-play]');
});

test('video fullscreen controls use the player container and optional controls can be hidden',async t=>{
 const e=makeElement('html-video',{mediaSrc:'https://example.org/video.mp4',mediaShowTime:false,mediaShowVolume:false,mediaShowSeek:false}),dom=new JSDOM(renderContent(e,newProject().settings)),doc=dom.window.document,root=doc.querySelector('[data-media-player]');let opened=0,closed=0;
 Object.defineProperty(doc,'fullscreenElement',{value:null,writable:true});root.requestFullscreen=async()=>{opened++;doc.fullscreenElement=root;doc.dispatchEvent(new dom.window.Event('fullscreenchange'));};doc.exitFullscreen=async()=>{closed++;doc.fullscreenElement=null;doc.dispatchEvent(new dom.window.Event('fullscreenchange'));};
 const controller=bindMediaPlayers(doc);t.after(()=>{controller.destroy();dom.window.close();});const button=root.querySelector('[data-media-fullscreen]');assert.equal(button.hidden,false);button.click();await tick();assert.equal(opened,1);assert.equal(button.getAttribute('aria-label'),'Vollbild verlassen');button.click();await tick();assert.equal(closed,1);
 for(const selector of ['[data-media-time]','[data-media-volume]','[data-media-seek]'])assert.equal(root.querySelector(selector),null);
});

test('videos keep a safe preview image and export it as a file',()=>{
 const png='data:image/png;base64,iVBORw0KGgo=';
 assert.equal(normalizeMediaPlayer({poster:png}).poster,png);
 assert.equal(normalizeMediaPlayer({poster:'javascript:alert(1)'}).poster,undefined);
 assert.equal(normalizeMediaPlayer({poster:'data:image/svg+xml;base64,PHN2Zz4='}).poster,undefined);
 const p=newProject('blank');p.pages[0].sections[0].elements=[makeElement('html-video',{mediaSrc:'https://example.com/v.mp4',poster:png}),makeElement('html-audio',{mediaSrc:'https://example.com/a.mp3',poster:png})];
 const files=websiteFiles(normalizeProject(JSON.parse(JSON.stringify(p))),'','');
 assert.match(files['index.html'],/<video[^>]+poster="assets\/images\/image-001\.png"/);
 assert.doesNotMatch(files['index.html'],/<audio[^>]+poster=/);
 assert.ok(files['assets/images/image-001.png']);
});

test('custom players use contrasting play icons and allow compact volume adjustment',async t=>{
 const p=player(t,{type:'html-video'}),toggle=p.root.querySelector('[data-volume-toggle]');
 assert.equal(toggle.getAttribute('aria-expanded'),'false');
 toggle.click();
 assert.equal(toggle.getAttribute('aria-expanded'),'true');
 p.input('[data-media-volume]',40);
 assert.equal(p.media.volume,.4);
 p.root.querySelector('[data-media-volume]').dispatchEvent(new p.dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 assert.equal(toggle.getAttribute('aria-expanded'),'false');
 const {mediaPlayerStyle}=await import('../builder/media-player.mjs');
 assert.ok(mediaPlayerStyle({type:'html-video',mediaControlAccent:'#ffffff22'},{surface:'#111111'}).includes('--player-play-ink:#ffffff'));
 assert.ok(mediaPlayerStyle({type:'html-video'},{primary:'#3d2e53'}).includes('--player-play-ink:#ffffff'));
 for(const [color,ink] of [['#3d2e53','#ffffff'],['#ffffaa','#171923']])
  assert.ok(mediaPlayerStyle({type:'html-video',mediaControlAccent:color}).includes('--player-play-ink:'+ink));
});
