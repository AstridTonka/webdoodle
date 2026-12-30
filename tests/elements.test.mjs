import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {catalog,newProject,makeElement,makeSection,normalizeProject,renderContent,renderPage,websiteFiles,rootStyle,reflowSection} from '../builder/core.mjs';
import {htmlDefinitions} from '../builder/html-elements.mjs';
import {paletteMarkup,additionalTextTypes} from '../builder/palette.mjs';
const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
const runtime=await readFile(new URL('../builder/runtime.js',import.meta.url),'utf8');

test('every body-element preset renders its actual HTML tag with escaped content',()=>{
 const project=newProject();assert.ok(htmlDefinitions.length>100);
 for(const definition of htmlDefinitions){
  const element=makeElement(definition.type,{src:'data:image/png;base64,eA==',mediaSrc:'https://example.de/media.mp4'}),html=renderContent(element,project.settings),dom=new JSDOM(html);
  assert.ok(dom.window.document.querySelector(definition.tag),`Missing <${definition.tag}> in ${definition.type}`);assert.ok(!html.includes('data-inline-field'));assert.ok(!html.includes('contenteditable'));dom.window.close();
 }
 const html=renderContent(makeElement('html-blockquote',{text:'<img src=x onerror=bad()>'}),project.settings);assert.ok(html.includes('&lt;img'));assert.ok(!html.includes('<img'));
});
test('palette groups HTML tags into compact native accordions and searches names/tags',()=>{
 const layout=new JSDOM(paletteMarkup(catalog)).window.document;assert.deepEqual([...layout.querySelectorAll('[data-palette-group="layout"] > .palette-items > [data-type]')].map(node=>node.dataset.type).slice(0,3),['flex-container','grid-container','stack-container']);layout.defaultView.close();
 const dom=new JSDOM(paletteMarkup(catalog)),doc=dom.window.document;assert.equal(doc.querySelectorAll('details[data-palette-group]').length,5);assert.deepEqual([...doc.querySelectorAll('[data-palette-group="text"] > .palette-items > [data-type]')].map(node=>node.dataset.type),['heading','text','html-hr','list','button','accordion','tabs','modal','download','table']);assert.equal(doc.querySelector('[data-type="html-h1"]'),null);assert.ok(doc.querySelector('[data-palette-group="text"] [data-type="button"]'));assert.ok(!doc.querySelector('.catalog-item'));assert.equal(new JSDOM(paletteMarkup(catalog,'h6')).window.document.querySelector('[data-type]').dataset.type,'heading');
 assert.equal(doc.querySelector('[data-palette-group]').dataset.paletteGroup,'layout');
 const more=doc.querySelector('[data-palette-more="text"]');assert.equal(more.open,false);assert.match(more.querySelector('summary').textContent,/Weitere Textelemente/);assert.deepEqual([...more.querySelectorAll('[data-type]')].map(node=>node.dataset.type),additionalTextTypes);for(const type of additionalTextTypes){assert.equal(doc.querySelectorAll(`[data-type="${type}"]`).length,1);assert.equal(more.querySelector(`[data-type="${type}"]`).draggable,true);}
 for(const type of ['q','cite','summary','code','wbr','br','span','bdi','bdo','hidden','translate','figure','figcaption','picture'])assert.equal(doc.querySelector(`[data-type="html-${type}"]`),null);
 const captions=new JSDOM(paletteMarkup(catalog,'figcaption'));assert.equal(captions.window.document.querySelector('[data-type]').dataset.type,'image');captions.window.close();
 const codeSearch=new JSDOM(paletteMarkup(catalog,'code')).window.document;assert.ok(codeSearch.querySelector('[data-palette-group="text"]').open);assert.ok(codeSearch.querySelector('[data-palette-more="text"]').open);assert.ok(codeSearch.querySelector('[data-type="html-pre"]'));assert.equal(new JSDOM(paletteMarkup(catalog,'details')).window.document.querySelector('[data-type="html-details"]'),null,'the accordion replaces the single details element');
 const search=new JSDOM(paletteMarkup(catalog,'form')).window.document;assert.ok(search.querySelector('[data-type="form"]'));assert.ok(search.querySelector('details[open]'));assert.equal(search.querySelector('[data-type="hero"]'),null);dom.window.close();
});

