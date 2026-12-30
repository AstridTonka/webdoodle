import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {bindCanvasEditing,canvasText,canvasEditorCSS} from '../builder/canvas-editing.mjs';
import {newProject,makeElement,makeSection,renderPage,clone,reflowSection,normalizeProject,websiteFiles} from '../builder/core.mjs';
import {formatRuns,normalizeRichText,renderRichText,runsFromDOM} from '../builder/rich-text.mjs';

function canvas(t,elements,{flow=false,actions=false}={}){
 let project=newProject(),saved,selected;const history=[],media=[],actionLog=[];project.pages[0].sections=[makeSection('Bereich',{layout:flow?'flow':'manual',elements})];reflowSection(project.pages[0].sections[0]);saved=clone(project);
 const dom=new JSDOM(`<!doctype html><body>${renderPage(project,project.pages[0],true)}</body>`),doc=dom.window.document;t.after(()=>dom.window.close());
 const api={getProject:()=>project,getPage:()=>project.pages[0],select:id=>{selected=id;},commit:before=>{if(JSON.stringify(before)!==JSON.stringify(project))history.push(before);saved=clone(project);},restoreDraft:value=>{project=clone(value);saved=clone(project);},saveDraft:()=>{saved=clone(project);},refresh:()=>{},render:()=>{},resize:()=>{},media:node=>media.push(node),changeWidth:(id,delta)=>{const e=project.pages[0].sections[0].elements.find(e=>e.id===id),before=clone(project);e.span=Math.max(1,Math.min(12,e.span+delta));reflowSection(project.pages[0].sections[0]);api.commit(before);}};
 if(actions){api.selection=()=>selected?{id:selected,label:elements.find(e=>e.id===selected)?.name}:null;api.elementAction=(action,target)=>actionLog.push({action,target,project:clone(project)});}
 const controller=bindCanvasEditing(doc,api);doc.body.onclick=e=>controller.click(e);doc.body.onkeydown=e=>controller.keydown(e);
 return {doc,window:dom.window,project:()=>project,saved:()=>saved,history,media,actionLog,selected:()=>selected,field:(id,key)=>doc.querySelector(`[data-element="${id}"] [data-inline-field="${key}"]`)};
}

test('list entries edit independently, retain their markers and support commit and cancellation',t=>{
 const element=makeElement('list',{text:'Erstens\nZweitens\nDrittens',listStyle:'icon',listIconName:'star'}),c=canvas(t,[element]),node=c.doc.querySelector('[data-inline-list="1"]');node.click();assert.equal(node.getAttribute('contenteditable'),'true','list entries can be formatted (bold, italic, links)');assert.ok(c.doc.querySelector('[data-inline-toolbar]'),'with the formatting toolbar');
 node.textContent='Geänderter Eintrag';node.dispatchEvent(new c.window.Event('input',{bubbles:true}));assert.equal(element.text,'Erstens\nGeänderter Eintrag\nDrittens');assert.equal(c.doc.querySelectorAll('li>.wd-icon').length,3);node.blur();assert.equal(c.history.length,1);assert.equal(c.doc.querySelector('[data-inline-list="1"]').textContent,'Geänderter Eintrag','a finished entry shows only its own line, not the whole list');assert.equal(c.doc.querySelectorAll('[data-inline-list]').length,3);
 node.click();node.textContent='Verwerfen';node.dispatchEvent(new c.window.Event('input',{bubbles:true}));node.dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(c.project().pages[0].sections[0].elements[0].text,'Erstens\nGeänderter Eintrag\nDrittens');
 const html=websiteFiles(c.project(),'','')['index.html'];assert.ok(!html.includes('data-inline-list'));assert.ok(!html.includes('contenteditable'));assert.ok(html.includes('Geänderter Eintrag'));
});

test('author table headers and cells edit directly with Tab and Enter navigation and preserve adjacent values',t=>{
 const element=makeElement('table',{title:'Preise',text:'Leistung\tPreis\nGestaltung\t100\nBeratung\t80'}),c=canvas(t,[element]),cell=key=>c.doc.querySelector(`[data-inline-cell="${key}"]`);cell('0:1').click();assert.equal(cell('0:1').getAttribute('contenteditable'),'plaintext-only');cell('0:1').textContent='Preis in €';cell('0:1').dispatchEvent(new c.window.Event('input',{bubbles:true}));cell('0:1').dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));assert.equal(c.doc.activeElement,cell('1:0'));assert.equal(element.text,'Leistung\tPreis in €\nGestaltung\t100\nBeratung\t80');assert.equal(c.history.length,1);
 cell('1:0').dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true,cancelable:true}));assert.equal(c.doc.activeElement,cell('0:1'));cell('0:1').dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert.equal(c.doc.activeElement,cell('1:1'));
 cell('1:1').textContent='Verwerfen';cell('1:1').dispatchEvent(new c.window.Event('input',{bubbles:true}));cell('1:1').dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(c.project().pages[0].sections[0].elements[0].text,'Leistung\tPreis in €\nGestaltung\t100\nBeratung\t80');
 const exported=new JSDOM(websiteFiles(c.project(),'','')['index.html']).window.document;assert.equal(exported.querySelectorAll('th')[1].textContent,'Preis in €');assert.equal(exported.querySelectorAll('td')[1].textContent,'100');assert.equal(exported.querySelector('[data-inline-cell]'),null);assert.equal(exported.querySelector('[contenteditable]'),null);
});

