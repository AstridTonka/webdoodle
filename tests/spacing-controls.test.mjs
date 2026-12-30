import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {spacingControls,bindBoxControls,syncSpacingControls} from '../builder/box-model-ui.mjs';
import {markResponsiveControls} from '../builder/responsive-controls.mjs';

test('spacing rows expose one label, a slider, an exact value and a unit with one responsive status',()=>{
 const target={id:'text',padding:16,marginTop:20,marginTopUnit:'px',responsive:{mobile:{marginTopUnit:'rem',marginTop:1.25}}},view={...target,...target.responsive.mobile},dom=new JSDOM(spacingControls(view)),doc=dom.window.document;
 markResponsiveControls(doc.body,{target,view,scope:'element',device:'mobile'});
 const row=doc.querySelector('[data-field="element.marginTop"]').closest('[data-spacing-control]');
 assert.equal(row.querySelectorAll('input[type=range]').length,1);assert.equal(row.querySelectorAll('[data-responsive-for]').length,1);assert.equal(row.querySelectorAll('[data-responsive-reset]').length,1);assert.equal(row.querySelector('[data-responsive-reset]').dataset.responsiveResetFields,'element.marginTop element.marginTopUnit');
 assert.equal(row.querySelector('[data-spacing-slider]').max,'10');assert.equal(row.querySelector('[data-spacing-number]').value,'1.25');assert.ok(!row.textContent.includes('Einheit:'));
 markResponsiveControls(doc.body,{target,view:target,scope:'element',device:'desktop'});assert.equal(doc.querySelector('[data-responsive-for]'),null);assert.equal(row.dataset.responsiveOrigin,undefined);dom.window.close();
});

test('slider input and change delegate to the number control while exact numbers retain precision',()=>{
 const dom=new JSDOM(spacingControls({id:'a',padding:0,marginTop:.375,marginTopUnit:'rem'})),doc=dom.window.document;bindBoxControls(doc);
 const number=doc.querySelector('[data-field="element.marginTop"]'),row=number.closest('[data-spacing-control]'),slider=row.querySelector('[data-spacing-slider]'),events=[];
 doc.addEventListener('input',event=>{if(event.target===number)events.push(['input',number.value]);});doc.addEventListener('change',event=>{if(event.target===number)events.push(['change',number.value]);});
 slider.value='2.75';slider.dispatchEvent(new dom.window.Event('input',{bubbles:true}));slider.dispatchEvent(new dom.window.Event('change',{bubbles:true}));assert.deepEqual(events,[['input','2.75'],['change','2.75']]);assert.equal(number.value,'2.75');
 number.value='.375';syncSpacingControls(doc.body);assert.equal(number.value,'.375');assert.equal(slider.getAttribute('aria-valuetext'),'0.375 rem');
 row.querySelector('select').value='%';syncSpacingControls(doc.body);assert.equal(slider.max,'100');assert.equal(Number(slider.value),.375);assert.equal(slider.validity.stepMismatch,false);
 row.querySelector('select').value='rem';number.value='25';syncSpacingControls(doc.body);assert.equal(slider.max,'25');dom.window.close();
});

test('the slider scale stays stable while reducing a large relative spacing',()=>{
 const dom=new JSDOM(spacingControls({id:'large',marginTop:25,marginTopUnit:'rem'})),doc=dom.window.document;bindBoxControls(doc);
 const row=doc.querySelector('[data-field="element.marginTop"]').closest('[data-spacing-control]'),slider=row.querySelector('[data-spacing-slider]');slider.value='5';slider.dispatchEvent(new dom.window.Event('input',{bubbles:true}));assert.equal(slider.max,'25');assert.equal(row.querySelector('[data-spacing-number]').value,'5');dom.window.close();
});
