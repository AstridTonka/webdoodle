import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {makeElement,newProject} from '../builder/core.mjs';
import {quickControls,paletteSwatches} from '../builder/inspector-quick.mjs';
import {collapseStyleGroups,styleGroup} from '../builder/inspector-groups.mjs';

const chips=html=>[...new JSDOM(html).window.document.querySelectorAll('[data-action="quick-set"]')].map(b=>({label:b.textContent,values:JSON.parse(b.dataset.quick),pressed:b.getAttribute('aria-pressed')}));

test('the quick bar offers the common settings per element type as one-click values',()=>{
 const settings=newProject().settings,heading=chips(quickControls(makeElement('heading',{fontSize:44,fontSizeUnit:'px',align:'center'}),{settings}));
 assert.deepEqual(heading.find(c=>c.label==='XL'),{label:'XL',values:{fontSize:44,fontSizeUnit:'px'},pressed:'true'});
 assert.equal(heading.find(c=>c.values.align==='center').pressed,'true');assert.ok(heading.some(c=>c.values.marginBottom===24));assert.ok(heading.some(c=>Object.hasOwn(c.values,'color')));
 const image=chips(quickControls(makeElement('image'),{settings}));assert.ok(image.some(c=>c.values.mediaFrame==='16/9'));assert.ok(image.some(c=>c.values.mediaFrame==='container'));assert.ok(image.some(c=>c.values.objectFit==='cover'));assert.ok(!image.some(c=>Object.hasOwn(c.values,'fontSize')));
 const button=chips(quickControls(makeElement('button'),{settings}));assert.ok(button.some(c=>c.values.buttonFullWidth===true));
 const flex=chips(quickControls(makeElement('flex-container'),{settings}));assert.ok(!flex.some(c=>Object.hasOwn(c.values,'containerGap')),'the gap lives in the Layout tab');assert.ok(flex.filter(c=>Object.hasOwn(c.values,'background')).every(c=>!c.values.background||c.values.backgroundType==='color'),'container backgrounds switch to a plain color');
 assert.ok(paletteSwatches(settings).length>=3);assert.equal(quickControls(null),'');
});

test('detail groups always start folded and follow one designer order',async()=>{
 const {orderStyleGroups}=await import('../builder/inspector-groups.mjs');
 const dom=new JSDOM('<div id="panel"></div>'),panel=dom.window.document.querySelector('#panel');
 panel.innerHTML=styleGroup('Eigenes CSS','<textarea data-field="element.customCSS"></textarea>',false)+styleGroup('Rahmen','<label><input type="checkbox" data-field="element.frameEnabled" checked></label>',false)+styleGroup('Galerie','<p>Galerie</p>',false)+styleGroup('Farben','<input data-field="element.color">')+styleGroup('Abstände','<input data-field="element.marginTop">',false)+styleGroup('Größe','<input data-field="element.elementHeight">');
 orderStyleGroups(panel);collapseStyleGroups(panel);
 const folds=[...panel.querySelectorAll('details.inspector-fold')];assert.deepEqual(folds.map(d=>d.dataset.group),['Größe','Abstände','Galerie','Farben','Rahmen','Eigenes CSS']);assert.ok(folds.every(d=>!d.open),'always folded');
 assert.equal(folds[4].querySelector('.fold-active'),null,'dots come from the data (fold-status), not from the markup');assert.equal(folds[3].querySelector('h3'),null);assert.ok(folds[3].querySelector('[data-field="element.color"]'));dom.window.close();
});