test('empty padded table cells and captions save without changing table structure',t=>{
 const element=makeElement('table',{title:'Titel',text:'A\tB\tC\nEins'}),c=canvas(t,[element]),cell=c.doc.querySelector('[data-inline-cell="1:2"]');cell.click();cell.textContent='Drei';cell.dispatchEvent(new c.window.Event('input',{bubbles:true}));cell.blur();assert.equal(element.text,'A\tB\tC\nEins\t\tDrei');const caption=c.field(element.id,'title');caption.click();caption.textContent='Neue Übersicht';caption.dispatchEvent(new c.window.Event('input',{bubbles:true}));caption.blur();assert.equal(element.title,'Neue Übersicht');assert.equal(c.doc.querySelectorAll('td').length,3);
});

test('Enter splits a list item at the caret, multiline paste creates items and empty items can be removed',t=>{
 const element=makeElement('list',{text:'Hallo Welt\nDanach',listStyle:'check'}),c=canvas(t,[element]),node=c.field(element.id,'text');node.click();selectText(c,node,6,6);node.dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert.equal(element.text,'Hallo \nWelt\nDanach');assert.equal(c.doc.activeElement.dataset.inlineList,'1');assert.equal(c.doc.querySelectorAll('li>.wd-icon').length,3);
 let active=c.doc.activeElement;selectText(c,active,0,4);const paste=new c.window.Event('paste',{bubbles:true,cancelable:true});Object.defineProperty(paste,'clipboardData',{value:{getData:()=>'<b>Text</b>\nNeuer Punkt'}});active.dispatchEvent(paste);assert.equal(element.text,'Hallo \n<b>Text</b>\nNeuer Punkt\nDanach');assert.equal(c.doc.querySelector('li b'),null);assert.equal(c.doc.querySelectorAll('li>.wd-icon').length,4);
 active=c.doc.activeElement;active.textContent='';active.dispatchEvent(new c.window.Event('input',{bubbles:true}));active.dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true}));assert.equal(element.text,'Hallo \n<b>Text</b>\nDanach');assert.deepEqual([...c.doc.querySelectorAll('[data-inline-list]')].map(n=>n.dataset.inlineList),['0','1','2']);assert.equal(c.doc.querySelectorAll('li>.wd-icon').length,3);
});
test('inline actions follow text tools and commit current text before duplicating the correct nested element',t=>{
 const parent=makeElement('flex-container'),text=makeElement('text',{parentId:parent.id,slot:1,text:'Hallo'}),c=canvas(t,[parent,text],{actions:true}),node=c.field(text.id,'text');node.click();
 const toolbar=c.doc.querySelector('[data-inline-toolbar]');assert.deepEqual([...toolbar.querySelectorAll('[data-canvas-action]')].map(button=>button.dataset.canvasAction),['parent','duplicate','delete'],'nested text can reach its container');assert.equal(toolbar.querySelector('.inline-text-tools').lastElementChild.dataset.canvasAction,'delete');assert.equal(c.doc.querySelector('[data-element-toolbar]'),null);
 node.textContent='Gerade bearbeitet';node.dispatchEvent(new c.window.Event('input',{bubbles:true}));toolbar.querySelector('[data-canvas-action="duplicate"]').click();assert.equal(c.actionLog[0].target.id,text.id);assert.equal(c.actionLog[0].project.pages[0].sections[0].elements[1].text,'Gerade bearbeitet');assert.equal(c.history.length,1);assert.equal(node.hasAttribute('contenteditable'),false);
 c.doc.querySelector('[data-element-toolbar] [data-canvas-action="delete"]').click();assert.equal(c.actionLog[1].action,'delete');assert.equal(c.actionLog[1].target.id,text.id);
 const files=websiteFiles(c.project(),'','');assert.ok(!files['index.html'].includes('data-canvas-action'));assert.ok(!files['index.html'].includes('data-element-toolbar'));
});