test('combined text elements and styled indicators survive project import and HTML/CSS export',()=>{
 const p=newProject();p.pages[0].sections=[makeSection('Texte',{elements:[
  makeElement('html-blockquote',{text:'Ein <Zitat>',quoteSource:'Autor & Quelle'}),
  makeElement('html-details',{title:'Mehr erfahren',text:'Der Inhalt'}),
  makeElement('html-pre',{text:'<main>\n  Hallo\n</main>'}),
  makeElement('html-pre',{codeDisplay:'inline',text:'const x = 1;'}),
  makeElement('html-hr',{lineColor:'#123456',lineThickness:5,lineStyle:'dashed',lineWidth:65,align:'right'}),
  makeElement('html-progress',{value:42,barColor:'#abcdef',trackColor:'#123456',barHeight:24})
 ]})];
 const imported=normalizeProject(JSON.parse(JSON.stringify(p)));assert.deepEqual(imported,p);
 const legacy=JSON.parse(JSON.stringify(p));delete legacy.pages[0].sections[0].elements[0].quoteSource;
 assert.equal(new JSDOM(renderContent(normalizeProject(legacy).pages[0].sections[0].elements[0],p.settings)).window.document.querySelector('cite'),null);
 const files=websiteFiles(imported,css,runtime),dom=new JSDOM(files['index.html']),doc=dom.window.document,style=doc.createElement('style');style.textContent=files['css/site.css'];doc.head.append(style);
 assert.equal(doc.querySelector('blockquote p').textContent,'Ein <Zitat>');assert.equal(doc.querySelector('blockquote cite').textContent,'Autor & Quelle');
 assert.equal(doc.querySelector('details summary').textContent,'Mehr erfahren');assert.equal(doc.querySelector('details p').textContent,'Der Inhalt');
 assert.equal(doc.querySelector('pre code').textContent,'<main>\n  Hallo\n</main>');assert.equal(doc.querySelector('.site-element > code').textContent,'const x = 1;');
 const line=dom.window.getComputedStyle(doc.querySelector('hr'));assert.equal(line.borderTopWidth,'5px');assert.equal(line.borderTopStyle,'dashed');assert.equal(line.borderTopColor,'rgb(18, 52, 86)');assert.equal(line.width,'65%');
 const progressStyle=dom.window.getComputedStyle(doc.querySelector('.content-progress'));assert.equal(doc.querySelector('progress').value,42);assert.equal(progressStyle.getPropertyValue('--progress-fill'),'#abcdef');assert.equal(progressStyle.getPropertyValue('--progress-track'),'#123456');assert.equal(progressStyle.getPropertyValue('--progress-height'),'24px');
 assert.ok(files['css/site.css'].includes('::-webkit-progress-value'));assert.ok(files['css/site.css'].includes('::-moz-progress-bar'));dom.window.close();
 const invalid=JSON.parse(JSON.stringify(p));Object.assign(invalid.pages[0].sections[0].elements[4],{lineColor:'red;position:fixed',lineThickness:999,lineStyle:'solid;display:none',lineWidth:-10});
 const safe=normalizeProject(invalid).pages[0].sections[0].elements[4];assert.equal(safe.lineColor,'');assert.equal(safe.lineThickness,160);assert.equal(safe.lineStyle,'solid');assert.equal(safe.lineWidth,1);
});

test('quotes and details have no preset frame or background and still accept custom frames',()=>{
 const p=newProject();p.pages[0].sections=[makeSection('Texte',{elements:[makeElement('html-blockquote'),makeElement('html-details'),makeElement('html-details',{frameEnabled:true,frameWidth:3,frameColor:'#123456'})]})];
 const files=websiteFiles(p,css,runtime),dom=new JSDOM(files['index.html']),doc=dom.window.document,style=doc.createElement('style');style.textContent=files['css/site.css'];doc.head.append(style);
 for(const node of doc.querySelectorAll('blockquote,.content-details')){const computed=dom.window.getComputedStyle(node);assert.equal(computed.borderTopWidth,'0px');assert.equal(computed.borderLeftWidth,'0px');assert.equal(computed.backgroundColor,'rgba(0, 0, 0, 0)');}
 const custom=dom.window.getComputedStyle(doc.querySelectorAll('.element-html-details')[1]);assert.equal(custom.borderTopWidth,'3px');assert.equal(custom.borderTopColor,'rgb(18, 52, 86)');dom.window.close();
});