test('exact values move into their quick row, replaced controls leave the groups and empty groups vanish',async()=>{
 const {adoptQuickControls}=await import('../builder/inspector-quick.mjs');
 const dom=new JSDOM('<div id="panel"></div>'),panel=dom.window.document.querySelector('#panel');
 const e=makeElement('heading',{fontSize:37,fontSizeUnit:'px'});
 panel.innerHTML=quickControls(e,{settings:newProject().settings})+styleGroup('Farben','<div class="theme-color"><input class="theme-hex" data-field="element.color"></div>')+styleGroup('Schrift & Ausrichtung','<div class="field-row"><label class="field"><input data-field="element.fontSize"></label><label class="field"><select data-field="element.fontSizeUnit"></select></label></div><p class="small-note">Erklärung</p><label class="field"><select data-field="element.textCase"></select></label><label class="field"><select data-field="element.align"></select></label>');
 collapseStyleGroups(panel);adoptQuickControls(panel);
 const size=panel.querySelector('[data-quick-custom="element.fontSize"]');assert.ok(size.querySelector('[data-field="element.fontSizeUnit"]'),'size with its unit moved up');assert.equal(size.hidden,false,'37 px is no chip, so the exact value shows');
 assert.ok(panel.querySelector('[data-quick-custom="element.color"] [data-field="element.color"]'));assert.equal(panel.querySelector('[data-quick-custom="element.color"]').hidden,true);
 assert.equal(panel.querySelector('details[data-group="Farben"]'),null,'empty group removed');assert.equal(panel.querySelector('[data-field="element.align"]'),null,'alignment select replaced by the icons');assert.equal(panel.querySelector('.small-note'),null);
 const rest=panel.querySelector('details[data-group="Schrift & Ausrichtung"]');assert.ok(rest.querySelector('[data-field="element.textCase"]'));assert.equal(rest.querySelector('summary span').textContent,'Schrift');assert.ok(panel.querySelector('.finetuning-label'));
 assert.equal(panel.querySelector('[data-quick-custom="element.radius"]'),null,'rows without a control to adopt lose their … button');dom.window.close();
});

test('containers get "Schnell einrichten" in the layout tab that operates the existing fields',async()=>{
 const {layoutQuickControls,arrangeLayoutPanel,bindLayoutProxies}=await import('../builder/inspector-layout-quick.mjs');
 const proxies=html=>[...new JSDOM(html).window.document.querySelectorAll('[data-proxy]')].map(b=>({label:b.textContent,values:JSON.parse(b.dataset.proxy),pressed:b.getAttribute('aria-pressed')}));
 const flex=proxies(layoutQuickControls(makeElement('flex-container',{containerColumns:3,containerGap:32,containerRowGap:32})));
 assert.equal(flex.find(c=>c.label==='3').pressed,'true');assert.deepEqual(flex.find(c=>c.label==='L').values,{'element.containerGap':32,'element.containerRowGap':32});assert.equal(flex.find(c=>c.label==='L').pressed,'true');assert.ok(!flex.some(c=>Object.hasOwn(c.values,'element.containerAlign')),'vertical alignment comes once, from the columns row');
 const grid=proxies(layoutQuickControls(makeElement('grid-container')));assert.ok(grid.some(c=>c.values['element.containerMinRow']===160));assert.ok(!grid.some(c=>Object.hasOwn(c.values,'element.containerAlign')));assert.equal(layoutQuickControls(makeElement('text')),'');
 const dom=new JSDOM('<div id="inspector"><div class="inspector-panel" id="p"><label class="field"><span>Name</span><input data-field="element.name"></label><div class="panel-section-label">SPALTENLAYOUT</div><div class="flex-device-tabs"></div><label class="field"><select data-field="element.containerColumns"><option>2</option><option>3</option></select></label><div class="flex-ratio-choices"></div><div class="field-row"><label class="field"><input data-field="element.containerGap"></label><label class="field"><input data-field="element.containerRowGap"></label></div><label class="field"><select data-field="element.containerAlign"><option>stretch</option><option>center</option></select></label><p class="small-note">Hilfe</p><div class="panel-section-label">SPALTEN BEARBEITEN</div><div class="layout-cell-list"></div></div></div>'),doc=dom.window.document,panel=doc.querySelector('#p');
 arrangeLayoutPanel(panel,makeElement('flex-container',{containerColumns:2,containerGap:20,containerRowGap:20}));
 assert.ok(panel.querySelector('.layout-quick .flex-ratio-choices'),'ratio presets moved up');assert.ok(panel.querySelector('[data-layout-custom="gaps"] [data-field="element.containerGap"]'));assert.equal(panel.querySelector('[data-layout-custom="gaps"]').hidden,false,'20 px is no chip, so the exact value shows');
 assert.equal(panel.querySelector('.flex-device-tabs'),null);assert.ok(panel.querySelector('details.inspector-fold [data-field="element.containerColumns"]').closest('label').hidden);assert.equal(panel.querySelector('details.inspector-fold [data-field="element.containerAlign"]').closest('label').hidden,false,'the column height stays reachable in the fine tuning');assert.ok(panel.querySelector('.finetuning-label'));
 const changes=[];doc.addEventListener('change',event=>changes.push([event.target.dataset.field,event.target.value]));bindLayoutProxies(doc);
 [...panel.querySelectorAll('[data-proxy]')].find(b=>b.textContent==='3').click();
 assert.deepEqual(changes,[['element.containerColumns','3']]);assert.equal([...panel.querySelectorAll('[data-proxy]')].find(b=>b.textContent==='3').getAttribute('aria-pressed'),'true');dom.window.close();
});

