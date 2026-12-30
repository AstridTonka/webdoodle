import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {bindContextHelp,contextHelpTerms} from '../builder/context-help.mjs';

function mount(t,html){const dom=new JSDOM(`<div id="app">${html}</div><div id="modal-root"></div>`,{pretendToBeVisual:true}),doc=dom.window.document,help=bindContextHelp(doc);t.after(()=>{help.destroy();dom.window.close();});return {dom,doc,help,info:id=>doc.querySelector(`[data-context-help="${id}"]`)};}
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('technical labels gain contextual explanations without changing label associations or controls',t=>{
 const s=mount(t,'<label class="field"><span>HTML-Element</span><select name="semanticTag"><option>section</option></select></label><label class="config-check"><input type="checkbox" name="imageLightbox"> In Lightbox öffnen</label><label class="field"><span>Name</span><input name="brand" value="small-caps"></label>');
 assert.ok(s.info('semantic'));assert.ok(s.info('lightbox'));assert.equal(s.doc.querySelector('[name="brand"]').parentElement.querySelector('[data-context-help]'),null);
 const label=s.doc.querySelector('label.field'),select=s.doc.querySelector('select'),check=s.doc.querySelector('input[type=checkbox]');assert.equal(label.control,select);assert.equal(check.parentElement.control,check);
 s.info('lightbox').click();assert.equal(check.checked,false);assert.equal(s.doc.querySelector('[role="dialog"] p').textContent,contextHelpTerms.find(term=>term.id==='lightbox').text);assert.equal(select.value,'section');
});

test('help toggles, closes outside and restores keyboard focus on Escape without bubbling to editor actions',t=>{
 const s=mount(t,'<label class="field"><span>Anker / Sprungmarke</span><input name="anchor" value="kontakt"></label><button id="other">Weiter</button>'),button=s.info('anchor');let bubbled=0;s.doc.addEventListener('click',()=>{bubbled++;});
 button.focus();button.dispatchEvent(new s.dom.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert.equal(button.getAttribute('aria-expanded'),'true');assert.equal(s.doc.activeElement,s.doc.querySelector('[role="dialog"]'));
 s.doc.activeElement.dispatchEvent(new s.dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(s.doc.querySelector('[role="dialog"]'),null);assert.equal(s.doc.activeElement,button);assert.equal(button.getAttribute('aria-expanded'),'false');
 button.click();assert.equal(bubbled,0);button.click();assert.equal(s.doc.querySelector('[role="dialog"]'),null);button.click();s.doc.querySelector('#other').click();assert.equal(s.doc.querySelector('[role="dialog"]'),null);assert.equal(bubbled,1);
 button.dispatchEvent(new s.dom.window.KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true}));s.doc.querySelector('.context-help-close').click();assert.equal(s.doc.activeElement,button);
});

test('dynamic editor panels gain help once and removed triggers dismiss their popover',async t=>{
 const s=mount(t,'<div class="inspector-header"><h2>Grid</h2></div>');s.info('grid').click();assert.ok(s.doc.querySelector('[role="dialog"]'));
 s.doc.querySelector('#app').innerHTML='<label class="field"><span>Bild einpassen (object-fit)</span><select name="objectFit"><option>cover</option></select></label>';await tick();assert.equal(s.doc.querySelector('[role="dialog"]'),null);assert.ok(s.info('fit'));const count=s.doc.querySelectorAll('[data-context-help]').length;s.help.refresh();await tick();assert.equal(s.doc.querySelectorAll('[data-context-help]').length,count);
 s.help.destroy();assert.equal(s.doc.querySelector('[data-context-help]'),null);
});

test('help on accordion labels does not toggle the accordion and stays out of preview documents',t=>{
 const s=mount(t,'<details class="palette-group"><summary><span>Layout &amp; Bereiche</span></summary></details><div class="theme-preview"><label class="field"><span>HTML-Element</span><select></select></label></div><iframe></iframe>');
 const details=s.doc.querySelector('details');s.info('layout').click();assert.equal(details.open,false);assert.equal(s.doc.querySelector('.theme-preview [data-context-help]'),null);
 const frame=s.doc.querySelector('iframe');frame.contentDocument.body.innerHTML='<label><span>HTML-Element</span></label>';s.help.refresh();assert.equal(frame.contentDocument.querySelector('[data-context-help]'),null);
});

test('terminology definitions use short sentences, including context-specific font and form terms',()=>{
 assert.equal(new Set(contextHelpTerms.map(term=>term.id)).size,contextHelpTerms.length);
 for(const term of contextHelpTerms){assert.ok(term.title);assert.ok(term.text.endsWith('.'));assert.ok(term.text.length<260);assert.ok(!/[!?]|\.\s+[A-ZÄÖÜ]/.test(term.text),term.id);}
});