test('inline editing saves plain text with one undo entry and Escape restores saved content',t=>{
 const element=makeElement('heading'),c=canvas(t,[element]),node=c.field(element.id,'title');node.click();assert.equal(node.getAttribute('contenteditable'),'true');assert.ok(c.doc.querySelector('[data-inline-toolbar]'));assert.equal(c.selected(),element.id);
 node.textContent='Eine neue Überschrift\nMit zweiter Zeile';node.dispatchEvent(new c.window.Event('input',{bubbles:true}));assert.equal(c.saved().pages[0].sections[0].elements[0].title,node.textContent);assert.equal(c.history.length,0);node.blur();assert.equal(c.history.length,1);assert.equal(node.hasAttribute('contenteditable'),false);
 node.click();node.textContent='Verwerfen';node.dispatchEvent(new c.window.Event('input',{bubbles:true}));node.dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(c.project().pages[0].sections[0].elements[0].title,'Eine neue Überschrift\nMit zweiter Zeile');assert.equal(c.saved().pages[0].sections[0].elements[0].title,'Eine neue Überschrift\nMit zweiter Zeile');assert.equal(c.history.length,1);
});
test('pasted markup remains text and keyboard completion never exports editor markup',t=>{
 const element=makeElement('card'),c=canvas(t,[element]),node=c.field(element.id,'text');node.click();
 const paste=new c.window.Event('paste',{bubbles:true,cancelable:true});Object.defineProperty(paste,'clipboardData',{value:{getData:()=>'<img src=x onerror=bad()>\nNeue Zeile'}});node.dispatchEvent(paste);assert.equal(node.querySelector('img'),null);assert.ok(c.project().pages[0].sections[0].elements[0].text.includes('<img src=x'));
 node.dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true}));const files=websiteFiles(c.project(),'','');assert.ok(files['index.html'].includes('&lt;img src=x'));assert.ok(!files['index.html'].includes('contenteditable'));assert.ok(!files['index.html'].includes('data-inline-field'));assert.ok(!files['index.html'].includes('data-resize-element'));
});
test('table cell edits, form labels and image selection update the correct element',t=>{
 const table=makeElement('html-table'),form=makeElement('form'),image=makeElement('image'),c=canvas(t,[table,form,image]);
 const cell=c.doc.querySelector('[data-inline-cell="1:1"]');cell.click();cell.textContent='Geändert';cell.dispatchEvent(new c.window.Event('input',{bubbles:true}));cell.blur();assert.equal(c.project().pages[0].sections[0].elements[0].text.split('\n')[1].split('\t')[1],'Geändert');
 const label=c.field(form.id,'formEmailLabel');label.click();label.textContent='Deine geschäftliche E-Mail';label.dispatchEvent(new c.window.Event('input',{bubbles:true}));label.blur();assert.equal(form.formEmailLabel,'Deine geschäftliche E-Mail');
 c.doc.querySelector(`[data-element="${image.id}"] [data-inline-media]`).click();assert.equal(c.selected(),image.id);assert.equal(c.media.length,1);
});
test('uploaded images select without opening upload and dedicated buttons replace the active slider image',t=>{
 const photo='data:image/png;base64,YQ==',image=makeElement('image',{src:photo}),slider=makeElement('slider',{slides:[photo,photo]}),text=makeElement('text'),c=canvas(t,[image,slider,text],{actions:true}),root=id=>c.doc.querySelector(`[data-element="${id}"]`);
 root(image.id).querySelector('[data-inline-media]').click();assert.equal(c.selected(),image.id);assert.equal(c.media.length,0);assert.ok(c.doc.querySelector('[data-element-toolbar]'));
 root(image.id).querySelector('[data-inline-media]').dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert.equal(c.media.length,0);
 root(image.id).querySelector('[data-replace-media]').click();assert.equal(c.media.length,1);assert.equal(c.media[0],root(image.id).querySelector('img'));
 const slides=root(slider.id).querySelectorAll('.slide');slides[0].setAttribute('aria-hidden','true');slides[1].hidden=false;slides[1].setAttribute('aria-hidden','false');
 slides[1].querySelector('img').click();assert.equal(c.selected(),slider.id);assert.equal(c.media.length,1);root(slider.id).querySelector('[data-replace-media]').click();assert.equal(c.media[1].dataset.inlineSlide,'1');
 root(slider.id).querySelector('[data-replace-media]').dispatchEvent(new c.window.KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true}));assert.equal(c.media.length,3);assert.equal(c.media[2].dataset.inlineSlide,'1');
 const style=c.doc.createElement('style');style.textContent=canvasEditorCSS;c.doc.head.append(style);for(const id of [image.id,slider.id,text.id]){const handle=c.window.getComputedStyle(root(id).querySelector('.element-handle'));assert.equal(handle.top,'auto');assert.equal(handle.bottom,'100%','the label sits on the top edge, outside the content');assert.equal(handle.left,'-1px');}const button=c.window.getComputedStyle(root(image.id).querySelector('[data-replace-media]'));assert.equal(button.top,'6px');assert.equal(button.right,'6px');
 const files=websiteFiles(c.project(),'','');assert.ok(!files['index.html'].includes('data-replace-media'));assert.ok(!files['index.html'].includes('media-replace-button'));
});