test('column placement chips respect the direction, also when it is reversed',async()=>{
 const {cellLayoutQuick,axisValue}=await import('../builder/inspector-scope-quick.mjs');
 assert.equal(axisValue({cellDirection:'column-reverse'},'vertical','flex-start'),'flex-end','top in a reversed column');assert.equal(axisValue({cellDirection:'column-reverse'},'horizontal','flex-start'),'flex-start');
 assert.equal(axisValue({cellDirection:'row-reverse'},'horizontal','flex-end'),'flex-start');assert.equal(axisValue({cellDirection:'row'},'vertical','center'),'center');
 const doc=new JSDOM(cellLayoutQuick({cellDirection:'row',cellAlign:'center',cellJustify:'flex-start',align:'left',cellGap:16})).window.document,values=[...doc.querySelectorAll('[data-quick]')].map(b=>JSON.parse(b.dataset.quick));
 assert.ok(values.some(v=>v.cellAlign==='flex-end'),'in a row, vertical moves align-items');assert.ok(values.some(v=>v.cellJustify==='flex-end'),'and horizontal moves justify-content');assert.ok(!values.some(v=>v.cellJustify==='stretch'));
});

test('a column aligns its elements and their text together in one row',async()=>{
 const {cellLayoutQuick}=await import('../builder/inspector-scope-quick.mjs');
 const doc=new JSDOM(cellLayoutQuick({cellDirection:'column',cellAlign:'center',cellJustify:'flex-start',align:'center',cellGap:16})).window.document;
 const labels=[...doc.querySelectorAll('.quick-label')].map(l=>l.textContent);assert.deepEqual(labels,['Ausrichtung vertikal','Ausrichtung horizontal','Abstand']);
 const middle=[...doc.querySelectorAll('.quick-row')][1].querySelectorAll('.quick-chip')[1];assert.deepEqual(JSON.parse(middle.dataset.quick),{cellAlign:'center',align:'center'});assert.equal(middle.getAttribute('aria-pressed'),'true');
});

test('horizontal placement offers only left, center and right for one column and for all columns',async()=>{
 const {cellLayoutQuick,containerCellsQuick}=await import('../builder/inspector-scope-quick.mjs');
 const cell={cellDirection:'column',cellAlign:'stretch',cellJustify:'flex-start',align:'left',cellGap:16};
 for(const html of [cellLayoutQuick(cell),containerCellsQuick([cell])]){
  const dom=new JSDOM(html);
  const buttons=dom.window.document.querySelectorAll('.quick-row')[1].querySelectorAll('.quick-chip');
  assert.deepEqual([...buttons].map(b=>b.textContent),['Links','Mitte','Rechts']);
  assert.deepEqual([...buttons].map(b=>b.dataset.value??JSON.parse(b.dataset.quick).cellAlign),['flex-start','center','flex-end']);
  dom.window.close();
 }
 assert.equal(cell.cellAlign,'stretch');
});

test('shadows follow one naming scheme and corner groups are simply called "Ecken"',async()=>{
 const {shadowControls}=await import('../builder/visual-effects-ui.mjs'),{normalizeCell}=await import('../builder/layout-containers.mjs');
 const field=(label,key)=>`<label><input data-field="${key}"></label>`,labels=html=>[...new JSDOM(html).window.document.querySelectorAll('.shadow-toggle')].map(l=>l.textContent.trim());
 assert.deepEqual(labels(shadowControls(makeElement('heading'),{field})),['Schatten','Textschatten']);assert.deepEqual(labels(shadowControls(makeElement('flex-container'),{field,label:'Containerschatten',text:false})),['Containerschatten']);
 assert.doesNotMatch(shadowControls(makeElement('image'),{field,text:false}),/Elementschatten|aktivieren/);
 const dom=new JSDOM('<div id="p"></div>'),panel=dom.window.document.querySelector('#p');panel.innerHTML=styleGroup('Rundungen','<input data-field="element.radius">')+styleGroup('Rahmen','<div class="panel-section-label">RAHMEN</div><label><input type="checkbox" data-field="element.frameEnabled"></label>',false);collapseStyleGroups(panel);
 assert.equal(panel.querySelector('details[data-group="Rundungen"] summary span').textContent,'Ecken');assert.equal(panel.querySelector('details[data-group="Rahmen"] .panel-section-label'),null,'no heading repeating the group name');
 const cell=normalizeCell({radiusMode:'individual',radiusTopLeft:30,radiusBottomRight:12},0,2);assert.equal(cell.radiusMode,'individual');assert.equal(cell.radiusTopLeft,30);assert.equal(cell.radiusBottomRight,12);assert.equal(normalizeCell({radius:9},0,2).radiusTopRight,9);dom.window.close();
});

