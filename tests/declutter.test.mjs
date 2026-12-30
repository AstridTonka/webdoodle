import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {makeElement,makeSection,newProject,renderPage,catalog} from '../builder/core.mjs';
import {elementStyleControls} from '../builder/element-style-ui.mjs';
import {quickControls} from '../builder/inspector-quick.mjs';
import {mediaPlaybackControls} from '../builder/media-options-ui.mjs';
import {formAreaControls} from '../builder/form-area-ui.mjs';
import {paletteMarkup} from '../builder/palette.mjs';

const field=(label,key,value)=>`<label class="field"><span>${label}</span><input data-field="${key}" value="${value??''}"></label>`;
const select=(label,key,value,options)=>`<label class="field"><span>${label}</span><select data-field="${key}">${options.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label>`;
const style=e=>elementStyleControls(e,{field,select,colorField:field,corners:()=>'<div></div>',colors:newProject().settings});

test('settings without a design purpose are gone: no shadow on spacers and dividers, no quick bar on spacers',()=>{
 assert.doesNotMatch(style(makeElement('spacer')),/aria-label="Schatten"/);assert.equal(quickControls(makeElement('spacer'),{settings:newProject().settings}),'');
 assert.doesNotMatch(style(makeElement('html-hr')),/aria-label="Schatten"/);assert.match(style(makeElement('html-hr')),/aria-label="Linie"/);
 assert.match(style(makeElement('image')),/aria-label="Schatten"/,'visible elements keep their shadow');
});

test('a modal has no height grip and the toolbox no longer offers the single details element',()=>{
 const modal=makeElement('modal'),tabs=makeElement('tabs',{row:4}),p=newProject();p.pages[0].sections=[makeSection('M',{elements:[modal,tabs]})];
 const doc=new JSDOM(renderPage(p,p.pages[0],true)).window.document;assert.equal(doc.querySelector(`[data-resize-height="${modal.id}"]`),null);assert.ok(doc.querySelector(`[data-resize-height="${tabs.id}"]`));
 const palette=new JSDOM(paletteMarkup(catalog)).window.document;assert.equal(palette.querySelector('[data-type="html-details"]'),null);assert.ok(palette.querySelector('[data-type="html-pre"]'),'the code block stays');
 const q=newProject();q.pages[0].sections=[makeSection('Alt',{elements:[makeElement('html-details',{title:'Mehr',text:'Inhalt'}),makeElement('html-pre',{row:6,text:'code'})]})];const old=renderPage(q,q.pages[0]);assert.match(old,/<details/);assert.match(old,/<pre/,'existing projects keep these elements');
});

test('technical details are folded: player options and form field names',()=>{
 const doc=new JSDOM(mediaPlaybackControls(makeElement('html-video'),{select})).window.document,fold=doc.querySelector('details[data-group="Player-Details"]');
 assert.ok(fold&&!fold.open);assert.ok(fold.querySelector('[data-field="element.mediaShowSeek"]'));assert.equal(fold.querySelector('[data-field="element.mediaAutoplay"]'),null,'everyday options stay visible');
 const form=new JSDOM(formAreaControls(makeElement('form'),{field})).window.document,tech=form.querySelector('.form-field-tech');
 assert.ok(tech.querySelector('[data-form-property="name"]'));assert.ok(tech.querySelector('[data-form-property="id"]'));assert.equal(tech.querySelector('[data-form-property="label"]'),null);
});

test('code blocks color HTML, CSS and JavaScript in a dark or light scheme without changing the code',async()=>{
 const {highlightCode,detectLanguage}=await import('../builder/code-highlight.mjs');
 assert.equal(detectLanguage('<main>x</main>'),'html');assert.equal(detectLanguage('.btn { color: red; }'),'css');assert.equal(detectLanguage('const a = 1;'),'js');
 const js=highlightCode('const a = "<b>"; // note','js');assert.match(js,/<span class="tok-keyword">const<\/span>/);assert.match(js,/<span class="tok-string">&quot;&lt;b&gt;&quot;<\/span>/,'code is escaped');assert.match(js,/tok-comment/);
 assert.equal(new JSDOM(`<p>${highlightCode('<a href="x">y</a>\n.c{color:#fff}','auto')}</p>`).window.document.body.textContent,'<a href="x">y</a>\n.c{color:#fff}','the text stays exactly the same');
 assert.equal(highlightCode('<b>','plain'),'&lt;b&gt;');
 const pre=makeElement('html-pre',{text:'.btn { color: #fff; }',codeTheme:'light'}),p=newProject();p.pages[0].sections=[makeSection('C',{elements:[pre]})];const html=renderPage(p,p.pages[0]);
 assert.match(html,/<pre class="code-block code-theme-light"/);assert.match(html,/tok-prop/);
});