test('pointer resizing snaps to columns, wraps following cards and commits once',t=>{
 const cards=[makeElement('card',{span:4}),makeElement('card',{span:4}),makeElement('card',{span:4})],c=canvas(t,cards,{flow:true}),grid=c.doc.querySelector('[data-grid]');grid.getBoundingClientRect=()=>({width:1184,left:0});
 const handle=c.doc.querySelector(`[data-resize-element="${cards[0].id}"]`),pointer=(type,x,target=c.doc.body)=>target.dispatchEvent(new c.window.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:x}));
 pointer('pointerdown',0,handle);pointer('pointermove',400);assert.equal(cards[0].span,8);assert.deepEqual(cards.map(e=>[e.col,e.row]),[[1,1],[9,1],[1,7]]);assert.equal(c.history.length,0);pointer('pointerup',400);assert.equal(c.history.length,1);assert.equal(c.saved().pages[0].sections[0].elements[0].span,8);
 handle.dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true,cancelable:true}));assert.equal(cards[0].span,7);assert.equal(c.history.length,2);
});
test('resizing cancellation restores positions and imported flow sections repack safely',t=>{
 const cards=[makeElement('card'),makeElement('card'),makeElement('card')],c=canvas(t,cards,{flow:true}),before=clone(c.project());c.doc.querySelector('[data-grid]').getBoundingClientRect=()=>({width:1184});const handle=c.doc.querySelector('[data-resize-element]');
 handle.dispatchEvent(new c.window.MouseEvent('pointerdown',{bubbles:true,button:0,clientX:0}));c.doc.body.dispatchEvent(new c.window.MouseEvent('pointermove',{bubbles:true,clientX:600}));c.doc.body.dispatchEvent(new c.window.MouseEvent('pointercancel',{bubbles:true}));assert.deepEqual(c.project(),before);assert.deepEqual(c.saved(),before);assert.equal(c.history.length,0);
 const imported=clone(before);imported.pages[0].sections[0].elements[0].span=8;const normalized=normalizeProject(imported);assert.deepEqual(normalized.pages[0].sections[0].elements.map(e=>[e.col,e.row]),[[1,1],[9,1],[1,7]]);
});
test('resizing an existing card activates automatic wrapping in a previously manual section',t=>{
 const cards=[makeElement('card',{col:1,span:4}),makeElement('card',{col:5,span:4}),makeElement('card',{col:9,span:4})],c=canvas(t,cards),handle=c.doc.querySelector('[data-resize-element]');c.doc.querySelector('[data-grid]').getBoundingClientRect=()=>({width:1184});
 handle.dispatchEvent(new c.window.MouseEvent('pointerdown',{bubbles:true,button:0,clientX:0}));c.doc.body.dispatchEvent(new c.window.MouseEvent('pointermove',{bubbles:true,clientX:400}));c.doc.body.dispatchEvent(new c.window.MouseEvent('pointerup',{bubbles:true}));assert.equal(c.project().pages[0].sections[0].layout,'flow');assert.deepEqual(cards.map(e=>[e.col,e.row]),[[1,1],[9,1],[1,7]]);
});
test('plain text extraction preserves line breaks from browser editing nodes',()=>{
 const dom=new JSDOM('<p>Erste<br>Zweite</p><div id="edit">Erste<div>Zweite</div><div>Dritte</div></div>');assert.equal(canvasText(dom.window.document.querySelector('p')),'Erste\nZweite');assert.equal(canvasText(dom.window.document.querySelector('#edit')),'Erste\nZweite\nDritte');dom.window.close();
});

function selectText(c,node,start,end){
 const walker=c.doc.createTreeWalker(node,4),points=[];let at=0,text;
 while(text=walker.nextNode()){points.push({node:text,start:at,end:at+text.textContent.length});at+=text.textContent.length;}
 const first=points.find(point=>point.end>=start),last=points.find(point=>point.end>=end),range=c.doc.createRange();range.setStart(first.node,start-first.start);range.setEnd(last.node,end-last.start);const selection=c.window.getSelection();selection.removeAllRanges();selection.addRange(range);c.doc.dispatchEvent(new c.window.Event('selectionchange'));node.dispatchEvent(new c.window.MouseEvent('mouseup',{bubbles:true}));
}

