import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {spacingControls} from '../builder/box-model-ui.mjs';
import {bindSpacingSliders,decorateSpacingSliders} from '../builder/spacing-sliders.mjs';
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('spacing sliders cover editor bindings while leaving existing sliders and other numbers intact',()=>{
 const dom=new JSDOM('<form id="wizard-form">'+[
 ['data-field','section.gap'],['data-field','element.listIndent'],['data-nav-field','submenuItemPaddingX'],['data-structure-nav-field','submenuGap'],['data-chrome-field','style.paddingY'],['name','buttonPaddingX'],['data-field','element.spacerHeight'],['data-field','element.sliderCaptionInset'],['name','bodyLetterSpacing']
 ].map(([attribute,key])=>`<label class="field"><span>${key}</span><input type="number" ${attribute}="${key}" value="12" min="0" max="80"></label>`).join('')+'<label><span>Schriftgröße</span><input type="number" data-field="element.fontSize" value="20"></label>'+spacingControls({id:'box',padding:16})+'</form>'),doc=dom.window.document;
 decorateSpacingSliders(doc.body);decorateSpacingSliders(doc.body);assert.equal(doc.querySelectorAll('[data-spacing-range]').length,8);assert.equal(doc.querySelectorAll('[data-spacing-control] [data-spacing-range]').length,0);assert.equal(doc.querySelector('[data-field="element.fontSize"]').closest('[data-spacing-range-control]'),null);assert.equal(doc.querySelector('[name="bodyLetterSpacing"]').closest('[data-spacing-range-control]'),null);
 const label=doc.querySelector('[data-chrome-field]').closest('label');assert.equal(label.control,label.querySelector('input[type=number]'));assert.match(label.querySelector('input[type=range]').getAttribute('aria-label'),/Schieberegler/);assert.equal(new dom.window.FormData(doc.querySelector('form')).getAll('buttonPaddingX').length,1);dom.window.close();
});

test('slider gestures proxy number events, preserve precision, and synchronize relative units and sentinels',async()=>{
 const dom=new JSDOM('<div id="left-panel"><div class="field-row"><label><span>Innenabstand</span><input type="number" data-nav-field="paddingX" value=".375" min="-1" max="240" step="any"></label><select data-nav-field="paddingXUnit"><option>rem</option><option>px</option><option>%</option></select></div></div>'),doc=dom.window.document,controller=bindSpacingSliders(doc),number=doc.querySelector('input[type=number]'),slider=doc.querySelector('[data-spacing-range]'),events=[];
 doc.addEventListener('input',event=>events.push([event.type,event.target,number.value]));doc.addEventListener('change',event=>events.push([event.type,event.target,number.value]));assert.equal(Number(slider.value),.375);assert.equal(slider.validity.stepMismatch,false);assert.equal(slider.min,'-1');assert.equal(slider.max,'10');assert.equal(number.value,'.375');
 slider.value='2.75';slider.dispatchEvent(new dom.window.Event('input',{bubbles:true}));slider.dispatchEvent(new dom.window.Event('change',{bubbles:true}));assert.deepEqual(events.map(([type,target,value])=>[type,target===number,value]),[['input',true,'2.75'],['change',true,'2.75']]);
 number.value='.375';number.dispatchEvent(new dom.window.Event('input',{bubbles:true}));await tick();assert.equal(number.value,'.375');assert.equal(slider.getAttribute('aria-valuetext'),'.375 rem');
 const unit=doc.querySelector('select');unit.value='px';unit.dispatchEvent(new dom.window.Event('change',{bubbles:true}));await tick();assert.equal(slider.max,'240');assert.equal(slider.validity.stepMismatch,false);slider.value='-1';slider.dispatchEvent(new dom.window.Event('input',{bubbles:true}));assert.equal(number.value,'-1');
 number.value='';number.dispatchEvent(new dom.window.Event('input',{bubbles:true}));await tick();assert.equal(number.value,'');assert.equal(slider.getAttribute('aria-valuetext'),'Automatisch');controller.destroy();dom.window.close();
});

test('newly rendered controls receive sliders and disabled or readonly fields retain their state',async()=>{
 const dom=new JSDOM('<main></main>'),doc=dom.window.document,controller=bindSpacingSliders(doc);doc.querySelector('main').innerHTML='<label><span>Abstand</span><input type="number" data-chrome-field="row.gap" value="24" min="0" max="80"></label>';
 await tick();const number=doc.querySelector('input[type=number]'),slider=doc.querySelector('[data-spacing-range]');assert.ok(slider);number.disabled=true;await tick();assert.equal(slider.disabled,true);number.disabled=false;number.readOnly=true;await tick();assert.equal(slider.disabled,true);number.readOnly=false;number.setAttribute('value','32');await tick();assert.equal(slider.value,'32');assert.equal(slider.disabled,false);
 controller.destroy();dom.window.close();
});

test('letter spacing keeps its number and unit without a slider and preserves fine values',async()=>{
 const dom=new JSDOM('<form id="wizard-form"><label><input type="number" name="h1LetterSpacing" min="-.1" max=".5" step="any" value="-.045"><select name="h1LetterSpacingUnit"><option value="em">em</option></select></label></form>'),doc=dom.window.document,controller=bindSpacingSliders(doc),number=doc.querySelector('input[type=number]'),slider=doc.querySelector('[data-spacing-range]');
 assert.equal(slider,null);assert.equal(doc.querySelector('[name="h1LetterSpacingUnit"]').value,'em');
 for(const value of [-.045,-.0375,-.027,.375,0,.15]){number.value=value;number.dispatchEvent(new dom.window.Event('input',{bubbles:true}));await tick();assert.equal(Number(number.value),value);assert.equal(doc.querySelector('[data-spacing-range]'),null);assert.equal(doc.querySelector('form').checkValidity(),true);}
 controller.destroy();dom.window.close();
});

test('small fractional spacing bounds and changed numeric limits stay authoritative',async()=>{
 const dom=new JSDOM('<label><span>Abstand</span><input type="number" name="buttonPaddingX" value=".15" min="-.1" max=".3" step=".005"><select name="buttonPaddingXUnit"><option>em</option></select></label>'),doc=dom.window.document,controller=bindSpacingSliders(doc),number=doc.querySelector('input[type=number]'),slider=doc.querySelector('[data-spacing-range]');
 assert.equal(slider.min,'-0.1');assert.equal(slider.max,'0.3');assert.equal(slider.step,'0.005');number.max='.2';await tick();assert.equal(slider.max,'0.2');controller.destroy();dom.window.close();
});
