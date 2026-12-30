import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {defaultSettings} from '../builder/core.mjs';
import {bindColorPalettes} from '../builder/color-palette.mjs';
import {colorControl,bindColorPickers} from '../builder/color-picker.mjs';

const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('palette swatches apply current colors, preserve alpha and RGBA format, and follow palette edits',async t=>{
 const dom=new JSDOM('<body>'+colorControl('Textfarbe','color','#000000',false,'#ffffff')+'</body>');t.after(()=>dom.window.close());
 const doc=dom.window.document,settings={...defaultSettings,customColors:[{id:'c1',name:'Sand',color:'#e5d3b3'}],primary:'#12345680'};
 bindColorPickers(doc);const palettes=bindColorPalettes(doc,()=>settings);t.after(()=>palettes.destroy());
 const input=doc.querySelector('[data-color-value]'),changes=[];input.addEventListener('change',()=>changes.push(input.value));
 assert.equal(doc.querySelectorAll('[data-palette-color]').length,7,'six palette colours and one own colour');
 assert.equal(doc.querySelector('[data-color-field] > [data-color-palette]'),null);assert.equal(doc.querySelector('[data-color-popup]').hidden,true);
 doc.querySelector('[data-color-toggle]').click();assert.equal(doc.querySelector('[data-color-popup]').hidden,false);assert.equal(doc.querySelector('[data-color-palette]').parentElement,doc.querySelector('[data-color-popup]'));
 doc.querySelector('[data-palette-color=primary]').click();assert.equal(input.value,'#12345680');assert.deepEqual(changes,['#12345680']);
 assert.equal(doc.querySelector('[data-palette-color=primary]').getAttribute('aria-pressed'),'true');
 const format=doc.querySelector('[data-color-format]');format.value='rgba';format.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
 settings.primary='#abcdef';palettes.sync();assert.match(doc.querySelector('[data-palette-color=primary]').title,/#abcdef/);
 doc.querySelector('[data-palette-color=primary]').click();assert.equal(input.value,'rgba(171, 205, 239, 1)');
 settings.customColors=[...settings.customColors,{id:'c2',name:'Moos',color:'#4f6b3a'}];palettes.sync();assert.equal(doc.querySelector('[data-palette-color=custom-c2]').title,'Moos: #4f6b3a');doc.querySelector('[data-palette-color=custom-c1]').click();assert.equal(input.value,'rgba(229, 211, 179, 1)');
 const extra=doc.createElement('div');extra.innerHTML=colorControl('Rahmenfarbe','frameColor','#000000',false,'#ffffff');doc.body.append(extra);await settle();
 assert.equal(extra.querySelectorAll('[data-palette-color]').length,8);
});

test('compact color pickers keep palette, format and opacity inside the popup and support reset bindings',t=>{
 const dom=new JSDOM('<body>'+colorControl('Textfarbe','color','',false,'#ffffff',{compact:true,automatic:true,scope:'element',resetField:'element.color'})+'</body>');t.after(()=>dom.window.close());
 const doc=dom.window.document;bindColorPickers(doc);const palettes=bindColorPalettes(doc,()=>({...defaultSettings,primary:'#12345680'}));t.after(()=>palettes.destroy());
 const root=doc.querySelector('[data-color-field]'),popup=root.querySelector('[data-color-popup]'),input=root.querySelector('[data-color-value]');
 assert.equal(root.querySelector('.theme-color-opacity'),null);assert.ok(popup.contains(root.querySelector('[data-color-format]')));assert.ok(popup.contains(root.querySelector('[data-color-alpha]')));assert.ok(root.querySelector('[data-clear="element.color"]'));assert.equal(input.dataset.field,'element.color');
 root.querySelector('[data-color-toggle]').click();assert.equal(popup.hidden,false);popup.querySelector('[data-palette-color="primary"]').click();assert.equal(input.value,'#12345680');assert.equal(popup.hidden,false);assert.equal(popup.querySelector('[data-color-alpha-label]').textContent,'50 %');
 popup.querySelector('[data-color-close]').click();assert.equal(popup.hidden,true);assert.equal(doc.activeElement,root.querySelector('[data-color-toggle]'));
});

test('native fields use their existing change binding and wizard palettes stay separate from saved design',async t=>{
 const dom=new JSDOM('<body><label class="color-field"><input type="color" data-field="element.color"></label><form id="wizard-form">'+colorControl('Button','buttonColor','#000000',true,'#ffffff')+'</form></body>');t.after(()=>dom.window.close());
 const doc=dom.window.document,saved={...defaultSettings,primary:'#112233'},draft={...defaultSettings,primary:'#445566'};
 bindColorPickers(doc);const palettes=bindColorPalettes(doc,host=>host.closest('form')?draft:saved);t.after(()=>palettes.destroy());
 const input=doc.querySelector('[data-field="element.color"]');let changes=0;input.addEventListener('change',()=>changes++);
 doc.querySelector('.color-field [data-palette-color=primary]').click();assert.equal(input.value,'#112233');assert.equal(changes,1);
 doc.querySelector('form [data-palette-color=primary]').click();assert.equal(doc.querySelector('form [data-color-value]').value,'#445566');
 assert.equal(saved.primary,'#112233');
});

test('colors an earlier project added to the palette become own colors once, and the palette keeps its fixed six',async()=>{
 const {normalizeSettings}=await import('../builder/core.mjs');
 const s=normalizeSettings({paletteColors:['primary','accent','background','text','secondary','danger','unknown'],secondary:'#554f9c',danger:'#b74450'});
 assert.deepEqual(s.paletteColors,['primary','accent','background','text','headingColor','selectionColor']);
 assert.deepEqual(s.customColors,[{id:'c1',name:'Sekundärfarbe',color:'#554f9c'},{id:'c2',name:'Fehler',color:'#b74450'}]);
 assert.equal(s.danger,'#b74450','the colour still works where the website uses it');
 assert.deepEqual(normalizeSettings({...s,customColors:[]}).customColors,[],'removed own colours do not come back');
 assert.deepEqual(normalizeSettings({customColors:[{id:'c1',name:'  ',color:'#123'},{id:'c1',name:'Zwei',color:'#abcdef'},{name:'x',color:'nope'}]}).customColors,[{id:'c1',name:'Eigene Farbe 1',color:'#112233'},{id:'c2',name:'Zwei',color:'#abcdef'}]);
});

test('the colour popup shows HEX, RGBA and HSLA side by side and accepts each of them',t=>{
 const dom=new JSDOM('<body><form>'+colorControl('Seitenhintergrund','background','#19ca90',true,'#ffffff')+'</form></body>');t.after(()=>dom.window.close());
 const doc=dom.window.document;bindColorPickers(doc);
 const input=doc.querySelector('[data-color-value]'),code=key=>doc.querySelector(`[data-color-code=${key}]`),changes=[];input.addEventListener('change',()=>changes.push(input.value));
 const type=(key,value)=>{code(key).focus();code(key).value=value;code(key).dispatchEvent(new dom.window.Event('input',{bubbles:true}));},done=key=>code(key).dispatchEvent(new dom.window.Event('change',{bubbles:true}));
 doc.querySelector('[data-color-toggle]').click();
 assert.equal(code('hex').value,'#19ca90');assert.equal(code('rgba').value,'rgba(25, 202, 144, 1)');assert.equal(code('hsla').value,'hsla(160, 78%, 45%, 1)');
 type('rgba','rgba(255, 0, 0, 0.5)');assert.equal(input.value,'#ff000080');assert.equal(code('hex').value,'#ff000080');assert.equal(code('hsla').value,'hsla(0, 100%, 50%, 0.502)');done('rgba');
 type('hsla','hsl(240, 100%, 50%)');assert.equal(code('hsla').value,'hsl(240, 100%, 50%)');done('hsla');assert.equal(input.value,'#0000ff');assert.equal(code('hsla').value,'hsla(240, 100%, 50%, 1)');
 assert.deepEqual(changes,['#ff000080','#0000ff']);
 type('hex','#12');assert.equal(code('hex').getAttribute('aria-invalid'),'true');assert.equal(input.value,'#0000ff');
 const enter=new dom.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});code('hex').dispatchEvent(enter);assert.equal(enter.defaultPrevented,true);
 assert.equal(code('hex').value,'#0000ff');assert.equal(code('hex').hasAttribute('aria-invalid'),false);
});