test('optional image captions format inline and retain figure semantics and content on export',t=>{
 const element=makeElement('image',{src:'data:image/png;base64,YQ==',alt:'Ein Motiv',imageCaptionEnabled:true,imageCaption:'Unser Motiv',mediaFrame:'16/9',objectFit:'contain'}),c=canvas(t,[element]),node=c.field(element.id,'imageCaption');
 assert.equal(node.nodeName,'FIGCAPTION');assert.equal(node.parentElement.nodeName,'FIGURE');node.click();assert.ok(c.doc.querySelector('[data-inline-toolbar]'));selectText(c,node,0,5);c.doc.querySelector('[data-rich-format="bold"]').click();node.blur();
 const normalized=normalizeProject(c.project());assert.deepEqual(normalized,c.project());const files=websiteFiles(normalized,'',''),dom=new JSDOM(files['index.html']),doc=dom.window.document;
 assert.equal(doc.querySelector('figure figcaption strong').textContent,'Unser');assert.equal(doc.querySelector('figure img').alt,'Ein Motiv');assert.ok(!doc.querySelector('[data-inline-field]'));dom.window.close();
 element.imageCaptionEnabled=false;const hidden=websiteFiles(c.project(),'',''),plain=new JSDOM(hidden['index.html']);assert.equal(plain.window.document.querySelector('figcaption'),null);assert.ok(plain.window.document.querySelector('.element-image > img'));assert.equal(element.imageCaption,'Unser Motiv');plain.window.close();
});

test('details titles support the same inline formatting as body text and retain it on export',t=>{
 const element=makeElement('html-details',{title:'Mehr erfahren',text:'Der Inhalt'}),c=canvas(t,[element]),node=c.field(element.id,'title');
 node.click();assert.equal(node.getAttribute('contenteditable'),'true');assert.ok(c.doc.querySelector('[data-inline-toolbar]'));selectText(c,node,0,4);c.doc.querySelector('[data-rich-format="bold"]').click();
 assert.equal(node.querySelector('strong').textContent,'Mehr');node.blur();assert.deepEqual(element.richText.title,[{text:'Mehr',bold:true},{text:' erfahren'}]);
 const project=normalizeProject(c.project()),files=websiteFiles(project,'',''),dom=new JSDOM(files['index.html']);
 assert.equal(dom.window.document.querySelector('summary strong').textContent,'Mehr');assert.equal(dom.window.document.querySelector('details p').textContent,'Der Inhalt');assert.equal(dom.window.document.querySelector('details').open,false);dom.window.close();
});

test('inline palette swatches color only selected words and stay out of the exported website',async t=>{
 const element=makeElement('text',{text:'Hallo Welt'}),c=canvas(t,[element]),node=c.field(element.id,'text');c.project().settings.primary='#12345680';node.click();selectText(c,node,6,10);
 c.doc.querySelector('[data-rich-panel="color"]').click();await new Promise(resolve=>setImmediate(resolve));
 c.doc.querySelector('[data-rich-color-panel] [data-palette-color="primary"]').click();
 assert.deepEqual(element.richText.text,[{text:'Hallo '},{text:'Welt',color:'#12345680'}]);
 assert.equal(c.doc.querySelector('[data-rich-color-panel]').hidden,true,'a swatch applies its colour and closes the panel');
 node.dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true}));assert.equal(c.history.length,1);
 const files=websiteFiles(c.project(),'','');assert.ok(files['css/site.css'].includes('#12345680'));assert.ok(!files['index.html'].includes('data-color-palette'));assert.ok(!files['css/site.css'].includes('color-palette-option'));
});