test('open fine-tuning groups stay open while editing the same target and start closed for the next',async()=>{
 const {restoreFolds,bindFoldMemory}=await import('../builder/inspector-groups.mjs');
 const dom=new JSDOM('<div id="inspector"></div>'),doc=dom.window.document,root=doc.querySelector('#inspector');bindFoldMemory(doc);
 const render=()=>{root.innerHTML='<details class="inspector-fold" data-group="Rahmen"><summary><span>Rahmen</span></summary></details><details class="inspector-fold" data-group="Schatten"><summary><span>Schatten</span></summary></details>';};
 render();restoreFolds(root,'a');const fold=root.querySelector('[data-group="Rahmen"]');fold.open=true;fold.dispatchEvent(new dom.window.Event('toggle'));
 render();restoreFolds(root,'a');assert.equal(root.querySelector('[data-group="Rahmen"]').open,true,'re-rendered after a change: still open');assert.equal(root.querySelector('[data-group="Schatten"]').open,false);
 render();restoreFolds(root,'b');assert.equal(root.querySelector('[data-group="Rahmen"]').open,false,'another element starts folded');dom.window.close();
});

test('a dot marks groups whose settings differ from the standard, with a reset for exactly those',async()=>{
 const {markFolds,changedKeys,foldDefaults}=await import('../builder/fold-status.mjs');
 const dom=new JSDOM('<div id="r"></div>'),root=dom.window.document.querySelector('#r');
 const render=()=>{root.innerHTML='<details class="inspector-fold" data-group="Abstände"><summary><span>Abstände</span></summary><div class="inspector-fold-body"><input data-field="element.padding"><input data-field="element.marginBottom"></div></details><details class="inspector-fold" data-group="Rahmen"><summary><span>Rahmen</span></summary><div class="inspector-fold-body"><input data-field="element.frameEnabled"><div hidden><input data-field="element.frameColor"></div></div></details><details class="inspector-fold content-fold" data-group="Button-Icon"><summary><span>Icon</span></summary><div class="inspector-fold-body"><input data-field="element.buttonIcon"></div></details>';};
 const heading=makeElement('heading',{padding:16});render();markFolds(root,{scope:'element',target:heading,view:heading});
 assert.ok(root.querySelector('[data-group="Abstände"] .fold-active'));assert.equal(root.querySelector('[data-group="Rahmen"] .fold-active'),null,'untouched groups stay plain');
 assert.deepEqual(JSON.parse(root.querySelector('[data-group="Abstände"] .fold-reset').dataset.keys),['padding']);assert.equal(root.querySelector('[data-group="Button-Icon"] .fold-reset'),null,'content folds keep their own logic');
 const mobile=makeElement('heading',{responsive:{mobile:{marginBottom:8}}});render();markFolds(root,{scope:'element',target:mobile,view:mobile,device:'mobile'});
 assert.equal(root.querySelector('[data-group="Abstände"] .fold-reset').textContent,'Mobil-Werte entfernen');assert.match(root.querySelector('[data-group="Abstände"] .fold-active').title,/Mobil/);
 assert.deepEqual(changedKeys(['padding','marginBottom'],{target:mobile,view:mobile,defaults:foldDefaults('element',mobile),device:'mobile'}),['marginBottom']);
 assert.equal(foldDefaults('section',null).padding,56);assert.equal(foldDefaults('element',{type:'layout-cell',slot:1},{columns:2}).cellGap,16);dom.window.close();
});