test('progress exports optional numbers, hidden labels and CSS fill animation including boundary values',()=>{
 const p=newProject();p.pages[0].sections=[makeSection('Skills',{elements:[
  makeElement('html-progress',{label:'Webdesign',value:85,progressDisplay:'percentage',progressShowLabel:false,progressAnimated:true}),
  makeElement('html-progress',{label:'Start',value:0}),makeElement('html-progress',{label:'Fertig',value:100,progressDisplay:'percentage'})
 ]})];
 const normalized=normalizeProject(p);assert.deepEqual(normalized,p);const files=websiteFiles(normalized,css,runtime),dom=new JSDOM(files['index.html']),blocks=dom.window.document.querySelectorAll('.content-progress');
 assert.equal(blocks[0].querySelector('label'),null);assert.equal(blocks[0].querySelector('progress').getAttribute('aria-label'),'Webdesign');assert.equal(blocks[0].querySelector('.content-progress-value').textContent,'85%');assert.equal(blocks[0].classList.contains('is-animated'),true);
 assert.equal(blocks[1].querySelector('progress').value,0);assert.equal(blocks[1].querySelector('.content-progress-value'),null);assert.equal(blocks[1].querySelector('label').textContent,'Start');assert.equal(blocks[1].classList.contains('is-animated'),false);
 assert.equal(blocks[2].querySelector('progress').value,100);assert.equal(blocks[2].querySelector('.content-progress-value').textContent,'100%');assert.match(files['css/site.css'],/@keyframes content-progress-fill/);assert.match(files['css/site.css'],/prefers-reduced-motion:\s*reduce/);dom.window.close();
 const invalid=structuredClone(p);Object.assign(invalid.pages[0].sections[0].elements[0],{progressDisplay:'bad',progressShowLabel:'false',progressAnimated:'true'});const safe=normalizeProject(invalid).pages[0].sections[0].elements[0];assert.equal(safe.progressDisplay,'plain');assert.equal(safe.progressShowLabel,true);assert.equal(safe.progressAnimated,false);
});