test('inline toolbar formats selected words, preserves selection for links and exports safe rich text',t=>{
 const element=makeElement('text',{text:'Hallo Welt und Freunde'}),c=canvas(t,[element]),node=c.field(element.id,'text');node.click();selectText(c,node,6,10);
 c.doc.querySelector('[data-rich-format="bold"]').click();assert.equal(node.querySelector('strong').textContent,'Welt');assert.equal(node.textContent,element.text);
 node.dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'i',ctrlKey:true,bubbles:true,cancelable:true}));assert.equal(node.querySelector('em strong').textContent,'Welt');
 c.doc.querySelector('[data-rich-panel="color"]').click();const color=c.doc.querySelector('[data-rich-color-value]');color.focus();color.value='rgba(255, 0, 0, 0.5)';color.dispatchEvent(new c.window.Event('input',{bubbles:true}));assert.equal(c.doc.querySelector('[data-rich-color-apply]'),null,'no extra apply step');assert.ok(node.querySelector('[style*="color"]'),'a valid typed colour applies at once');assert.equal(element.richText.text.find(run=>run.bold).color,'#ff000080');
 c.doc.querySelector('[data-rich-panel="link"]').click();const url=c.doc.querySelector('[data-rich-url]');url.value='javascript:alert(1)';c.doc.querySelector('[data-rich-link-apply]').click();assert.equal(node.querySelector('a'),null);assert.ok(url.validationMessage);url.value='https://example.de/angebot';url.dispatchEvent(new c.window.Event('input',{bubbles:true}));c.doc.querySelector('[data-rich-link-apply]').click();assert.equal(node.querySelector('a').textContent,'Welt');assert.equal(node.querySelector('a').href,'https://example.de/angebot');assert.equal(c.history.length,0);
 node.querySelector('strong').textContent='Erde';node.dispatchEvent(new c.window.Event('input',{bubbles:true}));assert.equal(element.text,'Hallo Erde und Freunde');assert.ok(element.richText.text.find(run=>run.text==='Erde').bold);
 node.dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true}));assert.equal(c.history.length,1);assert.equal(c.doc.querySelector('[data-inline-toolbar]'),null);assert.deepEqual(normalizeProject(c.project()),c.project());
 const files=websiteFiles(c.project(),'',''),doc=new JSDOM(files['index.html']).window.document;assert.equal(doc.querySelector('.element-text a strong').textContent,'Erde');assert.ok(files['css/site.css'].includes('#ff000080'));assert.ok(!files['index.html'].includes('data-rich-'));assert.ok(!files['index.html'].includes('contenteditable'));
});

test('formatting toggles and clearing only affect the selection and Escape cancels the whole edit',t=>{
 const element=makeElement('heading',{title:'Gute neue Ideen'}),c=canvas(t,[element]),node=c.field(element.id,'title');node.click();selectText(c,node,0,4);c.doc.querySelector('[data-rich-format="bold"]').click();selectText(c,node,5,9);c.doc.querySelector('[data-rich-format="italic"]').click();assert.equal(node.querySelector('strong').textContent,'Gute');assert.equal(node.querySelector('em').textContent,'neue');c.doc.querySelector('[data-rich-clear]').click();assert.equal(node.querySelector('em'),null);assert.equal(node.querySelector('strong').textContent,'Gute');
 node.dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(c.doc.querySelector('[data-inline-toolbar]'),null);assert.deepEqual(c.project().pages[0].sections[0].elements[0].richText,{});assert.equal(c.history.length,0);
 const runs=formatRuns([{text:'Hallo Welt'}],1,4,{bold:true});assert.deepEqual(runs,[{text:'H'},{text:'all',bold:true},{text:'o Welt'}]);
});

test('text links can open in a new tab, retain the setting when edited and remove it again',t=>{
 const element=makeElement('text',{text:'Unsere Website besuchen'}),c=canvas(t,[element]),node=c.field(element.id,'text');node.click();selectText(c,node,7,14);
 const open=()=>c.doc.querySelector('[data-rich-panel="link"]').click(),target=()=>c.doc.querySelector('[data-rich-new-tab]'),apply=()=>c.doc.querySelector('[data-rich-link-apply]').click();
 open();assert.equal(target().checked,false);c.doc.querySelector('[data-rich-url]').value='https://example.de';target().click();apply();assert.equal(node.querySelector('a').target,'_blank');assert.equal(node.querySelector('a').rel,'noopener noreferrer');assert.equal(element.richText.text.find(run=>run.href).newTab,true);
 const files=websiteFiles(normalizeProject(c.project()),'',''),exported=new JSDOM(files['index.html']).window.document.querySelector('.element-text a');assert.equal(exported.target,'_blank');assert.equal(exported.rel,'noopener noreferrer');
 open();assert.equal(target().checked,true);target().click();apply();assert.equal(node.querySelector('a').hasAttribute('target'),false);assert.equal(element.richText.text.find(run=>run.href).newTab,undefined);
 open();target().click();apply();open();c.doc.querySelector('[data-rich-unlink]').click();assert.equal(node.querySelector('a'),null);assert.equal(element.richText.text,undefined);
 node.dispatchEvent(new c.window.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true}));assert.equal(c.history.length,0);
 const bad=makeElement('text',{text:'Link',richText:{text:[{text:'Link',href:'javascript:bad()',newTab:true}]}});assert.deepEqual(normalizeRichText(bad.richText,bad),{});
});

