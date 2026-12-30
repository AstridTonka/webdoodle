import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,makeSection,normalizeProject,websiteFiles,makeHTML,renderPage} from '../builder/core.mjs';
import {newChromeBlock,newChromeLayout} from '../builder/site-chrome.mjs';
import {prepareProjectTranslation,buildProjectTranslation,validateTranslationRows} from '../builder/project-translation.mjs';
import {createAIClient} from '../builder/ai-client.mjs';
import {createAIAssistant} from '../builder/ai-ui.mjs';

const translated=entries=>entries.map(entry=>({id:entry.id,text:'EN '+entry.text}));
function fixture(){
 const p=newProject('blank');p.settings.siteHeaderEnabled=true;p.settings.siteFooterEnabled=true;p.settings.lang='de';p.settings.brand='Unchanged Brand';p.settings.siteUrl='https://example.org/';
 const container=makeElement('flex-container'),rich=makeElement('text',{parentId:container.id,slot:0,text:'Hallo Welt',richText:{text:[{text:'Hallo ',bold:true},{text:'Welt',href:'kontakt.html'}]}});
 const home=p.pages[0];home.sections=[makeSection('Start',{elements:[container,rich,makeElement('image',{src:'data:image/png;base64,YWJj',alt:'Ein Foto'}),makeElement('text',{text:'Do not translate',translate:'no'}),makeElement('text',{textMode:'html',htmlContent:'<b>Unverändert</b>'})]})];
 const contact={id:crypto.randomUUID(),name:'Kontakt',slug:'kontakt',sections:[makeSection('Kontakt',{elements:[makeElement('form')]})]};p.pages.push(contact);
 p.navigation.mode='custom';p.navigation.items=[{id:'contact',type:'section',pageId:contact.id,sectionId:contact.sections[0].id,label:'Kontakt aufnehmen',href:'',appearance:'link',newTab:false}];
 p.settings.headerBuilder=newChromeLayout('header');const block=newChromeBlock('button','header-contact');block.href='kontakt.html';block.text='Kontakt';p.settings.headerBuilder.rows[0].zones.right.push(block);
 return normalizeProject(p);
}
function apply(p,lang='en',position='header'){
 const draft=prepareProjectTranslation(p,lang),result=buildProjectTranslation(p,draft,translated(draft.entries),{position});
 return normalizeProject({...p,pages:[...p.pages,...result.pages],localizations:result.localizations});
}
test('language copies preserve the source, media, rich marks and layout while remapping IDs, parents, forms and links',()=>{
 const p=fixture(),before=JSON.stringify(p),draft=prepareProjectTranslation(p,'en'),payload=JSON.stringify(draft.entries);
 assert.ok(!payload.includes('data:image'));assert.ok(!payload.includes('https://example'));assert.ok(!payload.includes('Do not translate'));assert.ok(!payload.includes('<b>'));
 const result=buildProjectTranslation(p,draft,translated(draft.entries)),all=normalizeProject({...p,pages:[...p.pages,...result.pages],localizations:result.localizations});
 assert.equal(JSON.stringify(p),before);assert.deepEqual(all.pages.slice(0,2),p.pages);assert.deepEqual(normalizeProject(all),all);
 const [home,contact]=all.pages.slice(2),elements=home.sections[0].elements;
 assert.equal(home.slug,'en-index');assert.equal(home.translationOf,p.pages[0].id);assert.equal(home.seo.lang,'en');assert.equal(home.seo.canonical,'');
 assert.equal(elements[1].parentId,elements[0].id);assert.equal(elements[1].text,'EN Hallo EN Welt');assert.equal(elements[1].richText.text[0].bold,true);assert.equal(elements[1].richText.text[1].href,'en-kontakt.html');
 assert.equal(elements[2].src,p.pages[0].sections[0].elements[2].src);assert.equal(elements[3].text,'Do not translate');assert.equal(elements[4].htmlContent,'<b>Unverändert</b>');assert.match(contact.sections[0].elements[0].formFields[0].label,/^EN /);
 const ids=all.pages.flatMap(page=>[page.id,...page.sections.flatMap(section=>[section.id,...section.elements.map(e=>e.id)])]);assert.equal(ids.length,new Set(ids).size);
});
test('all languages export together with per-page flags, translated global copy, SEO and navigation staying in the chosen language',()=>{
 const p=apply(fixture()),files=websiteFiles(p,'','');
 assert.ok(files['index.html']);assert.ok(files['kontakt.html']);assert.ok(files['en-index.html']);assert.ok(files['en-kontakt.html']);
 for(const [slug,lang]of [['index','de'],['kontakt','de'],['en-index','en'],['en-kontakt','en']]){
  const dom=new JSDOM(files[slug+'.html']),doc=dom.window.document;assert.equal(doc.documentElement.lang,lang);
  const flags=doc.querySelectorAll('header .site-language-switcher a');assert.equal(flags.length,2);assert.ok([...flags].every(a=>a.querySelector('svg')));assert.equal(doc.querySelectorAll('.site-language-switcher [aria-current="page"]').length,1);
  assert.equal(doc.querySelectorAll('link[rel="alternate"]').length,2);assert.equal(doc.querySelector('link[rel="canonical"]').href,'https://example.org/'+(slug==='index'?'':slug+'.html'));
  const nav=doc.querySelector('.nav-link');assert.match(nav.getAttribute('href'),lang==='en'?/en-kontakt\.html|^#section-/:/kontakt\.html|^#section-/);assert.equal(nav.textContent,lang==='en'?'EN Kontakt aufnehmen':'Kontakt aufnehmen');
  assert.equal(doc.querySelector('.site-brand').getAttribute('href'),lang==='en'?'en-index.html':'index.html');
  assert.ok(!files[slug+'.html'].includes('api.openai.com'));dom.window.close();
 }
 const en=new JSDOM(files['en-index.html']).window.document;assert.equal(en.querySelector('.chrome-button').getAttribute('href'),'en-kontakt.html');assert.match(en.querySelector('.site-footer').textContent,/EN /);en.defaultView.close();
 const de=new JSDOM(renderPage(p,p.pages[0])).window.document;assert.ok(!de.querySelector('.site-footer').textContent.includes('EN '));de.defaultView.close();
});
test('automatic menus, multiple translations, footer position and disabled chrome preserve counterpart links',()=>{
 let p=fixture();p.navigation.mode='auto';p.settings.siteHeaderEnabled=false;p.settings.siteFooterEnabled=false;p=apply(apply(p),'fr','footer');
 assert.equal(p.pages.length,6);const page=p.pages[5],dom=new JSDOM(makeHTML(p,page,'','')),doc=dom.window.document;
 assert.equal(doc.querySelectorAll('.site-language-switcher a').length,3);assert.equal(doc.querySelector('.site-language-switcher [lang="en"]').getAttribute('href'),'en-kontakt.html');assert.equal(doc.querySelector('.site-language-switcher [lang="de"]').getAttribute('href'),'kontakt.html');
 p.settings.siteHeaderEnabled=true;const menu=new JSDOM(renderPage(p,page)).window.document;assert.equal(menu.querySelectorAll('.nav-links a').length,2);assert.ok([...menu.querySelectorAll('.nav-links a')].every(a=>a.getAttribute('href').startsWith('fr-')));menu.defaultView.close();dom.window.close();
});
test('automatically generated contact navigation receives a translated label',()=>{
 const original=fixture();original.navigation.mode='auto';original.pages[1].sections[0].anchor='kontakt';const project=apply(original),dom=new JSDOM(renderPage(project,project.pages[2]));
 assert.equal(dom.window.document.querySelector('.nav-contact').textContent,'EN Lass uns sprechen');assert.match(dom.window.document.querySelector('.nav-contact').getAttribute('href'),/en-kontakt\.html#kontakt/);dom.window.close();
});
test('bad or partial results, existing languages and page limits fail before mutating a project',()=>{
 const p=fixture(),draft=prepareProjectTranslation(p,'en'),before=JSON.stringify(p),rows=translated(draft.entries);
 assert.throws(()=>buildProjectTranslation(p,draft,rows.slice(1)),/unvollständig/);assert.throws(()=>validateTranslationRows([rows[0],rows[0]],draft.entries.slice(0,2)),/ungültige/);assert.equal(JSON.stringify(p),before);
 assert.throws(()=>prepareProjectTranslation(p,'de'),/andere Sprache/);assert.throws(()=>prepareProjectTranslation(p,'invalid'),/Zielsprache/);assert.throws(()=>prepareProjectTranslation(apply(p),'en'),/existiert/);
 const huge=fixture();huge.pages=Array.from({length:16},(_,i)=>({...huge.pages[0],id:'page-'+i,slug:'page-'+i}));assert.throws(()=>prepareProjectTranslation(huge,'en'),/30 Seiten/);
 const hostile=apply(p);hostile.localizations[0].texts.push({path:['settings','primary'],text:'red'},{path:['settings','__proto__','polluted'],text:'yes'});hostile.localizations[0].ids.__proto__='evil';const clean=normalizeProject(hostile);assert.equal(clean.localizations[0].texts.length,hostile.localizations[0].texts.length-2);assert.equal({}.polluted,undefined);
});
test('translation preserves placeholders, whitespace between formatted runs and inherited translation exclusions',()=>{
 const p=fixture(),container=p.pages[0].sections[0].elements[0];container.translate='no';const prepared=prepareProjectTranslation(p,'en');assert.ok(!prepared.entries.some(entry=>entry.path.includes('richText')));
 const rows=translated(prepared.entries),placeholder=prepared.entries.find(entry=>entry.text.includes('{brand}'));assert.ok(placeholder);rows.find(row=>row.id===placeholder.id).text='Placeholder removed';assert.throws(()=>validateTranslationRows(rows,prepared.entries),/Textplatzhalter/);
 container.translate='yes';const withRich=prepareProjectTranslation(p,'en'),rich=withRich.entries.find(entry=>entry.path.includes('richText')&&entry.text.endsWith(' '));assert.ok(rich);const translatedRows=translated(withRich.entries);translatedRows.find(row=>row.id===rich.id).text='Hello';assert.equal(validateTranslationRows(translatedRows,withRich.entries).get(rich.id),'Hello ');
});
test('translation API batches only copy, requires complete IDs and stops on cancellation or incomplete output',async()=>{
 const entries=Array.from({length:85},(_,i)=>({id:'t'+i,text:'Hallo',path:['pages',i,'name']})),calls=[],progress=[];
 const client=createAIClient({fetcher:async(url,options)=>{const body=JSON.parse(options.body);calls.push(body);return {ok:true,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({translations:translated(JSON.parse(body.input))})}]}]})};}});client.setKey('sk-test-only-not-a-real-credential');
 const result=await client.translate({entries,sourceLanguage:'de',lang:'en',onProgress:(done,total)=>progress.push([done,total])});assert.equal(result.length,85);assert.equal(calls.length,3);assert.deepEqual(progress,[[0,85],[40,85],[80,85],[85,85]]);assert.equal(calls[0].store,false);assert.equal(calls[0].text.format.strict,true);assert.ok(!JSON.stringify(calls).includes('sk-test'));
 const abort=new AbortController();abort.abort();await assert.rejects(client.translate({entries,sourceLanguage:'de',lang:'en',signal:abort.signal}),{name:'AbortError'});assert.equal(calls.length,3);
 const partial=createAIClient({fetcher:async()=>({ok:true,json:async()=>({status:'incomplete'})})});partial.setKey('sk-test-only-not-a-real-credential');await assert.rejects(partial.translate({entries,sourceLanguage:'de',lang:'en'}),/vollständig/);
});
test('translation mode uses the existing session client without a prompt and inserts only after explicit apply',async t=>{
 const dom=new JSDOM('<main></main>',{url:'http://localhost/'}),original=Object.getOwnPropertyDescriptor(globalThis,'document');Object.defineProperty(globalThis,'document',{value:dom.window.document,configurable:true});
 const p=fixture(),before=JSON.stringify(p),applied=[],calls=[];let ai;
 t.after(()=>{ai?.dismiss();dom.window.close();if(original)Object.defineProperty(globalThis,'document',original);else delete globalThis.document;});
 const client={hasKey:()=>true,clear(){},translate:async options=>{calls.push(options);return translated(options.entries);}};
 ai=createAIAssistant({openModal:html=>dom.window.document.body.innerHTML=html,getContext:()=>({project:p,pageID:p.pages[0].id}),onApply:result=>applied.push(result),client});ai.open('translate');
 const form=dom.window.document.querySelector('form');assert.equal(form.elements.prompt.required,false);assert.equal(form.elements.prompt.closest('.field').hidden,true);assert.equal(form.querySelector('[data-ai-translation-options]').hidden,false);
 await form.onsubmit({preventDefault(){},stopPropagation(){}});assert.equal(calls.length,1);assert.equal(applied.length,0);assert.equal(JSON.stringify(p),before);assert.equal(form.querySelector('[data-ai-result]').hidden,false);
 form.querySelector('[data-ai-apply]').click();assert.equal(applied.length,1);assert.equal(applied[0].mode,'translate');assert.equal(applied[0].translationSnapshot,before);assert.equal(applied[0].value.pages.length,2);
 form.elements.translationLanguage.value='fr';form.elements.translationLanguage.dispatchEvent(new dom.window.Event('change'));assert.equal(form.querySelector('[data-ai-result]').hidden,true);
});
test('the languages element replaces the separate switcher row and links the same page in every language',()=>{
 const p=apply(fixture()),block=newChromeBlock('languages','header-languages');block.linkDisplay='text';p.settings.headerBuilder.rows[0].zones.right.push(block);
 const files=websiteFiles(normalizeProject(p),'','');
 for(const [slug,current]of [['kontakt','DE'],['en-kontakt','EN']]){
  const dom=new JSDOM(files[slug+'.html']),doc=dom.window.document,links=[...doc.querySelectorAll('header .chrome-language')];
  assert.equal(doc.querySelectorAll('.site-language-switcher').length,0);assert.deepEqual(links.map(a=>a.getAttribute('href')),['kontakt.html','en-kontakt.html']);
  assert.equal(doc.querySelector('.chrome-language[aria-current="page"]').textContent.trim(),current);assert.ok(!links.some(a=>a.querySelector('svg')));dom.window.close();
 }
 block.links=[{text:'Deutsch',href:'https://example.org/de',icon:'flag:de',visible:true}];const own=new JSDOM(renderPage(normalizeProject(p),p.pages[2]));
 assert.equal(own.window.document.querySelectorAll('.chrome-language').length,0);assert.equal(own.window.document.querySelectorAll('.site-language-switcher').length,1);own.window.close();
 const single=fixture();single.settings.headerBuilder.rows[0].zones.right.push({...block,links:[]});assert.ok(!renderPage(normalizeProject(single),single.pages[0]).includes('data-language-links'));
});
test('every visible text of windows and opening hours can be translated',()=>{
 const p=fixture(),elements=p.pages[0].sections[0].elements;
 elements.push({...makeElement('content-slider',{}),contentMode:'modal',modalLabel:'Fenster öffnen'},{...makeElement('hours',{}),hoursTitle:'Wann wir da sind',hoursSpecial:[{from:'2027-01-02',to:'2027-01-02',label:'Betriebsferien',closed:true}]});
 const texts=prepareProjectTranslation(normalizeProject(p),'en').entries.map(entry=>entry.text);
 for(const text of ['Fenster öffnen','Wann wir da sind','Betriebsferien'])assert.ok(texts.includes(text),text);
});