test('hidden and translate text presets retain HTML attributes while hidden text stays editable',()=>{
 const p=newProject(),hidden=makeElement('html-hidden',{text:'Verborgener Text'}),translated=makeElement('html-translate',{text:'Markenname',translate:'no'});p.pages[0].sections=[makeSection('Texte',{elements:[hidden,translated]})];
 assert.equal(hidden.hidden,true);assert.equal(makeElement('html-translate').translate,'yes');assert.deepEqual(normalizeProject(p),p);
 const publicDoc=new JSDOM(renderPage(p,p.pages[0])),editorDoc=new JSDOM(renderPage(p,p.pages[0],true));
 assert.ok(publicDoc.window.document.querySelector('.element-html-hidden[hidden]'));assert.ok(publicDoc.window.document.querySelector('.element-html-translate[translate="no"]'));assert.ok(editorDoc.window.document.querySelector('.element-html-hidden.is-hidden-in-editor:not([hidden])'));
 const style=publicDoc.window.document.createElement('style');style.textContent=css;publicDoc.window.document.head.append(style);assert.equal(publicDoc.window.getComputedStyle(publicDoc.window.document.querySelector('.element-html-hidden')).display,'none');
 const files=websiteFiles(p,css,runtime);assert.ok(new JSDOM(files['index.html']).window.document.querySelector('.element-html-hidden[hidden]'));translated.translate='no" onclick="bad()';assert.equal(normalizeProject(p).pages[0].sections[0].elements[1].translate,'yes');assert.ok(!renderPage(p,p.pages[0]).includes('onclick='));publicDoc.window.close();editorDoc.window.close();
});
test('form sections combine individual controls into one native form without nested forms',()=>{
 const p=newProject();p.pages[0].sections=[makeSection('Kontakt',{kind:'form',layout:'flow',endpoint:'https://example.de/send',elements:[makeElement('input-email',{required:true,fieldName:'mail'}),makeElement('html-select',{fieldName:'thema',options:'Design\nWebsite'}),makeElement('input-submit',{label:'Los geht’s'}),makeElement('form')]})];
 const normalized=normalizeProject(p),files=websiteFiles(normalized,css,runtime),doc=new JSDOM(files['index.html']).window.document;
 assert.equal(doc.querySelectorAll('form').length,1);const form=doc.querySelector('form');assert.equal(form.getAttribute('action'),'https://example.de/send');assert.equal(form.method,'post');assert.ok(form.querySelector('[name="mail"][required]'));assert.equal(form.querySelector('select').options.length,2);assert.ok(files['js/site.js']);
 assert.ok(files['FORMULARVERSAND.txt'].includes('https://example.de/send'));
 assert.doesNotMatch(files['FORMULARVERSAND.txt'],/noch nicht vollständig eingerichtet|senden\.php/);
});
test('automatic layout preserves order, wraps variable widths and supports section-wide card widths',()=>{
 const section=makeSection('Cards',{layout:'flow',elements:[makeElement('heading'),...Array.from({length:4},()=>makeElement('card',{span:5,rows:6}))]});reflowSection(section);
 assert.deepEqual(section.elements.map(e=>[e.col,e.row,e.span]),[[1,1,12],[1,4,5],[6,4,5],[1,10,5],[6,10,5]]);
 section.elements.filter(e=>e.type==='card').forEach(e=>e.span=3);reflowSection(section);assert.deepEqual(section.elements.slice(1).map(e=>[e.col,e.row]),[[1,4],[4,4],[7,4],[10,4]]);
});
test('exported individual styles outrank SASS defaults and retain custom font sizes',()=>{
 const p=newProject();p.pages[0].sections=[makeSection('Details',{elements:[makeElement('heading',{fontSize:23,color:'#123456',align:'right'}),makeElement('card',{background:'#abcdef',padding:31,radius:7,col:7})]})];
 const files=websiteFiles(p,css,runtime),dom=new JSDOM(files['index.html']),doc=dom.window.document,style=doc.createElement('style');style.textContent=files['css/site.css'];doc.head.append(style);
 assert.equal(dom.window.getComputedStyle(doc.querySelector('.element-heading h2')).fontSize,'23px');const card=dom.window.getComputedStyle(doc.querySelector('.element-card'));assert.equal(card.backgroundColor,'rgb(171, 205, 239)');assert.equal(card.padding,'31px');assert.ok(doc.querySelector('.element-heading').classList.contains('has-custom-color'));assert.ok(doc.querySelector('.element-heading').classList.contains('align-right'));dom.window.close();
});
test('website and editor previews compile the same shared button SASS and hover remains enabled',async()=>{
 const source=await readFile(new URL('../builder/app.mjs',import.meta.url),'utf8'),editorCSS=await readFile(new URL('../builder/editor-theme.css',import.meta.url),'utf8');
 assert.ok(!source.includes('.site-header a{pointer-events:none}'));assert.ok(!source.includes('.editable-element a,.editable-element form'));
 assert.ok(css.includes('.site-root .site-button:hover'));assert.ok(editorCSS.includes('.theme-preview-button:hover'));for(const token of ['--button-hover-fill','--button-hover-color','--button-hover-border']){assert.ok(css.includes(token));assert.ok(editorCSS.includes(token));}
 assert.ok(!/(?:^|[{}])\s*\.btn\s*\{/.test(editorCSS),'Shared preview styles must not define global editor toolbar buttons');
 const tokens=rootStyle({...newProject().settings,buttonHover:'none'});assert.ok(tokens.includes('--button-lift:0px'));assert.ok(tokens.includes('--button-hover-fill:color-mix'));
 for(const selector of ['.site-button','.input','.form-group','.form-check','.builder-form-check','.table-striped','.content-table','.content-progress','.site-gallery'])assert.ok(css.includes(selector),`Missing builder component ${selector}`);
 for(const selector of ['.badge-brand','.progress-stacked','.ratio-16-9','.table-hover','.bg-brand-light-1'])assert.ok(!css.includes(selector),`Unused legacy component ${selector}`);
});

test('list entries keep their own bold, italic and links, also when entries are added or removed',async()=>{
 const {runLines,setRunLines,sliceRuns}=await import('../builder/rich-text.mjs'),{renderContentBlock}=await import('../builder/content-blocks.mjs'),{normalizeProject,newProject,makeSection}=await import('../builder/core.mjs');
 const list=makeElement('list',{text:'Ziehen statt Programmieren\nwebdoodle bleibt frei'});
 const lines=runLines(list);
 assert.deepEqual(lines.map(line=>line.map(run=>run.text).join('')),['Ziehen statt Programmieren','webdoodle bleibt frei']);
 lines[1]=[{text:'webdoodle',bold:true},{text:' bleibt '},{text:'frei',italic:true}];
 setRunLines(list,'text',lines);
 assert.equal(list.text,'Ziehen statt Programmieren\nwebdoodle bleibt frei');
 const p=newProject();p.pages[0].sections=[makeSection('Liste',{elements:[list]})];
 const saved=normalizeProject(p).pages[0].sections[0].elements[0];
 assert.deepEqual(saved.richText.text.map(run=>run.text).join(''),saved.text,'the formatting survives saving');
 const html=renderContentBlock(saved);
 assert.match(html,/<li><span ?><strong>webdoodle<\/strong> bleibt <em>frei<\/em><\/span><\/li>/);
 assert.match(html,/<li><span ?>Ziehen statt Programmieren<\/span><\/li>/);
 const more=runLines(saved);more.splice(0,0,[{text:'Neu',underline:true}]);setRunLines(saved,'text',more);
 assert.match(renderContentBlock(saved),/<li><span ?><u>Neu<\/u><\/span><\/li><li><span ?>Ziehen statt Programmieren<\/span><\/li><li><span ?><strong>webdoodle<\/strong>/,'adding an entry keeps the formatting of the others');
 const fewer=runLines(saved);fewer.splice(1,1);setRunLines(saved,'text',fewer);
 assert.equal(saved.text,'Neu\nwebdoodle bleibt frei');assert.equal(saved.richText.text.find(run=>run.bold).text,'webdoodle');
 assert.deepEqual(sliceRuns([{text:'web',bold:true},{text:'doodle'}],2,5),[{text:'b',bold:true},{text:'do'}],'an entry can be split at the caret');
 setRunLines(saved,'text',[[{text:'Ohne'}],[{text:'Format'}]]);assert.equal(saved.richText.text,undefined,'plain lists store no formatting');
});