test('rich text imports reject unsafe markup, invalid links and stale ranges while preserving plain text',()=>{
 const element=makeElement('text',{text:'Sicher <img>'});element.richText={text:[{text:'Sicher ',bold:true,href:'javascript:alert(1)',color:'red;display:none',onclick:'bad()'},{text:'<img>',italic:true,color:'#abc'}]};const rich=normalizeRichText(element.richText,element);assert.deepEqual(rich.text,[{text:'Sicher ',bold:true},{text:'<img>',italic:true,color:'#aabbcc'}]);element.richText=rich;const html=renderRichText(element,'text');assert.ok(html.includes('&lt;img&gt;'));assert.ok(!html.includes('javascript'));assert.ok(!html.includes('onclick'));element.text='Neuer Text';assert.deepEqual(normalizeRichText(rich,element),{});
 const dom=new JSDOM('<p>Erste<strong> fett</strong><br><em>Zweite</em></p>');assert.equal(runsFromDOM(dom.window.document.querySelector('p')).map(run=>run.text).join(''),'Erste fett\nZweite');dom.window.close();
});

test('a container shows its height grip only when hovered itself, and nested grips never sit on top of it',async()=>{
 const {readFileSync}=await import('node:fs'),source=readFileSync(new URL('../builder/canvas-editing.mjs',import.meta.url),'utf8');
 assert.match(source,/\.editable-element:hover:not\(:has\(\.editable-element:hover\)\)>\.element-resize-handle/,'hovering a child does not reveal the grips of all its containers');
 assert.match(source,/\.layout-container \.nested-element>\.element-height-handle\{left:calc\(50% \+ 46px/,'nested height grips are offset in every container, not only in grids');
});

test('while text is edited the element grip moves into the text toolbar and no longer covers the text',async()=>{
 const {JSDOM}=await import('jsdom'),{createInlineToolbar}=await import('../builder/inline-toolbar.mjs');
 const dom=new JSDOM('<div data-element="t" class="editable-element"><button type="button" class="element-handle" data-drag-element="t">⠿ Text</button><p contenteditable>Eulen sind nachtaktiv</p></div>'),doc=dom.window.document,owner=doc.querySelector('[data-element]');
 const bar=createInlineToolbar(doc,{node:doc.querySelector('p'),save(){},onAction(){}});
 assert.ok(doc.querySelector('[data-inline-toolbar] .canvas-drag-handle'),'the toolbar carries the grip');
 assert.ok(owner.classList.contains('has-floating-actions'),'the grip inside the element is hidden');
 bar.destroy();
 assert.equal(owner.classList.contains('has-floating-actions'),false,'it comes back when editing ends');
 const elementBar=doc.createElement('div');elementBar.dataset.elementToolbar='';doc.body.append(elementBar);
 createInlineToolbar(doc,{node:doc.querySelector('p'),save(){},onAction(){}}).destroy();
 assert.ok(owner.classList.contains('has-floating-actions'),'an element toolbar that is still open keeps it hidden');
 const {readFileSync}=await import('node:fs'),css=readFileSync(new URL('../builder/canvas-editing.mjs',import.meta.url),'utf8');
 assert.match(css,/\.editable-element\.has-floating-actions>\.element-handle[^{]*\{display:none!important\}/);
 assert.match(css,/\.editable-element:has\(\[contenteditable\]:focus\)>:is\(\.element-handle,\.element-resize-handle\)\{display:none!important\}/,'grips stay out of the text also when the canvas redraws the element while editing');
 dom.window.close();
});

test('only Entf removes a selected element or section, Backspace stays a text key',async()=>{
 const {readFileSync}=await import('node:fs'),read=file=>readFileSync(new URL(`../builder/${file}`,import.meta.url),'utf8');
 for(const file of ['canvas-ui.mjs','editor-events.mjs']){
  const source=read(file);
  assert.doesNotMatch(source,/\['Delete', 'Backspace'\]\.includes\(event\.key\)[^\n]*\n?[^\n]*(editorState\.selected|removeSelected)/,`${file}: Backspace no longer deletes the selection`);
  assert.match(source,/event\.key === 'Delete' &&\s*\(editorState\.selected \|\| editorState\.sectionSelected\)/,`${file}: Entf deletes it`);
 }
});

test('a new section can be inserted between two sections, from the canvas and from the section toolbar',async()=>{
 const {JSDOM}=await import('jsdom'),{createElementToolbar}=await import('../builder/element-toolbar.mjs'),{readFileSync}=await import('node:fs');
 const p=newProject();p.pages[0].sections=[makeSection('Erster',{elements:[makeElement('text')]}),makeSection('Zweiter',{elements:[makeElement('text')]})];
 const editor=new JSDOM(renderPage(p,p.pages[0],true)).window.document,buttons=[...editor.querySelectorAll('[data-section-insert]')];
 assert.deepEqual(buttons.map(b=>b.dataset.sectionInsert),p.pages[0].sections.map(s=>s.id),'every section has a "+ Abschnitt" on its lower edge');
 assert.equal(buttons[0].parentElement.dataset.section,p.pages[0].sections[0].id);
 assert.equal(new JSDOM(renderPage(p,p.pages[0])).window.document.querySelector('[data-section-insert]'),null,'not on the website');
 const dom=new JSDOM('<section data-section="s"></section>'),actions=[];
 createElementToolbar(dom.window.document,{anchor:dom.window.document.querySelector('section'),label:'Erster',kind:'section',onAction:a=>actions.push(a)});
 dom.window.document.querySelector('[data-canvas-action="insert-section"]').click();
 assert.deepEqual(actions,['insert-section'],'the section toolbar offers "+ Abschnitt darunter"');
 const app=readFileSync(new URL('../builder/app.mjs',import.meta.url),'utf8');
 assert.match(app,/\.editable-section:hover>\.section-insert/);
 assert.match(app,/page\(\)\.sections\.splice\(index \+ 1, 0, sec\)/,'it lands directly below');
 dom.window.close();
});

test('icon bullets sit in the middle of the first text line',async()=>{
 const {readFileSync}=await import('node:fs'),css=readFileSync(new URL('../builder/site.css',import.meta.url),'utf8');
 assert.match(css,/\.list-with-icons>li\{display:flex;align-items:flex-start/);
 assert.match(css,/\.list-with-icons>li>\.wd-icon\{[^}]*font-size:1em;line-height:inherit;height:1lh;scale:1\.1/,'the icon box is exactly one text line high');
});

test('words marked before editing stay marked, also when the mouse is released beside the text',t=>{
 const element=makeElement('text',{text:'Hallo schöne Welt'}),other=makeElement('heading'),c=canvas(t,[element,other]),node=c.field(element.id,'text'),marked=()=>c.window.getSelection().toString(),click=(target,detail=1)=>target.dispatchEvent(new c.window.MouseEvent('click',{bubbles:true,cancelable:true,detail})),press=target=>target.dispatchEvent(new c.window.MouseEvent('pointerdown',{bubbles:true}));
 press(node);selectText(c,node,6,12);click(node);assert.ok(node.classList.contains('is-editing'));assert.equal(marked(),'schöne');
 press(node);selectText(c,node,0,5);click(node.closest('.site-section'));assert.ok(node.classList.contains('is-editing'),'releasing outside keeps the text open');assert.equal(marked(),'Hallo');
 press(c.field(other.id,'title'));click(c.field(other.id,'title'));assert.ok(!node.classList.contains('is-editing'),'a real click elsewhere still ends the editing');
 c.window.getSelection().removeAllRanges();c.field(other.id,'title').blur();press(node);selectText(c,node,6,12);click(node.closest('.site-section'));assert.ok(node.classList.contains('is-editing'));assert.equal(marked(),'schöne');
});

test('empty spots and labels of the text toolbar do not take the focus, its fields do',t=>{
 const element=makeElement('text',{text:'Hallo Welt'}),c=canvas(t,[element]),node=c.field(element.id,'text');node.click();selectText(c,node,0,5);c.doc.dispatchEvent(new c.window.Event('selectionchange'));c.doc.querySelector('[data-rich-panel="link"]').click();
 const free=selector=>c.doc.querySelector(selector).dispatchEvent(new c.window.MouseEvent('mousedown',{bubbles:true,cancelable:true}));
 assert.equal(free('[data-rich-link-panel]'),false);assert.equal(free('[data-rich-link-panel] label'),false);assert.equal(free('[data-rich-url]'),true);
});

test('a press on a linked word lets it be marked instead of dragged, without changing the saved text',t=>{
 const element=makeElement('text',{text:'Hallo Welt',richText:{text:[{text:'Hallo ',},{text:'Welt',href:'https://example.org/'}]}}),c=canvas(t,[element]),node=c.field(element.id,'text'),link=node.querySelector('a');assert.ok(link);
 const pointer=type=>link.dispatchEvent(new c.window.MouseEvent(type,{bubbles:true}));
 for(const end of ['pointercancel','pointerup']){pointer('pointerdown');assert.equal(link.hasAttribute('href'),false);pointer(end);assert.equal(link.getAttribute('href'),'https://example.org/');}
 link.click();node.blur();assert.equal(node.querySelector('a').getAttribute('href'),'https://example.org/');assert.ok(websiteFiles(c.project(),'','')['index.html'].includes('href="https://example.org/"'));
});