test('a layer in an Ebenen container chooses its place in the quick bar, the fold below keeps only the details',async()=>{
 const {childPlacementControls}=await import('../builder/layout-container-ui.mjs'),{makeSection}=await import('../builder/core.mjs');
 const settings=newProject().settings,stack=makeElement('stack-container'),layer=makeElement('text',{parentId:stack.id,stackAnchor:'bottom-center',stackX:10,stackY:10,stackWidth:80,stackHeight:0});
 const doc=new JSDOM(quickControls(layer,{settings,layer:true})).window.document,row=doc.querySelector('.quick-row-position');
 assert.ok(row,'a Position row comes first in the quick bar');
 assert.equal(doc.querySelector('.quick-row'),row);
 assert.equal(row.querySelectorAll('.stack-anchor [data-action="stack-anchor"]').length,9);
 assert.equal(row.querySelector('.stack-anchor [aria-pressed="true"]').dataset.anchor,'bottom-center');
 assert.equal(row.querySelector('.quick-chip[data-anchor="free"]').getAttribute('aria-pressed'),'false');
 assert.equal(new JSDOM(quickControls(makeElement('text'),{settings})).window.document.querySelector('.quick-row-position'),null,'only for layers');
 const field=(label,path,value)=>`<label>${label}<input data-field="${path}" value="${value}"></label>`,section=makeSection('Ebenen',{elements:[stack,layer]});
 const fold=childPlacementControls(layer,section,{field,select:()=>''});
 assert.doesNotMatch(fold,/class="stack-anchor"|stack-anchor-free/,'the nine places are not shown twice');
 assert.match(fold,/Abstand nach unten \(%\)/,'distance, size and stacking order stay in the fold');assert.match(fold,/Ganze Fläche/);
});

test('the stacking order of a layer is changed in the quick bar: to the front, one step, to the back',async()=>{
 const {restackLayers,stackRank}=await import('../builder/stack-layout.mjs');
 const layers=[{id:'wolken',z:1},{id:'titel',z:2},{id:'berge',z:3},{id:'button',z:5}],order=list=>list.sort((a,b)=>a.z-b.z).map(l=>l.id).join(' < ');
 assert.equal(order(restackLayers(layers,'wolken','front')),'titel < berge < button < wolken');
 assert.equal(order(restackLayers(layers,'button','back')),'button < wolken < titel < berge');
 assert.equal(order(restackLayers(layers,'titel','forward')),'wolken < berge < titel < button');
 assert.equal(order(restackLayers(layers,'titel','backward')),'titel < wolken < berge < button');
 assert.deepEqual(restackLayers(layers,'button','front').map(l=>l.z),[1,2,3,4],'z-indexes become 1…n');
 assert.equal(restackLayers(layers,'fehlt','front'),null);
 assert.deepEqual(stackRank(layers,'button'),{rank:1,count:4});assert.deepEqual(stackRank(layers,'wolken'),{rank:4,count:4});
 const settings=newProject().settings,layer=makeElement('text',{stackZ:5,stackX:0,stackY:0,stackWidth:80,stackHeight:0});
 const front=new JSDOM(quickControls(layer,{settings,layer:{rank:1,count:4}})).window.document,row=front.querySelector('.quick-row-order');
 assert.match(row.querySelector('.quick-label').textContent,/1 von 4/);
 assert.deepEqual([...row.querySelectorAll('[data-action="stack-order"]')].map(b=>[b.dataset.order,b.disabled]),[['front',true],['forward',true],['backward',false],['back',false]],'the frontmost layer cannot move further forward');
 const back=new JSDOM(quickControls(layer,{settings,layer:{rank:4,count:4}})).window.document;
 assert.deepEqual([...back.querySelectorAll('[data-action="stack-order"]')].map(b=>b.disabled),[false,false,true,true]);
});

test('galleries laid out in columns offer their number for the device being edited',()=>{
 const columns=(galleryLayout,device)=>chips(quickControls(makeElement('slider',{galleryLayout,galleryColumns:4,galleryTabletColumns:2,galleryMobileColumns:1}),{device})).filter(c=>Object.keys(c.values).some(key=>/Columns$/.test(key)));
 for(const layout of ['grid','masonry','carousel','tiles','mosaic'])for(const [device,key,count,active] of [['desktop','galleryColumns',6,'4'],['tablet','galleryTabletColumns',6,'2'],['mobile','galleryMobileColumns',4,'1']]){
  const list=columns(layout,device);assert.equal(list.length,count);assert.deepEqual(list.filter(c=>c.pressed==='true').map(c=>c.label),[active]);assert.ok(list.every(c=>c.values[key]===Number(c.label)));
 }
 for(const layout of ['slider','thumbnails','fluid'])assert.equal(columns(layout,'desktop').length,0);
});
