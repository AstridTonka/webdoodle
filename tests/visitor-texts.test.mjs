import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,makeSection,normalizeProject,websiteFiles,makeHTML} from '../builder/core.mjs';
import {prepareProjectTranslation,buildProjectTranslation} from '../builder/project-translation.mjs';
import {formAreaRuntime} from '../builder/form-area-runtime.mjs';
import {mediaPlayerRuntime} from '../builder/media-player-runtime.mjs';
import {modelRuntime} from '../builder/model-runtime.mjs';
import {navigationRuntime} from '../builder/navigation-runtime.mjs';
import {sliderRuntime} from '../builder/slider-runtime.mjs';
import {imageLightboxRuntime} from '../builder/image-lightbox.mjs';
import {localizeMarkup,localizeRuntime,visitorTexts} from '../builder/visitor-texts.mjs';

const runtime=readFileSync(new URL('../builder/runtime.js',import.meta.url),'utf8');
const scripts=[runtime,formAreaRuntime(),mediaPlayerRuntime(),modelRuntime(),navigationRuntime(),sliderRuntime(true),imageLightboxRuntime()].join('\n');
const literals=code=>[...code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)].map(m=>m[1]??m[2]??m[3]);
const image='data:image/png;base64,YWJj';
function bilingual(){
 const p=newProject('blank');p.settings.siteHeaderEnabled=true;p.settings.lang='de';p.settings.formDeliveryMode='php';p.settings.formRecipient='a@example.org';p.settings.formPrivacyURL='datenschutz.html';
 p.pages[0].sections=[makeSection('Start',{elements:[makeElement('slider',{name:'Meine Bilder',slides:[image,image],slideCaptions:[{alt:'Ein Hund'},{}],galleryLightbox:true}),makeElement('form')]})];
 const source=normalizeProject(p),draft=prepareProjectTranslation(source,'en'),result=buildProjectTranslation(source,draft,draft.entries.map(e=>({id:e.id,text:'EN '+e.text})));
 return normalizeProject({...source,pages:[...source.pages,...result.pages],localizations:result.localizations});
}
test('every fixed German message of the website scripts has an English version',()=>{
 const localized=localizeRuntime(scripts,'en');
 assert.equal(new Set(visitorTexts.map(([de])=>de)).size,visitorTexts.length);
 // Only the prepared email to the website owner and the editor preview marker stay German.
 const german=literals(localized).filter(x=>x.length<400&&/[äöüÄÖÜß„]|\b(Bitte|bitte|nicht|wird|Datei|Dateien|starten|pausieren)\b/.test(x)).filter(x=>!/^Name: |^Bitte melde mich|^Bei jedem Seitenaufruf|^\{/.test(x)&&!x.includes('":"'));
 const answers=new Set(literals(localized.match(/\(\{.*?\}\[result\.message\]/s)?.[0]||''));
 assert.deepEqual(german.filter(x=>!answers.has(x)),[]);
 new Function(localized);
 assert.equal(localizeRuntime(scripts,'de'),scripts);assert.equal(localizeRuntime(scripts,'de-AT'),scripts);assert.equal(localizeRuntime(scripts,''),scripts);
});
test('bundled scripts with escaped umlauts are recognized as well',()=>{
 const bundled=transformSync(scripts,{minifyWhitespace:true}).code;assert.match(bundled,/Men\\xFC|\\u/i);
 const localized=localizeRuntime(bundled,'fr');assert.ok(localized.includes('Close menu'));assert.ok(localized.includes('Sending your message'));assert.ok(!/Men\\xFC (?:schl|\\xF6)/i.test(localized));new Function(localized);
});
test('labels are translated on foreign-language pages only and own texts stay untouched',()=>{
 const html='<button aria-label="Menü öffnen" title="Bild vergrößern"></button><a aria-label="Ein Hund vergrößern"></a><b aria-label="Bild 3 anzeigen">Menü öffnen</b><i aria-label="Mein Text"></i><u aria-label="Slide · 2 von 5"></u>';
 assert.equal(localizeMarkup(html,'de'),html);
 assert.equal(localizeMarkup(html,'en'),'<button aria-label="Open menu" title="Enlarge image"></button><a aria-label="Enlarge: Ein Hund"></a><b aria-label="Show image 3">Menü öffnen</b><i aria-label="Mein Text"></i><u aria-label="Slide · 2 of 5"></u>');
});
test('a bilingual export gives each language its own messages and leaves German pages unchanged',()=>{
 const p=bilingual(),files=websiteFiles(p,'',runtime);
 assert.match(files['index.html'],/src="js\/site\.js"/);assert.match(files['en-index.html'],/src="js\/site-en\.js"/);
 assert.ok(files['js/site.js'].includes('Deine Nachricht wird gesendet …'));assert.ok(!files['js/site.js'].includes('Sending your message'));
 assert.ok(files['js/site-en.js'].includes('Sending your message …'));assert.ok(files['LIESMICH.txt'].includes('js/site-en.js'));
 const de=new JSDOM(files['index.html']).window.document,en=new JSDOM(files['en-index.html']).window.document;
 assert.ok(de.querySelector('[aria-label="Ein Hund vergrößern"]'));assert.ok(en.querySelector('[aria-label="Enlarge: EN Ein Hund"]'));assert.ok(en.querySelector('[aria-label="EN Meine Bilder"]'));
 assert.equal(de.querySelector('.builder-form-check a').textContent.trim(),'Datenschutzhinweise');assert.equal(en.querySelector('.builder-form-check a').textContent.trim(),'Privacy policy');
 assert.ok(!en.body.innerHTML.match(/vergrößern|Vorheriges|Bitte leer/));
 const plain=websiteFiles(normalizeProject({...p,pages:p.pages.slice(0,1),localizations:[]}),'',runtime);assert.ok(!plain['js/site-en.js']);assert.ok(!plain['LIESMICH.txt'].includes('site-en.js'));
 assert.ok(makeHTML(p,p.pages[1],'',runtime).includes('Sending your message …'));assert.ok(makeHTML(p,p.pages[0],'',runtime).includes('Deine Nachricht wird gesendet …'));
});
test('fixed answers of the PHP script appear in English on English pages',async()=>{
 const p=bilingual(),dom=new JSDOM(makeHTML(p,p.pages[1],'',''),{url:'https://example.org/en-index.html',runScripts:'outside-only'}),win=dom.window,form=win.document.querySelector('form');
 win.fetch=async()=>({ok:false,status:429,json:async()=>({ok:false,message:'Es wurden gerade sehr viele Nachrichten gesendet. Bitte versuche es in ein paar Minuten erneut.'})});
 win.eval(localizeRuntime(formAreaRuntime(),'en'));form.reportValidity=()=>true;form.dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,30));
 assert.equal(form.querySelector('.form-status').textContent,'A lot of messages were just sent. Please try again in a few minutes.');dom.window.close();
});
test('positions read out by sliders and players are translated in the website scripts', () => {
  for (const file of ['slider-runtime.mjs', 'media-player-runtime.mjs', 'runtime.js']) {
    const source = readFileSync(new URL('../builder/' + file, import.meta.url), 'utf8');
    assert.doesNotMatch(localizeRuntime(source, 'en'), /\} von \$\{|Bitte melde mich/, file);
    assert.equal(localizeRuntime(source, 'de'), source);
  }
});
