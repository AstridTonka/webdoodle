import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM,VirtualConsole} from 'jsdom';
import {newProject,normalizeProject,makeSection,makeElement,websiteFiles,palette} from '../builder/core.mjs';
import {ensureCell} from '../builder/layout-containers.mjs';
import {googleFontCatalog} from '../builder/google-fonts.mjs';
import {wizardStepIndex} from '../builder/wizard.mjs';
import {syncContainerGuides} from '../builder/layout-container-ui.mjs';
import {layoutFixture} from './fixtures/ai-layout.mjs';
import {encodeProjectDraft} from '../builder/project-draft.mjs';
import {newChromeLayout} from '../builder/site-chrome.mjs';
import {mockLocalServices} from './fixtures/local-services.mjs';
import {readFileSync as readSiteCSS} from 'node:fs';
import {bounceForPeak} from '../builder/motion-effects.mjs';
// Real base styles: the export drops custom properties that no rule reads.
const siteCSS=readSiteCSS(new URL('../builder/site.css',import.meta.url),'utf8');

let instance=0;
async function studio(t,{fresh=false,prepare,restore,backups=[]}={}){
 const errors=[],virtualConsole=new VirtualConsole(),localServices=mockLocalServices();for(const backup of backups)localServices.addBackup(backup.name,backup.body,backup.createdAt);virtualConsole.on('jsdomError',error=>errors.push(error));
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
 const dom=new JSDOM(html,{url:'http://localhost:5500/index.html',pretendToBeVisual:true,virtualConsole}),window=dom.window;
 const initial=newProject();Object.assign(initial.settings,{formRecipient:'postfach@example.org'});prepare?.(initial);if(!fresh){initial.settings.brand='Meine Testfirma';initial.settings.title='Meine Testfirma – Website';window.localStorage.setItem('raster-studio-project-v1',JSON.stringify(initial));}
 restore?.(window,initial);
 const names=['window','document','localStorage','FormData','Event','FileReader','DOMParser','XMLSerializer','Image','getComputedStyle','requestAnimationFrame','fetch','setTimeout','clearTimeout'];
 const originals=Object.fromEntries(names.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)])),timers=new Set(),nativeSetTimeout=globalThis.setTimeout,nativeClearTimeout=globalThis.clearTimeout;
 const trackedTimeout=(fn,ms,...args)=>{const timer=nativeSetTimeout(fn,ms,...args);timers.add(timer);return timer;};
 const globals={window,document:window.document,localStorage:window.localStorage,FormData:window.FormData,Event:window.Event,FileReader:window.FileReader,DOMParser:window.DOMParser,XMLSerializer:window.XMLSerializer,Image:window.Image,getComputedStyle:window.getComputedStyle.bind(window),requestAnimationFrame:fn=>trackedTimeout(fn,0),setTimeout:trackedTimeout,clearTimeout:nativeClearTimeout,fetch:async(url,options)=>localServices.response(url,options)||({ok:true,text:()=>readFile(url,'utf8'),arrayBuffer:async()=>{const buffer=await readFile(url);return buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength);}})};
 for(const [key,value]of Object.entries(globals))Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
 t.after(()=>{for(const timer of timers)nativeClearTimeout(timer);window.close();for(const key of names){if(originals[key])Object.defineProperty(globalThis,key,originals[key]);else delete globalThis[key];}});
 await import(`../builder/app.mjs?dom-test=${++instance}`);
 if(fresh||initial.wizardDraft)await new Promise(resolve=>nativeSetTimeout(resolve,240));
 const doc=window.document;
 const find=selector=>{const element=doc.querySelector(selector);assert.ok(element,`Missing control: ${selector}`);return element;};
 const click=selector=>{if(!doc.querySelector(selector)&&/^\[data-tab="(?:pages|news|navigation)"\]$/.test(selector))find('[data-tab="settings"]').click();find(selector).click();};
 const set=(selector,value)=>{const el=find(selector);el.focus();el.value=String(value);el.dispatchEvent(new window.Event('input',{bubbles:true}));el.dispatchEvent(new window.Event('change',{bubbles:true}));return el;};
 const stored=()=>{const value=JSON.parse(window.localStorage.getItem('raster-studio-project-v1'));return value?.cacheVersion===1?value.project:value;};
 const submit=()=>{const form=find('#wizard-form');assert.equal(form.checkValidity(),true,'Wizard fields should be valid');form.dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));};
 const goTo=stage=>{const target=wizardStepIndex(stage);assert.ok(target>=0);while(Number(find('#wizard-form').dataset.wizardStep)<target)submit();while(Number(find('#wizard-form').dataset.wizardStep)>target)click('[data-action="wizard-back"]');};
 const finishSetup=()=>{if(doc.querySelector('[data-action="wizard-apply"]'))click('[data-action="wizard-apply"]');else submit();};
 const previewHTML=async()=>{for(let i=0;i<100;i++){const html=localServices.documents.get(doc.querySelector('#preview-frame')?.src);if(html)return html;await new Promise(resolve=>setImmediate(resolve));}assert.fail('Isolated preview was not published');};
 return {dom,doc,window,initial,find,click,set,stored,submit,goTo,finishSetup,errors,previewHTML,localServices};
}

test('free slider edits arbitrary slide contents, copies, reorders, removes and undoes changes',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="content-slider"]');
 const section=()=>s.stored().pages[0].sections.at(-1),slider=()=>section().elements[0],id=slider().id;
 assert.equal(slider().containerCells.length,2);assert.match(s.find('#inspector .selected-type').textContent,/Freier Slider/);assert.equal(s.find('.inspector-header h2').textContent,'Eigenschaften');
 s.click('[data-layout-cell="1"]');s.set('[data-field="element.name"]','Kundenstimme');s.click('[data-type="text"]');
 const text=()=>section().elements.find(e=>e.type==='text');assert.equal(text().parentId,id);assert.equal(text().slot,1);
 s.click(`[data-action="layout-select-parent"][data-id="${id}"]`);s.click('[data-inspector-tab="content"]');s.click('[data-action="content-slide-move"][data-slot="1"][data-delta="-1"]');assert.equal(text().slot,0);assert.equal(slider().containerCells[0].name,'Kundenstimme');
 s.click('[data-action="content-slide-copy"][data-slot="0"]');assert.equal(slider().containerCells.length,3);assert.equal(section().elements.filter(e=>e.type==='text').length,2);
 s.click('[data-action="content-slide-remove"][data-slot="1"]');assert.equal(slider().containerCells.length,2);assert.equal(section().elements.filter(e=>e.type==='text').length,1);
 s.click('[data-action="undo"]');assert.equal(slider().containerCells.length,3);s.click('[data-action="redo"]');assert.equal(slider().containerCells.length,2);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);s.click('[data-tab="elements"]');s.click('[data-action="content-slide-add"]');assert.equal(slider().containerCells.length,3);s.click('[data-type="button"]');assert.equal(section().elements.at(-1).slot,2);
 s.click(`[data-action="layout-select-parent"][data-id="${id}"]`);s.click('[data-inspector-tab="style"]');s.set('[data-field="element.sliderArrowColor"]','#123456');s.click('[data-inspector-tab="motion"]');s.set('[data-field="element.sliderTransition"]','slide');s.click('[data-field="element.sliderAutoplay"]');assert.equal(slider().sliderArrowColor,'#123456');assert.equal(slider().sliderTransition,'slide');assert.equal(slider().sliderAutoplay,true);
 const doc=await mountCanvas(s),root=doc.querySelector('[data-content-slider]');root.querySelector(':scope > .slider-dots [data-slide-to="0"]').click();root.querySelector(':scope > [data-next]').click();assert.equal(root.querySelectorAll(':scope > .slider-viewport > .slide')[0].hidden,true);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${text().id}"]`);assert.equal(doc.querySelector('[data-content-slider] > .slider-viewport > .slide').hidden,false);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('page search engine switches default to visible and follow and save independently',async t=>{
 const s=await studio(t);s.click('.rail [data-tab="settings"]');s.click('[data-action="page-seo"]');const form=s.find('#page-edit-form');
 assert.equal(s.find('[name="seo.visible"]').checked,true);assert.equal(s.find('[name="seo.noFollow"]').checked,false);assert.equal(s.find('[name="seo.visible"]').closest('details'),null);assert.ok(s.find('[name="seo.noFollow"]').closest('details.page-seo-expert'));assert.equal(s.find('.page-seo-expert').open,false);
 s.click('[name="seo.noFollow"]');s.set('[name="seo.topics"]','Beratung, Design');form.dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));
 let p=s.stored(),doc=new JSDOM(websiteFiles(p,siteCSS,'')['index.html']);assert.equal(doc.window.document.querySelector('meta[name="robots"]').content,'index, nofollow');assert.equal(doc.window.document.querySelector('meta[name="keywords"]').content,'Beratung, Design');doc.window.close();
 s.click('[data-action="page-seo"]');s.click('[name="seo.noFollow"]');s.click('[name="seo.visible"]');s.find('#page-edit-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));p=s.stored();doc=new JSDOM(websiteFiles(p,siteCSS,'')['index.html']);assert.equal(doc.window.document.querySelector('meta[name="robots"]').content,'noindex, follow');doc.window.close();assert.deepEqual(s.errors,[]);
});

test('planner flyout spacing units and typography percentages survive device changes and export',async t=>{
 const s=await studio(t),tick=()=>new Promise(resolve=>setImmediate(resolve));s.click('[data-tab="pages"]');s.click('[data-action="manage-structure"]');await tick();
 s.set('[data-structure-nav-field="submenuPaddingUnit"]','rem');s.set('[data-structure-nav-field="submenuPadding"]',1.25);assert.equal(s.stored().navigation.submenuPadding,1.25);assert.equal(s.stored().navigation.submenuPaddingUnit,'rem');
 s.click('[data-structure-action="design-device"][data-preview-device="mobile"]');await tick();s.set('[data-structure-nav-field="submenuGapUnit"]','vw');s.set('[data-structure-nav-field="submenuGap"]',2.75);s.click('[data-structure-action="design-device"][data-preview-device="desktop"]');await tick();assert.equal(s.find('[data-structure-nav-field="submenuPaddingUnit"]').value,'rem');assert.equal(s.stored().navigation.responsive.mobile.submenuGapUnit,'vw');s.click('.modal-close');
 s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');assert.equal(s.doc.querySelector('[data-field="settings.bodyLetterSpacingUnit"]'),null);s.set('[data-field="settings.bodyLetterSpacing"]',0.5);const p=s.stored(),files=websiteFiles(p,siteCSS,'');assert.equal(p.settings.bodyLetterSpacingUnit,'px');assert.match(files['css/site.css'],/--body-tracking:\s*0.5px/);assert.deepEqual(normalizeProject(p),p);assert.deepEqual(s.errors,[]);
});

test('relative spacing units persist in section, header, footer, gallery and navigation controls',async t=>{
 const s=await studio(t),tick=()=>new Promise(resolve=>setImmediate(resolve));
 const set=async(selector,value)=>{await tick();s.set(selector,value);await tick();};
 const sectionID=s.stored().pages[0].sections[0].id;s.click('[data-tab="layers"]');s.click(`[data-action="select-section"][data-id="${sectionID}"]`);
 await set('[data-field="section.gapUnit"]','rem');await set('[data-field="section.gap"]',1.25);s.click('[data-device="mobile"]');await set('[data-field="section.gapUnit"]','vw');await set('[data-field="section.gap"]',2.5);let section=s.stored().pages[0].sections[0];assert.equal(section.gap,1.25);assert.equal(section.gapUnit,'rem');assert.equal(section.responsive.mobile.gapUnit,'vw');assert.equal(section.responsive.mobile.gap,2.5);
 s.click('[data-device="desktop"]');s.click('.rail [data-tab="settings"]');s.click('[data-action="chrome-header"]');await set('[data-chrome-field="row.paddingXUnit"]','%');await set('[data-chrome-field="row.paddingX"]',3.5);await set('[data-chrome-field="row.gapUnit"]','rem');await set('[data-chrome-field="row.gap"]',1.5);s.click('[data-chrome-action="add"][data-chrome-type="button"]');s.click('[data-chrome-action="panel"][data-panel="design"]');await set('[data-chrome-field="style.paddingYUnit"]','em');await set('[data-chrome-field="style.paddingY"]',.75);s.click('[data-chrome-action="done"]');s.click('[data-action="chrome-header"]');await tick();assert.equal(s.find('[data-chrome-field="row.paddingXUnit"]').value,'%');assert.equal(s.find('[data-chrome-field="row.gapUnit"]').value,'rem');assert.equal(s.stored().settings.headerBuilder.rows[0].zones.left.at(-1).style.paddingY,.75);s.click('[data-chrome-action="done"]');
 s.click('[data-action="chrome-footer"]');s.click('[data-chrome-action="add"][data-chrome-type="spacer"]');await set('[data-chrome-field="block.widthUnit"]','rem');await set('[data-chrome-field="block.width"]',2.5);assert.equal(s.stored().settings.footerBuilder.rows[0].zones.left.at(-1).widthUnit,'rem');s.click('[data-chrome-action="done"]');
 s.click('[data-tab="navigation"]');s.click('[data-nav-panel="header"]');await set('[data-nav-field="gapUnit"]','rem');await set('[data-nav-field="gap"]',1.375);assert.equal(s.stored().navigation.gap,1.375);assert.equal(s.stored().navigation.gapUnit,'rem');
 s.click('[data-tab="elements"]');s.click('[data-action="add-element"][data-type="slider"]');await set('[data-field="element.galleryGapUnit"]','em');await set('[data-field="element.galleryGap"]',1.5);const id=s.stored().pages[0].sections[0].elements.at(-1).id;s.click('[data-device="mobile"]');await set('[data-field="element.galleryGapUnit"]','vw');await set('[data-field="element.galleryGap"]',2.25);const gallery=s.stored().pages[0].sections[0].elements.find(e=>e.id===id);assert.equal(gallery.galleryGapUnit,'em');assert.equal(gallery.responsive.mobile.galleryGapUnit,'vw');assert.equal(gallery.responsive.mobile.galleryGap,2.25);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('spacing sliders edit header and footer values with one undo step and responsive inheritance',async t=>{
 const s=await studio(t),tick=()=>new Promise(resolve=>setImmediate(resolve));
 const slide=async(selector,values)=>{await tick();const number=s.find(selector),slider=number.closest('[data-spacing-range-control]').querySelector('[data-spacing-range]');for(const value of values){slider.value=String(value);slider.dispatchEvent(new s.window.Event('input',{bubbles:true}));}slider.dispatchEvent(new s.window.Event('change',{bubbles:true}));await tick();};
 s.click('.rail [data-tab="settings"]');s.click('[data-action="chrome-header"]');await slide('[data-chrome-field="row.gap"]',[21,24,32]);assert.equal(s.stored().settings.headerBuilder.rows[0].gap,32);s.click('[data-chrome-action="undo"]');assert.equal(s.stored().settings.headerBuilder,null);s.click('[data-chrome-action="redo"]');assert.equal(s.stored().settings.headerBuilder.rows[0].gap,32);s.click('[data-chrome-action="done"]');
 s.click('[data-action="chrome-footer"]');s.click('[data-chrome-action="add"][data-chrome-type="button"]');s.click('[data-chrome-action="panel"][data-panel="design"]');await tick();assert.equal(s.find('[data-chrome-field="style.paddingX"]').value,'');await slide('[data-chrome-field="style.paddingX"]',[18]);s.click('[data-chrome-action="device"][data-value="mobile"]');await slide('[data-chrome-field="style.paddingX"]',[9]);
 const block=()=>s.stored().settings.footerBuilder.rows[0].zones.left.at(-1);assert.equal(block().style.paddingX,18);assert.equal(block().responsive.mobile.paddingX,9);s.click('[data-chrome-action="reset-block-style"]');await tick();assert.equal(s.find('[data-chrome-field="style.paddingX"]').value,'18');assert.equal(s.find('[data-chrome-field="style.paddingX"]').closest('[data-spacing-range-control]').querySelector('input[type=range]').value,'18');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('spacing sliders cover containers, navigation units, design settings and wizard forms',async t=>{
 const s=await studio(t),tick=()=>new Promise(resolve=>setImmediate(resolve));
 const slide=async(selector,value)=>{await tick();const number=s.find(selector),slider=number.closest('[data-spacing-range-control]').querySelector('[data-spacing-range]');slider.value=String(value);slider.dispatchEvent(new s.window.Event('input',{bubbles:true}));slider.dispatchEvent(new s.window.Event('change',{bubbles:true}));await tick();};
 s.click('[data-action="add-element"][data-type="flex-container"]');await slide('[data-field="element.containerGap"]',28);assert.equal(s.stored().pages[0].sections[0].elements.at(-1).containerGap,28);
 s.click('[data-tab="navigation"]');s.click('[data-nav-panel="header"]');await slide('[data-nav-field="gap"]',36);assert.equal(s.stored().navigation.gap,36);s.set('[data-nav-field="paddingXUnit"]','rem');await slide('[data-nav-field="paddingX"]',2.75);assert.equal(s.stored().navigation.paddingX,2.75);assert.equal(s.stored().navigation.paddingXUnit,'rem');
 s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');await slide('[data-field="settings.buttonPaddingX"]',30);assert.equal(s.stored().settings.buttonPaddingX,30);
 s.click('[data-tab="design"]');s.click('[data-action="setup-stage"][data-stage="buttons"]');await slide('#wizard-form [name="buttonPaddingY"]',22);s.finishSetup();assert.equal(s.stored().settings.buttonPaddingY,22);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('page SEO edits persist separately with live previews, local suggestions, validation and undo',async t=>{
 const s=await studio(t,{prepare:p=>{p.settings.siteUrl='https://example.org/';p.settings.description='Globale Beschreibung';p.pages.push({id:'seo-team',name:'Unser Team',slug:'team',sections:[{...p.pages[0].sections[0],elements:[{...p.pages[0].sections[0].elements[0],type:'text',textMode:'text',text:'Wir beraten persönlich und arbeiten gemeinsam.'}]}]});}});
 s.click('[data-tab="pages"]');s.click('[data-action="edit-page"][data-id="seo-team"]');
 assert.equal(s.find('[data-seo-preview-title]').textContent,'Unser Team · Meine Testfirma');assert.equal(s.find('[data-seo-preview-description]').textContent,'Globale Beschreibung');
 assert.equal(s.find('[data-seo-meter="title"] small').textContent,'Automatisch: 28 Zeichen · etwas kurz, hier ist noch Platz');assert.equal(s.find('[data-seo-meter="title"]').dataset.state,'short');
 s.set('[name="seo.title"]','Menschen im Studio');assert.equal(s.find('[data-seo-meter="title"] small').textContent,'18 Zeichen · etwas kurz, hier ist noch Platz');s.set('[name="seo.title"]','Menschen im Studio · Persönliche Beratung · Meine Testfirma');assert.equal(s.find('[data-seo-meter="title"]').dataset.state,'good');s.set('[name="seo.title"]','Menschen im Studio');s.set('[name="seo.summary"]','Das Team stellt sich vor.');s.click('[data-seo-suggest]');assert.equal(s.find('[name="seo.description"]').value,'');s.click('[data-use-seo="description"]');s.click('[data-apply-seo]');assert.equal(s.find('[name="seo.title"]').value,'Menschen im Studio');assert.equal(s.find('[name="seo.summary"]').value,'Das Team stellt sich vor.');assert.match(s.find('[name="seo.description"]').value,/Wir beraten persönlich/);
 s.set('[name="seo.lang"]','en-GB');s.set('[name="seo.type"]','AboutPage');s.set('[name="seo.topics"]','Team, Beratung');s.set('[name="seo.image"]','https://user:pass@example.org/bild.jpg');assert.equal(s.find('[name="seo.image"]').checkValidity(),false);
 s.find('#page-edit-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(s.stored().pages[1].seo,undefined);assert.ok(s.doc.querySelector('#page-edit-form'));
 s.set('[name="seo.image"]','https://example.org/team.jpg');s.click('[name="seo.visible"]');s.find('#page-edit-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));
 let p=s.stored();assert.equal(p.pages[1].name,'Unser Team');assert.equal(p.pages[1].seo.title,'Menschen im Studio');assert.equal(p.pages[1].seo.lang,'en-GB');assert.equal(p.pages[1].seo.noIndex,true);assert.equal(p.pages[0].seo,undefined);assert.deepEqual(normalizeProject(p),p);
 const files=websiteFiles(p,siteCSS,''),dom=new JSDOM(files['team.html']);assert.equal(dom.window.document.title,'Menschen im Studio');assert.equal(dom.window.document.querySelector('meta[name=robots]').content,'noindex, follow');assert.ok(!files['sitemap.xml'].includes('team.html'));dom.window.close();
 s.click('[data-action="undo"]');assert.equal(s.stored().pages[1].seo,undefined);s.click('[data-action="redo"]');assert.equal(s.stored().pages[1].seo.summary,'Das Team stellt sich vor.');s.click('[data-action="edit-page"][data-id="seo-team"]');assert.equal(s.find('[name="seo.title"]').value,'Menschen im Studio');s.click('.modal-backdrop');assert.ok(s.doc.querySelector('#page-edit-form'));s.click('.modal-close');
 s.click('.rail [data-tab="settings"]');s.click('[data-action="page-seo"]');assert.equal(s.find('#page-edit-form').dataset.pageId,s.initial.pages[0].id);assert.equal(s.find('[name="slug"]').readOnly,true);assert.deepEqual(s.errors,[]);
});

test('newer local snapshots recover instead of being overwritten by an older project archive',async t=>{
 const s=await studio(t,{restore:(window,initial)=>{
  const older=structuredClone(initial);older.settings.brand='Veralteter Stand';window.localStorage.setItem('webdoodle-projects-v1',JSON.stringify([{id:'recovered-draft',name:'Mein Projekt',createdAt:50,updatedAt:100,project:older}]));
  window.localStorage.setItem('raster-studio-project-v1',encodeProjectDraft(initial,'recovered-draft',200));window.localStorage.setItem('webdoodle-active-project','wrong-old-id');
 }});
 assert.equal(s.find('#project-name').textContent,'Meine Testfirma');assert.equal(s.stored().settings.brand,'Meine Testfirma');s.click('[data-action="add-element"][data-type="heading"]');
 const cached=JSON.parse(s.window.localStorage.getItem('raster-studio-project-v1'));assert.equal(cached.id,'recovered-draft');assert.ok(cached.updatedAt>200);assert.equal(cached.project.settings.brand,'Meine Testfirma');assert.deepEqual(s.errors,[]);
});

test('structure menu design edits opacity, gradient stops and responsive flyouts in the planner',async t=>{
 const s=await studio(t,{prepare:p=>{p.pages.push({id:'design-team',name:'Team',slug:'team',sections:[]});p.navigation.mode='custom';p.navigation.items=[{id:'design-root',type:'page',pageId:p.pages[0].id,label:'',appearance:'link',icon:'home'},{id:'design-child',type:'page',pageId:'design-team',parentId:'design-root',label:'',appearance:'link',icon:'users'}];}});
 s.click('[data-tab="pages"]');s.click('[data-action="manage-structure"]');
 s.click('[data-structure-action="view"][data-view="preview"]');
 const mount=async()=>{const frame=s.find('[data-structure-preview]'),doc=frame.contentDocument;doc.open();doc.write(frame.srcdoc);doc.close();await new Promise(resolve=>setImmediate(resolve));frame.onload?.();return doc;};
 let doc=await mount();s.set('[data-structure-nav-field="fontSize"]',20);s.set('[data-structure-nav-field="iconColor"]','#ff000080');s.set('[data-structure-nav-field="background.color"]','#12345680');
 s.set('[data-structure-nav-field="submenuRadius"]',0);assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-submenu-radius'),'0px');s.set('[data-structure-nav-field="submenuRadius"]',28);assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-submenu-radius'),'28px');
 assert.equal(s.stored().navigation.fontSize,20);assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-icon-color'),'#ff000080');assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-background'),'#12345680');
 s.set('[data-color-field="background.color"]>.theme-color-opacity [data-color-alpha]',35);assert.equal(s.stored().navigation.background.color,'#12345659');
 s.set('[data-structure-nav-field="submenuBackground.type"]','gradient');s.set('[data-structure-nav-field="submenuBackground.gradientMode"]','radial');
 const gradient='[data-structure-background="submenuBackground"]';s.set(`${gradient} [data-color-value]`,'#abcdef40');s.click(`${gradient} [data-gradient-add]`);s.set(`${gradient} [data-gradient-position]`,37.5);
 assert.equal(s.stored().navigation.submenuBackground.stops.length,3);assert.ok(s.stored().navigation.submenuBackground.stops.some(stop=>stop.position===37.5));assert.equal(s.stored().navigation.submenuBackground.gradientMode,'radial');
 s.set('[data-structure-nav-field="submenuFontSize"]',23);s.set('[data-structure-nav-field="submenuIconColor"]','#00ff0080');s.set('[data-structure-nav-field="submenuWidth"]',340);
 doc=await mount();assert.match(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-submenu-background'),/^radial-gradient/);assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-submenu-width'),'340px');
 s.click('.structure-preview-tools [data-structure-action="design-device"][data-preview-device="mobile"]');s.set('[data-structure-nav-field="submenuBackground.type"]','transparent');s.set('[data-structure-nav-field="submenuFontSize"]',27);
 assert.equal(s.stored().navigation.submenuFontSize,23);assert.equal(s.stored().navigation.responsive.mobile.submenuFontSize,27);assert.equal(s.stored().navigation.submenuBackground.type,'gradient');assert.equal(s.stored().navigation.responsive.mobile.submenuBackground.type,'transparent');
 s.set('[data-structure-nav-field="submenuRadius"]',8);assert.equal(s.stored().navigation.submenuRadius,28);assert.equal(s.stored().navigation.responsive.mobile.submenuRadius,8);
 s.click('[data-structure-action="select"][data-id="design-child"]');s.set('[data-structure-item-field="iconColor"]','#44556680');s.set('[data-structure-item-field="fontSize"]',22);doc=await mount();
 assert.equal(doc.querySelector('[data-navigation]').dataset.navDevice,'mobile');assert.equal(doc.querySelector('a[href="team.html"]').style.getPropertyValue('--nav-item-icon'),'#44556680');assert.equal(doc.querySelector('a[href="team.html"]').style.getPropertyValue('--nav-item-font-size'),'22px');
 s.click('[data-structure-action="undo"]');assert.equal(s.stored().navigation.items.find(item=>item.id==='design-child').fontSize,undefined);s.click('[data-structure-action="redo"]');assert.equal(s.stored().navigation.items.find(item=>item.id==='design-child').fontSize,22);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('menu font selection updates the canvas and planner with responsive undoable choices',async t=>{
 const s=await studio(t,{prepare:p=>{p.settings.headingFont='editorial';p.settings.h3Font='custom-brand';p.settings.customFonts=[{id:'brand',name:'Brand Sans',data:'data:font/woff2;base64,d09GMg=='}];}}),doc=await mountCanvas(s);
 s.click('[data-tab="navigation"]');s.click('[data-nav-panel="header"]');
 assert.deepEqual([...s.find('[data-nav-field="fontFamily"]').options].map(option=>option.textContent),['Systemschrift · Fließtext','Georgia · H1','Brand Sans · H3']);
 s.set('[data-nav-field="fontFamily"]','h3');assert.equal(s.stored().navigation.fontFamily,'h3');assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-font-family'),'var(--h3-font)');
 s.click('[data-device="mobile"]');s.set('[data-nav-field="fontFamily"]','h1');assert.equal(s.stored().navigation.responsive.mobile.fontFamily,'h1');assert.equal(s.stored().navigation.fontFamily,'h3');
 s.click('[data-action="undo"]');assert.equal(s.stored().navigation.responsive.mobile?.fontFamily,undefined);s.click('[data-action="redo"]');assert.equal(s.stored().navigation.responsive.mobile.fontFamily,'h1');
 s.click('[data-action="manage-structure"]');s.click('[data-structure-action="design-device"][data-preview-device="mobile"]');assert.equal(s.find('[data-structure-nav-field="fontFamily"]').value,'h1');s.set('[data-structure-nav-field="fontFamily"]','body');assert.equal(s.stored().navigation.responsive.mobile.fontFamily,'body');s.click('[data-structure-action="undo"]');assert.equal(s.find('[data-structure-nav-field="fontFamily"]').value,'h1');
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('structure hierarchy shows compact nested titles and reuses dragged sources',async t=>{
 const s=await studio(t,{prepare:p=>{
  p.pages.push({id:'hierarchy-a',name:'Leistungen',slug:'leistungen',sections:[]},{id:'hierarchy-b',name:'Beratung',slug:'beratung',sections:[]},{id:'hierarchy-hidden',name:'Intern',slug:'intern',sections:[]});
  p.navigation.mode='custom';p.navigation.items=[{id:'menu-a',type:'page',pageId:'hierarchy-a',label:'',appearance:'link',newTab:false}];
 }});
 s.click('[data-tab="pages"]');s.click('[data-action="manage-structure"]');
 const checkbox=id=>`[data-structure-source-select][data-kind="page"][data-id="${id}"]`,roots=()=>[...s.find('.structure-root').children].filter(node=>node.hasAttribute('data-structure-node')).map(node=>node.dataset.structureNode);
 assert.equal(s.find('.structure-hierarchy-panel').hidden,false);assert.equal(s.find('.structure-live-preview').hidden,true);assert.equal(s.find('[data-structure-preview]').hasAttribute('srcdoc'),false);
 s.find('.structure-board-viewport').scrollTop=120;s.click('[data-structure-action="view"][data-view="preview"]');assert.equal(s.find('.structure-hierarchy-panel').hidden,true);assert.equal(s.find('.structure-live-preview').hidden,false);assert.ok(s.find('[data-structure-preview]').srcdoc.includes('navigation-preview-context'));
 s.find('[data-view="preview"]').dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true,cancelable:true}));assert.equal(s.find('.structure-hierarchy-panel').hidden,false);assert.equal(s.find('.structure-board-viewport').scrollTop,120);assert.equal(s.doc.activeElement.dataset.view,'hierarchy');
 assert.equal(s.find(checkbox('hierarchy-a')).checked,true);assert.equal(s.find(checkbox('hierarchy-hidden')).checked,false);assert.equal(s.doc.querySelectorAll('.structure-map [data-structure-node]').length,1);assert.ok(!s.find('.structure-map').textContent.includes('Intern'));
 s.click(checkbox('hierarchy-b'));const b=s.stored().navigation.items.find(item=>item.pageId==='hierarchy-b').id;assert.deepEqual(roots(),['menu-a',b]);
 assert.equal(s.doc.querySelectorAll('.structure-node-level,.structure-node-actions,.structure-node-head small').length,0);
 const transfer={setData(){},effectAllowed:'',dropEffect:''},drag=(selector,target)=>{const ev=type=>{const event=new s.window.Event(type,{bubbles:true,cancelable:true});Object.defineProperty(event,'dataTransfer',{value:transfer});return event;};s.find(selector).dispatchEvent(ev('dragstart'));s.find(target).dispatchEvent(ev('dragover'));s.find(target).dispatchEvent(ev('drop'));};
 drag(`[data-structure-drag="${b}"]`,'.structure-root>[data-before="menu-a"]');assert.deepEqual(roots(),[b,'menu-a']);
 drag(`[data-structure-drag="${b}"]`,'[data-structure-row="menu-a"]');assert.deepEqual(roots(),['menu-a']);assert.equal(s.stored().navigation.items.find(item=>item.id===b).parentId,'menu-a');
 const before=s.stored();s.click('[data-structure-action="collapse"][data-id="menu-a"]');assert.equal(s.find('[data-structure-node="menu-a"]>.structure-children').hidden,true);assert.deepEqual(s.stored(),before);s.click('[data-structure-action="expand-all"]');assert.equal(s.find('[data-structure-node="menu-a"]>.structure-children').hidden,false);
 s.find('.structure-board-viewport').scrollLeft=180;s.click('[data-structure-action="select"][data-id="menu-a"]');assert.equal(s.find('.structure-board-viewport').scrollLeft,180);
 drag('[data-structure-source="page"][data-id="hierarchy-b"]','.structure-root>.structure-drop-end');assert.equal(s.stored().navigation.items.filter(item=>item.pageId==='hierarchy-b').length,1);assert.deepEqual(roots(),['menu-a',b]);
 s.click(checkbox('hierarchy-b'));assert.equal(s.doc.querySelector(`[data-structure-node="${b}"]`),null);assert.equal(s.stored().pages.some(page=>page.id==='hierarchy-b'),true);
 s.click(checkbox('hierarchy-a'));assert.equal(s.doc.querySelectorAll('.structure-map [data-structure-node]').length,0);assert.ok(s.find('.structure-empty'));s.click('[data-structure-action="undo"]');assert.equal(s.find(checkbox('hierarchy-a')).checked,true);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('menu row crosses remove entries directly and preserve pages, children and undo history',async t=>{
 const s=await studio(t,{prepare:p=>{
  p.pages.push({id:'cross-child-page',name:'Team',slug:'team',sections:[]});p.navigation.mode='custom';
  p.navigation.items=[{id:'cross-parent',type:'page',pageId:p.pages[0].id,label:'Start',appearance:'link'},{id:'cross-child',type:'page',pageId:'cross-child-page',parentId:'cross-parent',label:'Team',appearance:'link'},{id:'cross-external',type:'external',href:'https://example.org',label:'Extern',appearance:'link'}];
 }});
 s.click('[data-tab="pages"]');s.click('[data-action="manage-structure"]');
 const cross=id=>`.structure-node-remove[data-id="${id}"]`,checkbox=id=>`[data-structure-source-select][data-id="${id}"]`;
 assert.equal(s.doc.querySelectorAll('.structure-node-remove').length,3);
 assert.equal(s.find(cross('cross-child')).getAttribute('aria-label'),'Team aus dem Menü entfernen');
 const drag=new s.window.Event('dragstart',{bubbles:true,cancelable:true});s.find(cross('cross-parent')).dispatchEvent(drag);assert.equal(drag.defaultPrevented,true);
 const before=normalizeProject(s.stored());s.click(cross('cross-parent'));
 assert.equal(s.doc.querySelector('[data-structure-node="cross-parent"]'),null);assert.equal(s.find(checkbox(s.initial.pages[0].id)).checked,false);
 assert.deepEqual(s.stored().pages,before.pages);assert.equal(s.stored().navigation.items.find(item=>item.id==='cross-child').parentId,undefined);assert.ok(s.find('.structure-root>[data-structure-node="cross-child"]'));
 s.click('[data-structure-action="undo"]');assert.deepEqual(s.stored().navigation,before.navigation);assert.equal(s.find(checkbox(s.initial.pages[0].id)).checked,true);
 s.click('[data-structure-action="redo"]');assert.equal(s.doc.querySelector('[data-structure-node="cross-parent"]'),null);
 s.click('[data-structure-action="select"][data-id="cross-child"]');s.click(cross('cross-external'));assert.equal(s.stored().navigation.items.length,1);assert.equal(s.find('.structure-selection-title').textContent,'Team');
 s.click(cross('cross-child'));assert.ok(s.find('.structure-empty'));assert.equal(s.find(checkbox('cross-child-page')).checked,false);assert.deepEqual(s.stored().pages,before.pages);assert.deepEqual(s.errors,[]);
});

test('structure row drop zones sort, nest whole branches and reject cycles',async t=>{
 const s=await studio(t,{prepare:p=>{p.navigation.mode='custom';p.navigation.items=['a','b','c','child'].map(id=>({id,type:'page',pageId:p.pages[0].id,label:id,appearance:'link',...(id==='child'?{parentId:'a'}:{})}));}});
 s.click('[data-tab="pages"]');s.click('[data-action="manage-structure"]');
 const roots=()=>[...s.find('.structure-root').children].filter(node=>node.dataset.structureNode).map(node=>node.dataset.structureNode);
 const drag=(id,targetID,y)=>{
  const transfer={setData(){},dropEffect:''},ev=type=>{const event=new s.window.MouseEvent(type,{bubbles:true,cancelable:true,clientY:y});Object.defineProperty(event,'dataTransfer',{value:transfer});return event;};
  const target=s.find(`[data-structure-row="${targetID}"]`);target.getBoundingClientRect=()=>({top:100,bottom:140,height:40});
  s.find(`[data-structure-drag="${id}"]`).dispatchEvent(ev('dragstart'));const over=ev('dragover');target.dispatchEvent(over);const position=target.dataset.dropPosition;target.dispatchEvent(ev('drop'));s.find('.structure-editor').dispatchEvent(ev('dragend'));return {accepted:over.defaultPrevented,position};
 };
 assert.deepEqual(drag('c','a',102),{accepted:true,position:'before'});assert.deepEqual(roots(),['c','a','b']);
 assert.deepEqual(drag('c','b',138),{accepted:true,position:'after'});assert.deepEqual(roots(),['a','b','c']);
 const before=s.stored();assert.equal(drag('a','child',120).accepted,false);assert.deepEqual(s.stored(),before);assert.equal(s.doc.querySelector('.is-drop-target'),null);
 s.click('[data-structure-action="collapse"][data-id="a"]');assert.deepEqual(drag('b','a',120),{accepted:true,position:'inside'});assert.equal(s.stored().navigation.items.find(item=>item.id==='b').parentId,'a');assert.equal(s.find('[data-structure-node="a"]>.structure-children').hidden,false);
 drag('a','c',120);assert.deepEqual(roots(),['c']);assert.equal(s.stored().navigation.items.find(item=>item.id==='a').parentId,'c');assert.equal(s.stored().navigation.items.find(item=>item.id==='child').parentId,'a');
 s.click('[data-structure-action="undo"]');assert.deepEqual(roots(),['a','c']);s.click('[data-structure-action="redo"]');assert.deepEqual(roots(),['c']);
 s.click('[data-structure-action="select"][data-id="a"]');assert.equal(s.find('.structure-selection-title').textContent,'a');s.click('.structure-selection-tools [data-structure-action="outdent"]');assert.deepEqual(roots(),['c','a']);assert.equal(s.stored().navigation.items.find(item=>item.id==='child').parentId,'a');assert.deepEqual(s.errors,[]);
});

test('structure planner searches menu icon libraries and keeps selection through preview and undo',async t=>{
 const s=await studio(t,{prepare:p=>{p.navigation.mode='custom';p.navigation.items=[{id:'search-menu',type:'page',pageId:p.pages[0].id,label:'Kontakt',appearance:'link',icon:'users'}];}});
 s.click('[data-tab="pages"]');s.click('[data-action="manage-structure"]');s.click('[data-structure-action="select"][data-id="search-menu"]');
 s.set('[data-nav-icon-search]','Telefon');s.click('.nav-icon-results [data-nav-icon-choose="material:outlined:call"]');
 assert.equal(s.stored().navigation.items[0].icon,'material:outlined:call');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(s.find('[data-nav-icon-search]').value,'Telefon');assert.equal(s.find('.nav-icon-current').textContent.includes('Telefon'),true);
 s.click('[data-view="preview"]');const frame=s.find('[data-structure-preview]');assert.ok(frame.srcdoc.includes('Webdoodle-material-outlined'));assert.ok(frame.srcdoc.includes('wd-icon button-icon'));
 s.click('[data-structure-action="undo"]');assert.equal(s.stored().navigation.items[0].icon,'users');s.click('[data-structure-action="redo"]');assert.equal(s.stored().navigation.items[0].icon,'material:outlined:call');
 s.set('[data-nav-icon-set]','awesome:brands');s.set('[data-nav-icon-search]','instagram');s.click('.nav-icon-results [data-nav-icon-choose="awesome:brands:instagram"]');assert.equal(s.stored().navigation.items[0].icon,'awesome:brands:instagram');
 s.click('.nav-icon-current [data-nav-icon-choose=""]');assert.equal(s.stored().navigation.items[0].icon,undefined);
 s.click('[data-action="close-modal"]');s.click('[data-tab="navigation"]');s.set('[data-nav-icon-set]','awesome:solid');s.set('[data-nav-icon-search]','otter');s.click('.nav-icon-results [data-nav-icon-choose="awesome:solid:otter"]');assert.equal(s.stored().navigation.items[0].icon,'awesome:solid:otter');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('structure planner creates pages and posts, nests by drag and drop and persists menu icons',async t=>{
 const s=await studio(t);s.click('[data-tab="pages"]');s.click('[data-action="manage-structure"]');
 assert.ok(s.find('.structure-modal'));s.click('.structure-create>summary');s.set('[data-structure-page-form] [name="name"]','Unser Team');const form=s.find('[data-structure-page-form]');form.dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));
 const created=s.stored().pages.at(-1);assert.equal(created.slug,'unser-team');assert.equal(s.stored().navigation.mode,'custom');let item=s.stored().navigation.items.find(item=>item.pageId===created.id&&item.type==='page');assert.ok(item);
 s.click(`[data-structure-action="select"][data-id="${item.id}"]`);s.set('[data-structure-field="icon"]','users');s.set('[data-structure-field="description"]','Die Menschen hinter der Idee');s.set('[data-structure-field="submenuStyle"]','mega');assert.equal(s.stored().navigation.submenuStyle,'mega');
 s.click('[data-structure-action="new-post"]');s.set('#news-post-form [name="title"]','Unser erster Blogbeitrag');s.set('#news-post-form [name="body"]','Hallo aus dem Team.');s.find('#news-post-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.ok(s.find('.structure-modal'));const post=s.stored().news.posts.at(-1);assert.equal(post.status,'draft');
 const values=new Map(),dataTransfer={effectAllowed:'',dropEffect:'',setData:(key,value)=>values.set(key,value),getData:key=>values.get(key)||''};
 const event=type=>{const ev=new s.window.Event(type,{bubbles:true,cancelable:true});Object.defineProperty(ev,'dataTransfer',{value:dataTransfer});return ev;};
 s.find(`[data-structure-source="post"][data-id="${post.id}"]`).dispatchEvent(event('dragstart'));const drop=s.find(`[data-structure-row="${item.id}"]`);drop.dispatchEvent(event('dragover'));drop.dispatchEvent(event('drop'));
 const link=s.stored().navigation.items.find(item=>item.postId===post.id);assert.equal(link.parentId,item.id);assert.equal(s.stored().navigation.items.find(entry=>entry.id===item.id).icon,'users');assert.ok(!websiteFiles(s.stored(),siteCSS,'')['index.html'].includes('Unser erster Blogbeitrag'));
 s.click(`[data-structure-action="source-edit"][data-kind="post"][data-id="${post.id}"]`);s.set('#news-post-form [name="status"]','published');s.find('#news-post-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.ok(s.find('.structure-modal'));assert.ok(websiteFiles(s.stored(),siteCSS,'')['index.html'].includes('Unser erster Blogbeitrag'));
 s.click(`[data-structure-action="source-edit"][data-kind="page"][data-id="${created.id}"]`);s.set('#page-edit-form [name="name"]','Das Team');s.find('#page-edit-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.ok(s.find('.structure-modal'));assert.equal(s.stored().pages.at(-1).name,'Das Team');
 assert.deepEqual(normalizeProject(s.stored()),s.stored());s.click('[data-structure-action="undo"]');assert.equal(s.stored().pages.at(-1).name,'Unser Team');assert.ok(s.find('.structure-modal'));s.click('[data-structure-action="redo"]');assert.equal(s.stored().pages.at(-1).name,'Das Team');s.click('[data-action="close-modal"]');s.click('[data-action="undo"]');assert.equal(s.stored().pages.at(-1).name,'Unser Team');assert.deepEqual(s.errors,[]);
});

test('section content widths edit, undo and inherit changes from design settings',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');const saved=()=>s.stored().pages[0].sections.at(-1),id=saved().id;
 let doc=await mountCanvas(s);const grid=()=>doc.querySelector(`[data-section="${id}"]>.site-grid`);
 s.set('[data-field="section.kind"]','full-width');assert.equal(grid().style.getPropertyValue('--section-content-width'),'100%');
 s.set('[data-field="section.kind"]','custom');s.set('[data-field="section.contentWidth"]',960.5);s.set('[data-field="section.contentWidthUnit"]','%');s.set('[data-field="section.contentWidth"]',87.25);
 assert.equal(saved().contentWidth,87.25);assert.equal(grid().style.getPropertyValue('--section-content-width'),'87.25%');
 s.click('[data-action="undo"]');assert.equal(saved().contentWidth,960.5);s.click('[data-action="redo"]');assert.equal(saved().contentWidth,87.25);doc=await mountCanvas(s);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-section"][data-id="${id}"]`);
 s.set('[data-field="section.kind"]','section');assert.equal(saved().kind,'section');assert.equal(grid().style.getPropertyValue('--section-content-width'),'');
 s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-field="settings.contentWidth"]',65.75);s.set('[data-field="settings.contentWidthUnit"]','rem');
 assert.equal(doc.querySelector('#website-root').style.getPropertyValue('--content-width'),'65.75rem');
 assert.equal(saved().contentWidth,87.25);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('responsive embeds, PDF uploads and download buttons are edited and saved through the studio',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="embed"]');let doc=await mountCanvas(s);let id=s.stored().pages[0].sections[0].elements.at(-1).id;const saved=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id);
 s.set('[data-field="element.htmlContent"]','<iframe width="900" height="700" src="https://www.youtube-nocookie.com/embed/test"></iframe>');s.set('[data-field="element.embedRatio"]','4/3');assert.equal(doc.querySelector(`[data-element="${id}"] .content-html-embed`).style.aspectRatio,'4/3');
 s.click('[data-action="add-element"][data-type="pdf"]');id=s.stored().pages[0].sections[0].elements.at(-1).id;const input=s.find('[data-content-upload="document"]'),blob=Object.assign(new Blob(['%PDF-1.7\nexample'],{type:'application/pdf'}),{name:'Info.pdf'});Object.defineProperty(input,'files',{value:[blob],configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,60));assert.match(saved().documentSrc,/^asset:/);assert.equal(saved().documentFileName,'Info.pdf');assert.ok(doc.querySelector(`[data-element="${id}"] .content-pdf iframe`));
 s.click('[data-action="add-element"][data-type="download"]');s.set('[data-field="element.label"]','Info herunterladen');s.set('[data-field="element.downloadSrc"]','https://example.org/info.pdf');assert.ok(doc.querySelector('a[download]'));assert.equal(s.stored().pages[0].sections[0].elements.at(-1).label,'Info herunterladen');assert.deepEqual(s.errors,[]);
});

test('one list and table expose toolbar changes, icon previews and element scoped CSS',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="list"]');const doc=await mountCanvas(s),id=s.stored().pages[0].sections[0].elements.at(-1).id;doc.querySelector(`[data-element="${id}"] [data-list-style="decimal"]`).click();assert.equal(s.stored().pages[0].sections[0].elements.at(-1).listStyle,'decimal');
 s.click('[data-action="edit-on-canvas"]');const entry=doc.querySelector(`[data-element="${id}"] [data-inline-list="0"]`);assert.equal(doc.activeElement,entry);entry.textContent='Direkt geändert';entry.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));entry.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true}));assert.ok(s.stored().pages[0].sections[0].elements.at(-1).text.startsWith('Direkt geändert'));
 s.click('[data-inspector-tab="style"]');s.set('[data-field="element.listMarkerColor"]','#ff0000');s.set('[data-field="element.customCSS"]','& { opacity: .75; }');assert.ok(doc.querySelector('#custom-font').textContent.includes('.raster-element-'+id+'{ opacity: .75; }'));
 s.click('[data-action="add-element"][data-type="table"]');const tableId=s.stored().pages[0].sections[0].elements.at(-1).id;doc.querySelector(`[data-element="${tableId}"] [data-table-action="add-column"]`).click();assert.equal(doc.querySelectorAll(`[data-element="${tableId}"] th`).length,3);
 s.click('[data-action="add-element"][data-type="icon"]');s.click('[data-inspector-tab="content"]');s.set('[data-field="element.iconLibrary"]','awesome');s.set('[data-field="element.iconVariant"]','brands');await new Promise(resolve=>setImmediate(resolve));s.set('[data-icon-search]','github');s.click('[data-icon-choose="github"]');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).iconName,'github');assert.deepEqual(s.errors,[]);
});

test('table cells and round icon styles edit, undo and export through the studio',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="table"]');s.set('[data-field="element.text"]','Leistung\tPreis\nGestaltung\t100');const doc=await mountCanvas(s),tableID=s.stored().pages[0].sections[0].elements.at(-1).id,cell=doc.querySelector(`[data-element="${tableID}"] [data-inline-cell="0:1"]`);cell.click();cell.textContent='Kosten';cell.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));cell.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));assert.equal(doc.activeElement.dataset.inlineCell,'1:0');doc.activeElement.textContent='Webdesign';doc.activeElement.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));doc.activeElement.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true}));assert.equal(s.stored().pages[0].sections[0].elements.at(-1).text,'Leistung\tKosten\nWebdesign\t100');s.click('[data-action="undo"]');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).text,'Leistung\tKosten\nGestaltung\t100');s.click('[data-action="redo"]');
 s.click('[data-action="add-element"][data-type="icon"]');s.click('[data-inspector-tab="style"]');s.set('[data-field="element.iconShape"]','circle');s.set('[data-field="element.iconBadgeSize"]',104);s.set('[data-field="element.background"]','#9359dc');s.set('[data-field="element.color"]','#20212e');s.click('[data-field="element.frameEnabled"]');s.set('[data-field="element.frameWidth"]',4);const iconID=s.stored().pages[0].sections[0].elements.at(-1).id;assert.equal(doc.querySelector(`[data-element="${iconID}"]`).style.getPropertyValue('--icon-box-ratio'),'1');assert.equal(s.doc.querySelector('[data-field="element.radius"]'),null);
 s.click('[data-device="mobile"]');s.set('[data-field="element.iconShape"]','pill');s.set('[data-field="element.iconBadgeSize"]',80);s.set('[data-field="element.iconBadgeHeight"]',150);const icon=s.stored().pages[0].sections[0].elements.at(-1);assert.equal(icon.iconShape,'circle');assert.equal(icon.responsive.mobile.iconShape,'pill');assert.equal(icon.responsive.mobile.iconBadgeHeight,150);const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(files['css/site.css'].includes('80/150'));assert.ok(!files['index.html'].includes('data-inline-cell'));assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('individual form label controls persist through sorting, global visibility, devices and undo',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="form"]');
 const saved=()=>s.stored().pages[0].sections[0].elements.at(-1),control=i=>`[data-form-field-index="${i}"] [data-form-property="hideLabel"]`;
 assert.equal(s.find(control(0)).checked,false);assert.equal(s.doc.querySelector(control(3)),null);
 s.find(control(0)).click();assert.equal(saved().formFields[0].hideLabel,true);assert.equal(saved().formFields[1].hideLabel,false);
 const doc=await mountCanvas(s);assert.equal(doc.querySelectorAll('.form-label-hidden').length,1);
 s.click('[data-form-field-index="0"] [data-form-action="down"]');assert.equal(saved().formFields[1].name,'name');assert.equal(saved().formFields[1].hideLabel,true);assert.equal(s.find(control(1)).checked,true);
 s.find('[data-field="element.formShowLabels"]').click();assert.equal(s.find(control(1)).disabled,true);assert.equal(doc.querySelectorAll('.form-label-hidden').length,3);
 s.find('[data-field="element.formShowLabels"]').click();assert.equal(s.find(control(1)).disabled,false);assert.equal(s.find(control(1)).checked,true);assert.equal(doc.querySelectorAll('.form-label-hidden').length,1);
 s.click('[data-device="mobile"]');assert.equal(s.find(control(1)).checked,true);s.find(control(1)).click();assert.equal(saved().formFields[1].hideLabel,false);assert.equal(doc.querySelectorAll('.form-label-hidden').length,0);
 s.click('[data-action="undo"]');assert.equal(saved().formFields[1].hideLabel,true);assert.equal(doc.querySelectorAll('.form-label-hidden').length,1);
 s.click('[data-action="redo"]');assert.equal(saved().formFields[1].hideLabel,false);assert.equal(doc.querySelectorAll('.form-label-hidden').length,0);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('form label visibility persists across devices and supports undo and redo',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="form"]');
 const saved=()=>s.stored().pages[0].sections[0].elements.at(-1),selector='[data-field="element.formShowLabels"]';
 assert.equal(s.find(selector).checked,true);s.find(selector).click();assert.equal(saved().formShowLabels,false);
 const doc=await mountCanvas(s);assert.ok(doc.querySelector('.form-label-hidden'));
 s.click('[data-device="mobile"]');assert.equal(s.find(selector).checked,false);assert.equal(saved().responsive.mobile.formShowLabels,undefined);
 s.click('[data-action="undo"]');assert.equal(saved().formShowLabels,true);assert.equal(doc.querySelector('.form-label-hidden'),null);
 s.click('[data-action="redo"]');assert.equal(saved().formShowLabels,false);assert.ok(doc.querySelector('.form-label-hidden'));
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.ok(websiteFiles(s.stored(),siteCSS,'')['index.html'].includes('form-label-hidden'));assert.deepEqual(s.errors,[]);
});

test('form field editor manages schemas and export requests delivery details before offering the ZIP',async t=>{
 const s=await studio(t,{prepare:p=>Object.assign(p.settings,{formRecipient:'',formEndpoint:''})});s.click('[data-action="add-element"][data-type="form"]');const count=s.stored().pages[0].sections[0].elements.at(-1).formFields.length;s.click('[data-form-action="add"]');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).formFields.length,count+1);
 s.set(`[data-form-field-index="${count}"] [data-form-property="label"]`,'Telefonnummer');s.set(`[data-form-field-index="${count}"] [data-form-property="type"]`,'tel');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).formFields.at(-1).label,'Telefonnummer');s.click('[data-inspector-tab="style"]');s.set('[data-field="element.formGap"]',24);
 s.click('[data-action="export"]');assert.ok(s.find('#form-delivery-form'));assert.equal(s.doc.querySelector('[data-action="download-zip"]'),null);
 // Offer both export paths before moving focus to the recipient.
 assert.equal(s.doc.activeElement,s.find('[data-action="focus-delivery"]'));
 assert.ok(s.find('.delivery-start [data-action="form-delivery-skip"]'));
 s.click('[data-action="focus-delivery"]');
 assert.equal(s.doc.activeElement,s.find('[name="formRecipient"]'));assert.equal(s.find('[name="formDeliveryMode"][value="php"]').checked,true);
 s.find('#form-delivery-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(s.doc.querySelector('[data-action="download-zip"]'),null);
 s.set('[name="formRecipient"]','postfach@example.org');s.find('#form-delivery-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.ok(s.find('[data-action="download-zip"]'));assert.equal(s.stored().settings.formRecipient,'postfach@example.org');assert.equal(s.stored().settings.formDeliveryMode,'php');assert.deepEqual(s.errors,[]);
 assert.match(s.find('[data-export-delivery]').textContent,/formular\/senden\.php/);
});

test('export dialog shows the SEO check with links that lead back to the export',async t=>{
 const s=await studio(t,{prepare:p=>Object.assign(p.settings,{siteUrl:'',description:''})});s.click('[data-action="export"]');if(s.doc.querySelector('[data-action="form-delivery-skip"]'))s.click('[data-action="form-delivery-skip"]');
 const check=s.find('.seo-check');assert.match(check.textContent,/Adresse deiner Website fehlt/);assert.match(check.textContent,/fehlt noch die Beschreibung/);
 s.click('.seo-check [data-action="edit-page"]');assert.ok(s.find('#page-edit-form'));assert.ok([...s.doc.querySelectorAll('#page-edit-form .text-button')].some(b=>b.textContent.includes('Zurück zum Export')));
 s.set('[name="seo.description"]','Ein eigener Text für die Startseite, der erklärt, was Besucher hier finden.');s.find('#page-edit-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));
 if(s.doc.querySelector('[data-action="form-delivery-skip"]'))s.click('[data-action="form-delivery-skip"]');assert.ok(s.find('[data-action="download-zip"]'));assert.doesNotMatch(s.find('.seo-check').textContent,/fehlt noch die Beschreibung/);
 s.click('.seo-check [data-action="setup-stage"]');assert.ok(s.find('#wizard-form [name="siteUrl"]'));assert.deepEqual(s.errors,[]);
});

test('export dialog asks for the missing address and then includes the sitemap',async t=>{
 const s=await studio(t,{prepare:p=>{p.settings.siteUrl='';}}),skip=()=>{if(s.doc.querySelector('[data-action="form-delivery-skip"]'))s.click('[data-action="form-delivery-skip"]');};
 const submit=value=>{s.find('#export-address-form [name="siteUrl"]').value=value;s.find('#export-address-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));};
 s.click('[data-action="export"]');skip();assert.equal(s.doc.querySelector('[data-export-sitemap]'),null);
 submit('keine adresse');assert.match(s.find('#export-address-form [role="alert"]').textContent,/Adresse wie/);assert.equal(s.stored().settings.siteUrl,'');
 submit('www.beispiel.de');skip();assert.equal(s.doc.querySelector('#export-address-form'),null);assert.match(s.find('[data-export-sitemap]').textContent,/https:\/\/www\.beispiel\.de\/sitemap\.xml/);
 assert.equal(s.stored().settings.siteUrl,'https://www.beispiel.de/');assert.match(websiteFiles(s.stored(),siteCSS,'')['sitemap.xml'],/<loc>https:\/\/www\.beispiel\.de\/<\/loc>/);
 assert.ok(s.find('[data-action="download-zip"]'));assert.deepEqual(s.errors,[]);
});

test('skipping form setup is limited to one dialog and one completed ZIP download',async t=>{
 const s=await studio(t,{prepare:p=>{p.settings.formRecipient='';p.settings.font='Arial';p.settings.headingFont='Arial';}});
 const open=()=>s.click('[data-action="export"]'),skip=()=>s.click('[data-action="form-delivery-skip"]');
 open();skip();
 assert.match(s.find('[data-export-delivery]').textContent,/Dieses Formular sendet noch keine Nachrichten/);
 assert.doesNotMatch(s.find('.standard-modal').textContent,/senden\.php/);
 s.click('[data-action="close-modal"]');open();skip();
 let downloads=0;
 s.window.HTMLAnchorElement.prototype.click=function(){if(this.download.endsWith('.zip'))downloads++;};
 s.click('[data-action="download-zip"]');
 for(let i=0;i<100 && !downloads;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(downloads,1,s.find('[data-export-status]').textContent);
 s.click('[data-action="download-zip"]');
 assert.ok(s.find('#form-delivery-form'));assert.equal(downloads,1);
 skip();s.click('[data-action="export-delivery"]');
 s.click('[name="formDeliveryMode"][value="endpoint"]');
 const visible=()=>[...s.find('#form-delivery-form').querySelectorAll('[data-delivery-guide]:not([hidden])')].map(e=>e.textContent).join(' ');
 assert.doesNotMatch(visible(),/senden\.php|PHP-Skript/);
 assert.match(visible(),/beim Dienst/);
 s.set('[name="formEndpoint"]','https://forms.example.org/test');
 s.find('#form-delivery-form').requestSubmit();
 assert.match(s.find('[data-export-delivery]').textContent,/Externer Formulardienst/);
 assert.doesNotMatch(s.find('.standard-modal').textContent,/senden\.php/);
 assert.deepEqual(s.errors,[]);
});

test('form-specific service addresses do not prompt for an unused PHP recipient',async t=>{
 const s=await studio(t,{prepare:p=>{
   p.settings.formRecipient='';
   for(const page of p.pages)for(const section of page.sections)for(const e of section.elements)
     if(e.type==='form')e.endpoint='https://forms.example.org/test';
 }});
 assert.match(s.find('#canvas').srcdoc,/form-action 'none'/);
 s.click('[data-action="preview"]');
 const preview=await s.previewHTML();
 assert.match(preview,/form-action 'none'/);
 assert.ok(preview.includes('window.webdoodlePreview=true') && preview.indexOf('window.webdoodlePreview=true')<preview.indexOf('function bindFormAreas'));
 const exported=websiteFiles(s.stored(),siteCSS,'')['index.html'];
 assert.doesNotMatch(exported,/form-action 'none'|webdoodlePreview=true/);
 assert.match(exported,/action="https:\/\/forms\.example\.org\/test"/);
 s.click('[data-action="close-modal"]');
 s.click('[data-action="export"]');
 assert.ok(s.find('[data-action="download-zip"]'));
 assert.match(s.find('[data-export-delivery]').textContent,/Externer Formulardienst/);
 assert.doesNotMatch(s.find('.standard-modal').textContent,/senden\.php/);
 assert.deepEqual(s.errors,[]);
});

test('export can continue without delivery and the external service remains available',async t=>{
 const s=await studio(t,{prepare:p=>Object.assign(p.settings,{formRecipient:'',formEndpoint:''})});s.click('[data-action="add-element"][data-type="form"]');
 s.click('[data-action="export"]');s.click('[data-action="form-delivery-skip"]');assert.ok(s.find('[data-action="download-zip"]'));assert.ok(s.find('.export-warnings').textContent.includes('Formular'));
 s.click('[data-action="form-delivery"]');assert.equal(s.doc.querySelector('[data-action="form-delivery-skip"]'),null);
 s.click('[name="formDeliveryMode"][value="endpoint"]');assert.equal(s.find('[data-delivery-guide="endpoint"]').hidden,false);assert.equal(s.find('[data-delivery-guide="php"]').hidden,true);assert.equal(s.find('[name="formRecipient"]').disabled,true);
 s.set('[name="formEndpoint"]','https://formspree.io/f/abcdefgh');s.set('[name="formPrivacyURL"]','javascript:alert(1)');s.find('#form-delivery-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));
 assert.match(s.find('[data-delivery-error]').textContent,/Datenschutz/);s.set('[name="formPrivacyURL"]','datenschutz.html');s.find('#form-delivery-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));
 assert.equal(s.stored().settings.formDeliveryMode,'endpoint');assert.equal(s.stored().settings.formEndpoint,'https://formspree.io/f/abcdefgh');assert.equal(s.stored().settings.formPrivacyURL,'datenschutz.html');assert.deepEqual(s.errors,[]);
});

test('form spam protection settings require a site key, explain server setup and survive reopening',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="form"]');s.click('[data-action="form-delivery"]');
 assert.equal(s.find('[data-captcha-settings]').hidden,true);assert.equal(s.find('[name="formCaptchaSiteKey"]').disabled,true);
 s.set('[name="formCaptcha"]','turnstile');assert.equal(s.find('[data-captcha-settings]').hidden,false);assert.equal(s.find('[name="formCaptchaSiteKey"]').required,true);assert.equal(s.find('#form-delivery-form').checkValidity(),false);
 assert.equal(s.find('[data-captcha-guide="php"]').hidden,false);assert.equal(s.find('[name="formCaptchaSecret"]').required,true);s.click('[name="formDeliveryMode"][value="endpoint"]');assert.equal(s.find('[data-captcha-guide="php"]').hidden,true);assert.equal(s.find('[name="formCaptchaSecret"]').disabled,true);assert.equal(s.find('[data-captcha-guide="endpoint"]').hidden,false);
 s.set('[name="formCaptchaSiteKey"]','invalid key');assert.equal(s.find('#form-delivery-form').checkValidity(),false);s.set('[name="formCaptchaSiteKey"]','public-turnstile-site-key');s.click('[name="formDeliveryMode"][value="php"]');
 s.find('#form-delivery-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(s.stored().settings.formCaptcha,'none');
 s.set('[name="formCaptchaSecret"]','0x4AAAAAAA-secret-key');s.find('#form-delivery-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(s.stored().settings.formCaptcha,'turnstile');assert.equal(s.stored().settings.formCaptchaSiteKey,'public-turnstile-site-key');assert.equal(s.stored().settings.formCaptchaSecret,'0x4AAAAAAA-secret-key');
 s.click('[data-action="form-delivery"]');assert.equal(s.find('[name="formCaptchaSiteKey"]').value,'public-turnstile-site-key');s.set('[name="formCaptcha"]','none');assert.equal(s.find('[name="formCaptchaSiteKey"]').required,false);assert.equal(s.find('[name="formCaptchaSiteKey"]').disabled,true);
 s.find('#form-delivery-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(s.stored().settings.formCaptcha,'none');assert.deepEqual(s.errors,[]);
});

test('no contact form choice removes forms across pages and continues export with undo',async t=>{
 let formID;
 const s=await studio(t,{prepare:p=>{
  Object.assign(p.settings,{formRecipient:'',formEndpoint:''});
  const parent=makeElement('flex-container'),form=makeElement('form',{parentId:parent.id}),child=makeElement('text',{parentId:parent.id});formID=form.id;
  p.pages.push({...p.pages[0],id:'other-page',slug:'andere-seite',sections:[makeSection('Kontakt',{elements:[parent,form,child]})]});
 }});
 s.click('[data-action="add-element"][data-type="form"]');const before=s.stored();
 s.click('[data-action="export"]');assert.equal(s.find('#form-delivery-form').checkValidity(),false);
 assert.match(s.find('[data-action="form-delivery-none"]').textContent,/kein Formular/);s.click('[data-action="form-delivery-none"]');
 assert.ok(s.find('[data-action="download-zip"]'));const after=s.stored(),elements=after.pages.flatMap(p=>p.sections.flatMap(sec=>sec.elements));
 assert.ok(!elements.some(e=>e.type==='form'||e.id===formID));
 assert.deepEqual(elements,before.pages.flatMap(p=>p.sections.flatMap(sec=>sec.elements)).filter(e=>e.type!=='form'));
 assert.equal(websiteFiles(after,siteCSS,'')['FORMULARVERSAND.txt'],undefined);
 s.click('[data-action="close-modal"]');s.click('[data-action="undo"]');assert.deepEqual(s.stored(),before);
 s.click('[data-action="export"]');assert.ok(s.find('#form-delivery-form'));assert.deepEqual(s.errors,[]);
});

test('no contact form choice also closes manual delivery setup without opening export',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="form"]');s.click('[data-action="form-delivery"]');s.click('[data-action="form-delivery-none"]');
 assert.equal(s.doc.querySelector('#modal-root [role="dialog"]'),null);assert.equal(s.doc.querySelector('[data-action="download-zip"]'),null);
 assert.ok(!s.stored().pages.some(p=>p.sections.some(sec=>sec.elements.some(e=>e.type==='form'))));assert.deepEqual(s.errors,[]);
});

test('cookie notice settings and animation controls persist and produce their standalone runtimes',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.click('[data-theme-group="cookies"]>summary');s.click('[data-field="settings.cookieNoticeEnabled"]');assert.equal(s.find('[data-theme-group="cookies"]').open,true);s.set('[data-field="settings.cookieNoticeTitle"]','Unsere Auswahl');s.set('[data-field="settings.cookieNoticeText"]','Externe Inhalte nach deiner Wahl.');assert.equal(s.stored().settings.cookieNoticeEnabled,true);
 s.click('[data-tab="elements"]');s.click('[data-action="add-element"][data-type="text"]');s.click('[data-inspector-tab="motion"]');s.set('[data-field="element.animation"]','spring');s.set('[data-field="element.motionDuration"]',1300);s.set('[data-field="element.motionBounce"]',40);const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(files['index.html'].includes('data-consent-wall'));assert.ok(files['js/site.js'].includes('bindConsent'));assert.ok(files['js/site.js'].includes('WebdoodleMotion'));assert.equal(s.stored().pages[0].sections[0].elements.at(-1).motionDuration,1300);assert.deepEqual(s.errors,[]);
});

test('palette swatches save element and navigation colors, refresh after design edits and support undo',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="heading"]');s.click('[data-inspector-tab="style"]');await new Promise(resolve=>setImmediate(resolve));
 const id=s.stored().pages[0].sections[0].elements.at(-1).id;
 const color=()=>s.find('[data-field="element.color"]').closest('[data-color-field]');
 assert.equal(color().querySelector(':scope > [data-color-palette]'),null);assert.equal(color().querySelector('[data-color-popup]').hidden,true);
 color().querySelector('[data-color-toggle]').click();assert.equal(color().querySelector('[data-color-popup]').hidden,false);
 color().querySelector('[data-palette-color="primary"]').click();assert.equal(s.stored().pages[0].sections[0].elements.at(-1).color,s.initial.settings.primary);
 s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-field="settings.primary"]','#123456');
 assert.match(color().querySelector('[data-palette-color="primary"]').title,/#123456/);
 color().querySelector('[data-palette-color="primary"]').click();assert.equal(s.stored().pages[0].sections[0].elements.at(-1).color,'#123456');
 s.click('[data-action="undo"]');assert.equal(s.stored().pages[0].sections[0].elements.find(e=>e.id===id).color,s.initial.settings.primary);
 s.click('[data-tab="navigation"]');s.click('[data-nav-panel="header"]');await new Promise(resolve=>setImmediate(resolve));
 const navColor=s.find('[data-nav-field="textColor"]').closest('[data-color-field]');navColor.querySelector('[data-color-toggle]').click();assert.equal(navColor.querySelector('[data-color-popup]').hidden,false);navColor.querySelector('[data-color-popup] [data-palette-color="primary"]').click();assert.equal(s.stored().navigation.textColor,'#123456');
 assert.deepEqual(s.errors,[]);
});

test('palette swatches use wizard draft colors in button and gradient controls and closing the wizard applies them',async t=>{
 const s=await studio(t),before=s.stored();s.click('[data-action="setup"]');s.goTo('colors');s.set('[name="primary"]','#12345680');s.goTo('buttons');await new Promise(resolve=>setImmediate(resolve));
 const button=s.find('[data-color-field="buttonBackground"]');button.querySelector('[data-palette-color="primary"]').click();assert.equal(button.querySelector('[data-color-value]').value,'#12345680');
 s.set('[name="buttonGradientMode"]','linear');await new Promise(resolve=>setImmediate(resolve));
 const gradient=s.find('[data-gradient-editor="button"]');gradient.querySelector('[data-palette-color="primary"]').click();assert.equal(gradient.querySelector('[data-color-value]').value,'#12345680');
 assert.deepEqual({...s.stored(),wizardDraft:undefined},{...before,wizardDraft:undefined});s.click('.modal-close');assert.equal(s.doc.querySelector('#wizard-form'),null);assert.equal(s.stored().settings.primary,'#12345680','closing keeps what was entered');assert.equal(s.stored().wizardDraft,undefined);
 s.click('[data-action="undo"]');assert.deepEqual({...s.stored(),wizardDraft:undefined},{...before,wizardDraft:undefined});assert.deepEqual(s.errors,[]);
});

test('an open dialog keeps the studio behind it out of reach and releases it again',async t=>{
 const s=await studio(t),app=s.find('#app');assert.equal(app.hasAttribute('inert'),false);
 s.find('[data-action="help"]').focus();s.click('[data-action="help"]');assert.equal(app.hasAttribute('inert'),true);
 s.click('.modal-close');assert.equal(app.hasAttribute('inert'),false);await new Promise(resolve=>setImmediate(resolve));assert.equal(s.doc.activeElement.dataset.action,'help');assert.deepEqual(s.errors,[]);
});

test('inspector tabs separate content, style and motion while preserving edits and selection',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="heading"]');
 const active=id=>{
  const tabs=[...s.doc.querySelectorAll('#inspector [role="tab"]')],panels=[...s.doc.querySelectorAll('#inspector [role="tabpanel"]')];
  assert.equal(tabs.length,3);assert.equal(panels.filter(panel=>!panel.hidden).length,1);
  for(const tab of tabs){const chosen=tab.dataset.inspectorTab===id;assert.equal(tab.getAttribute('aria-selected'),String(chosen));assert.equal(tab.tabIndex,chosen?0:-1);assert.equal(s.find(`#${tab.getAttribute('aria-controls')}`).hidden,!chosen);}
 };
 active('content');assert.equal(s.doc.querySelector('[data-field="element.title"]'),null);
 const headingId=s.stored().pages[0].sections[0].elements.at(-1).id;
 const reselect=()=>{s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${headingId}"]`);};
 assert.ok(s.find('[data-action="edit-on-canvas"]').closest('#inspector-panel-content'));assert.equal(s.doc.querySelector('[data-field="element.col"]'),null);assert.ok(s.find('[data-field="element.animation"]').closest('#inspector-panel-motion'));
 const beforeSwitch=s.stored();s.click('[data-inspector-tab="style"]');active('style');assert.deepEqual(s.stored(),beforeSwitch);
 s.set('[data-field="element.padding"]',37);s.set('[data-field="element.background"]','#123456');reselect();s.click('[data-clear="element.background"]');active('style');assert.equal(s.find('[data-field="element.padding"]').value,'37');
 s.click('[data-inspector-tab="motion"]');active('motion');s.set('[data-field="element.animation"]','rise');s.click('[data-action="undo"]');reselect();active('motion');assert.equal(s.find('[data-field="element.animation"]').value,'none');s.click('[data-action="redo"]');reselect();active('motion');
 s.click('[data-inspector-tab="content"]');active('content');assert.ok(s.find('[data-action="edit-on-canvas"]'));
 const saved=s.stored().pages[0].sections.flatMap(section=>section.elements).find(element=>element.id===headingId);assert.equal(saved.padding,37);assert.equal(saved.animation,'rise');
 assert.equal(s.doc.querySelector('#inspector [data-action="duplicate-element"]'),null);assert.equal(s.doc.querySelector('#inspector [data-action="delete-element"]'),null);assert.deepEqual(s.errors,[]);
});

test('inspector supports keyboard tab navigation and independent section settings',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="heading"]');
 const key=(id,key,expected)=>{const tab=s.find(`[data-inspector-tab="${id}"]`);tab.focus();tab.dispatchEvent(new s.window.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));assert.equal(s.doc.activeElement,s.find(`[data-inspector-tab="${expected}"]`));assert.equal(s.find(`#inspector-panel-${expected}`).hidden,false);};
 key('content','ArrowRight','style');key('style','End','motion');key('motion','ArrowRight','content');key('content','ArrowLeft','motion');key('motion','Home','content');
 s.click('[data-inspector-tab="motion"]');s.click('[data-action="deselect"]');assert.equal(s.doc.querySelectorAll('#inspector [role="tab"]').length,2);assert.equal(s.find('#inspector-panel-content').hidden,false);
 s.click('[data-inspector-tab="style"]');s.set('[data-field="section.gap"]',23);assert.equal(s.stored().pages[0].sections[0].gap,23);assert.equal(s.find('#inspector-panel-content').hidden,true);
 s.click('[data-action="add-element"][data-type="text"]');assert.equal(s.find('[data-inspector-tab="motion"]').getAttribute('aria-selected'),'true');
 s.click('[data-action="deselect"]');assert.equal(s.find('[data-inspector-tab="style"]').getAttribute('aria-selected'),'true');assert.deepEqual(s.errors,[]);
});

async function mountCanvas(s){
 const frame=s.find('#canvas'),doc=frame.contentDocument;doc.open();doc.write(frame.srcdoc);doc.close();await new Promise(resolve=>setImmediate(resolve));frame.onload?.();return doc;
}

test('text HTML mode edits a Forms embed and preserves ordinary text when switching modes',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="text"]');
 const saved=()=>s.stored().pages[0].sections[0].elements.at(-1),id=saved().id,original=saved().text,doc=await mountCanvas(s);
 s.set('[data-field="element.textMode"]','html');
 const code='<iframe src="https://forms.office.com/Pages/ResponsePage.aspx?id=example&amp;embed=true"></iframe>';
 s.set('[data-field="element.htmlContent"]',code);s.set('[data-field="element.embedTitle"]','Anmeldung');
 assert.equal(s.doc.querySelector('[data-field="element.embedHeight"]'),null,'only one height setting');
 s.click('[data-inspector-tab="style"]');s.set('[data-field="element.elementHeight"]',800);assert.equal(saved().elementHeight,800);s.click('[data-inspector-tab="content"]');
 const embed=doc.querySelector(`[data-element="${id}"] .content-html-embed`);assert.equal(embed.querySelector('iframe').title,'Anmeldung');assert.match(embed.querySelector('iframe').src,/forms.office.com/);assert.equal(saved().htmlContent,code);
 embed.querySelector('[data-media-settings]').click();assert.equal(s.doc.activeElement,s.find('[data-field="element.htmlContent"]'));
 s.click('[data-action="preview"]');const preview=new JSDOM(await s.previewHTML()).window;assert.equal(preview.document.querySelector('.html-embed-edit'),null);assert.ok(preview.document.querySelector('.content-html-embed iframe'));preview.close();s.click('[data-action="close-modal"]');
 s.set('[data-field="element.textMode"]','text');assert.equal(saved().text,original);assert.equal(saved().htmlContent,code);assert.equal(doc.querySelector(`[data-element="${id}"] .content-html-embed`),null);
 s.click('[data-action="undo"]');assert.equal(saved().textMode,'html');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('audio and video offer direct uploads, playback checkboxes and palette based player styling with undo',async t=>{
 const s=await studio(t),uploads=[],originalClick=s.window.HTMLInputElement.prototype.click;
 s.window.HTMLInputElement.prototype.click=function(){if(this.type==='file'&&this.dataset.fileMedia){uploads.push({kind:this.dataset.fileMedia,id:this.dataset.targetId});return;}return originalClick.call(this);};t.after(()=>{s.window.HTMLInputElement.prototype.click=originalClick;});
 let doc=await mountCanvas(s);
 for(const kind of ['audio','video']){
  s.click('[data-tab="elements"]');s.click(`[data-action="add-element"][data-type="html-${kind}"]`);const id=s.stored().pages[0].sections[0].elements.at(-1).id,saved=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id),root=()=>doc.querySelector(`[data-element="${id}"]`);
  s.click('[data-inspector-tab="style"]');root().querySelector('[data-replace-media]').click();assert.deepEqual(uploads.at(-1),{kind,id});assert.equal(s.find('[data-inspector-tab="content"]').getAttribute('aria-selected'),'true');
  const previous=uploads.length;root().querySelector('[data-replace-media]').dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert.equal(uploads.length,previous+1);
  s.set('[data-field="element.mediaSrc"]',`https://example.org/medium.${kind==='audio'?'mp3':'mp4'}`);assert.match(root().querySelector('[data-replace-media]').textContent,/ersetzen/);
  for(const key of ['mediaLoop','mediaMuted','mediaAutoplay']){s.click(`[data-field="element.${key}"]`);assert.equal(saved()[key],true);}
  const player=root().querySelector(kind);assert.ok(player.loop);assert.ok(player.muted);assert.equal(player.hasAttribute('autoplay'),false);
  s.click('[data-field="element.mediaShowVolume"]');assert.equal(saved().mediaShowVolume,false);assert.equal(root().querySelector('[data-media-volume]'),null);
  s.set('[data-field="element.mediaControlsStyle"]','native');assert.equal(root().querySelector(kind).controls,true);assert.equal(root().querySelector('[data-media-controls]'),null);s.set('[data-field="element.mediaControlsStyle"]','custom');
  s.click('[data-inspector-tab="style"]');s.set('[data-field="element.mediaControlSize"]',44);s.set('[data-field="element.mediaControlBackground"]','rgba(10, 20, 30, 0.5)');assert.equal(saved().mediaControlBackground,'#0a141e80');assert.ok(root().getAttribute('style').includes('--player-size:44px'));
  const accent=s.find('[data-color-field="mediaControlAccent"]');accent.querySelector('[data-palette-color="primary"]').click();assert.equal(saved().mediaControlAccent,s.initial.settings.primary);
  s.click('[data-color-field="mediaControlAccent"] [data-action="element-color-reset"]');assert.equal(saved().mediaControlAccent,'');assert.ok(root().getAttribute('style').includes('--player-accent:var(--primary)'));
  s.click('[data-device="mobile"]');s.set('[data-field="element.mediaControlRadius"]',27);assert.equal(saved().responsive.mobile.mediaControlRadius,27);assert.equal(saved().mediaControlRadius,8);s.click('[data-device="desktop"]');
  s.click('[data-inspector-tab="content"]');s.click('[data-field="element.mediaControls"]');assert.equal(saved().mediaControls,false);assert.equal(root().querySelector(kind).controls,false);s.click('[data-action="undo"]');assert.equal(saved().mediaControls,true);
 }
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('local video and audio upload through their content controls and save as portable project data',async t=>{
 const s=await studio(t),saved=()=>s.stored().pages[0].sections[0].elements.at(-1);
 const until=async condition=>{for(let i=0;i<200;i++){if(condition())return;await new Promise(resolve=>setTimeout(resolve,10));}assert.fail('Media operation did not finish');};
 const blobs=[],originalCreate=URL.createObjectURL,originalClick=s.window.HTMLAnchorElement.prototype.click;URL.createObjectURL=blob=>{blobs.push(blob);return 'blob:download';};s.window.HTMLAnchorElement.prototype.click=function(){};
 t.after(()=>{URL.createObjectURL=originalCreate;s.window.HTMLAnchorElement.prototype.click=originalClick;});
 let doc=await mountCanvas(s);
 for(const [kind,name,mime]of [['video','Film.mp4','video/mp4'],['audio','Stimme.mp3','audio/mpeg']]){
  s.click(`[data-action="add-element"][data-type="html-${kind}"]`);const id=saved().id;
  const input=s.find(`[data-file-media="${kind}"]`),blob=Object.assign(new Blob([`${kind}-content`],{type:mime}),{name});Object.defineProperty(input,'files',{value:[blob],configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,60));
  assert.match(saved().mediaSrc,/^asset:/);assert.equal(saved().mediaFileName,name);assert.equal(saved().mediaFileSize,blob.size);assert.equal(s.find('[data-field="element.mediaSrc"]').value,'');
  doc=s.find('#canvas').contentDocument;const player=doc.querySelector(`[data-element="${id}"] ${kind}`);assert.ok(player.closest('[data-media-enhanced]'));assert.equal(player.closest('[data-media-player]').querySelector('[data-media-controls]').hidden,false);await until(()=>player.hasAttribute('src'));assert.match(player.getAttribute('src'),new RegExp(`^data:${mime};base64,`));
  const event=new s.window.MouseEvent('click',{bubbles:true,cancelable:true});player.dispatchEvent(event);assert.equal(event.defaultPrevented,false);assert.equal(s.doc.querySelector('#element-config-form'),null);
  const key=new s.window.KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true});player.dispatchEvent(key);assert.equal(key.defaultPrevented,false);
  doc.querySelector(`[data-element="${id}"] [data-media-settings]`).click();assert.equal(s.doc.activeElement,s.find('[data-action="choose-file-media"]'));assert.equal(s.find('.media-address').open,false);
 }
 s.click('[data-action="preview"]');await s.previewHTML();const preview=new JSDOM(await s.previewHTML()).window;assert.match(preview.document.querySelector('audio').src,/^data:audio\/mpeg/);assert.match(preview.document.querySelector('video').src,/^data:video\/mp4/);preview.close();s.click('[data-action="close-modal"]');
 s.click('[data-tab="pages"]');s.click('[data-action="save-project"]');await until(()=>blobs.length>0);assert.equal(blobs.length,1);const portable=JSON.parse(await blobs[0].text()),media=portable.pages[0].sections[0].elements.filter(e=>['html-audio','html-video'].includes(e.type));assert.equal(media.length,2);assert.ok(media.every(e=>e.mediaSrc.startsWith('data:')));
 s.click('[data-action="clear-file-media"]');assert.equal(saved().mediaSrc,'');s.click('[data-action="undo"]');assert.match(saved().mediaSrc,/^asset:/);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('3D imports expose discovered animations and persistent interaction controls',async t=>{
 const scene=makeElement('scene'),s=await studio(t,{prepare:p=>p.pages[0].sections[0].elements.push(scene)});s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${scene.id}"]`);const saved=()=>s.stored().pages[0].sections[0].elements.at(-1),id=saved().id,doc=await mountCanvas(s);
 const file=Object.assign(new Blob([JSON.stringify({asset:{version:'2.0'},scenes:[{nodes:[]}],scene:0,animations:[{name:'Drehung'},{name:'Aufklappen'}]})]),{name:'Produkt.gltf'}),input=s.find('[data-file-media="model"]');Object.defineProperty(input,'files',{value:[file],configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,60));
 assert.match(saved().modelSrc,/^asset:/);assert.equal(saved().modelFileName,'Produkt.gltf');assert.deepEqual(saved().modelAnimations,['Drehung','Aufklappen']);assert.ok(doc.querySelector(`[data-element="${id}"] model-viewer`));
 s.click('[data-inspector-tab="motion"]');assert.deepEqual([...s.find('[data-field="element.modelAnimationName"]').options].map(o=>o.value),['','Drehung','Aufklappen']);s.set('[data-field="element.modelAnimationName"]','Aufklappen');s.set('[data-field="element.modelAnimationSpeed"]',140);s.set('[data-field="element.modelRotationSpeed"]',45);
 for(const key of ['modelInteractive','modelZoom','modelAnimationLoop','modelAutoRotate','modelAnimationEnabled']){const checkbox=s.find(`[data-field="element.${key}"]`);checkbox.click();assert.equal(saved()[key],checkbox.checked);}
 assert.equal(saved().modelAnimationName,'Aufklappen');assert.equal(saved().modelAnimationSpeed,140);assert.equal(saved().modelRotationSpeed,45);const node=doc.querySelector(`[data-element="${id}"] model-viewer`);assert.equal(node.hasAttribute('camera-controls'),false);assert.ok(node.hasAttribute('disable-zoom'));assert.equal(node.dataset.modelAnimation,'false');assert.equal(node.dataset.modelRotate,'true');
 s.click('[data-inspector-tab="content"]');s.click('[data-action="clear-model"]');assert.equal(saved().modelSrc,'');assert.ok(s.find('[data-field="element.shape"]'));s.click('[data-action="undo"]');assert.match(saved().modelSrc,/^asset:/);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

async function studioWithFlexWidths(t,widths,columns=2){
 let id;const s=await studio(t,{prepare:project=>{
  const flex=makeElement('flex-container',{containerColumns:columns,containerCellCount:widths.length,containerWeights:Array(columns).fill(1),containerGap:24});id=flex.id;
  widths.forEach((width,slot)=>{ensureCell(flex,slot).cellFlexWidth=width;});
  project.pages[0].sections.push(makeSection('Spalten-Test',{elements:[flex]}));
 }});
 const select=()=>{s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);};select();
 return {...s,select,saved:()=>s.stored().pages[0].sections.at(-1).elements[0],id};
}

test('two text blocks replace separate formatting presets and headings select H1 through H6 in the inspector',async t=>{
 const s=await studio(t);assert.deepEqual([...s.doc.querySelectorAll('[data-palette-group="text"] > .palette-items > [data-type]')].map(node=>node.dataset.type),['heading','text','html-hr','list','button','accordion','tabs','modal','download','table']);s.click('[data-action="add-element"][data-type="heading"]');const id=s.stored().pages[0].sections[0].elements.at(-1).id;const doc=await mountCanvas(s);
 for(const level of ['h1','h3','h6','h2']){s.set('[data-field="element.headingLevel"]',level);assert.ok(doc.querySelector(`[data-element="${id}"]>${level}`));assert.equal(s.stored().pages[0].sections[0].elements.at(-1).headingLevel,level);}
 s.click('[data-action="undo"]');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).headingLevel,'h6');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('additional text accordion keeps its state and offers only the combined text elements',async t=>{
 const s=await studio(t);assert.equal(s.find('[data-palette-more="text"]').open,false);s.click('[data-palette-group="text"] > summary');s.click('[data-palette-more="text"] > summary');
 s.click('[data-type="html-blockquote"]');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).type,'html-blockquote');assert.equal(s.doc.querySelector('[data-type="html-details"]'),null,'the accordion replaces the single details element');assert.equal(s.find('[data-palette-more="text"]').open,true);
 s.set('#element-search','progress');assert.equal(s.find('[data-palette-group="text"]').open,true);assert.equal(s.find('[data-palette-more="text"]').open,true);s.click('[data-type="html-progress"]');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).type,'html-progress');s.set('#element-search','');assert.equal(s.find('[data-palette-more="text"]').open,true);
 for(const type of ['q','cite','summary','code','wbr','br','span','bdo','hidden','translate'])assert.equal(s.doc.querySelector(`[data-type="html-${type}"]`),null);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('progress and divider dialogs edit their own appearance with persistence and undo',async t=>{
 const s=await studio(t),saved=()=>s.stored().pages[0].sections[0].elements.at(-1);
 const submit=()=>s.find('#element-config-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));
 s.click('[data-type="html-progress"]');s.click('[data-action="edit-media"]');
 assert.deepEqual([...s.find('#element-config-form').querySelectorAll('[name]')].map(node=>node.name),['label','value','progressDisplay','progressShowLabel','progressAnimated','barColor','trackColor','barHeight']);
 for(const key of ['barColor','trackColor']){const input=s.find(`[name="${key}"]`),control=input.closest('[data-color-field]');assert.equal(input.type,'text');assert.match(input.value,/^#[0-9a-f]{6}$/i);assert.ok(control.querySelector('.theme-color-swatch i').style.background);}
 s.click('#element-config-form [data-color-field="barColor"] [data-color-toggle]');assert.equal(s.find('#element-config-form [data-color-field="barColor"] [data-color-popup]').hidden,false);s.click('#element-config-form [data-color-field="barColor"] [data-color-close]');
 s.set('[name="label"]','Projektfortschritt');s.set('[name="value"]',42);s.set('#element-config-form [data-theme-picker="barColor"]','#ff6600');s.set('[name="trackColor"]','#112233');s.set('[name="barHeight"]',24);
 assert.equal(s.find('[name="barColor"]').value,'#ff6600');assert.equal(s.find('#element-config-form [data-color-field="barColor"] .theme-color-swatch i').style.background,'rgb(255, 102, 0)');assert.equal(s.find('#element-config-form [data-color-field="trackColor"] .theme-color-swatch i').style.background,'rgb(17, 34, 51)');submit();
 assert.equal(saved().value,42);assert.equal(saved().barColor,'#ff6600');assert.equal(saved().trackColor,'#112233');assert.equal(saved().barHeight,24);
 const doc=await mountCanvas(s);assert.equal(doc.querySelector(`[data-element="${saved().id}"] progress`).value,42);
 s.click('[data-action="undo"]');assert.equal(saved().value,60);s.click('[data-action="redo"]');assert.equal(saved().barHeight,24);
 s.click('[data-type="html-hr"]');s.click('[data-action="edit-media"]');assert.equal(s.doc.querySelector('#element-config-form'),null);assert.equal(s.find('#inspector-panel-style').hidden,false);
 for(const key of ['color','background','padding','radius','align','fontSize','rows'])assert.equal(s.doc.querySelector(`[data-field="element.${key}"]`),null);
 s.set('[data-field="element.lineColor"]','#0088aa');s.set('[data-field="element.lineThickness"]',6);s.set('[data-field="element.lineSpaceBefore"]',12);s.set('[data-field="element.lineSpaceAfter"]',28);
 assert.equal(saved().lineColor,'#0088aa');assert.equal(saved().lineThickness,6);assert.equal(saved().lineSpaceBefore,12);assert.equal(saved().lineSpaceAfter,28);assert.equal(saved().rows,1);
 s.set('[data-field="element.linePaint"]','gradient');s.click('[data-gradient-editor="line"] [data-gradient-stop="end"]');s.set('[data-gradient-editor="line"] [data-color-value]','#ff9900');s.set('[data-field="element.lineGradientAngle"]',45);
 assert.equal(saved().linePaint,'gradient');assert.equal(saved().lineGradientEnd,'#ff9900');assert.equal(saved().lineGradientAngle,45);
 s.click('[data-device="mobile"]');s.set('[data-field="element.lineThickness"]',3);s.click('[data-gradient-editor="line"] [data-gradient-stop="start"]');s.set('[data-gradient-editor="line"] [data-color-value]','#112233');assert.equal(saved().lineThickness,6);assert.equal(saved().responsive.mobile.lineThickness,3);assert.equal(saved().responsive.mobile.lineColor,'#112233');
 s.click('[data-device="desktop"]');assert.equal(s.find('[data-field="element.lineThickness"]').value,'6');s.set('[data-field="element.linePaint"]','color');assert.equal(s.find('[data-field="element.lineColor"]').value,'#0088aa');
 s.click('[data-action="element-color-reset"][data-key="lineColor"]');assert.equal(saved().lineColor,'');assert.equal(s.find('[data-field="element.lineColor"]').value,'');
 assert.ok(doc.querySelector(`[data-element="${saved().id}"] hr`).getAttribute('style').includes('background:var(--border)'));
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('progress content and motion controls persist labels, percentages and fill animation',async t=>{
 const s=await studio(t),saved=()=>s.stored().pages[0].sections[0].elements.at(-1);
 s.click('[data-type="html-progress"]');s.set('[data-field="element.label"]','Webdesign');s.set('[data-field="element.value"]',85);s.set('[data-field="element.progressDisplay"]','percentage');
 s.click('[data-field="element.progressShowLabel"]');s.click('[data-inspector-tab="motion"]');s.click('[data-field="element.progressAnimated"]');
 assert.equal(saved().label,'Webdesign');assert.equal(saved().value,85);assert.equal(saved().progressDisplay,'percentage');assert.equal(saved().progressShowLabel,false);assert.equal(saved().progressAnimated,true);
 let doc=await mountCanvas(s),block=()=>doc.querySelector(`[data-element="${saved().id}"] .content-progress`);
 assert.equal(block().querySelector('label'),null);assert.equal(block().querySelector('.content-progress-value').textContent,'85%');assert.equal(block().querySelector('progress').getAttribute('aria-label'),'Webdesign');assert.equal(block().classList.contains('is-animated'),true);
 const id=saved().id;s.click('[data-action="undo"]');assert.equal(saved().progressAnimated,false);s.click('[data-action="redo"]');assert.equal(saved().progressAnimated,true);s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);
 s.click('[data-inspector-tab="content"]');s.click('[data-field="element.progressShowLabel"]');s.set('[data-field="element.progressDisplay"]','plain');s.set('[data-field="element.value"]',0);
 assert.equal(block().querySelector('label').textContent,'Webdesign');assert.equal(block().querySelector('.content-progress-value'),null);assert.equal(block().querySelector('progress').value,0);
 s.click('[data-action="edit-media"]');assert.equal(s.find('[name="progressAnimated"]').checked,true);s.click('[name="progressAnimated"]');s.click('[name="progressShowLabel"]');s.set('[name="progressDisplay"]','percentage');s.find('#element-config-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));
 assert.equal(saved().progressAnimated,false);assert.equal(saved().progressShowLabel,false);assert.equal(saved().progressDisplay,'percentage');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('quick gallery columns change only the current device and support undo',async t=>{
 const src='data:image/png;base64,YQ==',gallery=makeElement('slider',{slides:[src,src],galleryEnabled:true,galleryLayout:'grid'}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Galerie',{elements:[gallery]})]}),saved=()=>s.stored().pages[0].sections[0].elements[0],pick=values=>s.click(`.inspector-quick [data-quick='${JSON.stringify(values)}']`);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${gallery.id}"]`);s.click('[data-inspector-tab="style"]');const before=saved();
 pick({galleryColumns:5});assert.equal(saved().galleryColumns,5);assert.equal(saved().galleryMobileColumns,before.galleryMobileColumns);
 s.click('[data-device="mobile"]');pick({galleryMobileColumns:3});assert.equal(saved().galleryMobileColumns,3);assert.equal(saved().galleryColumns,5);assert.equal(s.find('.inspector-quick [aria-pressed="true"][data-quick*="galleryMobileColumns"]').textContent,'3');
 s.click('[data-action="undo"]');assert.equal(saved().galleryMobileColumns,before.galleryMobileColumns);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('gallery layouts reuse the slider images, preserve selection and export lightboxes',async t=>{
 const photos=['data:image/png;base64,YQ==','data:image/png;base64,Yg==','data:image/png;base64,Yw=='],gallery=makeElement('slider',{slides:photos,slideCaptions:[{title:'Unser erstes Motiv'}]}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Galerie',{elements:[gallery]})]}),doc=await mountCanvas(s),saved=()=>s.stored().pages[0].sections[0].elements[0];
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${gallery.id}"]`);s.click('[data-action="gallery-layout"][data-layout="grid"]');assert.equal(saved().galleryLayout,'grid');assert.equal(doc.querySelectorAll('[data-gallery-item]').length,3);assert.ok([...doc.querySelectorAll('[data-gallery-item]')].every(item=>!item.hidden));
 let uploads=0;s.find('#canvas-image-upload').click=()=>uploads++;doc.querySelector('[data-gallery-item="1"] img').click();doc.querySelector(`[data-element="${gallery.id}"] [data-replace-media]`).click();assert.equal(uploads,1);assert.equal(s.find('#canvas-image-upload').dataset.slideIndex,'1');
 s.click('[data-inspector-tab="style"]');s.set('[data-field="element.galleryColumns"]',4);s.set('[data-field="element.galleryGap"]',24);s.click('[data-field="element.galleryLightbox"]');s.set('[data-field="element.galleryLightboxColor"]','#123456');s.set('[data-color-field="galleryLightboxColor"] [data-color-alpha]',70);assert.equal(saved().galleryLightboxColor,'#123456b3');s.set('[data-field="element.galleryCaptionMode"]','below');assert.equal(saved().galleryColumns,4);assert.equal(doc.querySelector('[data-gallery]').style.getPropertyValue('--gallery-gap'),'24px');assert.equal(doc.querySelector('dialog'),null);
 s.click('[data-inspector-tab="content"]');s.click('[data-action="gallery-layout"][data-layout="thumbnails"]');doc.querySelector('[data-gallery-to="2"]').click();assert.equal(doc.querySelector('[data-gallery-item="2"]').hidden,false);assert.deepEqual(saved().slides,photos);assert.equal(saved().slideCaptions[0].title,'Unser erstes Motiv');s.click('[data-action="undo"]');assert.equal(saved().galleryLayout,'grid');s.click('[data-action="redo"]');assert.equal(saved().galleryLayout,'thumbnails');
 assert.deepEqual(normalizeProject(s.stored()),s.stored());const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(files['index.html'].includes('data-gallery-dialog'));assert.ok(files['js/site.js'].includes('bindGalleries'));assert.deepEqual(s.errors,[]);
});

test('gallery crops drag per image and device with one undo step and cancel safely',async t=>{
 const gallery=makeElement('slider',{galleryEnabled:true,galleryLayout:'grid',slides:['data:image/png;base64,YQ==','data:image/png;base64,Yg==']}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Galerie',{elements:[gallery]})]}),doc=await mountCanvas(s),saved=()=>s.stored().pages[0].sections[0].elements[0];
 const photo=()=>{const image=doc.querySelector('[data-gallery-item="0"] img');Object.defineProperties(image,{naturalWidth:{value:400},naturalHeight:{value:200}});image.getBoundingClientRect=()=>({width:200,height:200});return image;};
 const pointer=(node,type,x,y=100)=>{const event=new doc.defaultView.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:x,clientY:y});Object.defineProperty(event,'pointerId',{value:7});node.dispatchEvent(event);};
 const firstPhoto=photo();pointer(firstPhoto,'pointerdown',100);pointer(doc.body,'pointermove',125);pointer(doc.body,'pointermove',150);assert.equal(doc.querySelector('[data-gallery-item="0"]').style.getPropertyValue('--gallery-image-desktop-position'),'25% 50%');pointer(doc.body,'pointerup',150);firstPhoto.click();assert.ok(doc.querySelector(`[data-element="${gallery.id}"]`).classList.contains('is-selected'));
 assert.deepEqual(saved().slideCaptions[0].imagePositions,{desktop:{x:25,y:50}});assert.equal(saved().slideCaptions[1].imagePositions,undefined);
 s.click('[data-action="undo"]');assert.equal(saved().slideCaptions[0].imagePositions,undefined);s.click('[data-action="redo"]');assert.deepEqual(saved().slideCaptions[0].imagePositions.desktop,{x:25,y:50});
 s.click('[data-device="mobile"]');pointer(photo(),'pointerdown',100);pointer(doc.body,'pointermove',50);pointer(doc.body,'pointerup',50);assert.deepEqual(saved().slideCaptions[0].imagePositions,{desktop:{x:25,y:50},mobile:{x:50,y:50}});
 const before=s.stored();pointer(photo(),'pointerdown',100);pointer(doc.body,'pointermove',190);doc.body.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.deepEqual(s.stored(),before);
 pointer(photo(),'pointerdown',100);pointer(doc.body,'pointermove',20);pointer(doc.body,'pointercancel',20);assert.deepEqual(s.stored(),before);
 const image=photo();image.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'ArrowLeft',altKey:true,bubbles:true,cancelable:true}));assert.equal(saved().slideCaptions[0].imagePositions.mobile.x,52.5);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('gallery canvas uploads allow multiple images, append in order and reset to single-file replacement',async t=>{
 const s=await studio(t);s.click('[data-type="slider"]');const id=s.stored().pages[0].sections[0].elements.at(-1).id,doc=await mountCanvas(s),saved=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id),input=s.find('#canvas-image-upload');input.click=()=>{};
 const file=color=>Object.assign(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="${color}"/></svg>`],{type:'image/svg+xml'}),{name:color+'.svg'}),files=['red','green','blue'].map(file);
 const upload=async(control,chosen)=>{Object.defineProperty(control,'files',{value:chosen,configurable:true});control.dispatchEvent(new s.window.Event('change',{bubbles:true}));await new Promise(resolve=>setImmediate(resolve));};
 const add=doc.querySelector(`[data-element="${id}"] [data-replace-media]`);assert.equal(add.textContent,'Bilder hinzufügen');add.click();assert.equal(input.multiple,true);assert.equal(input.dataset.upload,'slides');assert.equal(input.dataset.slideIndex,undefined);
 await upload(input,files);assert.equal(saved().slides.length,3);assert.equal(saved().slideCaptions.length,3);for(const [index,color]of ['red','green','blue'].entries())assert.ok(Buffer.from(saved().slides[index].split(',')[1],'base64').toString().includes(`fill="${color}"`));const first=saved().slides;
 const more=s.find('[data-upload="slides"]');assert.equal(more.multiple,true);await upload(more,[file('orange'),file('purple')]);assert.equal(saved().slides.length,5);assert.deepEqual(saved().slides.slice(0,3),first);s.click('[data-action="undo"]');assert.deepEqual(saved().slides,first);s.click('[data-action="redo"]');assert.equal(saved().slides.length,5);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);s.click('[data-inspector-tab="content"]');s.click('[data-action="slider-replace"][data-index="1"]');assert.equal(input.multiple,false);assert.equal(input.dataset.slideIndex,'1');await upload(input,[file('yellow')]);assert.equal(saved().slides.length,5);assert.equal(saved().slides[0],first[0]);assert.equal(saved().slides[2],first[2]);assert.ok(Buffer.from(saved().slides[1].split(',')[1],'base64').toString().includes('fill="yellow"'));
 s.click('[data-tab="elements"]');s.click('[data-type="slider"]');const emptyId=s.stored().pages[0].sections[0].elements.at(-1).id;doc.querySelector(`[data-element="${emptyId}"] [data-replace-media]`).click();assert.equal(input.multiple,true);s.click('[data-type="image"]');const imageId=s.stored().pages[0].sections[0].elements.at(-1).id;doc.querySelector(`[data-element="${imageId}"] [data-replace-media]`).click();assert.equal(input.multiple,false);assert.equal(input.dataset.upload,'image');assert.equal(input.dataset.slideIndex,undefined);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('pending gallery replacements follow duplicate image IDs across reorder and cancel after deletion',async t=>{
 const a='data:image/png;base64,YQ==',b='data:image/png;base64,Yg==',gallery=makeElement('slider',{slides:[a,a,b],slideCaptions:[{title:'Erstes A'},{title:'Zweites A'},{title:'Bild B'}]}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Fotos',{elements:[gallery]})]}),saved=()=>s.stored().pages[0].sections[0].elements[0];
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${gallery.id}"]`);s.click('[data-inspector-tab="content"]');const input=s.find('#canvas-image-upload');input.click=()=>{};
 const pending=index=>{s.click(`[data-action="slider-replace"][data-index="${index}"]`);let release;const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="red"/></svg>',file=Object.assign(new Blob([svg],{type:'image/svg+xml'}),{name:'Neues Bild.svg',text:()=>new Promise(resolve=>release=()=>resolve(svg))});Object.defineProperty(input,'files',{value:[file],configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));assert.equal(s.find('[data-upload-progress]').hidden,false);assert.equal(s.find('[data-upload-progress-file]').textContent,'Neues Bild.svg');assert.equal(s.find('[data-upload-progress-bar]').max,1);return ()=>release();};
 const finished=async()=>{for(let i=0;i<100&&!s.find('[data-upload-progress]').hidden;i++)await new Promise(resolve=>setImmediate(resolve));assert.equal(s.find('[data-upload-progress]').hidden,true);};
 const originalID=saved().slideCaptions[0].id,otherID=saved().slideCaptions[1].id,release=pending(0);s.click('[data-action="slider-down"][data-index="0"]');s.set('[data-slide-index="1"][data-slide-field="title"]','Titel während Upload');release();await finished();
 assert.equal(saved().slideCaptions[1].id,originalID);assert.equal(saved().slideCaptions[1].title,'Titel während Upload');assert.equal(saved().slideCaptions[0].id,otherID);assert.equal(saved().slides[0],a);assert.ok(saved().slides[1].startsWith('data:image/svg+xml;base64,'));
 const cancel=pending(1);s.click('[data-action="remove-slide"][data-index="1"]');cancel();await finished();assert.deepEqual(saved().slides,[a,b]);assert.ok(s.find('#toast').textContent.includes('kein anderes Bild überschrieben'));
 const add=s.find('[data-upload="slides"]'),bad=Object.assign(new Blob(['bad'],{type:'text/plain'}),{name:'kaputt.txt'});Object.defineProperty(add,'files',{value:[bad],configurable:true});add.dispatchEvent(new s.window.Event('change',{bubbles:true}));await finished();assert.ok(s.find('#toast').textContent.includes('kaputt.txt:'));assert.deepEqual(saved().slides,[a,b]);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('new gallery elements start with themed thumbnails and preserve legacy sliders',async t=>{
 const s=await studio(t);s.click('[data-type="slider"]');const gallery=s.stored().pages[0].sections[0].elements.at(-1);assert.equal(gallery.galleryLayout,'thumbnails');assert.equal(gallery.galleryEnabled,true);assert.equal(gallery.galleryLightbox,true);assert.equal(gallery.sliderArrowColor,s.initial.settings.text);assert.equal(gallery.sliderDotActiveColor,s.initial.settings.primary);assert.equal(gallery.name,'Bildergalerie');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('slider captions, navigation and motion controls persist and stay with reordered images',async t=>{
 const photos=['data:image/png;base64,YQ==','data:image/png;base64,Yg=='];let id;
 const s=await studio(t,{prepare:p=>{const e=makeElement('slider',{slides:photos});id=e.id;p.pages[0].sections=[makeSection('Galerie',{elements:[e]})];}}),saved=()=>s.stored().pages[0].sections[0].elements[0],select=()=>{s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);};select();
 const doc=await mountCanvas(s),caption=(index,key)=>`[data-slide-index="${index}"][data-slide-field="${key}"]`;
 s.set(caption(0,'title'),'Erster Titel');s.set(caption(0,'text'),'Unser erster Text');s.set(caption(0,'alt'),'Erstes Bild');s.set(caption(1,'title'),'Zweiter Titel');s.set(caption(1,'position'),'top-right');
 assert.equal(doc.querySelectorAll('.slide')[1].hidden,false);assert.equal(doc.querySelectorAll('.slide')[1].querySelector('.slider-caption-title').textContent,'Zweiter Titel');
 s.click('[data-action="slider-up"][data-index="1"]');assert.deepEqual(saved().slides,[photos[1],photos[0]]);assert.equal(saved().slideCaptions[0].title,'Zweiter Titel');assert.equal(saved().slideCaptions[1].alt,'Erstes Bild');
 s.click('[data-inspector-tab="style"]');s.set('[data-field="element.sliderArrowColor"]','#12345680');s.set('[data-field="element.sliderArrowSize"]',56);s.set('[data-field="element.sliderDotActiveColor"]','#ff6600');s.set('[data-field="element.sliderTitleSize"]',42);s.set('[data-field="element.sliderCaptionPosition"]','center-center');s.set('[data-field="element.sliderCaptionBackground"]','gradient');s.set('[data-gradient-editor="sliderCaption"] [data-color-value]','#11111180');s.click('[data-gradient-editor="sliderCaption"] [data-gradient-stop="end"]');s.set('[data-gradient-editor="sliderCaption"] [data-color-value]','#abcdef00');s.set('[data-field="element.sliderTextPaint"]','gradient');s.click('[data-gradient-editor="sliderText"] [data-gradient-stop="end"]');s.set('[data-gradient-editor="sliderText"] [data-color-value]','#fedcba');
 assert.equal(saved().sliderArrowColor,'#12345680');assert.equal(saved().sliderTitleSize,42);assert.equal(doc.querySelector('[data-slider]').style.getPropertyValue('--slider-caption-background'),'linear-gradient(90deg,#11111180 0%,#abcdef00 100%)');assert.ok(doc.querySelector('.slider-caption.has-gradient-text'));
 s.set('[data-field="element.sliderCaptionInset"]',32);s.set('[data-field="element.sliderCaptionWidth"]',80);s.set('[data-field="element.sliderCaptionRadius"]',12);s.click('[data-action="slider-caption-edge"]');assert.equal(saved().sliderCaptionInset,0);assert.equal(saved().sliderCaptionWidth,100);assert.equal(saved().sliderCaptionRadius,0);assert.equal(saved().sliderCaptionPadding,20);assert.equal(doc.querySelector('[data-slider]').style.getPropertyValue('--slider-caption-inset'),'0px');
 s.set('[data-field="element.sliderCaptionInset"]',24);assert.equal(doc.querySelector('[data-slider]').style.getPropertyValue('--slider-caption-inset'),'24px');assert.equal(saved().sliderCaptionInset,24);
 s.click('[data-inspector-tab="motion"]');s.set('[data-field="element.sliderTransition"]','slide');s.set('[data-field="element.sliderDuration"]',850);s.click('[data-field="element.sliderAutoplay"]');s.set('[data-field="element.sliderInterval"]',7);assert.equal(saved().sliderTransition,'slide');assert.equal(saved().sliderDuration,850);assert.equal(saved().sliderAutoplay,true);assert.equal(saved().sliderInterval,7);
 doc.querySelector('[data-next]').click();assert.equal(doc.querySelectorAll('.slide')[1].hidden,false);s.set('[data-field="element.sliderDuration"]',950);assert.equal(doc.querySelectorAll('.slide')[1].hidden,false);s.click('[data-action="edit-on-canvas"]');assert.equal(s.find('#canvas-image-upload').dataset.slideIndex,undefined);doc.querySelector(`[data-element="${id}"] [data-replace-media]`).click();assert.equal(s.find('#canvas-image-upload').dataset.slideIndex,'1');
 s.click('[data-action="undo"]');assert.equal(saved().sliderDuration,850);s.click('[data-action="redo"]');assert.equal(saved().sliderDuration,950);select();s.click('[data-inspector-tab="content"]');s.click('[data-action="remove-slide"][data-index="0"]');assert.deepEqual(saved().slides,[photos[0]]);assert.equal(saved().slideCaptions[0].title,'Erster Titel');
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('style controls match text, media, field, button and spacer content',async t=>{
 const legacyCheck=makeElement('input-checkbox'),legacyText=makeElement('input-text'),s=await studio(t,{prepare:p=>p.pages[0].sections[0].elements.push(legacyCheck,legacyText)});assert.equal(s.find('[data-palette-group]').dataset.paletteGroup,'layout');assert.equal(s.find('[data-palette-group="layout"]').open,true);
 const absent=keys=>{for(const key of keys)assert.equal(s.doc.querySelector(`#inspector-panel-style [data-field="element.${key}"]`),null,`Unexpected ${key}`);};
 s.click('[data-type="image"]');s.click('[data-inspector-tab="style"]');absent(['color','background','fontSize','align','padding']);assert.ok(s.find('[data-field="element.radius"]'));
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${legacyCheck.id}"]`);absent(['background','padding','radius','align']);assert.ok(s.find('[data-field="element.color"]'));
 s.click(`[data-action="select-element"][data-id="${legacyText.id}"]`);absent(['padding','align']);s.set('[data-field="element.background"]','#112233');s.set('[data-field="element.color"]','#abcdef');s.set('[data-field="element.radius"]',7);s.set('[data-field="element.fontSize"]',19);
 let doc=await mountCanvas(s),id=legacyText.id,style=doc.querySelector(`[data-element="${id}"]`).style;
 assert.equal(style.getPropertyValue('--field-background'),'#112233');assert.equal(style.getPropertyValue('--field-color'),'#abcdef');assert.equal(style.getPropertyValue('--field-radius'),'7px');assert.equal(style.getPropertyValue('--field-font-size'),'19px');
 s.click('[data-tab="elements"]');s.click('[data-type="button"]');absent(['padding']);s.set('[data-field="element.background"]','#ff9900');s.set('[data-field="element.color"]','#123456');s.set('[data-field="element.radius"]',4);
 id=s.stored().pages[0].sections[0].elements.at(-1).id;style=doc.querySelector(`[data-element="${id}"]`).style;assert.equal(style.getPropertyValue('--button-fill'),'#ff9900');assert.equal(style.getPropertyValue('--button-color'),'#123456');assert.equal(style.getPropertyValue('--button-radius'),'4px');
 s.click('[data-type="spacer"]');absent(['background','color','fontSize','padding','radius','align']);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('responsive global font sizes show device icons only beside size fields and preserve all device values',async t=>{
 const s=await studio(t);s.click('[data-action="setup"]');s.goTo('fonts');const pick=device=>s.click(`#wizard-form [data-typography-device="${device}"]`);
 assert.equal(s.doc.querySelector('[data-typography-preview-device]'),null);assert.equal(s.doc.querySelector('.responsive-type-sizes'),null);assert.equal(s.doc.querySelector('.typography-device-bar'),null);for(const button of s.doc.querySelectorAll('#wizard-form [data-typography-device]')){const input=button.closest('.type-length-field')?.querySelector('[data-type-length]');assert.ok(input);assert.ok(['fontSize','heroSize','headingSize','h3Size','h4Size','h5Size','h6Size','buttonSize'].includes(input.dataset.typeLength));}assert.equal(s.find('[data-typography-device="desktop"]').getAttribute('aria-pressed'),'true');
 s.set('[name="fontSizeUnit"]','rem');s.set('[name="fontSize"]',1.125);pick('tablet');s.set('[name="fontSizeTablet"]',18.5);assert.ok(s.find('[name="headingSizeTablet"]'));assert.equal(s.doc.querySelector('[name="fontSize"]'),null);assert.equal(s.find('[data-type-length="fontSize"]').closest('.type-length-control').querySelector('select').disabled,false);assert.equal(s.find('[name="fontSizeTabletUnit"]').value,'px');
 pick('mobile');s.set('[name="fontSizeMobile"]',14.25);s.set('[name="heroSizeMobile"]',24);assert.equal(s.find('[data-type-samples="body"] p').style.fontSize,'14.25px');assert.equal(s.find('.wizard-design-art .theme-preview').style.getPropertyValue('--h1-device-size'),'24px');
 s.goTo('buttons');assert.equal(s.find('[data-typography-device="mobile"]').getAttribute('aria-pressed'),'true');s.set('[name="buttonSizeMobile"]',17);s.goTo('fonts');assert.equal(s.find('[name="fontSizeMobile"]').value,'14.25');pick('tablet');assert.equal(s.find('[name="fontSizeTablet"]').value,'18.5');pick('desktop');assert.equal(s.find('[name="fontSize"]').value,'1.125');assert.equal(s.find('[name="fontSizeUnit"]').value,'rem');s.finishSetup();
 assert.equal(s.stored().settings.heroSizeMobile,24);assert.equal(s.stored().settings.fontSizeMobile,14.25);assert.equal(s.stored().settings.fontSizeUnit,'rem');assert.equal(s.stored().settings.fontSize,1.125);
 s.click('[data-device="mobile"]');const doc=await mountCanvas(s);assert.equal(doc.querySelector('#website-root').style.getPropertyValue('--body-size'),'14.25px');assert.equal(doc.querySelector('#website-root').style.getPropertyValue('--button-size'),'17px');
 s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.find('[data-theme-group="fonts"] > summary').click();s.click('#left-panel [data-typography-device="mobile"]');assert.equal(s.find('[data-field="settings.fontSizeMobile"]').value,'14.25');assert.ok(s.find('[data-field="settings.buttonSizeMobile"]'));assert.ok([...s.doc.querySelectorAll('#left-panel [data-typography-device="mobile"]')].every(button=>button.getAttribute('aria-pressed')==='true'));s.set('[data-field="settings.fontSizeMobile"]',15);s.click('[data-action="undo"]');assert.equal(s.stored().settings.fontSizeMobile,14.25);s.click('#left-panel [data-typography-device="desktop"]');assert.equal(s.find('[data-field="settings.fontSizeUnit"]').value,'rem');
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('text effects offer editable gradient outlines, fractional mobile widths and uploaded image fills with undo',async t=>{
 const s=await studio(t);s.click('[data-type="heading"]');const id=s.stored().pages[0].sections[0].elements.at(-1).id,saved=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id);s.click('[data-inspector-tab="style"]');
 s.set('[data-field="element.textPaint"]','gradient');s.click('[data-field="element.textOutline"]');s.set('[data-field="element.textOutlineWidth"]',2.5);s.set('[data-gradient-editor="text"] [data-color-value]','#ff0000');s.click('[data-gradient-editor="text"] [data-gradient-stop="end"]');s.set('[data-gradient-editor="text"] [data-color-value]','#00ff00');assert.equal(saved().textOutlineWidth,2.5);
 s.click('[data-device="mobile"]');s.set('[data-field="element.textOutlineWidth"]',.75);s.set('[data-field="element.textPaint"]','image');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="orange"/></svg>',upload=s.find('[data-upload="textImage"]');Object.defineProperty(upload,'files',{value:[Object.assign(new Blob([svg],{type:'image/svg+xml'}),{name:'text.svg'})]});upload.dispatchEvent(new s.window.Event('change',{bubbles:true}));s.click('[data-device="desktop"]');await new Promise(resolve=>setTimeout(resolve,40));
 assert.equal(saved().src,'');assert.ok(saved().responsive.mobile.textImage.startsWith('data:image/svg+xml;base64,'));assert.equal(saved().textImage,'');assert.equal(saved().responsive.mobile.textOutlineWidth,.75);s.click('[data-device="mobile"]');const doc=await mountCanvas(s);assert.ok(doc.querySelector(`[data-element="${id}"] [data-inline-field="title"] .text-effect-text`));assert.ok(doc.querySelector(`[data-element="${id}"] filter[id$="0p75"]`));
 s.click('[data-action="undo"]');assert.equal(saved().responsive.mobile.textImage,undefined);s.click('[data-action="redo"]');assert.ok(saved().responsive.mobile.textImage);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('text gradient bar adds and moves stops with independent mobile edits, radial mode and undo',async t=>{
 const s=await studio(t);s.click('[data-type="heading"]');const id=s.stored().pages[0].sections[0].elements.at(-1).id,saved=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id),root='[data-gradient-editor="text"]';s.click('[data-inspector-tab="style"]');s.set('[data-field="element.textPaint"]','gradient');
 assert.equal(s.doc.querySelector('[data-field="element.textGradientStart"]'),null);s.click(`${root} [data-gradient-add]`);s.set(`${root} [data-color-value]`,'#ff880080');s.set(`${root} [data-gradient-position]`,37.5);s.click(`${root} [data-gradient-add]`);s.set(`${root} [data-color-value]`,'#00aaff');
 const desktop=saved().textGradientStops;assert.equal(desktop.length,4);assert.ok(desktop.some(stop=>stop.position===37.5&&stop.color==='#ff880080'));assert.equal(s.stored().settings.textGradientStops,undefined);
 s.click('[data-device="mobile"]');s.click(`${root} [data-gradient-add]`);const selected=s.find(`${root} [aria-current="true"]`);selected.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true,bubbles:true}));const mobile=saved().responsive.mobile.textGradientStops;assert.equal(mobile.length,5);assert.deepEqual(saved().textGradientStops,desktop);
 s.set('[data-field="element.textGradientType"]','radial');assert.equal(s.doc.querySelector('[data-field="element.textGradientAngle"]'),null);assert.equal(s.doc.querySelectorAll(`${root} [data-gradient-stop]`).length,5);s.click(`${root} [data-gradient-remove]`);assert.equal(saved().responsive.mobile.textGradientStops.length,4);s.click('[data-action="undo"]');assert.equal(saved().responsive.mobile.textGradientStops.length,5);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);s.click('[data-inspector-tab="style"]');assert.equal(s.doc.querySelectorAll(`${root} [data-gradient-stop]`).length,5);s.click('[data-device="desktop"]');assert.equal(s.doc.querySelectorAll(`${root} [data-gradient-stop]`).length,4);assert.deepEqual(saved().textGradientStops,desktop);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('gallery text and background gradient bars edit multiple independent stops with undo',async t=>{
 const s=await studio(t);s.click('[data-type="slider"]');const saved=()=>s.stored().pages[0].sections[0].elements.at(-1);s.click('[data-inspector-tab="style"]');s.set('[data-field="element.sliderTextPaint"]','gradient');s.set('[data-field="element.sliderCaptionBackground"]','gradient');
 const text='[data-gradient-editor="sliderText"]',caption='[data-gradient-editor="sliderCaption"]';s.click(`${text} [data-gradient-add]`);s.set(`${text} [data-color-value]`,'#ff000080');s.set(`${text} [data-gradient-position]`,25);s.click(`${caption} [data-gradient-add]`);s.set(`${caption} [data-color-value]`,'#00ff0040');s.set(`${caption} [data-gradient-position]`,65);
 assert.equal(saved().sliderTextGradientStops.length,3);assert.ok(saved().sliderTextGradientStops.some(stop=>stop.color==='#ff000080'&&stop.position===25));assert.ok(saved().sliderCaptionGradientStops.some(stop=>stop.color==='#00ff0040'&&stop.position===65));assert.equal(s.stored().settings.sliderTextGradientStops,undefined);
 s.click(`${caption} [data-gradient-remove]`);assert.equal(saved().sliderCaptionGradientStops.length,2);s.click('[data-action="undo"]');assert.equal(saved().sliderCaptionGradientStops.length,3);assert.equal(saved().sliderTextGradientStops.length,3);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${saved().id}"]`);s.click('[data-inspector-tab="style"]');assert.ok(s.find('[data-shared-device-note]').textContent.includes('Für alle Geräte'));const textStops=saved().sliderTextGradientStops,captionStops=saved().sliderCaptionGradientStops;
 s.set('[data-field="element.sliderTextPaint"]','color');s.set('[data-field="element.sliderTextColor"]','#00ff00');s.set('[data-field="element.sliderCaptionBackground"]','color');s.set('[data-field="element.sliderCaptionColor"]','#abcdef80');assert.equal(saved().sliderTextColor,'#00ff00');assert.equal(saved().sliderCaptionColor,'#abcdef80');s.set('[data-field="element.sliderTextPaint"]','gradient');s.set('[data-field="element.sliderCaptionBackground"]','gradient');assert.deepEqual(saved().sliderTextGradientStops,textStops);assert.deepEqual(saved().sliderCaptionGradientStops,captionStops);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('chrome background gradient bars preserve header, footer and mobile stops and undo single-color changes',async t=>{
 const s=await studio(t),root='[data-chrome-editor] [data-gradient-editor="background"]';s.click('.rail [data-tab="settings"]');s.click('[data-action="chrome-header"]');s.set('[data-chrome-field="row.backgroundPaint"]','gradient');s.click(`${root} [data-gradient-add]`);s.set(`${root} [data-color-value]`,'#12345680');s.set(`${root} [data-gradient-position]`,30);
 const header=()=>s.stored().settings.headerBuilder.rows[0],desktop=header().backgroundGradientStops;assert.equal(desktop.length,3);s.click('[data-chrome-action="device"][data-value="mobile"]');s.click(`${root} [data-gradient-add]`);assert.equal(header().responsive.mobile.backgroundGradientStops.length,4);assert.deepEqual(header().backgroundGradientStops,desktop);
 s.set('[data-chrome-field="row.backgroundPaint"]','color');assert.equal(s.doc.querySelector(root),null);assert.equal(header().responsive.mobile.backgroundPaint,'color');assert.equal(header().responsive.mobile.backgroundGradientStops.length,4);s.click('[data-chrome-action="undo"]');assert.equal(header().responsive.mobile.backgroundGradientStops.length,4);assert.equal(s.doc.querySelectorAll(`${root} [data-gradient-stop]`).length,4);
 s.click('[data-chrome-action="done"]');s.click('[data-action="chrome-footer"]');s.set('[data-chrome-field="row.backgroundPaint"]','gradient');s.click(`${root} [data-gradient-add]`);s.set(`${root} [data-color-value]`,'#aabbcc');s.set(`${root} [data-gradient-position]`,70);s.click('[data-chrome-action="done"]');assert.deepEqual(header().backgroundGradientStops,desktop);assert.equal(s.stored().settings.footerBuilder.rows[0].backgroundGradientStops.length,3);assert.equal(s.stored().settings.backgroundGradientStops.length,0);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('legacy two-color gallery and chrome gradients survive switching to edited solid colors',async t=>{
 const s=await studio(t,{prepare:p=>{const gallery=makeElement('slider',{sliderTextPaint:'gradient',sliderTextColor:'#112233',sliderTextGradientEnd:'#445566',sliderCaptionBackground:'gradient',sliderCaptionColor:'#77889980',sliderCaptionGradientEnd:'#aabbcc00'});p.pages[0].sections[0].elements.push(gallery);p.settings.headerBuilder=newChromeLayout('header');Object.assign(p.settings.headerBuilder.rows[0],{background:'#123456',background2:'#654321'});}});const gallery=()=>s.stored().pages[0].sections[0].elements.at(-1);s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${gallery().id}"]`);s.click('[data-inspector-tab="style"]');assert.deepEqual(gallery().sliderTextGradientStops,[]);
 s.set('[data-field="element.sliderTextPaint"]','color');s.set('[data-field="element.sliderTextColor"]','#00ff00');s.set('[data-field="element.sliderCaptionBackground"]','color');s.set('[data-field="element.sliderCaptionColor"]','#ff880080');s.set('[data-field="element.sliderTextPaint"]','gradient');s.set('[data-field="element.sliderCaptionBackground"]','gradient');assert.deepEqual(gallery().sliderTextGradientStops.map(stop=>stop.color),['#112233','#445566']);assert.deepEqual(gallery().sliderCaptionGradientStops.map(stop=>stop.color),['#77889980','#aabbcc00']);
 s.click('.rail [data-tab="settings"]');s.click('[data-action="chrome-header"]');assert.equal(s.stored().settings.headerBuilder.rows[0].backgroundGradientStops,undefined);s.set('[data-chrome-field="row.backgroundPaint"]','color');const original=s.stored().settings.headerBuilder.rows[0].backgroundGradientStops;assert.deepEqual(original.map(stop=>stop.color),['#123456','#654321']);s.set('[data-chrome-field="row.background"]','#ff000080');s.set('[data-chrome-field="row.backgroundPaint"]','gradient');assert.deepEqual(s.stored().settings.headerBuilder.rows[0].backgroundGradientStops,original);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('chrome colors support alpha, safe invalid input and gradient round trips without losing colors',async t=>{
 const s=await studio(t);s.click('.rail [data-tab="settings"]');s.click('[data-action="chrome-header"]');s.set('[data-chrome-field="row.background"]','#11223380');const row=()=>s.stored().settings.headerBuilder.rows[0];assert.equal(row().background,'#11223380');assert.ok(s.find('[data-chrome-field="row.background"]').closest('[data-color-field]').querySelector('[data-color-alpha]'));
 s.set('[data-chrome-field="row.backgroundPaint"]','gradient');s.click('[data-gradient-editor="background"] [data-gradient-add]');s.set('[data-gradient-editor="background"] [data-color-value]','#ff880040');const stops=row().backgroundGradientStops;assert.equal(row().background,'#11223380');s.set('[data-chrome-field="row.backgroundPaint"]','color');s.set('[data-chrome-field="row.background"]','#aabbcc40');s.set('[data-chrome-field="row.backgroundPaint"]','gradient');assert.deepEqual(row().backgroundGradientStops,stops);s.set('[data-chrome-field="row.backgroundPaint"]','color');assert.equal(s.find('[data-chrome-field="row.background"]').value,'#aabbcc40');
 s.click('[data-chrome-action="add"][data-chrome-type="button"]');s.click('[data-chrome-action="panel"][data-panel="design"]');s.set('[data-chrome-field="style.background"]','#abcdef80');const block=()=>row().zones.left.at(-1);assert.equal(block().style.background,'#abcdef80');s.set('[data-chrome-controls] [data-color-field="background"] [data-color-alpha]',60);assert.equal(block().style.background,'#abcdef99');s.set('[data-chrome-field="style.background"]','rgba(171,205,239,0.5)');assert.equal(block().style.background,'#abcdef80');s.click('[data-chrome-action="device"][data-value="mobile"]');s.set('[data-chrome-field="style.background"]','#10203040');assert.equal(block().responsive.mobile.background,'#10203040');s.set('[data-chrome-field="style.background"]','invalid;');assert.equal(block().responsive.mobile.background,'#10203040');assert.equal(s.find('[data-chrome-field="style.background"]').checkValidity(),false);s.click('[data-chrome-action="reset-block-color"][data-color-key="background"]');assert.equal(block().responsive.mobile.background,undefined);assert.equal(block().style.background,'#abcdef80');
 s.click('[data-chrome-action="done"]');const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(files['css/site.css'].includes('#aabbcc40'));assert.ok(files['css/site.css'].includes('#abcdef80'));assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('image filter sliders and presets retain values, device overrides, reset and undo without changing captions or files',async t=>{
 const image=makeElement('image',{src:'data:image/png;base64,aGVsbG8=',imageCaptionEnabled:true,imageCaption:'Das Original bleibt erhalten.'}),s=await studio(t,{prepare:p=>p.pages[0].sections[0].elements.push(image)}),saved=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===image.id);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${image.id}"]`);s.click('[data-inspector-tab="style"]');s.set('[data-field="element.imageSaturation"]',140);s.set('[data-field="element.imageBlur"]',1.5);
 assert.equal(saved().imageSaturation,140);assert.equal(saved().imageBlur,1.5);assert.equal(s.find('[data-image-filter-output="imageBlur"]').value,'1.5px');assert.equal(saved().src,image.src);assert.equal(saved().imageCaption,image.imageCaption);
 s.click('[data-filter-preset="grayscale"]');assert.equal(saved().imageGrayscale,100);assert.equal(saved().imageSaturation,100);assert.equal(saved().imageBlur,0);
 s.click('[data-device="mobile"]');s.click('[data-filter-preset="original"]');assert.equal(saved().imageGrayscale,100);assert.equal(saved().responsive.mobile.imageGrayscale,0);assert.equal(s.find('[data-field="element.imageGrayscale"]').value,'0');
 s.click('[data-responsive-reset="element.imageGrayscale"]');assert.equal(saved().responsive.mobile.imageGrayscale,undefined);assert.equal(s.find('[data-field="element.imageGrayscale"]').value,'100');s.click('[data-action="undo"]');assert.equal(saved().responsive.mobile.imageGrayscale,0);s.click('[data-action="redo"]');assert.equal(saved().responsive.mobile.imageGrayscale,undefined);
 const doc=await mountCanvas(s),node=doc.querySelector(`[data-element="${image.id}"]`);assert.ok(node.style.getPropertyValue('--image-filter').includes('grayscale(100%)'));assert.equal(node.querySelector('figcaption').style.filter,'');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('context help explains designer terms without changing projects, closing setup or entering exports',async t=>{
 const s=await studio(t),before=s.stored();s.click('[data-type="grid-container"]');const gridBefore=s.stored();await new Promise(resolve=>setImmediate(resolve));s.click('#inspector [data-context-help="grid"]');assert.ok(s.find('.context-help-popover').textContent.includes('Raster'));assert.deepEqual(s.stored(),gridBefore);
 s.find('.context-help-popover').dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(s.doc.querySelector('.context-help-popover'),null);
 s.click('[data-action="setup"]');await new Promise(resolve=>setImmediate(resolve));s.goTo('fonts');await new Promise(resolve=>setImmediate(resolve));s.click('#wizard-form [data-context-help="weight"]');assert.ok(s.find('.context-help-popover').textContent.includes('dünn oder fett'));s.find('.context-help-popover').dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.ok(s.find('#wizard-form'));assert.equal(s.stored().settings.font,before.settings.font);
 s.click('[data-action="close-modal"]');const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(!files['index.html'].includes('data-context-help'));assert.ok(!files['js/site.js']?.includes('bindContextHelp'));assert.deepEqual(s.errors,[]);
});

test('image lightbox settings persist, support undo and keep the canvas editable',async t=>{
 const photo=makeElement('image',{src:'data:image/png;base64,aGVsbG8=',alt:'Meer'}),s=await studio(t,{prepare:p=>p.pages[0].sections[0].elements.push(photo)}),saved=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===photo.id);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${photo.id}"]`);assert.equal(s.find('[data-field="element.imageLightbox"]').checked,false);
 s.click('[data-field="element.imageLightbox"]');assert.equal(saved().imageLightbox,true);const doc=await mountCanvas(s);assert.equal(doc.querySelector('[data-image-lightbox-open]'),null);assert.ok(doc.querySelector(`[data-element="${photo.id}"] [data-inline-media]`));
 const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(files['index.html'].includes('data-image-lightbox-open'));assert.ok(files['js/site.js'].includes('bindImageLightboxes'));
 s.click('[data-action="undo"]');assert.equal(saved().imageLightbox,false);s.click('[data-action="redo"]');assert.equal(saved().imageLightbox,true);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('a hover picture can be loaded, removed and undone without a device copy',async t=>{
 const src='data:image/png;base64,aGVsbG8=',photo=makeElement('image',{src,hoverSrc:src}),empty=makeElement('image'),s=await studio(t,{prepare:p=>p.pages[0].sections[0].elements.push(photo,empty)}),saved=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===photo.id);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${empty.id}"]`);assert.equal(s.doc.querySelector('[data-upload="hoverSrc"]'),null);
 s.click(`[data-action="select-element"][data-id="${photo.id}"]`);assert.equal(s.find('[data-upload="hoverSrc"]').dataset.targetId,photo.id);
 s.click('[data-action="clear-hover-image"]');assert.equal(saved().hoverSrc,'');assert.equal(saved().src,src);assert.equal(s.doc.querySelector('[data-action="clear-hover-image"]'),null);
 s.click('[data-action="undo"]');assert.equal(saved().hoverSrc,src);
 s.click('[data-device="mobile"]');const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="orange"/></svg>',upload=s.find('[data-upload="hoverSrc"]');Object.defineProperty(upload,'files',{value:[Object.assign(new Blob([svg],{type:'image/svg+xml'}),{name:'hover.svg'})]});upload.dispatchEvent(new s.window.Event('change',{bubbles:true}));
 for(let i=0;i<100&&saved().hoverSrc===src;i++)await new Promise(resolve=>setTimeout(resolve,20));
 assert.match(saved().hoverSrc,/^data:image\/svg\+xml/);assert.equal(saved().src,src);assert.equal(saved().responsive?.mobile?.hoverSrc,undefined);assert.deepEqual(s.errors,[]);
});

test('image captions are optional content with live styling, preserved text and undo',async t=>{
 const s=await studio(t);for(const type of ['html-figure','html-figcaption','html-picture'])assert.equal(s.doc.querySelector(`[data-type="${type}"]`),null);
 s.click('[data-type="image"]');const id=s.stored().pages[0].sections[0].elements.at(-1).id,saved=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id),doc=await mountCanvas(s),select=()=>{s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);};
 assert.equal(doc.querySelector(`[data-element="${id}"] figcaption`),null);s.click('[data-field="element.imageCaptionEnabled"]');s.set('[data-field="element.imageCaption"]','Unser Bild am Meer');assert.equal(doc.querySelector(`[data-element="${id}"] figcaption`).textContent,'Unser Bild am Meer');assert.equal(saved().imageCaptionEnabled,true);
 s.click('[data-inspector-tab="style"]');s.set('[data-field="element.fontSize"]',18);s.set('[data-field="element.color"]','#123456');s.click('#inspector .quick-chip[title="Mitte"]');s.set('[data-field="element.mediaFrame"]','16/9');assert.equal(saved().fontSize,18);assert.equal(saved().align,'center');assert.equal(saved().mediaFrame,'16/9');
 s.click('[data-inspector-tab="content"]');s.click('[data-field="element.imageCaptionEnabled"]');assert.equal(doc.querySelector(`[data-element="${id}"] figcaption`),null);assert.equal(saved().imageCaption,'Unser Bild am Meer');s.click('[data-action="undo"]');assert.equal(saved().imageCaptionEnabled,true);select();assert.equal(s.find('[data-field="element.imageCaption"]').value,'Unser Bild am Meer');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('uploaded image and slider clicks only select while top right controls open the correct upload',async t=>{
 const photos=['data:image/png;base64,YQ==','data:image/png;base64,Yg=='];let imageId,sliderId;
 const s=await studio(t,{prepare:p=>{const image=makeElement('image',{src:photos[0]}),slider=makeElement('slider',{slides:photos});imageId=image.id;sliderId=slider.id;p.pages[0].sections=[makeSection('Bilder',{elements:[image,slider]})];}}),doc=await mountCanvas(s),input=s.find('#canvas-image-upload');let uploads=0;input.click=()=>{uploads++;};
 const image=doc.querySelector(`[data-element="${imageId}"]`),slider=doc.querySelector(`[data-element="${sliderId}"]`);image.querySelector('img').click();assert.equal(uploads,0);assert.equal(image.classList.contains('is-selected'),true);image.querySelector('[data-replace-media]').click();assert.equal(uploads,1);assert.equal(input.dataset.targetId,imageId);
 slider.querySelector('img').click();assert.equal(uploads,1);assert.equal(slider.classList.contains('is-selected'),true);slider.querySelector('[data-next]').click();slider.querySelector('.slide[aria-hidden="false"] img').click();assert.equal(uploads,1);slider.querySelector('[data-replace-media]').click();assert.equal(uploads,2);assert.equal(input.dataset.targetId,sliderId);assert.equal(input.dataset.slideIndex,'1');
 slider.querySelector('[data-replace-media]').dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert.equal(uploads,3);assert.equal(input.dataset.slideIndex,'1');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('PDF height changes move the following gallery live and remain undoable per device',async t=>{
 const pdf=makeElement('pdf',{rows:4,span:12}),gallery=makeElement('slider',{galleryEnabled:true,galleryLayout:'grid',row:5,span:12}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Keine Überlappung',{elements:[pdf,gallery]})]}),doc=await mountCanvas(s),saved=id=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id),node=id=>doc.querySelector(`[data-element="${id}"]`);
 const pointer=(target,type,y)=>target.dispatchEvent(new doc.defaultView.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientY:y}));
 node(pdf.id).getBoundingClientRect=()=>({height:200});pointer(node(pdf.id).querySelector('[data-resize-height]'),'pointerdown',200);pointer(doc.body,'pointermove',600);assert.ok(parseInt(node(gallery.id).style.gridRow)>=16);pointer(doc.body,'pointerup',600);assert.equal(saved(gallery.id).row,saved(pdf.id).row+saved(pdf.id).rows);
 s.click('[data-action="undo"]');assert.equal(saved(gallery.id).row,5);s.click('[data-action="redo"]');assert.ok(saved(gallery.id).row>=16);s.click('[data-action="undo"]');
 s.click('[data-device="mobile"]');node(pdf.id).getBoundingClientRect=()=>({height:200});pointer(node(pdf.id).querySelector('[data-resize-height]'),'pointerdown',200);pointer(doc.body,'pointermove',600);assert.ok(parseInt(node(gallery.id).style.gridRow)>=16);pointer(doc.body,'pointerup',600);assert.equal(saved(gallery.id).row,5);assert.equal(saved(pdf.id).elementHeight,0);assert.equal(saved(pdf.id).responsive.mobile.elementHeight,600);assert.deepEqual(s.errors,[]);
});

test('Flex and 3D height grips resize downward with independent device values and Grid gets the same grip',async t=>{
 const flex=makeElement('flex-container'),scene=makeElement('scene',{col:7,span:6}),grid=makeElement('grid-container',{row:12}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Alle Höhen',{elements:[flex,scene,grid]})]}),doc=await mountCanvas(s),saved=id=>s.stored().pages[0].sections[0].elements.find(element=>element.id===id),node=id=>doc.querySelector(`[data-element="${id}"]`),originalGrid=saved(grid.id),originalGripCount=doc.querySelectorAll('[data-grid-resize]').length;
 const pointer=(target,type,y)=>target.dispatchEvent(new doc.defaultView.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientY:y}));
 node(flex.id).getBoundingClientRect=()=>({height:250});pointer(node(flex.id).querySelector('[data-resize-height]'),'pointerdown',250);pointer(doc.body,'pointermove',350);pointer(doc.body,'pointermove',450);const flexLayout=()=>node(flex.id).querySelector('[data-container-layout]');assert.equal(flexLayout().style.getPropertyValue('--container-min-height'),'450px');pointer(doc.body,'pointerup',450);assert.equal(saved(flex.id).containerMinHeight,450);assert.equal(saved(flex.id).containerMinHeightUnit,'px');assert.equal(saved(flex.id).elementHeight,0);s.click('[data-action="undo"]');assert.equal(saved(flex.id).containerMinHeight,0);s.click('[data-action="redo"]');assert.equal(saved(flex.id).containerMinHeight,450);
 s.click('[data-device="tablet"]');node(flex.id).getBoundingClientRect=()=>({height:450});pointer(node(flex.id).querySelector('[data-resize-height]'),'pointerdown',450);pointer(doc.body,'pointermove',600);pointer(doc.body,'pointerup',600);assert.equal(saved(flex.id).containerMinHeight,450);assert.equal(saved(flex.id).responsive.tablet.containerMinHeight,600);
 node(scene.id).getBoundingClientRect=()=>({height:250});node(scene.id).querySelector('[data-resize-height]').dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'ArrowDown',shiftKey:true,bubbles:true,cancelable:true}));assert.equal(saved(scene.id).responsive.tablet.elementHeight,300);assert.equal(node(scene.id).style.height,'300px');assert.ok(doc.querySelector('#custom-font').textContent.includes('min-height:0px'));
 const before=s.stored();node(scene.id).getBoundingClientRect=()=>({height:300});pointer(node(scene.id).querySelector('[data-resize-height]'),'pointerdown',300);pointer(doc.body,'pointermove',700);doc.body.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.deepEqual(s.stored(),before);
 assert.ok(saved(grid.id).row>=originalGrid.row);assert.deepEqual({...saved(grid.id),row:originalGrid.row},originalGrid);assert.ok(node(grid.id).querySelector(':scope > [data-resize-height]'),'the Grid container has a height grip too');assert.equal(doc.querySelectorAll('[data-grid-resize]').length,originalGripCount);
 s.click('[data-device="desktop"]');node(grid.id).getBoundingClientRect=()=>({height:300});pointer(node(grid.id).querySelector(':scope > [data-resize-height]'),'pointerdown',300);pointer(doc.body,'pointermove',400);const gridLayout=node(grid.id).querySelector('[data-container-layout]');assert.equal(gridLayout.style.getPropertyValue('--container-min-row'),'200px','the rows grow live');assert.equal(gridLayout.style.getPropertyValue('--container-row-template'),'200px');pointer(doc.body,'pointerup',400);assert.equal(saved(grid.id).containerMinRow,200);assert.equal(saved(grid.id).containerMinHeight,0);assert.deepEqual(saved(grid.id).containerCells,originalGrid.containerCells);
 node(grid.id).getBoundingClientRect=()=>({height:400});pointer(node(grid.id).querySelector(':scope > [data-resize-height]'),'pointerdown',400);pointer(doc.body,'pointermove',250);pointer(doc.body,'pointerup',250);assert.equal(saved(grid.id).containerMinRow,50,'dragging up shrinks the rows again');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('nested content and embed areas use the same height grip and can be edited through Style',async t=>{
 const flex=makeElement('flex-container'),card=makeElement('card',{parentId:flex.id}),embed=makeElement('embed',{row:10}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Inhalte',{elements:[flex,card,embed]})]}),doc=await mountCanvas(s),saved=id=>s.stored().pages[0].sections[0].elements.find(element=>element.id===id),before=structuredClone(saved(flex.id));
 doc.querySelector(`[data-resize-height="${card.id}"]`).dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'ArrowDown',shiftKey:true,bubbles:true,cancelable:true}));assert.equal(saved(card.id).elementHeight,250);assert.deepEqual(saved(flex.id),before);assert.equal(doc.querySelector(`[data-element="${card.id}"]`).style.minHeight,'250px');
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${embed.id}"]`);s.click('[data-inspector-tab="style"]');s.set('[data-field="element.elementHeight"]',450);assert.equal(saved(embed.id).elementHeight,450);assert.ok(doc.querySelector('#custom-font').textContent.includes('height:100%!important;aspect-ratio:auto!important;'));assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('image height dragging previews and persists independently per device with undo and cancellation',async t=>{
 const photo=makeElement('image',{span:8}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Bildhöhe',{elements:[photo]})]}),doc=await mountCanvas(s),saved=()=>s.stored().pages[0].sections[0].elements[0],node=()=>doc.querySelector(`[data-element="${photo.id}"]`);
 const pointer=(target,type,y)=>target.dispatchEvent(new doc.defaultView.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientY:y}));
 node().getBoundingClientRect=()=>({height:200});pointer(node().querySelector('[data-resize-height]'),'pointerdown',200);pointer(doc.body,'pointermove',250);pointer(doc.body,'pointermove',300);assert.equal(node().style.getPropertyValue('--media-box-height'),'300px');assert.equal(node().style.gridRow,'1/span 8');pointer(doc.body,'pointerup',300);
 assert.equal(saved().mediaHeight,300);assert.equal(saved().span,8);s.click('[data-action="undo"]');assert.equal(saved().mediaHeight,0);s.click('[data-action="redo"]');assert.equal(saved().mediaHeight,300);
 s.click('[data-device="mobile"]');node().getBoundingClientRect=()=>({height:300});pointer(node().querySelector('[data-resize-height]'),'pointerdown',300);pointer(doc.body,'pointermove',200);pointer(doc.body,'pointerup',200);assert.equal(saved().mediaHeight,300);assert.equal(saved().responsive.mobile.mediaHeight,200);assert.equal(node().style.getPropertyValue('--media-box-height'),'200px');
 const before=s.stored();node().getBoundingClientRect=()=>({height:200});pointer(node().querySelector('[data-resize-height]'),'pointerdown',200);pointer(doc.body,'pointermove',500);doc.body.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.deepEqual(s.stored(),before);assert.equal(node().style.getPropertyValue('--media-box-height'),'200px');
 s.click('[data-inspector-tab="style"]');assert.equal(s.find('[data-field="element.mediaHeight"]').value,'200');s.set('[data-field="element.mediaFrame"]','16/9');assert.equal(saved().responsive.mobile.mediaHeight,0);assert.equal(node().style.getPropertyValue('--media-box-ratio'),'16/9');s.click('[data-action="undo"]');assert.equal(saved().responsive.mobile.mediaHeight,200);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('nested images resize vertically by keyboard without changing their parent container',async t=>{
 const flex=makeElement('flex-container'),photo=makeElement('image',{parentId:flex.id,mediaHeight:180}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Flexbild',{elements:[flex,photo]})]}),doc=await mountCanvas(s),before=s.stored().pages[0].sections[0].elements[0];
 doc.querySelector(`[data-resize-height="${photo.id}"]`).dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'ArrowDown',shiftKey:true,bubbles:true,cancelable:true}));assert.equal(s.stored().pages[0].sections[0].elements[1].mediaHeight,230);assert.deepEqual(s.stored().pages[0].sections[0].elements[0],before);assert.equal(doc.querySelector(`[data-element="${photo.id}"]`).style.getPropertyValue('--media-box-height'),'230px');assert.deepEqual(s.errors,[]);
});

test('stack image height dragging preserves relative geometry and does not introduce a fixed pixel height',async t=>{
 const stack=makeElement('stack-container'),photo=makeElement('image',{parentId:stack.id,stackX:0,stackY:0,stackWidth:100,stackHeight:50,stackZ:1}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Ebenenbild',{elements:[stack,photo]})]}),doc=await mountCanvas(s),node=doc.querySelector(`[data-element="${photo.id}"]`),stage=node.parentElement;
 node.getBoundingClientRect=()=>({height:250});stage.getBoundingClientRect=()=>({height:500});const pointer=(target,type,y)=>target.dispatchEvent(new doc.defaultView.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientY:y}));
 pointer(node.querySelector('[data-resize-height]'),'pointerdown',250);pointer(doc.body,'pointermove',350);assert.equal(node.style.height,'70%');assert.equal(node.querySelector('[data-resize-height]').getAttribute('aria-valuenow'),'350');pointer(doc.body,'pointerup',350);
 const saved=s.stored().pages[0].sections[0].elements[1];assert.equal(saved.stackHeight,70);assert.equal(saved.mediaHeight,0);assert.deepEqual(normalizeProject(s.stored()),s.stored());s.click('[data-action="undo"]');assert.equal(s.stored().pages[0].sections[0].elements[1].stackHeight,50);assert.deepEqual(s.errors,[]);
});

test('image fit chooses a usable frame and preserves independent device ratios and positions with undo',async t=>{
 const s=await studio(t);s.click('[data-type="image"]');s.click('[data-inspector-tab="style"]');const id=s.stored().pages[0].sections[0].elements.at(-1).id,saved=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id);
 assert.equal(s.find('[data-field="element.mediaFrame"]').value,'auto');s.set('[data-field="element.objectFit"]','cover');assert.equal(saved().mediaFrame,'container');assert.equal(s.find('[data-field="element.mediaFrame"]').value,'container');
 s.set('[data-field="element.mediaFrame"]','1/1');s.set('[data-field="element.objectPositionX"]',75);s.click('[data-device="mobile"]');s.set('[data-field="element.objectFit"]','contain');s.set('[data-field="element.mediaFrame"]','16/9');assert.equal(saved().objectFit,'cover');assert.equal(saved().responsive.mobile.objectFit,'contain');assert.equal(saved().mediaFrame,'1/1');assert.equal(saved().responsive.mobile.mediaFrame,'16/9');
 const doc=await mountCanvas(s),node=doc.querySelector(`[data-element="${id}"]`);assert.equal(node.style.getPropertyValue('--media-fit'),'contain');assert.equal(node.style.getPropertyValue('--media-box-ratio'),'16/9');assert.equal(node.style.getPropertyValue('--media-position'),'75% 50%');
 s.click('[data-action="undo"]');assert.equal(saved().responsive.mobile.mediaFrame,undefined);s.click('[data-action="redo"]');assert.equal(saved().responsive.mobile.mediaFrame,'16/9');s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);s.click('[data-device="desktop"]');assert.equal(s.find('[data-field="element.mediaFrame"]').value,'1/1');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('style shadows expose colored offsets and inset settings with live device overrides and undo',async t=>{
 const s=await studio(t);s.click('[data-type="heading"]');s.click('[data-inspector-tab="style"]');const id=s.stored().pages[0].sections[0].elements.at(-1).id,saved=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id);
 assert.equal(s.find('[data-shadow-controls="shadow"] [data-shadow-body]').hidden,true);s.click('[data-field="element.shadowEnabled"]');assert.equal(s.find('[data-shadow-controls="shadow"] [data-shadow-body]').hidden,false);
 s.set('[data-field="element.shadowX"]',-18);s.set('[data-field="element.shadowSpread"]',-4);s.set('[data-field="element.shadowColor"]','rgba(10, 20, 30, 0.5)');s.click('[data-field="element.shadowInset"]');s.click('[data-field="element.textShadowEnabled"]');s.set('[data-field="element.textShadowX"]',-3);s.set('[data-field="element.textShadowBlur"]',7);
 assert.equal(saved().shadowColor,'#0a141e80');assert.equal(saved().shadowX,-18);assert.equal(saved().shadowSpread,-4);assert.equal(saved().shadowInset,true);
 const doc=await mountCanvas(s),style=()=>doc.querySelector(`[data-element="${id}"]`).style;assert.ok(style().boxShadow.includes('inset -18px 8px 24px -4px'));assert.ok(style().textShadow.includes('-3px 2px 7px'));
 s.click('[data-device="mobile"]');s.click('[data-field="element.shadowEnabled"]');s.click('[data-field="element.textShadowEnabled"]');assert.equal(saved().shadowEnabled,true);assert.equal(saved().responsive.mobile.shadowEnabled,false);assert.equal(saved().responsive.mobile.textShadowEnabled,false);s.click('[data-action="undo"]');assert.equal(saved().responsive.mobile.textShadowEnabled,undefined);s.click('[data-action="redo"]');assert.equal(saved().responsive.mobile.textShadowEnabled,false);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('dragging the floating handle into section padding reaches the first grid row and supports undo',async t=>{
 const heading=makeElement('heading',{col:7,span:6,row:2,rows:3}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Oben',{elements:[heading]})]});
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${heading.id}"]`);const doc=await mountCanvas(s),node=doc.querySelector(`[data-element="${heading.id}"]`),grid=node.closest('[data-grid]'),section=grid.closest('[data-section]');
 grid.style.gridTemplateRows='26px 26px 26px 26px';grid.style.gridTemplateColumns=Array(12).fill('80px').join(' ');grid.style.rowGap='16px';grid.style.columnGap='16px';grid.getBoundingClientRect=()=>({left:50,top:56,width:1136});node.getBoundingClientRect=()=>({left:626,top:98});
 const drag=(target,type,x,y)=>{const event=new doc.defaultView.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y});Object.defineProperty(event,'dataTransfer',{value:{setData(){}}});target.dispatchEvent(event);};
 const handle=doc.querySelector('[data-element-toolbar] [data-drag-element]');assert.ok(handle);drag(handle,'dragstart',636,53);drag(section,'dragover',636,11);
 assert.equal(doc.querySelector('.drop-marker').style.top,'0px');drag(section,'drop',636,11);
 assert.equal(s.stored().pages[0].sections[0].elements[0].row,1);assert.equal(doc.querySelector(`[data-element="${heading.id}"]`).style.gridRow,'1/span 3');s.click('[data-action="undo"]');assert.equal(s.stored().pages[0].sections[0].elements[0].row,2);assert.deepEqual(s.errors,[]);
});

test('element font units retain fractions across device edits, undo and export without raster fields',async t=>{
 const s=await studio(t);s.click('[data-type="heading"]');s.click('[data-inspector-tab="style"]');
 for(const key of ['col','row','span','rows'])assert.equal(s.doc.querySelector(`[data-field="element.${key}"]`),null);
 assert.deepEqual([...s.find('[data-field="element.fontSizeUnit"]').options].map(option=>option.value),['px','rem','em','vw']);assert.equal(s.find('[data-field="element.fontSizeUnit"] option[value="vw"]').textContent,'% der Fensterbreite (vw)');
 const id=s.stored().pages[0].sections[0].elements.at(-1).id,saved=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id);
 s.set('[data-field="element.fontSizeUnit"]','rem');s.set('[data-field="element.fontSize"]',1.375);const doc=await mountCanvas(s);
 assert.equal(doc.querySelector(`[data-element="${id}"]`).style.fontSize,'1.375rem');
 s.click('[data-device="mobile"]');s.set('[data-field="element.fontSizeUnit"]','em');s.set('[data-field="element.fontSize"]',1.125);assert.equal(saved().fontSize,1.375);assert.equal(saved().fontSizeUnit,'rem');assert.equal(saved().responsive.mobile.fontSize,1.125);assert.equal(saved().responsive.mobile.fontSizeUnit,'em');
 s.click('[data-action="undo"]');assert.equal(saved().responsive.mobile.fontSize,undefined);s.click('[data-action="redo"]');assert.equal(saved().responsive.mobile.fontSize,1.125);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.match(websiteFiles(s.stored(),siteCSS,'')['css/site.css'],/font-size:\s*1\.125em/);assert.deepEqual(s.errors,[]);
});

test('spacing sliders save one undoable drag and reset the responsive value and unit together',async t=>{
 const heading=makeElement('heading',{marginTop:20}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Abstände',{elements:[heading]})]});s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${heading.id}"]`);s.click('[data-inspector-tab="style"]');s.click('[data-device="mobile"]');
 const saved=()=>s.stored().pages[0].sections[0].elements[0],row=()=>s.find('[data-field="element.marginTop"]').closest('[data-spacing-control]');
 assert.equal(row().querySelectorAll('[data-responsive-for]').length,1);assert.ok(row().textContent.includes('Von Desktop'));
 s.set('[data-field="element.marginTopUnit"]','rem');s.set('[data-field="element.marginTop"]',1.25);let slider=row().querySelector('[data-spacing-slider]');slider.focus();
 for(const value of ['2.5','3.75']){slider.value=value;slider.dispatchEvent(new s.window.Event('input',{bubbles:true}));}slider.dispatchEvent(new s.window.Event('change',{bubbles:true}));
 assert.equal(saved().responsive.mobile.marginTop,3.75);assert.equal(saved().marginTop,20);assert.equal(s.find('[data-field="element.marginTop"]').value,'3.75');assert.equal(row().querySelectorAll('[data-responsive-for]').length,1);
 s.click('[data-action="undo"]');assert.equal(saved().responsive.mobile.marginTop,1.25);s.click('[data-action="redo"]');assert.equal(saved().responsive.mobile.marginTop,3.75);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${heading.id}"]`);s.click('[data-responsive-reset="element.marginTop"]');assert.equal(saved().responsive.mobile?.marginTop,undefined);assert.equal(saved().responsive.mobile?.marginTopUnit,undefined);assert.equal(s.find('[data-field="element.marginTop"]').value,'20');assert.equal(s.find('[data-field="element.marginTopUnit"]').value,'px');
 s.click('[data-action="undo"]');assert.equal(saved().responsive.mobile.marginTop,3.75);assert.equal(saved().responsive.mobile.marginTopUnit,'rem');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('vertical dragging uses resolved row heights, preserves the grab offset and commits the previewed cell',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="card"]');const current=()=>s.stored().pages[0].sections.at(-1).elements[0],id=current().id;
 const doc=await mountCanvas(s),grid=doc.querySelector(`[data-element="${id}"]`).closest('[data-grid]'),handle=doc.querySelector(`[data-drag-element="${id}"]`);
 grid.style.gridTemplateRows='100px 40px 26px 70px 26px 26px';grid.style.gridTemplateColumns=Array(12).fill('50px').join(' ');grid.style.rowGap='10px';grid.style.columnGap='10px';grid.getBoundingClientRect=()=>({left:20,top:50,width:710});
 handle.closest('[data-element]').getBoundingClientRect=()=>({left:20,top:50});
 const drag=(target,type,x,y)=>{const event=new s.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y});Object.defineProperty(event,'dataTransfer',{value:{setData(){},effectAllowed:'',dropEffect:''}});target.dispatchEvent(event);};
 drag(handle,'dragstart',30,35);drag(grid,'dragover',150,195);
 const marker=doc.querySelector('.drop-marker');assert.equal(marker.style.top,'160px');assert.equal(marker.style.left,'120px');assert.equal(marker.style.width,'230px');assert.equal(marker.style.height,'250px');
 drag(grid,'drop',150,195);assert.equal(current().row,3);assert.equal(current().col,3);assert.equal(doc.querySelector(`[data-element="${id}"]`).style.gridRow,'3/span 6');assert.equal(doc.querySelector('.drop-marker'),null);
 s.click('[data-action="undo"]');assert.equal(current().row,1);assert.equal(current().col,1);assert.deepEqual(s.errors,[]);
});

test('layout builds empty semantic sections and nested fixed grids with side frames',async t=>{
 const s=await studio(t),currentSection=()=>s.stored().pages[0].sections.at(-1),get=id=>currentSection().elements.find(e=>e.id===id);
 s.set('#new-section-semantic','main');s.click('[data-action="add-section"]');assert.equal(currentSection().elements.length,0);s.set('[data-field="section.semanticTag"]','main');s.set('[data-field="section.anchor"]','hauptinhalt');
 let doc=await mountCanvas(s);assert.equal(doc.querySelectorAll('main').length,1);assert.ok(doc.querySelector('main#hauptinhalt'));
 s.click('[data-type="flex-container"]');const flex=currentSection().elements.at(-1).id;s.click('[data-inspector-tab="content"]');s.set('[data-field="element.containerColumns"]',3);
 doc.querySelector(`[data-container-id="${flex}"][data-select-container-cell="1"]`).click();s.click('[data-type="grid-container"]');const grid=currentSection().elements.at(-1).id;assert.equal(get(grid).parentId,flex);assert.equal(get(grid).slot,1);
 s.set('[data-container-preset]','1,2,1');assert.equal(get(grid).containerColumns,3);assert.deepEqual(get(grid).containerWeights,[1,2,1]);
 assert.equal(s.doc.querySelector('#inspector [data-field="element.containerRows"]'),null,'rows follow the areas');assert.match(s.doc.querySelector('#inspector .grid-row-count').textContent,/automatisch/);assert.deepEqual(get(grid).containerRowWeights,[1]);
 doc.querySelector(`[data-container-id="${grid}"][data-select-container-cell="2"]`).click();s.click('[data-type="text"]');const text=currentSection().elements.at(-1).id;assert.equal(get(text).parentId,grid);assert.equal(get(text).slot,2);assert.equal(doc.querySelectorAll(`[data-element="${text}"]`).length,1);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${grid}"]`);s.click('[data-inspector-tab="motion"]');s.set('[data-field="element.paddingMode"]','sides');s.set('[data-field="element.paddingTop"]',12);s.set('[data-field="element.marginBottom"]',22);
 s.click('[data-inspector-tab="style"]');s.click('[data-field="element.frameEnabled"]');s.set('[data-field="element.frameMode"]','sides');s.click('#inspector [data-frame-side="Bottom"]');s.set('[data-field="element.frameBottomWidth"]',5);s.set('[data-field="element.frameBottomColor"]','#112233');assert.equal(s.find('#inspector [data-frame-panel="Bottom"]').hidden,false);
 assert.equal(doc.querySelector(`[data-element="${grid}"]`).style.borderBottomWidth,'5px');assert.equal(get(grid).paddingTop,12);assert.equal(get(grid).marginBottom,22);
 s.set('[data-field="element.backgroundType"]','gradient');s.click('[data-background-scope="element"] [data-gradient-add]');s.set('[data-background-scope="element"] [data-color-value]','#123456');assert.equal(get(grid).backgroundGradientStops.length,3);
 const layout=doc.querySelector(`[data-container-layout="${grid}"]`);assert.equal(layout.querySelector(':scope > [data-container-divider]'),null);assert.equal(layout.querySelector(':scope > [data-container-row-divider]'),null);assert.equal(layout.style.getPropertyValue('--container-row-template'),'100px');assert.deepEqual(get(grid).containerWeights,[1,2,1]);assert.deepEqual(get(grid).containerRowWeights,[1]);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${grid}"]`);doc.querySelector('[data-canvas-action="duplicate"]').click();const copy=currentSection().elements.find(e=>e.name==='Grid-Container Kopie');assert.ok(copy);assert.equal(currentSection().elements.filter(e=>e.parentId===copy.id).length,1);assert.equal(currentSection().elements.filter(e=>e.parentId===grid).length,1);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('the first and last remaining section expose actions above navigation and can be duplicated or deleted',async t=>{
 const s=await studio(t,{prepare:project=>{project.pages[0].sections=[makeSection('Erster Abschnitt')];}}),id=s.initial.pages[0].sections[0].id,sections=()=>s.stored().pages[0].sections,doc=await mountCanvas(s);
 doc.querySelector(`[data-section-select="${id}"]`).click();const toolbar=doc.querySelector('[data-section-toolbar]');assert.ok(toolbar);assert.ok(Number(doc.defaultView.getComputedStyle(toolbar).zIndex)>Number(doc.defaultView.getComputedStyle(doc.querySelector('.site-navigation')).zIndex));
 toolbar.querySelector('[data-canvas-action="duplicate"]').click();assert.equal(sections().length,2);assert.equal(sections()[1].name,'Erster Abschnitt Kopie');
 doc.querySelector(`[data-section-select="${id}"]`).click();doc.querySelector('[data-section-toolbar] [data-canvas-action="delete"]').click();s.click('#confirm-action');assert.equal(sections().length,1);assert.notEqual(sections()[0].id,id);
 doc.querySelector('[data-section-select]').click();doc.querySelector('[data-section-toolbar] [data-canvas-action="delete"]').click();s.click('#confirm-action');assert.equal(sections().length,0);s.click('[data-action="undo"]');assert.equal(sections().length,1);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('spacer height controls replace text and width controls and save per device with undo',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="flex-container"]');s.click('[data-layout-cell="0"]');s.click('[data-type="spacer"]');const elements=()=>s.stored().pages[0].sections.at(-1).elements,saved=()=>elements().at(-1),id=saved().id,doc=await mountCanvas(s);
 assert.equal(saved().name,'Abstandshalter');assert.equal(saved().radius,0);assert.ok(saved().parentId);assert.equal(s.doc.querySelector('[data-action="edit-on-canvas"]'),null);s.set('[data-field="element.spacerHeight"]',2.75);s.set('[data-field="element.spacerHeightUnit"]','rem');assert.equal(doc.querySelector(`[data-element="${id}"]`).style.height,'2.75rem');
 s.click('[data-device="tablet"]');s.set('[data-field="element.spacerHeight"]',1.125);assert.equal(saved().spacerHeight,2.75);assert.equal(saved().responsive.tablet.spacerHeight,1.125);s.click('[data-device="mobile"]');assert.equal(s.find('[data-field="element.spacerHeight"]').value,'2.75');s.set('[data-field="element.spacerHeight"]',10);s.set('[data-field="element.spacerHeightUnit"]','vh');assert.equal(saved().responsive.mobile.spacerHeightUnit,'vh');
 s.click('[data-action="undo"]');assert.equal(saved().responsive.mobile.spacerHeightUnit,undefined);s.click('[data-action="redo"]');assert.equal(saved().responsive.mobile.spacerHeightUnit,'vh');s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);s.click('[data-inspector-tab="style"]');for(const key of ['span','rows','radius'])assert.equal(s.doc.querySelector(`[data-field="element.${key}"]`),null);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('selection trails and canvas parent actions navigate nested elements, cells, containers and sections consistently',async t=>{
 let parentId,textId,sectionId;const s=await studio(t,{prepare:project=>{const parent=makeElement('flex-container'),text=makeElement('text',{parentId:parent.id,slot:1});parentId=parent.id;textId=text.id;const section=makeSection('Auswahl-Test',{elements:[parent,text]});sectionId=section.id;project.pages[0].sections=[section];}});
 const doc=await mountCanvas(s),previewNode=doc.querySelector(`[data-element="${textId}"]`),previewBody=doc.body;s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${textId}"]`);assert.equal(doc.body,previewBody);assert.equal(doc.querySelector(`[data-element="${textId}"]`),previewNode);
 const trail=()=>s.find('[aria-label="Auswahlpfad"]');assert.equal(trail().querySelectorAll('button').length,3);assert.ok(trail().textContent.includes('Spalte 2'));assert.equal(trail().querySelector('[aria-current]').textContent,s.initial.pages[0].sections[0].elements[1].name);
 doc.querySelector('[data-element-toolbar] [data-canvas-action="parent"]').click();assert.equal(trail().querySelector('[aria-current]').textContent,'Spalte 2');assert.equal(s.doc.querySelector('[data-field="element.cellFlexWidth"]'),null);
 doc.querySelector('[data-element-toolbar] [data-canvas-action="parent"]').click();assert.equal(trail().querySelector('[aria-current]').textContent,'Flex-Container');assert.ok(s.find('[data-field="element.containerColumns"]'));
 doc.querySelector('[data-element-toolbar] [data-canvas-action="parent"]').click();assert.equal(trail().querySelector('[aria-current]').textContent,'Auswahl-Test');assert.ok(doc.querySelector(`[data-section="${sectionId}"].is-selected-section`));assert.equal(doc.querySelector('[data-section-toolbar] [data-canvas-action="parent"]'),null);
 const input=s.find('[data-field="section.name"]');input.focus();input.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true}));assert.equal(s.doc.querySelector('#confirm-action'),null);
 s.doc.body.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true}));assert.ok(s.find('#confirm-action'));s.click('[data-action="close-modal"]');assert.equal(s.stored().pages[0].sections[0].elements[0].id,parentId);assert.deepEqual(s.errors,[]);
});

test('sections expose canvas actions, copy nested contents and delete with undo and protected keyboard input',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.set('[data-field="section.name"]','Unser Bereich');s.click('[data-type="flex-container"]');const source=()=>s.stored().pages[0].sections.at(-1),sourceId=source().id,parentId=source().elements[0].id;s.click('[data-layout-cell="0"]');s.set('[data-field="element.name"]','Inhalt links');s.click('[data-type="text"]');const doc=await mountCanvas(s);
 doc.querySelector(`[data-section-select="${sourceId}"]`).click();assert.ok(doc.querySelector(`[data-section="${sourceId}"].is-selected-section`));assert.equal(doc.querySelectorAll('[data-section-toolbar]').length,1);assert.equal(s.doc.querySelector('#inspector [data-action="duplicate-section"]'),null);assert.equal(s.doc.querySelector('#inspector [data-action="delete-section"]'),null);
 const count=s.stored().pages[0].sections.length;doc.querySelector('[data-section-toolbar] [data-canvas-action="duplicate"]').click();const copy=source();assert.equal(s.stored().pages[0].sections.length,count+1);assert.equal(copy.name,'Unser Bereich Kopie');assert.equal(copy.anchor,'unser-bereich-kopie');assert.notEqual(copy.elements[0].id,parentId);assert.equal(copy.elements[1].parentId,copy.elements[0].id);assert.equal(copy.elements[0].containerCells[0].id,copy.elements[0].id+'-cell-0');assert.deepEqual(normalizeProject(s.stored()),s.stored());
 const name=s.find('[data-field="section.name"]');name.focus();name.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true}));assert.equal(s.doc.querySelector('#confirm-action'),null);assert.equal(s.stored().pages[0].sections.length,count+1);
 doc.querySelector('[data-section-toolbar] [data-canvas-action="delete"]').click();s.click('#confirm-action');assert.equal(s.stored().pages[0].sections.length,count);assert.ok(s.stored().pages[0].sections.some(section=>section.id===sourceId));s.click('[data-action="undo"]');assert.equal(s.stored().pages[0].sections.length,count+1);s.click('[data-action="redo"]');assert.equal(s.stored().pages[0].sections.length,count);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-section"][data-id="${sourceId}"]`);const remove=new s.window.KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true});doc.body.dispatchEvent(remove);assert.equal(remove.defaultPrevented,true);s.click('#confirm-action');assert.ok(!s.stored().pages[0].sections.some(section=>section.id===sourceId));s.click('[data-action="undo"]');assert.ok(s.stored().pages[0].sections.some(section=>section.id===sourceId));assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('section names update automatic anchors live, keep manual anchors and support undo and duplicates',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');const saved=()=>s.stored().pages[0].sections.at(-1);assert.equal(saved().anchor,'neuer-abschnitt');s.set('[data-field="section.name"]','Über uns & Größen');assert.equal(saved().anchor,'ueber-uns-groessen');assert.equal(s.find('[data-field="section.anchor"]').value,'ueber-uns-groessen');
 s.set('[data-field="section.anchor"]','eigenes-ziel');s.set('[data-field="section.name"]','Unser Team');assert.equal(saved().anchor,'eigenes-ziel');s.click('[data-action="section-anchor-auto"]');assert.equal(saved().anchor,'unser-team');assert.equal(saved().anchorMode,'auto');const canvasDoc=await mountCanvas(s);canvasDoc.querySelector('[data-section-toolbar] [data-canvas-action="duplicate"]').click();assert.equal(saved().anchor,'unser-team-kopie');s.set('[data-field="section.name"]','Unser Team');assert.equal(saved().anchor,'unser-team-2');s.click('[data-action="undo"]');assert.equal(saved().anchor,'unser-team-kopie');s.click('[data-action="redo"]');assert.equal(saved().anchor,'unser-team-2');const doc=s.find('#canvas').contentDocument;assert.ok(doc.getElementById('unser-team-2'));assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('spacing controls store units and decimal values for sections, elements, columns, buttons and navigation',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-inspector-tab="style"]');const saved=()=>s.stored().pages[0].sections.at(-1);s.set('[data-field="section.paddingUnit"]','rem');s.set('[data-field="section.padding"]',1.5);s.set('[data-field="section.marginBottomUnit"]','vh');s.set('[data-field="section.marginBottom"]',2.25);assert.equal(saved().padding,1.5);assert.equal(saved().paddingUnit,'rem');assert.equal(saved().marginBottomUnit,'vh');
 s.click('[data-type="flex-container"]');s.click('[data-inspector-tab="motion"]');s.set('[data-field="element.paddingMode"]','sides');s.set('[data-field="element.paddingLeftUnit"]','%');s.set('[data-field="element.paddingLeft"]',3.75);const id=saved().elements[0].id;s.click('[data-inspector-tab="content"]');s.click('[data-layout-cell="0"]');s.click('[data-inspector-tab="motion"]');s.set('[data-field="element.paddingUnit"]','em');s.set('[data-field="element.padding"]',1.125);s.click('[data-device="tablet"]');s.set('[data-field="element.marginLeftUnit"]','vw');s.set('[data-field="element.marginLeft"]',2.5);assert.equal(saved().elements[0].containerCells[0].responsive.tablet.marginLeft,2.5);assert.equal(saved().elements[0].containerCells[0].padding,1.125);const doc=await mountCanvas(s);assert.equal(doc.querySelector(`.layout-cell-${id}-0`).style.padding,'1.125em');
 s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-field="settings.buttonPaddingXUnit"]','%');s.set('[data-field="settings.buttonPaddingX"]',2.75);assert.equal(s.stored().settings.buttonPaddingX,2.75);assert.equal(s.stored().settings.buttonPaddingXUnit,'%');s.click('[data-tab="navigation"]');s.click('[data-nav-panel="header"]');s.set('[data-nav-field="paddingXUnit"]','rem');s.set('[data-nav-field="paddingX"]',1.5);assert.equal(s.stored().navigation.responsive.tablet.paddingX,1.5);assert.equal(s.stored().navigation.responsive.tablet.paddingXUnit,'rem');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('mobile canvas docks selection actions outside the frame and restores floating controls on larger devices',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="heading"]');
 const doc=await mountCanvas(s),dock=s.find('.canvas-dock'),saved=()=>s.stored().pages[0].sections.at(-1).elements;
 assert.ok(doc.querySelector('[data-element-toolbar]'));s.click('[data-device="mobile"]');
 assert.equal(doc.querySelector('.inline-text-toolbar'),null);assert.equal(dock.childElementCount,1);
 const row=dock.querySelector('.canvas-actions'),more=row.querySelector('.canvas-more'),menu=row.querySelector('.canvas-more-actions');
 assert.deepEqual([...row.querySelectorAll(':scope > [data-canvas-action]')].map(b=>b.dataset.canvasAction),['parent','duplicate']);
 assert.deepEqual([...menu.querySelectorAll('button')].map(b=>b.dataset.canvasAction),['transfer','delete']);
 assert.ok(menu.hidden);more.click();assert.equal(more.getAttribute('aria-expanded'),'true');assert.equal(s.doc.activeElement,menu.firstElementChild);
 s.doc.activeElement.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 assert.ok(menu.hidden);assert.equal(s.doc.activeElement,more);assert.equal(more.getAttribute('aria-expanded'),'false');
 more.click();doc.body.dispatchEvent(new doc.defaultView.Event('pointerdown',{bubbles:true}));assert.ok(menu.hidden);
 s.click('.canvas-dock [data-canvas-action="duplicate"]');assert.equal(saved().length,2);
 s.click('.canvas-more');s.click('.canvas-dock [data-canvas-action="delete"]');assert.equal(saved().length,1);assert.equal(dock.childElementCount,0);
 s.click('[data-action="undo"]');assert.equal(saved().length,2);
 doc.querySelector('[data-section-select]').click();assert.ok(dock.querySelector('[data-section-toolbar]'));
 for(const device of ['tablet','mobile','desktop']){
  s.click('[data-device="'+device+'"]');
  assert.equal(dock.childElementCount,device==='mobile'?1:0);assert.equal(doc.querySelectorAll('[data-element-toolbar]').length,device==='mobile'?0:1);
 }
 assert.deepEqual(s.errors,[]);
});

test('mobile canvas commits text before a device switch so undo keeps the heading',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="heading"]');s.click('[data-device="mobile"]');
 const doc=await mountCanvas(s),heading=()=>s.stored().pages[0].sections.at(-1).elements[0],original=heading();
 const node=doc.querySelector('[data-element="'+original.id+'"] [data-inline-field="title"]');
 node.click();node.textContent='Neue mobile Überschrift';node.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));
 s.click('[data-device="desktop"]');assert.equal(heading().title,'Neue mobile Überschrift');assert.equal(s.find('.canvas-dock').childElementCount,0);
 s.click('[data-action="undo"]');assert.equal(heading().title,original.title);assert.deepEqual(s.errors,[]);
});

test('mobile canvas offers page transfer from the overflow menu and keeps editor controls out of the website',async t=>{
 const s=await studio(t,{prepare:p=>p.pages.push({...p.pages[0],id:'second',name:'Kontakt',slug:'kontakt',sections:[]})});
 s.click('[data-action="add-section"]');s.click('[data-type="heading"]');const doc=await mountCanvas(s);
 s.click('[data-device="mobile"]');s.click('.canvas-more');s.click('.canvas-dock [data-canvas-action="transfer"]');
 assert.equal(s.find('[data-transfer-page] option:checked').textContent,'Kontakt');
 s.click('[data-transfer-copy]');
 const project=s.stored(),original=project.pages[0].sections.at(-1).elements[0],copy=project.pages[1].sections.at(-1).elements[0];
 assert.equal(copy.title,original.title);assert.notEqual(copy.id,original.id);
 assert.ok(doc.querySelector('[data-element="'+copy.id+'"]'));assert.equal(s.find('.canvas-dock [data-drag-element]').dataset.dragElement,copy.id);
 const files=websiteFiles(project,siteCSS,'');
 for(const name of ['index.html','kontakt.html'])assert.doesNotMatch(files[name],/canvas-dock|data-canvas-action|canvas-more-actions/);
 assert.deepEqual(s.errors,[]);
});

test('mobile canvas keeps formatting, the drag handle and the latest text when switching toolbars',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="heading"]');s.click('[data-device="mobile"]');
 const doc=await mountCanvas(s),dock=s.find('.canvas-dock'),saved=()=>s.stored().pages[0].sections.at(-1).elements,id=saved()[0].id;
 const node=doc.querySelector('[data-element="'+id+'"] [data-inline-field="title"]');
 assert.equal(dock.querySelector('[data-drag-element]').dataset.dragElement,id);
 node.click();assert.equal(doc.querySelector('.inline-text-toolbar'),null);assert.equal(dock.childElementCount,1);
 assert.ok(dock.querySelector('[data-inline-toolbar] [data-drag-element]'));assert.ok(node.closest('[data-element]').classList.contains('has-floating-actions'));
 node.textContent='Erste und letzte Zeile';node.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));
 const range=doc.createRange();range.setStart(node.firstChild,0);range.setEnd(node.firstChild,5);
 const selection=doc.defaultView.getSelection();selection.removeAllRanges();selection.addRange(range);
 doc.dispatchEvent(new doc.defaultView.Event('selectionchange'));s.click('.canvas-dock [data-rich-format="bold"]');
 assert.equal(node.querySelector('strong').textContent,'Erste');
 s.click('.canvas-dock [data-rich-panel="link"]');const url=s.find('.canvas-dock [data-rich-url]');url.value='https://example.org/';
 await new Promise(resolve=>setTimeout(resolve,10));assert.ok(dock.contains(url));s.click('.canvas-dock [data-rich-link-apply]');
 assert.equal(node.querySelector('a').textContent,'Erste');
 s.click('.canvas-dock [data-canvas-action="duplicate"]');assert.equal(saved().length,2);
 assert.equal(saved()[1].title,'Erste und letzte Zeile');assert.deepEqual(saved()[0].richText,saved()[1].richText);
 assert.equal(dock.childElementCount,1);assert.ok(dock.querySelector('[data-element-toolbar]'));assert.deepEqual(s.errors,[]);
});

test('canvas actions duplicate the latest text, delete with undo and protect text and field editing',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="heading"]');const saved=()=>s.stored().pages[0].sections.at(-1),original=saved().elements[0].id,doc=await mountCanvas(s);
 assert.equal(s.doc.querySelector('#inspector [data-action="duplicate-element"]'),null);assert.equal(s.doc.querySelector('#inspector [data-action="delete-element"]'),null);
 const node=doc.querySelector(`[data-element="${original}"] [data-inline-field="title"]`);node.click();node.textContent='Gerade neu geschrieben';node.dispatchEvent(new s.window.Event('input',{bubbles:true}));doc.querySelector('[data-inline-toolbar] [data-canvas-action="duplicate"]').click();
 const copy=saved().elements.find(element=>element.id!==original);assert.equal(copy.title,'Gerade neu geschrieben');assert.equal(saved().elements[0].title,copy.title);assert.equal(doc.querySelectorAll('[data-inline-toolbar]').length,0);assert.equal(doc.querySelectorAll('[data-element-toolbar]').length,1);
 doc.querySelector('[data-element-toolbar] [data-canvas-action="delete"]').click();assert.equal(saved().elements.length,1);s.click('[data-action="undo"]');assert.equal(saved().elements.length,2);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${copy.id}"]`);const remove=new s.window.KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true});doc.body.dispatchEvent(remove);assert.equal(remove.defaultPrevented,true);assert.equal(saved().elements.length,1);
 s.click(`[data-action="select-element"][data-id="${original}"]`);const name=s.find('[data-field="element.name"]'),fieldDelete=new s.window.KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true});name.focus();name.dispatchEvent(fieldDelete);assert.equal(saved().elements.length,1);assert.equal(fieldDelete.defaultPrevented,false);
 const text=doc.querySelector(`[data-element="${original}"] [data-inline-field="title"]`);text.click();const textDelete=new s.window.KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true});text.dispatchEvent(textDelete);assert.equal(textDelete.defaultPrevented,false);assert.equal(saved().elements.length,1);text.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true}));assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('canvas column actions copy nested content and delete the column or its whole container with undo',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="flex-container"]');const saved=()=>s.stored().pages[0].sections.at(-1),id=saved().elements[0].id;s.click('[data-layout-cell="0"]');s.click('[data-type="text"]');s.click(`[data-action="layout-select-parent"][data-id="${id}"]`);const doc=await mountCanvas(s);
 s.click('[data-layout-cell="0"]');doc.querySelector('[data-element-toolbar] [data-canvas-action="duplicate"]').click();assert.equal(saved().elements[0].containerCells.length,3);assert.equal(saved().elements.filter(e=>e.parentId===id).length,2);
 doc.body.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true}));assert.equal(saved().elements[0].containerCells.length,2);assert.equal(saved().elements.filter(e=>e.parentId===id).length,1);s.click('[data-action="undo"]');assert.equal(saved().elements[0].containerCells.length,3);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);doc.querySelector('[data-element-toolbar] [data-canvas-action="delete"]').click();assert.equal(saved().elements.length,0);s.click('[data-action="undo"]');assert.equal(saved().elements.length,3);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('transparent container colors show zero opacity and frame colors, widths and gradients persist per device',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="flex-container"]');s.click('[data-device="tablet"]');s.click('[data-inspector-tab="style"]');
 const saved=()=>s.stored().pages[0].sections.at(-1).elements[0],id=saved().id,bg='[data-background-scope="element"] [data-color-field="background"]',frame='[data-frame-controls="frame"]',gradient=frame+' [data-gradient-editor="frame"]';
 assert.equal(s.find(bg+' [data-color-alpha]').value,'0');assert.equal(s.find(bg+' [data-color-alpha-label]').textContent,'0 %');s.set(bg+' [data-color-alpha]',50);assert.equal(saved().responsive.tablet.background,'#ffffff80');assert.equal(saved().background,'');s.click(bg+' [data-action="section-bg-color-reset"]');assert.equal(s.find(bg+' [data-color-alpha]').value,'0');
 s.click('[data-field="element.frameEnabled"]');assert.equal(s.find(frame+' [data-frame-body]').hidden,false);s.set('[data-field="element.frameWidth"]',6);s.set('[data-field="element.frameColor"]','#12345680');assert.equal(saved().responsive.tablet.frameWidth,6);assert.equal(saved().responsive.tablet.frameColor,'#12345680');assert.equal(saved().frameEnabled,false);
 s.set('[data-field="element.framePaint"]','gradient');s.click(gradient+' [data-gradient-add]');s.set(gradient+' [data-color-value]','#ff000080');s.set('[data-field="element.frameGradientAngle"]',225);assert.equal(saved().responsive.tablet.frameGradientStops.length,3);assert.ok(saved().responsive.tablet.frameGradientStops.some(stop=>stop.color==='#ff000080'));assert.deepEqual(saved().frameGradientStops,[]);
 s.set('[data-field="element.frameGradientMode"]','radial');assert.equal(s.doc.querySelector('[data-field="element.frameGradientAngle"]'),null);assert.equal(s.find(frame+' [data-frame-all]').hidden,false);s.set('[data-field="element.frameMode"]','sides');s.click(frame+' [data-frame-side="Left"]');s.set('[data-field="element.frameLeftWidth"]',10);assert.equal(s.find(frame+' [data-frame-panel="Left"]').hidden,false);
 let doc=await mountCanvas(s),node=doc.querySelector(`[data-element="${id}"]`);assert.ok(node.style.getPropertyValue('--frame-gradient').startsWith('radial-gradient('));assert.equal(node.style.getPropertyValue('--frame-gradient-widths'),'1px 1px 1px 10px');
 s.set('[data-field="element.framePaint"]','color');assert.equal(s.doc.querySelector(gradient),null);doc=s.find('#canvas').contentDocument;node=doc.querySelector(`[data-element="${id}"]`);assert.equal(doc.defaultView.getComputedStyle(node).getPropertyValue('--frame-gradient-content'),'none');
 s.click('[data-action="undo"]');assert.equal(saved().responsive.tablet.framePaint,'gradient');s.click('[data-action="redo"]');assert.equal(saved().responsive.tablet.framePaint,'color');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('flex layout presets, device reset and undo keep desktop and content intact',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="flex-container"]');
 const saved=()=>s.stored().pages[0].sections.at(-1).elements[0];
 s.set('[data-field="element.containerColumns"]',1);assert.equal(s.doc.querySelectorAll('[data-layout-cell]').length,1);s.set('[data-field="element.containerColumns"]',2);
 assert.equal(s.doc.querySelectorAll('[data-flex-ratio]').length,5);s.click('[data-flex-ratio="1,3"]');
 assert.deepEqual(saved().containerWeights,[1,3]);assert.equal(s.find('[data-flex-ratio="1,3"]').getAttribute('aria-pressed'),'true');
 s.set('[data-field="element.containerColumns"]',3);assert.equal(s.doc.querySelectorAll('[data-flex-ratio]').length,4);s.click('[data-flex-ratio="1,2,1"]');
 assert.equal(s.doc.querySelector('.flex-custom-widths'),null);assert.equal(s.doc.querySelector('[data-flex-width]'),null);
 const desktop=structuredClone(saved().containerWeights);s.click('[data-layout-cell="2"]');s.click('[data-type="text"]');
 s.click(`[data-action="layout-select-parent"][data-id="${saved().id}"]`);
 s.click('.canvas-toolbar [data-device="mobile"]');assert.equal(s.find('[data-field="element.containerColumns"]').value,'1');
 assert.equal(s.doc.querySelectorAll('[data-layout-cell]').length,3);s.set('[data-field="element.containerColumns"]',2);s.click('[data-flex-ratio="3,1"]');s.click('[data-field="element.containerReverse"]');
 assert.deepEqual(saved().containerWeights,desktop);assert.deepEqual(saved().responsive.mobile.containerWeights,[3,1]);assert.equal(saved().responsive.mobile.containerReverse,true);
 s.click('.canvas-toolbar [data-device="tablet"]');assert.equal(s.find('[data-field="element.containerColumns"]').value,'3');s.click('[data-flex-ratio="1,1,1"]');
 s.click('.canvas-toolbar [data-device="mobile"]');s.click('[data-action="flex-reset-layout"]');assert.equal(s.find('[data-field="element.containerColumns"]').value,'1');assert.equal(saved().responsive.mobile,undefined);
 s.click('[data-action="undo"]');assert.deepEqual(saved().responsive.mobile.containerWeights,[3,1]);s.click('[data-action="redo"]');assert.equal(saved().responsive.mobile,undefined);
 assert.equal(s.stored().pages[0].sections.at(-1).elements[1].slot,2);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('choosing three flex columns overrides dragged widths, supports undo and isolates device layouts',async t=>{
 const s=await studioWithFlexWidths(t,[35,65,70,30]),{saved,id}=s;
 assert.equal(s.doc.querySelectorAll('[data-flex-ratio][aria-pressed="true"]').length,0);await mountCanvas(s);s.set('[data-field="element.containerColumns"]',3);
 assert.equal(saved().containerColumns,3);assert.deepEqual(saved().containerWeights,[1,1,1]);assert.ok(saved().containerCells.every(c=>c.cellFlexWidth===0));assert.equal(saved().containerCells.length,4);assert.equal(s.find('[data-flex-ratio="1,1,1"]').getAttribute('aria-pressed'),'true');
 const doc=s.find('#canvas').contentDocument,layout=doc.querySelector(`[data-container-layout="${id}"]`);assert.equal(layout.style.getPropertyValue('--container-columns'),'3');assert.ok([...layout.querySelectorAll(':scope > .layout-cell')].every(node=>!node.style.getPropertyValue('--cell-flex-basis')));
 s.click('[data-action="undo"]');assert.equal(saved().containerColumns,2);assert.deepEqual(saved().containerCells.map(c=>c.cellFlexWidth),[35,65,70,30]);s.click('[data-action="redo"]');assert.equal(saved().containerColumns,3);assert.ok(saved().containerCells.every(c=>c.cellFlexWidth===0));
 s.click('[data-action="undo"]');s.select();s.click('[data-flex-ratio="1,2"]');assert.deepEqual(saved().containerWeights,[1,2]);assert.ok(saved().containerCells.every(c=>c.cellFlexWidth===0));
 s.click('[data-action="undo"]');s.select();s.click('[data-device="tablet"]');s.set('[data-field="element.containerColumns"]',3);assert.deepEqual(saved().containerCells.map(c=>c.cellFlexWidth),[35,65,70,30]);assert.ok(saved().containerCells.every(c=>c.responsive.tablet.cellFlexWidth===0));assert.deepEqual(saved().responsive.tablet.containerWeights,[1,1,1]);
 s.click('[data-action="undo"]');s.select();s.click('[data-flex-ratio="1,2"]');assert.ok(saved().containerCells.every(c=>c.responsive.tablet.cellFlexWidth===0));assert.deepEqual(saved().containerCells.map(c=>c.cellFlexWidth),[35,65,70,30]);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('dragging a wrapped flex pair updates the live canvas, only that device and one undo step',async t=>{
 const s=await studioWithFlexWidths(t,[50,50,33.333,33.333,33.333],3),{saved,id}=s,cell=slot=>saved().containerCells.find(c=>c.slot===slot);
 s.click('[data-device="tablet"]');const doc=await mountCanvas(s),layout=doc.querySelector(`[data-container-layout="${id}"]`),nodes=[...layout.querySelectorAll(':scope > .layout-cell')];layout.style.display='flex';layout.style.flexDirection='row';layout.style.columnGap='24px';layout.getBoundingClientRect=()=>({left:0,top:0,right:600,bottom:180,width:600,height:180});
 const size=slot=>624*Number(nodes[slot].style.getPropertyValue('--cell-flex-basis').match(/\* ([\d.]+)/)[1])-24;
 for(const [slot,node]of nodes.entries())node.getBoundingClientRect=()=>{const row=slot<2?[0,1]:[2,3,4],left=row.slice(0,row.indexOf(slot)).reduce((sum,i)=>sum+size(i)+24,0),top=slot<2?0:100;return{left,right:left+size(slot),top,bottom:top+80,width:size(slot),height:80};};
 syncContainerGuides(doc);const handle=layout.querySelector('[data-container-cell-a="2"]');assert.equal(handle.hidden,false);const before=nodes[2].style.getPropertyValue('--cell-flex-basis');
 const pointer=(target,type,x)=>{const event=new s.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,button:0});Object.defineProperty(event,'pointerId',{value:9});target.dispatchEvent(event);};
 pointer(handle,'pointerdown',200);pointer(doc.body,'pointermove',230);assert.notEqual(nodes[2].style.getPropertyValue('--cell-flex-basis'),before);assert.ok(nodes[2].style.getPropertyValue('--cell-flex-basis').includes('0.38141'));pointer(doc.body,'pointerup',230);
 assert.equal(cell(2).cellFlexWidth,33.333);assert.equal(cell(3).cellFlexWidth,33.333);assert.equal(cell(2).responsive.tablet.cellFlexWidth,38.141);assert.equal(cell(3).responsive.tablet.cellFlexWidth,28.525);assert.equal(cell(0).responsive.tablet,undefined);assert.equal(cell(4).responsive.tablet,undefined);assert.deepEqual(saved().containerWeights,[1,1,1]);
 s.click('[data-action="undo"]');assert.equal(cell(2).responsive.tablet,undefined);assert.equal(cell(3).responsive.tablet,undefined);s.click('[data-action="redo"]');assert.equal(cell(2).responsive.tablet.cellFlexWidth,38.141);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);s.click('[data-action="flex-reset-cell-widths"]');assert.ok(saved().containerCells.every(c=>c.responsive.tablet.cellFlexWidth===0));assert.equal(cell(0).cellFlexWidth,50);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('added flex columns expose a trailing row handle that fills the remaining space only on that device',async t=>{
 const s=await studioWithFlexWidths(t,[50,50,33.333,33.333]),{saved,id}=s;s.click('[data-device="tablet"]');
 const doc=await mountCanvas(s),layout=doc.querySelector(`[data-container-layout="${id}"]`),nodes=[...layout.querySelectorAll(':scope > .layout-cell')];layout.style.display='flex';layout.style.flexDirection='row';layout.style.columnGap='24px';layout.getBoundingClientRect=()=>({left:0,top:0,width:600,height:180});
 const size=slot=>624*Number(nodes[slot].style.getPropertyValue('--cell-flex-basis').match(/\* ([\d.]+)/)[1])-24;nodes.forEach((node,slot)=>node.getBoundingClientRect=()=>{const left=slot%2?size(slot-1)+24:0,top=slot<2?0:100;return {left,right:left+size(slot),top,bottom:top+80,width:size(slot),height:80};});
 syncContainerGuides(doc);const handle=layout.querySelector('[data-container-cell-edge="3"]');assert.equal(handle.hidden,false);assert.equal(layout.querySelector('[data-container-cell-edge="2"]').hidden,true);assert.equal(handle.getAttribute('aria-valuemax'),'66.667');
 const pointer=(target,type,x)=>{const event=new s.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,button:0});Object.defineProperty(event,'pointerId',{value:9});target.dispatchEvent(event);};pointer(handle,'pointerdown',392);pointer(doc.body,'pointermove',1000);assert.ok(Math.abs(nodes[3].getBoundingClientRect().right-600)<.01);assert.ok(nodes[2].style.getPropertyValue('--cell-flex-basis').includes('0.33333'));pointer(doc.body,'pointerup',1000);
 assert.equal(saved().containerCells[3].responsive.tablet.cellFlexWidth,66.667);assert.equal(saved().containerCells[3].cellFlexWidth,33.333);assert.ok(saved().containerCells.slice(0,3).every(cell=>!cell.responsive.tablet));assert.deepEqual(saved().containerWeights,[1,1]);s.click('[data-action="undo"]');assert.equal(saved().containerCells[3].responsive.tablet,undefined);s.click('[data-action="redo"]');assert.equal(saved().containerCells[3].responsive.tablet.cellFlexWidth,66.667);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('a lone flex column exposes a drag handle and saves only its device width with undo',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="flex-container"]');s.set('[data-field="element.containerColumns"]',3);s.set('[data-field="element.containerGap"]',24);s.click('[data-action="flex-add-cell"]');s.click('[data-device="tablet"]');
 const saved=()=>s.stored().pages[0].sections.at(-1).elements[0],id=saved().id,doc=await mountCanvas(s),layout=doc.querySelector(`[data-container-layout="${id}"]`),nodes=[...layout.querySelectorAll(':scope > .layout-cell')];
 layout.style.display='flex';layout.style.flexDirection='row';layout.style.columnGap='24px';layout.getBoundingClientRect=()=>({left:0,top:0,right:600,bottom:180,width:600,height:180});
 for(const [slot,node]of nodes.entries())node.getBoundingClientRect=()=>{const ratio=Number(node.style.getPropertyValue('--cell-flex-basis').match(/\* ([\d.]+)/)?.[1]||1/3),width=624*ratio-24,left=slot<3?slot*208:0,top=slot<3?0:100;return {left,right:left+width,top,bottom:top+80,width,height:80};};
 syncContainerGuides(doc);const handle=layout.querySelector('[data-container-cell-edge="3"]');assert.equal(handle.hidden,false);assert.equal(layout.querySelector('[data-container-cell-edge="0"]').hidden,true);
 const pointer=(target,type,x)=>{const event=new s.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,button:0});Object.defineProperty(event,'pointerId',{value:9});target.dispatchEvent(event);};
 pointer(handle,'pointerdown',184);pointer(doc.body,'pointermove',288);assert.ok(nodes[3].style.getPropertyValue('--cell-flex-basis').includes('0.5'));pointer(doc.body,'pointerup',288);
 assert.equal(saved().containerCells[3].responsive.tablet.cellFlexWidth,50);assert.equal(saved().containerCells[3].cellFlexWidth,0);assert.ok(saved().containerCells.slice(0,3).every(cell=>!cell.responsive.tablet));assert.deepEqual(saved().containerWeights,[1,1,1]);
 s.click('[data-action="undo"]');assert.equal(saved().containerCells[3].responsive.tablet,undefined);s.click('[data-action="redo"]');assert.equal(saved().containerCells[3].responsive.tablet.cellFlexWidth,50);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('wrapped flex widths stay editable by dragging while the column inspector has no width fields',async t=>{
 const s=await studioWithFlexWidths(t,[50,50,33.333,33.333,33.333],3),{saved,id}=s;
 let doc=await mountCanvas(s);assert.equal(doc.querySelectorAll(`[data-container-layout="${id}"] > [data-container-cell-a]`).length,4);assert.ok(doc.querySelector(`.layout-cell-${id}-4`).style.getPropertyValue('--cell-flex-basis').includes('0.33333'));
 s.click('[data-layout-cell="4"]');assert.equal(s.doc.querySelector('[data-field="element.cellFlexWidth"]'),null);assert.equal(s.doc.querySelector('[data-cell-flex-width]'),null);assert.equal(s.find('#inspector').textContent.includes('BREITE DIESER SPALTE'),false);
 s.click('[data-device="mobile"]');assert.equal(s.doc.querySelector('[data-field="element.cellFlexWidth"]'),null);s.click('[data-device="desktop"]');s.click('[data-action="layout-parent"]');s.click('[data-action="flex-reset-cell-widths"]');assert.ok(saved().containerCells.every(c=>c.cellFlexWidth===0));
 s.click('[data-action="undo"]');assert.deepEqual(saved().containerCells.map(c=>c.cellFlexWidth),[50,50,33.333,33.333,33.333]);s.click('[data-action="redo"]');assert.ok(saved().containerCells.every(c=>c.cellFlexWidth===0));doc=s.find('#canvas').contentDocument;assert.equal(doc.querySelectorAll(`[data-container-layout="${id}"] > [data-container-cell-a]`).length,4);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('column content alignment uses vertical labels for every direction with device overrides and undo',async t=>{
 const s=await studioWithFlexWidths(t,[35,65]),{saved,id}=s;s.click('[data-layout-cell="0"]');
 const field=key=>`[data-field="element.${key}"]`,cell=()=>saved().containerCells[0];
 const options=key=>[...s.find(field(key)).options].map(option=>[option.value,option.textContent]);
 assert.ok(s.find('#inspector-panel-content').textContent.includes('INHALTE VERTIKAL AUSRICHTEN'));
 assert.equal(s.find('details.flex-advanced').open,false);assert.equal(s.find(field('cellJustify')).closest('details.inspector-fold').dataset.group,'Weitere Spalten-Einstellungen','the chips above replace the select; it stays reachable in the fine tuning');assert.ok(s.find('#inspector .cell-quick'));
 assert.deepEqual(options('cellJustify').slice(0,3),[['flex-start','Oben'],['center','Mittig'],['flex-end','Unten']]);
 const doc=await mountCanvas(s),canvasCell=()=>doc.querySelector(`.layout-cell-${id}-0`);
 s.set(field('cellJustify'),'space-evenly');assert.equal(cell().cellJustify,'space-evenly');assert.equal(canvasCell().style.justifyContent,'space-evenly');
 s.find('details.flex-advanced').open=true;s.set(field('cellDirection'),'column-reverse');assert.equal(s.find('details.flex-advanced').open,true);assert.deepEqual(options('cellJustify').slice(0,3),[['flex-end','Oben'],['center','Mittig'],['flex-start','Unten']]);s.set(field('cellJustify'),'flex-end');assert.equal(canvasCell().style.justifyContent,'flex-end');assert.equal(canvasCell().style.flexDirection,'column-reverse');
 for(const direction of ['row','row-reverse']){
  s.find('details.flex-advanced').open=true;s.set(field('cellDirection'),direction);
  assert.equal(s.find(field('cellAlign')).closest('details.inspector-fold').dataset.group,'Weitere Spalten-Einstellungen');assert.deepEqual(options('cellAlign'),[['flex-start','Oben'],['center','Mittig'],['flex-end','Unten'],['stretch','Strecken']]);s.set(field('cellAlign'),'flex-end');assert.equal(canvasCell().style.alignItems,'flex-end');
  assert.equal(options('cellJustify')[0][0],direction==='row'?'flex-start':'flex-end');
 }
 s.click('[data-device="tablet"]');s.set(field('cellAlign'),'center');assert.equal(cell().cellAlign,'flex-end');assert.equal(cell().responsive.tablet.cellAlign,'center');assert.equal(canvasCell().style.alignItems,'center');
 s.click('[data-action="undo"]');assert.equal(cell().responsive.tablet,undefined);s.click('[data-action="redo"]');assert.equal(cell().responsive.tablet.cellAlign,'center');assert.equal(saved().containerCells[1].cellJustify,'flex-start');assert.equal(cell().cellFlexWidth,35);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('flex add buttons, height units and separate column colors persist with undo and mobile overrides',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="flex-container"]');s.set('[data-field="element.containerColumns"]',3);
 const saved=()=>s.stored().pages[0].sections.at(-1).elements[0];assert.ok(s.find('#inspector').textContent.includes('SPALTENABSTÄNDE'));
 s.click('[data-action="flex-add-cell"]');assert.equal(saved().containerColumns,3);assert.equal(saved().containerCells.length,4);assert.equal(s.doc.querySelectorAll('[data-layout-cell]').length,4);
 const doc=await mountCanvas(s);doc.querySelector('[data-flex-add]').click();assert.equal(saved().containerColumns,3);assert.equal(saved().containerCells.length,5);s.click('[data-action="undo"]');assert.equal(saved().containerCells.length,4);s.click('[data-action="redo"]');assert.equal(saved().containerCells.length,5);s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${saved().id}"]`);
 assert.deepEqual([...s.find('[data-field="element.containerMinHeightUnit"]').options].map(o=>o.value),['px','vh','%','rem','em']);s.set('[data-field="element.containerMinHeight"]',80.5);s.set('[data-field="element.containerMinHeightUnit"]','vh');assert.equal(saved().containerMinHeight,80.5);
 s.click('[data-inspector-tab="style"]');for(const [key,value]of Object.entries({color:'#112233',headingColor:'#445566',linkColor:'#778899',linkHoverColor:'#aabbcc'}))s.set(`[data-field="element.${key}"]`,value);
 s.click('[data-inspector-tab="content"]');s.click('[data-layout-cell="3"]');s.click('[data-inspector-tab="style"]');s.set('[data-field="element.headingColor"]','#abcdef');s.click('[data-device="mobile"]');s.set('[data-field="element.linkHoverColor"]','#123456');assert.equal(saved().containerCells[3].responsive.mobile.linkHoverColor,'#123456');
 s.click('[data-action="layout-parent"]');s.click('[data-inspector-tab="content"]');s.set('[data-field="element.containerMinHeight"]',20.25);s.set('[data-field="element.containerMinHeightUnit"]','rem');assert.equal(saved().containerMinHeightUnit,'vh');assert.equal(saved().responsive.mobile.containerMinHeightUnit,'rem');assert.equal(saved().responsive.mobile.containerMinHeight,20.25);
 assert.equal(saved().color,'#112233');assert.equal(saved().headingColor,'#445566');assert.equal(saved().containerCells[3].headingColor,'#abcdef');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('responsive field badges distinguish inheritance, mobile defaults and own zero values with individual reset and undo',async t=>{
 const s=await studioWithFlexWidths(t,[0,0,0],3),{saved}=s;s.click('[data-device="mobile"]');assert.equal(s.find('[data-field="element.containerColumns"]').dataset.responsiveOrigin,'default');s.click('[data-layout-cell="0"]');
 const gap='[data-field="element.cellGap"]',reset='[data-responsive-reset="element.cellGap"]';assert.equal(s.find(gap).dataset.responsiveOrigin,'desktop');s.set(gap,0);assert.equal(s.find(gap).dataset.responsiveOrigin,'own');assert.ok(s.find(reset));assert.equal(saved().containerCells[0].responsive.mobile.cellGap,0);
 s.click('[data-device="tablet"]');s.set(gap,28);assert.equal(s.find(gap).dataset.responsiveOrigin,'own');s.click(reset);assert.equal(s.find(gap).value,'16');assert.equal(s.find(gap).dataset.responsiveOrigin,'desktop');assert.equal(saved().containerCells[0].responsive.tablet,undefined);assert.equal(saved().containerCells[0].responsive.mobile.cellGap,0);
 s.click('[data-action="undo"]');s.select();s.click('[data-layout-cell="0"]');assert.equal(s.find(gap).value,'28');assert.equal(s.find(gap).dataset.responsiveOrigin,'own');s.click('[data-action="redo"]');s.select();s.click('[data-layout-cell="0"]');assert.equal(s.find(gap).value,'16');s.click('[data-device="desktop"]');assert.equal(s.doc.querySelector('[data-responsive-for]'),null);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('font settings expose separate body, heading, link and hover colors and leave the palette colors alone',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.click('[data-theme-group="fonts"] > summary');const fonts='[data-theme-group="fonts"]';
 for(const [key,value]of Object.entries({text:'#112233',headingColor:'#334455',link:'#556677',linkHover:'#778899'}))s.set(`${fonts} [data-field="settings.${key}"]`,value);
 assert.equal(s.stored().settings.text,'#112233');assert.equal(s.stored().settings.headingColor,'#334455');assert.equal(s.stored().settings.link,'#556677');assert.equal(s.stored().settings.linkHover,'#778899');const before=normalizeProject(newProject()).settings;assert.equal(s.find('.theme-palette [data-field="settings.swatchText"]').value,before.text);assert.equal(s.stored().settings.swatchText,before.text);assert.equal(s.stored().settings.swatchLink,before.link);
 assert.ok(s.find('.theme-preview').getAttribute('style').includes('--link-hover:#778899'));s.click('[data-action="undo"]');assert.equal(s.stored().settings.linkHover,'');s.click('[data-action="redo"]');assert.equal(s.stored().settings.linkHover,'#778899');
 s.click(`${fonts} [data-action="theme-reset"][data-key="linkHover"]`);assert.equal(s.stored().settings.linkHover,'');assert.ok(s.find('.theme-preview').getAttribute('style').includes('--link-hover:#556677'));assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('grid columns enable scrolling and colors independently per device with undo',async t=>{
 const s=await studio(t);s.click('[data-type="grid-container"]');const saved=()=>s.stored().pages[0].sections[0].elements.at(-1),id=saved().id,cell=slot=>saved().containerCells.find(c=>c.slot===slot);
 s.click('[data-layout-cell="0"]');assert.equal(s.find('[data-field="element.cellScroll"]').checked,false);s.click('[data-field="element.cellScroll"]');assert.equal(cell(0).cellScroll,true);
 s.click('[data-inspector-tab="style"]');s.set('[data-field="element.cellScrollbarColor"]','#123456');s.set('[data-field="element.cellScrollbarTrackColor"]','#abcdef');
 s.click('[data-device="mobile"]');s.click('[data-inspector-tab="content"]');s.click('[data-field="element.cellScroll"]');s.click('[data-inspector-tab="style"]');s.set('[data-field="element.cellScrollbarColor"]','#ff9900');
 assert.equal(cell(0).cellScroll,true);assert.equal(cell(0).responsive.mobile.cellScroll,false);assert.equal(cell(0).cellScrollbarColor,'#123456');assert.equal(cell(0).responsive.mobile.cellScrollbarColor,'#ff9900');assert.equal(cell(1).cellScroll,false);
 s.click('[data-action="undo"]');assert.equal(cell(0).responsive.mobile.cellScrollbarColor,undefined);s.click('[data-action="redo"]');assert.equal(cell(0).responsive.mobile.cellScrollbarColor,'#ff9900');
 s.click('[data-device="desktop"]');const doc=await mountCanvas(s);assert.equal(doc.querySelector(`.layout-cell-${id}-0`).style.getPropertyValue('--cell-overflow'),'auto');assert.equal(doc.querySelector(`.layout-cell-${id}-1`).style.getPropertyValue('--cell-overflow'),'hidden');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('text selection color is part of the palette in step two and persists through wizard completion',async t=>{
 const s=await studio(t);s.click('[data-action="setup"]');s.goTo('colors');assert.equal(s.find('#wizard-form [data-color-field="selectionColor"] .theme-color-heading > span').textContent.trim(),'Textauswahl (Markierung)');s.set('[name="selectionColor"]','#ffd200');
 assert.ok(s.find('.wizard-design-art .theme-preview').style.getPropertyValue('--selection-background').includes('#ffd200'));assert.ok(s.find('.preview-selection-example'));s.submit();assert.equal(s.stored().wizardDraft.settings.selectionColor,'#ffd200');
 s.goTo('colors');assert.equal(s.find('[name="selectionColor"]').value,'#ffd200');s.finishSetup();assert.equal(s.stored().settings.selectionColor,'#ffd200');assert.ok(s.stored().settings.paletteColors.includes('selectionColor'));assert.deepEqual(s.errors,[]);
});

test('flex columns have independent layout, backgrounds, borders and spacing',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="flex-container"]');const saved=()=>s.stored().pages[0].sections.at(-1).elements[0],id=saved().id;
 s.set('[data-field="element.containerColumns"]',3);s.set('[data-field="element.containerGap"]',24);s.set('[data-field="element.containerRowGap"]',32);s.set('[data-field="element.containerMaxWidth"]',1100);
 s.click('[data-layout-cell="1"]');s.set('[data-field="element.cellDirection"]','row');s.set('[data-field="element.cellJustify"]','space-between');s.set('[data-field="element.cellGap"]',28);
 s.click('[data-inspector-tab="style"]');s.set('[data-field="element.backgroundType"]','gradient');s.click('[data-gradient-add]');s.click('[data-field="element.frameEnabled"]');s.set('[data-field="element.frameWidth"]',3);
 s.click('[data-inspector-tab="motion"]');s.set('[data-field="element.paddingMode"]','sides');s.set('[data-field="element.paddingLeft"]',18);s.set('[data-field="element.marginBottom"]',20);
 const cell=()=>saved().containerCells.find(c=>c.slot===1);assert.equal(cell().cellDirection,'row');assert.equal(cell().cellGap,28);assert.equal(cell().frameWidth,3);assert.equal(cell().paddingLeft,18);assert.equal(cell().backgroundGradientStops.length,3);assert.equal(saved().containerCells[0].backgroundType,'color');
 s.click('[data-device="mobile"]');s.set('[data-field="element.paddingLeft"]',6);assert.equal(cell().paddingLeft,18);assert.equal(cell().responsive.mobile.paddingLeft,6);s.click('[data-device="desktop"]');
 const doc=await mountCanvas(s),node=doc.querySelector(`.layout-cell-${id}-1`);assert.equal(node.style.flexDirection,'row');assert.equal(node.style.gap,'28px');assert.equal(node.style.borderTopWidth,'3px');assert.equal(node.style.paddingLeft,'18px');assert.ok(node.querySelector(':scope > .section-background'));
 s.click('[data-action="layout-parent"]');assert.equal(s.find('[data-field="element.containerMaxWidth"]').value,'1100');assert.equal(saved().paddingLeft,0);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('3D objects can be found, inserted into a grid column and undone from the palette',async t=>{
 const s=await studio(t);s.click('[data-type="grid-container"]');const saved=()=>s.stored().pages[0].sections[0],grid=saved().elements.at(-1),doc=await mountCanvas(s);
 doc.querySelector(`[data-grid-move][data-container-id="${grid.id}"][data-slot="1"]`).click();s.set('#element-search','3D');const entry=s.find('[data-palette-group="media"] [data-type="scene"]');assert.equal(entry.draggable,true);entry.click();
 const scene=saved().elements.at(-1);assert.equal(scene.type,'scene');assert.equal(scene.parentId,grid.id);assert.equal(scene.slot,1);assert.ok(s.find('[data-field="element.modelSrc"]'));s.click('[data-action="undo"]');assert.ok(!saved().elements.some(e=>e.id===scene.id));assert.deepEqual(s.errors,[]);
});

test('free grid adds columns, snaps moves and sizes to tracks, reflows collisions and preserves contents',async t=>{
 const s=await studio(t);assert.equal(s.doc.querySelector('[data-type="layout-section"]'),null);s.set('#new-section-semantic','article');s.click('[data-action="add-section"]');assert.equal(s.stored().pages[0].sections.at(-1).semanticTag,'article');s.click('[data-type="grid-container"]');
 const saved=()=>s.stored().pages[0].sections.at(-1).elements[0],id=saved().id;
 let doc=await mountCanvas(s);s.click('[data-action="grid-add-cell"]');assert.equal(saved().containerCells.length,3);s.click('[data-type="text"]');assert.equal(s.stored().pages[0].sections.at(-1).elements.at(-1).slot,2);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);s.click('[data-inspector-tab="content"]');
 const layout=doc.querySelector(`[data-container-layout="${id}"]`);layout.style.gridTemplateColumns='100px 100px';layout.style.gridTemplateRows='80px 120px 60px';layout.style.columnGap='16px';layout.style.rowGap='16px';layout.getBoundingClientRect=()=>({left:0,top:0,width:216,height:292});
 const pointer=(target,type,x,y)=>{const event=new s.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperty(event,'pointerId',{value:21});target.dispatchEvent(event);};
 const handle=layout.querySelector('[data-grid-move][data-slot="2"]');pointer(handle,'pointerdown',5,101);pointer(doc.body,'pointermove',121,101);pointer(doc.body,'pointerup',121,101);assert.equal(saved().containerCells.find(c=>c.slot===2).cellColumn,2);assert.equal(saved().containerCells.find(c=>c.slot===2).cellRow,2);
 const move=doc.querySelector(`[data-grid-move][data-container-id="${id}"][data-slot="2"]`);move.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true,cancelable:true}));assert.equal(saved().containerCells.find(c=>c.slot===2).cellRow,1);assert.equal(doc.activeElement.dataset.gridMove,'');assert.equal(doc.activeElement.dataset.slot,'2');
 const beforeResize=s.stored(),resize=doc.querySelector(`[data-grid-resize][data-container-id="${id}"][data-slot="2"]`);resize.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));assert.equal(saved().containerCells.find(c=>c.slot===2).cellHeight,2);assert.equal(s.stored().pages[0].sections.at(-1).elements.at(-1).parentId,id);s.click('[data-action="undo"]');assert.deepEqual(s.stored(),beforeResize);
 s.click('[data-action="undo"]');assert.equal(saved().containerCells.find(c=>c.slot===2).cellRow,2);s.click('[data-action="redo"]');assert.equal(saved().containerCells.find(c=>c.slot===2).cellRow,1);
 s.click(`[data-action="select-element"][data-id="${id}"]`);s.click('[data-grid-preset="bento"]');assert.equal(saved().containerColumns,4);assert.equal(saved().containerCells[0].cellWidth,2);assert.equal(s.stored().pages[0].sections.at(-1).elements.at(-1).slot,2);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('loading a saved grid overlap repairs and persists the layout while keeping the column draggable',async t=>{
 let id;const s=await studio(t,{prepare:project=>{
  const grid=makeElement('grid-container',{containerColumns:3,containerRows:1,containerFreeGrid:true});id=grid.id;
  for(let slot=0;slot<3;slot++)ensureCell(grid,slot);grid.containerCells[1].cellGridWidth=140;
  project.pages[0].sections=[makeSection('Überlappende Spalten',{elements:[grid,makeElement('text',{parentId:id,slot:2,text:'Inhalt bleibt erhalten'})]})];
 }}),saved=()=>s.stored().pages[0].sections[0].elements[0],frame=s.find('#canvas'),win=frame.contentWindow,originalRect=win.HTMLElement.prototype.getBoundingClientRect;
 win.HTMLElement.prototype.getBoundingClientRect=function(){if(this.hasAttribute('data-container-layout'))return {left:0,top:0,width:932,height:saved().containerRows*116-16};return originalRect.call(this);};
 const doc=await mountCanvas(s);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(saved().containerRows,2);assert.equal(saved().containerCells[2].cellRow,2);assert.equal(saved().containerCells[1].cellGridWidth,140);assert.equal(s.stored().pages[0].sections[0].elements[1].slot,2);
 const pointer=(node,type,x,y)=>{const event=new s.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperty(event,'pointerId',{value:45});node.dispatchEvent(event);};
 pointer(doc.querySelector('[data-grid-move][data-slot="1"]'),'pointerdown',321,5);pointer(doc.body,'pointermove',321,237);pointer(doc.body,'pointerup',321,237);
 assert.equal(saved().containerCells[1].cellRow,3);assert.equal(saved().containerCells[1].cellGridWidth,140);assert.equal(saved().containerCells[2].cellRow,2);assert.equal(s.stored().pages[0].sections[0].elements[1].text,'Inhalt bleibt erhalten');
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('moving a resized grid cell snaps into a visible gap and persists through undo and redo',async t=>{
 let id;const s=await studio(t,{prepare:project=>{
  const grid=makeElement('grid-container',{containerColumns:3,containerRows:5,containerWeights:[4,3,4],containerGap:20,containerMinRow:100,containerFreeGrid:true});id=grid.id;
  for(const [slot,[cellColumn,cellRow,cellWidth,cellHeight,cellGridWidth,cellGridOffset]] of [[1,1,1,1,140,0],[2,3,1,2,90,50],[1,2,1,4,100,0],[3,1,1,3,100,0]].entries())Object.assign(ensureCell(grid,slot),{cellColumn,cellRow,cellWidth,cellHeight,cellGridWidth,cellGridOffset});
  project.pages[0].sections=[makeSection('Sichtbare Lücken',{elements:[grid,makeElement('text',{parentId:id,slot:1,text:'Inhalt bleibt in Spalte 2'})]})];
 }}),saved=()=>s.stored().pages[0].sections[0].elements[0];
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);s.click('[data-device="tablet"]');const doc=await mountCanvas(s),layout=doc.querySelector(`[data-container-layout="${id}"]`);
 layout.style.gridTemplateColumns='400px 300px 400px';layout.style.gridTemplateRows=Array(5).fill('100px').join(' ');layout.getBoundingClientRect=()=>({left:0,top:0,width:1140,height:580});
 const before=s.stored(),pointer=(target,type,x,y)=>{const event=new s.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperty(event,'pointerId',{value:28});target.dispatchEvent(event);};
 pointer(layout.querySelector('[data-grid-move][data-slot="1"]'),'pointerdown',575,245);pointer(doc.body,'pointermove',515,125);
 assert.equal(layout.querySelector('[data-container-cell="1"]').style.left,'10%');pointer(doc.body,'pointermove',432,125);
 assert.equal(layout.querySelector('[data-container-cell="1"]').style.left,'auto');assert.equal(layout.querySelector('[data-container-cell="1"]').style.gridRow,'2/span 2');assert.deepEqual(s.stored(),before);
 pointer(doc.body,'pointerup',432,125);
 const moved=s.stored();assert.equal(saved().containerCells[1].responsive.tablet.cellGridOffset,0);assert.equal(saved().containerCells[1].responsive.tablet.cellRow,2);assert.equal(saved().containerCells[1].cellGridOffset,50);assert.deepEqual(saved().containerWeights,[4,3,4]);
 for(const slot of [0,2,3])assert.deepEqual(saved().containerCells[slot],before.pages[0].sections[0].elements[0].containerCells[slot]);
 s.click('[data-action="undo"]');assert.deepEqual(s.stored(),before);s.click('[data-action="redo"]');assert.deepEqual(s.stored(),moved);
 assert.equal(doc.querySelector(`[data-container-layout="${id}"] [data-container-cell="1"]`).style.left,'auto');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('nested container headers keep parent and column selection separate and add buttons accessible',async t=>{
 let flexId,gridId;const s=await studio(t,{prepare:project=>{
  const flex=makeElement('flex-container'),grid=makeElement('grid-container',{parentId:flex.id,slot:0});flexId=flex.id;gridId=grid.id;
  project.pages[0].sections=[makeSection('Container',{elements:[flex,grid]})];
 }}),doc=await mountCanvas(s),root=id=>doc.querySelector(`[data-element="${id}"]`);
 for(const id of [flexId,gridId]){const header=root(id).querySelector(':scope > .container-editor-bar');assert.ok(header);assert.ok(header.querySelector(`[data-drag-element="${id}"]`));assert.equal(header.querySelector('[data-grid-add],[data-flex-add]').textContent,'+ Spalte');}
 const cell=doc.querySelector(`[data-container-layout="${gridId}"] > [data-container-cell="1"]`);cell.querySelector('[data-grid-move]').click();assert.ok(cell.classList.contains('is-active-cell'));assert.equal(doc.querySelector('[data-element-toolbar]').dataset.selectionKind,'cell');assert.equal(doc.querySelectorAll('.is-active-cell').length,1);
 root(flexId).querySelector('.container-editor-bar > [data-drag-element]').click();assert.equal(root(flexId).classList.contains('is-selected'),true);assert.equal(doc.querySelectorAll('.is-active-cell').length,0);
 root(gridId).querySelector('.container-editor-bar > [data-drag-element]').click();assert.equal(root(gridId).classList.contains('is-selected'),true);assert.equal(doc.querySelector('[data-element-toolbar]').dataset.selectionKind,'element');
 root(gridId).querySelector('.container-editor-bar > [data-grid-add]').click();const saved=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===gridId);assert.equal(saved().containerCells.length,3);s.click('[data-action="undo"]');assert.equal(doc.querySelectorAll(`[data-container-layout="${gridId}"] > [data-container-cell]`).length,2);
 const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(!files['index.html'].includes('container-editor-bar'));assert.ok(!files['index.html'].includes('grid-area-toolbar'));assert.deepEqual(s.errors,[]);
});

test('single-track grid cells resize independently of the upper cell with undo and responsive persistence',async t=>{
 let id;const s=await studio(t,{prepare:project=>{
  const grid=makeElement('grid-container',{containerColumns:3,containerRows:4,containerFreeGrid:true});id=grid.id;
  for(const [slot,[cellColumn,cellRow,cellWidth,cellHeight]] of [[1,1,1,3],[1,4,1,1],[2,1,1,1],[2,2,1,3],[3,1,1,1],[3,2,1,3]].entries())Object.assign(ensureCell(grid,slot),{cellColumn,cellRow,cellWidth,cellHeight});
  project.pages[0].sections=[makeSection('Versetzte Spalten',{elements:[grid,makeElement('text',{parentId:id,slot:3,text:'Inhalt bleibt hier'})]})];
 }}),saved=()=>s.stored().pages[0].sections[0].elements[0],lower=()=>saved().containerCells[3];
 s.click('[data-tab="layers"]');s.click('[data-action="select-element"][data-id="'+id+'"]');s.click('[data-device="tablet"]');const doc=await mountCanvas(s);
 const geometry=()=>{const layout=doc.querySelector('[data-container-layout="'+id+'"]');layout.style.gridTemplateColumns='200px 200px 200px';layout.style.gridTemplateRows='100px 100px 100px 100px';layout.getBoundingClientRect=()=>({left:0,top:0,width:632,height:448});return layout;};
 const pointer=(target,type,x,y=250)=>{const event=new s.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperty(event,'pointerId',{value:21});target.dispatchEvent(event);};
 let layout=geometry();const before=s.stored(),handle=()=>layout.querySelector('[data-grid-resize="e"][data-slot="3"]'),upperStyle=layout.querySelector('[data-container-cell="2"]').getAttribute('style');
 pointer(handle(),'pointerdown',416);pointer(doc.body,'pointermove',396);assert.equal(layout.querySelector('[data-container-cell="3"]').style.width,'90%');assert.deepEqual(s.stored(),before);
 pointer(doc.body,'pointermove',376);assert.equal(layout.querySelector('[data-container-cell="3"]').style.width,'80%');assert.equal(layout.querySelector('[data-container-cell="2"]').getAttribute('style'),upperStyle);assert.equal(layout.style.gridTemplateColumns,'200px 200px 200px');pointer(doc.body,'pointerup',376);
 assert.deepEqual(saved().containerWeights,[1,1,1]);assert.equal(saved().responsive.tablet.containerWeights,undefined);assert.equal(lower().responsive.tablet.cellGridWidth,80);assert.deepEqual(saved().containerCells[2],before.pages[0].sections[0].elements[0].containerCells[2]);assert.equal(s.stored().pages[0].sections[0].elements[1].slot,3);
 s.click('[data-action="undo"]');assert.equal(saved().responsive.tablet,undefined);s.click('[data-action="redo"]');assert.equal(lower().responsive.tablet.cellGridWidth,80);
 layout=geometry();const committed=s.stored();pointer(handle(),'pointerdown',376);pointer(doc.body,'pointermove',356);doc.body.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.deepEqual(s.stored(),committed);
 layout=geometry();pointer(handle(),'pointerdown',376);pointer(doc.body,'pointermove',356);pointer(doc.body,'pointercancel',356);assert.deepEqual(s.stored(),committed);
 layout=geometry();pointer(handle(),'pointerdown',376);pointer(doc.body,'pointermove',-10000);assert.ok(doc.querySelector('.editor-drag-feedback.is-limited'));pointer(doc.body,'pointerup',-10000);assert.equal(lower().responsive.tablet.cellGridWidth,12);s.click('[data-action="undo"]');
 layout=geometry();handle().dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));assert.equal(lower().responsive.tablet.cellGridWidth,81);s.click('[data-action="undo"]');
 const move=doc.querySelector('[data-grid-move][data-container-id="'+id+'"][data-slot="3"]');move.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'ArrowLeft',shiftKey:true,bubbles:true,cancelable:true}));assert.equal(lower().responsive.tablet.cellGridWidth,79);s.click('[data-action="undo"]');
 layout=geometry();pointer(layout.querySelector('[data-grid-resize="se"][data-slot="3"]'),'pointerdown',376,446);pointer(doc.body,'pointermove',416,330);assert.equal(layout.querySelector('[data-container-cell="3"]').style.gridRow,'2/span 2');pointer(doc.body,'pointerup',416,330);assert.deepEqual(saved().containerWeights,[1,1,1]);assert.equal(lower().responsive.tablet.cellHeight,2);assert.equal(lower().responsive.tablet.cellGridWidth,100);s.click('[data-action="undo"]');
 const files=websiteFiles(s.stored(),siteCSS,'');assert.match(files['css/site.css'],/width:\s*80%\s*!important/);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('grid resizing exchanges neighbour space on the current device and cancels without moving tiles',async t=>{
 let id,textId;const s=await studio(t,{prepare:project=>{
  const grid=makeElement('grid-container',{containerColumns:4,containerRows:4,containerFreeGrid:true});id=grid.id;
  Object.assign(ensureCell(grid,0),{cellColumn:1,cellRow:1,cellWidth:2,cellHeight:2});Object.assign(ensureCell(grid,1),{cellColumn:3,cellRow:1,cellWidth:2,cellHeight:2});Object.assign(ensureCell(grid,2),{cellColumn:1,cellRow:3,cellWidth:4,cellHeight:2});
  const text=makeElement('text',{parentId:id,slot:1,text:'Bleibt in dieser Spalte'});textId=text.id;project.pages[0].sections=[makeSection('Grid-Test',{elements:[grid,text]})];
 }}),saved=()=>s.stored().pages[0].sections[0].elements[0],cell=slot=>saved().containerCells.find(cell=>cell.slot===slot);
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);s.click('[data-device="tablet"]');const doc=await mountCanvas(s);
 const geometry=rows=>{const layout=doc.querySelector(`[data-container-layout="${id}"]`);layout.style.gridTemplateColumns='100px 100px 100px 100px';layout.style.gridTemplateRows=Array(rows).fill('80px').join(' ');layout.getBoundingClientRect=()=>({left:0,top:0,width:448,height:rows*96-16});return layout;};
 const pointer=(target,type,x,y,pointerId=21)=>{const event=new s.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperty(event,'pointerId',{value:pointerId});target.dispatchEvent(event);};
 let layout=geometry(4);assert.equal(layout.querySelectorAll('[data-container-cell="0"] > [data-grid-resize]').length,3);const before=s.stored();
 pointer(layout.querySelector('[data-grid-resize="se"][data-slot="0"]'),'pointerdown',98,78);pointer(doc.body,'pointermove',214,174,99);assert.equal(layout.querySelector('[data-container-cell="0"]').style.gridColumn,'1/span 2');
 pointer(doc.body,'pointermove',214,174);assert.equal(layout.querySelector('[data-container-cell="0"]').style.gridColumn,'1/span 3');assert.equal(layout.querySelector('[data-container-cell="0"]').style.gridRow,'1/span 3');assert.equal(layout.querySelector('[data-container-cell="1"]').style.gridColumn,'4/span 1');assert.equal(layout.querySelector('[data-container-cell="2"]').style.gridRow,'4/span 1');assert.deepEqual(s.stored(),before);assert.equal(layout.style.gridTemplateRows,'80px 80px 80px 80px');assert.equal(layout.querySelector(':scope > [data-container-divider]'),null);assert.equal(layout.querySelector(':scope > [data-container-row-divider]'),null);
 const observer=new s.window.MutationObserver(()=>{});observer.observe(layout,{attributes:true,subtree:true,attributeFilter:['style']});for(let i=0;i<50;i++)pointer(doc.body,'pointermove',214+i%5,174+i%5);assert.equal(observer.takeRecords().length,0,'Moving within one raster cell must not repeat layout writes');observer.disconnect();
 pointer(doc.body,'pointerup',214,174);assert.equal(saved().containerRows,4);assert.equal(saved().responsive.tablet.containerRows,4);assert.equal(cell(0).cellWidth,2);assert.equal(cell(0).responsive.tablet.cellWidth,3);assert.equal(cell(0).responsive.tablet.cellHeight,3);assert.equal(cell(1).responsive.tablet.cellColumn,4);assert.equal(cell(1).responsive.tablet.cellWidth,1);assert.equal(cell(1).responsive.tablet.cellHeight,3);assert.equal(cell(2).responsive.tablet.cellRow,4);assert.equal(s.stored().pages[0].sections[0].elements.find(e=>e.id===textId).slot,1);
 s.click('[data-action="undo"]');assert.equal(cell(0).responsive.tablet,undefined);assert.equal(saved().responsive.tablet,undefined);s.click('[data-action="redo"]');assert.equal(cell(0).responsive.tablet.cellHeight,3);
 layout=geometry(4);const committed=s.stored();pointer(layout.querySelector('[data-grid-resize="s"][data-slot="0"]'),'pointerdown',100,266);pointer(doc.body,'pointermove',100,170);assert.equal(layout.querySelector('[data-container-cell="0"]').style.gridRow,'1/span 2');doc.body.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.deepEqual(s.stored(),committed);assert.equal(doc.body.classList.contains('is-grid-dragging'),false);
 layout=geometry(4);pointer(layout.querySelector('[data-grid-resize="e"][data-slot="0"]'),'pointerdown',326,60);pointer(doc.body,'pointermove',210,60);assert.equal(layout.querySelector('[data-container-cell="0"]').style.gridColumn,'1/span 2');assert.equal(layout.style.gridTemplateColumns,'100px 100px 100px 100px');pointer(doc.body,'pointercancel',210,60);assert.deepEqual(s.stored(),committed);
 layout=geometry(4);pointer(layout.querySelector('[data-grid-resize="e"][data-slot="0"]'),'pointerdown',326,60);pointer(doc.body,'pointermove',442,60);assert.equal(doc.querySelector('.editor-drag-feedback.is-limited'),null);assert.equal(layout.querySelector('[data-container-cell="0"]').style.gridColumn,'1/span 4');pointer(doc.body,'pointerup',442,60);assert.equal(doc.querySelector('.editor-drag-feedback'),null);assert.equal(cell(0).responsive.tablet.cellWidth,4);assert.equal(saved().responsive.tablet.containerRows,7);assert.equal(saved().responsive.tablet.containerWeights,undefined);s.click('[data-action="undo"]');assert.deepEqual(s.stored(),committed);
 doc.querySelector(`[data-grid-move][data-container-id="${id}"][data-slot="0"]`).click();const numericBefore=s.stored();s.set('[data-field="element.cellWidth"]',2);assert.equal(cell(0).responsive.tablet.cellWidth,2);assert.equal(cell(1).responsive.tablet.cellWidth,2);assert.equal(cell(1).responsive.tablet.cellColumn,3);s.click('[data-action="undo"]');assert.deepEqual(s.stored(),numericBefore);
 const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(!files['index.html'].includes('data-grid-resize'));assert.ok(!files['index.html'].includes('data-grid-area-size'));assert.match(files['css/site.css'],/grid-row:\s*1\/span 3\s*!important/);assert.match(files['css/site.css'],/grid-row:\s*4\/span 1\s*!important/);
 s.click('[data-device="mobile"]');assert.equal(cell(0).responsive.mobile,undefined);s.click('[data-device="desktop"]');assert.equal(cell(0).cellHeight,2);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('HR gradients add, edit and remove multiple stops independently on mobile',async t=>{
 const s=await studio(t),saved=()=>s.stored().pages[0].sections[0].elements.at(-1);s.click('[data-type="html-hr"]');s.click('[data-inspector-tab="style"]');s.set('[data-field="element.linePaint"]','gradient');
 const root='[data-gradient-editor="line"]';s.click(`${root} [data-gradient-add]`);s.set(`${root} [data-color-value]`,'#ff000080');s.set(`${root} [data-gradient-position]`,35);s.click(`${root} [data-gradient-add]`);s.set(`${root} [data-color-value]`,'#00ff00');assert.equal(saved().lineGradientStops.length,4);assert.ok(saved().lineGradientStops.some(stop=>stop.position===35&&stop.color==='#ff000080'));
 const desktop=saved().lineGradientStops;s.click('[data-device="mobile"]');s.click(`${root} [data-gradient-add]`);assert.equal(saved().responsive.mobile.lineGradientStops.length,5);assert.deepEqual(saved().lineGradientStops,desktop);s.click(`${root} [data-gradient-remove]`);assert.equal(saved().responsive.mobile.lineGradientStops.length,4);
 s.click('[data-action="undo"]');assert.equal(saved().responsive.mobile.lineGradientStops.length,5);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('background frames extend to navigation and global design, including setup drafts',async t=>{
 const s=await studio(t);s.click('[data-tab="navigation"]');s.click('[data-nav-panel="header"]');s.click('[data-nav-field="frameEnabled"]');s.set('[data-nav-field="frameMode"]','sides');s.click('[data-frame-side="Bottom"]');s.set('[data-nav-field="frameBottomWidth"]',4);assert.equal(s.find('[data-frame-panel="Bottom"]').hidden,false);s.set('[data-nav-field="frameBottomColor"]','#123456');
 assert.equal(s.stored().navigation.frameBottomWidth,4);const doc=await mountCanvas(s);assert.equal(doc.querySelector('.site-navigation').style.getPropertyValue('--nav-frame-bottom'),'4px solid #123456');
 s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.click('[data-field="settings.frameEnabled"]');s.set('[data-field="settings.frameMode"]','sides');s.set('[data-field="settings.frameLeftWidth"]',6);assert.equal(s.stored().settings.frameLeftWidth,6);
 s.click('[data-action="setup"]');s.goTo('buttons');s.click('[name="buttonFrameEnabled"]');s.set('[name="buttonFrameWidth"]',3);s.goTo('background');assert.equal(s.find('[name="frameEnabled"]').checked,true);s.finishSetup();assert.equal(s.stored().settings.buttonFrameEnabled,true);assert.equal(s.stored().settings.buttonFrameWidth,3);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('quote/source, details/summary and code share one configuration each',async t=>{
 // Details and code are no longer offered in the toolbox; existing ones stay fully editable.
 const details=makeElement('html-details',{row:20}),pre=makeElement('html-pre',{row:30});
 const s=await studio(t,{prepare:p=>p.pages[0].sections[0].elements.push(details,pre)}),saved=()=>s.stored().pages[0].sections[0].elements.at(-1),find=id=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id);
 const submit=()=>s.find('#element-config-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));
 s.click('[data-type="html-blockquote"]');s.click('[data-action="edit-media"]');s.set('[name="text"]','Ein gemeinsames Zitat.');s.set('[name="quoteSource"]','Die Quelle');submit();
 let doc=await mountCanvas(s);assert.equal(doc.querySelector(`[data-element="${saved().id}"] cite`).textContent,'Die Quelle');
 assert.equal(s.doc.querySelector('[data-action="add-element"][data-type="html-details"]'),null);assert.ok(s.doc.querySelector('[data-action="add-element"][data-type="html-pre"]'));
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${details.id}"]`);s.click('[data-action="edit-media"]');s.set('[name="title"]','Aufklappen');s.set('[name="text"]','Inhalt des Bereichs');submit();
 assert.equal(doc.querySelector(`[data-element="${details.id}"] summary`).textContent,'Aufklappen');
 s.click(`[data-action="select-element"][data-id="${pre.id}"]`);s.click('[data-action="edit-media"]');s.set('[name="codeDisplay"]','inline');s.set('[name="text"]','<script>literal</script>');submit();
 assert.equal(doc.querySelector(`[data-element="${pre.id}"] > code`).textContent,'<script>literal</script>');assert.equal(doc.querySelector(`[data-element="${pre.id}"] pre`),null);
 s.click('[data-action="undo"]');assert.equal(find(pre.id).codeDisplay,'block');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('block corners can be edited separately and keep independent mobile values and undo',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="text"]');s.click('[data-inspector-tab="style"]');s.set('[data-field="element.radius"]',13);s.set('[data-field="element.radiusMode"]','individual');assert.equal(s.find('[data-element-corners]').hidden,false);assert.equal(s.find('[data-field="element.radiusTopLeft"]').value,'13');s.set('[data-field="element.radiusTopLeft"]',0);s.set('[data-field="element.radiusBottomRight"]',35);const saved=()=>s.stored().pages[0].sections[0].elements.at(-1);assert.equal(saved().radiusTopLeft,0);assert.equal(saved().radiusBottomRight,35);
 s.click('[data-device="mobile"]');s.set('[data-field="element.radiusBottomRight"]',7);assert.equal(saved().radiusBottomRight,35);assert.equal(saved().responsive.mobile.radiusBottomRight,7);s.click('[data-action="undo"]');assert.equal(saved().responsive.mobile,undefined);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('button corners support separate units in setup and survive previews, reopening and undo',async t=>{
 const s=await studio(t);s.click('[data-action="setup"]');s.goTo('buttons');s.set('[name="buttonShape"]','soft');s.set('[name="buttonShape"]','individual');assert.equal(s.find('[data-button-corners]').hidden,false);s.set('[name="buttonRadiusTopLeft"]',0);s.set('[name="buttonRadiusTopRightUnit"]','rem');s.set('[name="buttonRadiusBottomRight"]',24);s.set('[name="buttonRadiusBottomLeftUnit"]','em');assert.ok(s.find('.theme-preview').getAttribute('style').includes('--button-radius:0px 0.5rem 24px 0.5714em'));s.finishSetup();assert.equal(s.stored().settings.buttonShape,'individual');assert.equal(s.stored().settings.buttonRadiusTopRightUnit,'rem');s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-field="settings.buttonRadiusTopLeft"]',5);s.click('[data-action="undo"]');assert.equal(s.stored().settings.buttonRadiusTopLeft,0);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('one overlay opacity slider controls the live container and global background with undo',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="flex-container"]');s.click('[data-inspector-tab="style"]');s.set('[data-field="element.backgroundType"]','gradient');
 const saved=()=>s.stored().pages[0].sections.at(-1).elements[0],id=saved().id,root='#inspector [data-color-field="backgroundOverlay"]';
 assert.equal(s.doc.querySelector('[data-field="element.backgroundOpacity"]'),null);assert.equal(s.find(root+' [data-color-alpha]').value,'0');
 s.set(root+' [data-color-alpha]',74);assert.equal(saved().backgroundOpacity,100);assert.equal(saved().backgroundOverlay,'#000000bd');s.set(root+' [data-color-value]','#a36565bd');
 const doc=await mountCanvas(s);assert.equal(doc.querySelector(`[data-element="${id}"] > .section-background`).style.getPropertyValue('--section-overlay'),'#a36565bd');
 s.set(root+' [data-color-alpha]',36);assert.equal(saved().backgroundOverlay,'#a365655c');assert.equal(doc.querySelector(`[data-element="${id}"] > .section-background`).style.getPropertyValue('--section-overlay'),'#a365655c');assert.equal(s.find(root+' [data-color-alpha-label]').textContent,'36 %');
 s.click('[data-action="undo"]');assert.equal(saved().backgroundOverlay,'#a36565bd');s.click('[data-action="redo"]');assert.equal(saved().backgroundOverlay,'#a365655c');
 s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');const global='#left-panel [data-color-field="backgroundOverlay"]';assert.equal(s.doc.querySelector('[data-field="settings.backgroundOpacity"]'),null);assert.equal(s.find(global+' [data-color-alpha]').value,'0');s.set(global+' [data-color-alpha]',60);assert.equal(s.stored().settings.backgroundOpacity,100);assert.equal(s.stored().settings.backgroundOverlay,'#ffffff99');s.set(global+' [data-color-alpha]',100);assert.equal(s.stored().settings.backgroundOverlay,'#ffffff');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('section backgrounds expose all types and keep gradient stops, image uploads and slideshow order local',async t=>{
 const s=await studio(t);s.click('[data-inspector-tab="style"]');const current=()=>s.stored().pages[0].sections[0];assert.deepEqual([...s.find('[data-field="section.backgroundType"]').options].map(option=>option.value),['color','gradient','image','video','slideshow']);
 s.set('[data-field="section.backgroundType"]','gradient');s.click('[data-section-background] [data-gradient-add]');s.set('[data-section-background] [data-gradient-editor] [data-color-value]','#12345680');assert.equal(current().backgroundGradientStops.length,3);assert.equal(current().backgroundGradientStops[1].color,'#12345680');assert.deepEqual(s.stored().settings.backgroundGradientStops,[]);s.click('[data-section-background] [data-action="gradient-preset"][data-preset="forest"]');assert.equal(current().backgroundGradientStart,'#37664f');
 const file=color=>{const blob=new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect width="20" height="20" fill="${color}"/></svg>`],{type:'image/svg+xml'});Object.defineProperty(blob,'name',{value:'background.svg'});return blob;};
 const upload=async(key,files)=>{const input=s.find(`[data-section-upload="${key}"]`);Object.defineProperty(input,'files',{value:files,configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,30));};
 s.set('[data-field="section.backgroundType"]','image');await upload('backgroundImage',[file('#ff0000')]);assert.ok(current().backgroundImage.startsWith('data:image/svg+xml;base64,'));assert.equal(s.doc.querySelector('[data-field="section.backgroundOpacity"]'),null);s.set('[data-color-field="backgroundOverlay"] [data-color-alpha]',30);s.set('[data-field="section.backgroundOverlay"]','rgba(0, 0, 0, 0.5)');assert.equal(current().backgroundOverlay,'#00000080');
 s.set('[data-field="section.backgroundType"]','video');s.set('[data-field="section.backgroundVideo"]','https://example.de/background.mp4');assert.equal(current().backgroundVideo,'https://example.de/background.mp4');await upload('backgroundPoster',[file('#eeeeee')]);assert.ok(current().backgroundPoster);await upload('backgroundVideo',[new s.window.File(['video'],'background.webm',{type:'video/webm'})]);assert.ok(current().backgroundVideo.startsWith('data:video/webm;base64,'));
 s.set('[data-field="section.backgroundType"]','slideshow');await upload('backgroundSlides',[file('#ff0000'),file('#00ff00'),file('#0000ff')]);const slides=[...current().backgroundSlides];assert.equal(slides.length,3);assert.deepEqual(s.stored().pages[0].sections[1].backgroundSlides,[]);s.click('[data-action="section-slide-up"][data-index="1"]');assert.equal(current().backgroundSlides[0],slides[1]);s.click('[data-action="section-slide-remove"][data-index="2"]');assert.equal(current().backgroundSlides.length,2);s.click('[data-action="undo"]');assert.equal(current().backgroundSlides.length,3);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('background pictures get an own image, fit and position on tablet and mobile with reset and undo',async t=>{
 const s=await studio(t),svg=color=>{const blob=new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect width="20" height="20" fill="${color}"/></svg>`],{type:'image/svg+xml'});Object.defineProperty(blob,'name',{value:'background.svg'});return blob;};
 const upload=async color=>{const input=s.find('#inspector [data-section-upload="backgroundImage"]');Object.defineProperty(input,'files',{value:[svg(color)],configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,30));};
 const doc=await mountCanvas(s),check=async(scope,target,layer)=>{
  s.click('[data-device="desktop"]');s.click('[data-inspector-tab="style"]');s.set(`[data-field="${scope}.backgroundType"]`,'image');await upload('#ff0000');const wide=target().backgroundImage;assert.ok(wide);assert.ok(!s.doc.querySelector(`[data-field="${scope}.backgroundMode"] option[value="none"]`));
  s.click('[data-device="mobile"]');assert.ok(!s.doc.querySelector(`[data-responsive-reset="${scope}.backgroundImage"]`));await upload('#00ff00');const tall=target().responsive.mobile.backgroundImage;assert.ok(tall);assert.notEqual(tall,wide);assert.equal(target().backgroundImage,wide);
  s.set(`[data-field="${scope}.backgroundPosition"]`,'top');assert.equal(target().responsive.mobile.backgroundPosition,'top');assert.equal(target().backgroundPosition,'center');
  const shown=()=>doc.querySelector(layer())?.getAttribute('style')||'';assert.ok(shown().includes(tall));assert.ok(shown().includes('background-position:top'));
  s.set(`[data-field="${scope}.backgroundMode"]`,'none');assert.equal(shown(),'');s.click('[data-action="undo"]');assert.ok(shown().includes(tall));
  s.click('[data-device="tablet"]');assert.ok(shown().includes(wide));s.click('[data-device="mobile"]');
  s.click(`#inspector [data-responsive-reset="${scope}.backgroundImage"]`);assert.equal(target().responsive.mobile.backgroundImage,undefined);assert.equal(target().responsive.mobile.backgroundPosition,'top');assert.ok(shown().includes(wide));s.click('[data-action="undo"]');assert.equal(target().responsive.mobile.backgroundImage,tall);
 };
 const first=()=>s.stored().pages[0].sections[0];await check('section',first,()=>`[data-section="${first().id}"] > .section-background > .section-background-image`);
 s.click('[data-device="desktop"]');s.click('[data-tab="elements"]');s.click('[data-action="add-section"]');s.click('[data-type="flex-container"]');const box=()=>s.stored().pages[0].sections.at(-1).elements[0];await check('element',box,()=>`[data-element="${box().id}"] > .section-background > .section-background-image`);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('the radius field sits directly below "Alle Ecken gleich" for elements, containers and columns',async t=>{
 const s=await studio(t);const check=value=>{s.click('[data-inspector-tab="style"]');const input=s.find('details[data-group="Rundungen"] [data-element-radius] [data-field="element.radius"]');assert.equal(input.closest('[hidden]'),null);assert.equal(s.doc.querySelectorAll('#inspector [data-field="element.radius"]').length,1);s.set('[data-field="element.radius"]',value);assert.equal(s.find('[data-field="element.radius"]').value,String(value));};
 const elements=()=>s.stored().pages[0].sections.at(-1).elements;s.click('[data-action="add-section"]');s.click('[data-type="image"]');check(17);assert.equal(elements().at(-1).radius,17);
 s.set('[data-field="element.radiusMode"]','individual');assert.equal(s.find('[data-element-radius]').hidden,true);s.set('[data-field="element.radiusMode"]','all');assert.equal(s.find('[data-element-radius]').hidden,false);
 [...s.doc.querySelectorAll('#inspector [data-action="quick-set"]')].find(chip=>JSON.parse(chip.dataset.quick).radius===24).click();assert.equal(s.find('[data-field="element.radius"]').value,'24');
 s.click('[data-tab="elements"]');s.click('[data-type="flex-container"]');check(21);const box=()=>elements().find(e=>e.type==='flex-container');assert.equal(box().radius,21);
 s.click('[data-inspector-tab="content"]');s.click('[data-layout-cell="0"]');check(9);assert.equal(box().containerCells[0].radius,9);assert.deepEqual(s.errors,[]);
});

test('pictures get turn buttons and a tilt with slider that stays separate per device',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="image"]');s.click('[data-inspector-tab="style"]');const saved=()=>s.stored().pages[0].sections[0].elements.at(-1),field='[data-field="element.mediaRotation"]';
 assert.equal(s.doc.querySelector('[data-action="image-turn"]'),null,'nothing to turn without a picture');
 const pressed=()=>[...s.doc.querySelectorAll('#inspector [data-action="quick-set"][aria-pressed="true"]')].map(b=>JSON.parse(b.dataset.quick).mediaRotation).filter(v=>v!==undefined);
 assert.deepEqual(pressed(),[0]);await new Promise(resolve=>setTimeout(resolve,20));const slider=s.find(field).closest('[data-spacing-range-control]').querySelector('[data-spacing-range]');assert.equal(slider.min,'-180');assert.equal(slider.max,'180');
 s.set(field,-12);assert.equal(saved().mediaRotation,-12);assert.deepEqual(pressed(),[]);
 s.click('[data-device="mobile"]');[...s.doc.querySelectorAll('#inspector [data-action="quick-set"]')].find(b=>JSON.parse(b.dataset.quick).mediaRotation===0).click();assert.equal(saved().mediaRotation,-12);assert.equal(saved().responsive.mobile.mediaRotation,0);
 s.click('[data-action="undo"]');assert.equal(saved().responsive.mobile,undefined);assert.equal(s.find(field).value,'-12');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('the menu window lists the sections with their anchors and puts them into the menu',async t=>{
 const s=await studio(t),home=()=>s.stored().pages[0];s.click('[data-tab="navigation"]');s.click('[data-action="manage-structure"]');
 const cards=()=>[...s.doc.querySelectorAll('[data-structure-source="section"]')];assert.equal(cards().length,s.stored().pages.reduce((n,p)=>n+p.sections.length,0));assert.ok(cards()[0].querySelector('.structure-anchor').textContent.startsWith('#'));
 const id=home().id+'|'+home().sections[0].id,box=()=>s.find(`[data-structure-source-select][data-kind="section"][data-id="${id}"]`),has=()=>s.stored().navigation.items.some(i=>i.type==='section'&&i.sectionId===home().sections[0].id);
 assert.equal(box().checked,false);box().click();assert.equal(has(),true);assert.equal(box().checked,true);box().click();assert.equal(has(),false);
 s.set('[data-structure-search-input]','gibt es nicht');assert.ok(cards().every(card=>card.hidden));s.set('[data-structure-search-input]','');assert.ok(cards().every(card=>!card.hidden));assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('undo and redo keep the selected element, column and section',async t=>{
 const s=await studio(t);s.click('[data-action="add-section"]');s.click('[data-type="flex-container"]');
 const last=()=>s.stored().pages[0].sections.at(-1),box=last().elements[0].id,shown=()=>s.find('#inspector').textContent;
 const name=()=>s.find('#inspector [data-field$=".name"]').value;
 s.set('[data-field="element.name"]','Mein Container');s.click('[data-inspector-tab="style"]');s.set('[data-field="element.backgroundType"]','gradient');s.click('[data-action="undo"]');
 assert.equal(s.find('[data-field="element.backgroundType"]').value,'color');assert.equal(name(),'Mein Container');s.click('[data-action="redo"]');assert.equal(s.find('[data-field="element.backgroundType"]').value,'gradient');
 s.click('[data-inspector-tab="content"]');s.click('[data-layout-cell="1"]');s.set('[data-field="element.name"]','Rechte Spalte');const label=name();assert.equal(label,'Rechte Spalte');s.set('[data-field="element.name"]','Anders');s.click('[data-action="undo"]');assert.equal(name(),'Rechte Spalte');
 // Undoing an insertion returns to its container; the column stays the target for the next element.
 s.click('[data-tab="elements"]');s.click('[data-type="text"]');assert.equal(last().elements.at(-1).slot,1);s.click('[data-action="undo"]');assert.equal(last().elements.length,1);assert.equal(s.stored().pages[0].sections.at(-1).elements[0].id,box);assert.ok(s.doc.querySelector('#inspector [data-field^="element."]'));assert.match(shown(),/Container|Spalte/);
 // Undoing the container itself falls back to its section, not to the first one.
 s.click('[data-tab="layers"]');s.click(`[data-action="select-section"][data-id="${last().id}"]`);s.set('[data-field="section.name"]','Unten');s.set('[data-field="section.name"]','Ganz unten');s.click('[data-action="undo"]');assert.equal(s.find('[data-field="section.name"]').value,'Unten');
 while(s.stored().pages[0].sections.length>s.initial.pages[0].sections.length)s.click('[data-action="undo"]');assert.equal(s.find('[data-field="section.name"]').value,s.stored().pages[0].sections[0].name);assert.deepEqual(s.errors,[]);
});

test('the page background offers own pictures for tablet and mobile in the design panel',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');
 for(const device of ['tablet','mobile'])assert.ok(s.find(`[data-page-background-device="${device}"]`));
 const input=s.find('[data-page-background-device="mobile"] input[type="file"]'),blob=new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect width="20" height="20"/></svg>'],{type:'image/svg+xml'});Object.defineProperty(blob,'name',{value:'mobil.svg'});
 Object.defineProperty(input,'files',{value:[blob],configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,60));
 assert.ok(s.stored().settings.backgroundImageMobile);assert.equal(s.stored().settings.backgroundImage,'');
 s.set('[data-field="settings.backgroundPositionMobile"]','bottom');assert.equal(s.stored().settings.backgroundPositionMobile,'bottom');
 s.click('[data-page-background-device="mobile"] [data-action="theme-remove"]');assert.equal(s.stored().settings.backgroundImageMobile,'');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('gradient controls update normal and hover previews and retain the wizard draft across steps',async t=>{
 const s=await studio(t),before=s.stored();s.click('[data-action="setup"]');s.goTo('buttons');
 assert.equal(s.find('[data-gradient-panel="button"]').hidden,true);s.set('[name="buttonGradientMode"]','linear');assert.equal(s.find('[data-gradient-panel="button"]').hidden,false);
 s.click('[data-action="gradient-preset"][data-prefix="button"][data-preset="ocean"]');assert.equal(s.find('[data-gradient-editor="button"] [data-color-value]').value,'#21688a');assert.ok(s.find('.theme-preview').getAttribute('style').includes('--button-fill:linear-gradient(90deg,#21688a,#76d6c4)'));
 s.set('[name="buttonHoverGradientMode"]','radial');s.set('[data-gradient-editor="buttonHover"] [data-color-value]','rgba(255, 0, 0, 0.5)');assert.equal(s.find('[data-gradient-panel="buttonHover"] [data-gradient-angle]').hidden,true);assert.ok(s.find('.theme-preview').getAttribute('style').includes('--button-hover-fill:radial-gradient(circle at center,#ff000080 0%,#df62be 100%)'));
 for(const button of s.doc.querySelectorAll('.theme-preview-button'))assert.ok(!button.textContent.includes('↗'));
 s.goTo('background');s.set('[name="backgroundGradientMode"]','linear');s.click('[data-action="gradient-preset"][data-prefix="background"][data-preset="fade"]');s.set('[name="backgroundGradientAngle"]',225);
 const start='[data-gradient-editor="background"]';s.set(`${start} [data-color-alpha]`,25);assert.equal(s.find(`${start} [data-color-value]`).value,'#7764df40');assert.ok(s.find('.theme-preview').getAttribute('style').includes('--page-gradient:linear-gradient(225deg,#7764df40 0%,#7764df00 100%)'));
 assert.deepEqual({...s.stored(),wizardDraft:undefined},{...before,wizardDraft:undefined});s.goTo('buttons');assert.equal(s.find('[name="buttonGradientMode"]').value,'linear');assert.equal(s.find('[name="buttonHoverGradientMode"]').value,'radial');s.goTo('background');assert.equal(s.find('[name="backgroundGradientAngle"]').value,'225');s.finishSetup();
 assert.equal(s.stored().settings.backgroundGradientStart,'#7764df40');assert.equal(s.stored().settings.buttonHoverGradientStart,'#ff000080');assert.deepEqual(s.errors,[]);
});

test('button icons can be selected, positioned and removed in the editor with undo',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="button"]');const id=s.stored().pages[0].sections[0].elements.at(-1).id;
 s.click('[data-action="button-icon"][data-icon="mail"]');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).buttonIcon,'mail');[...s.doc.querySelectorAll('#inspector details[data-group="Button-Icon"] .quick-chip')].find(b=>b.textContent==='Vor dem Text').click();
 let doc=await mountCanvas(s),button=doc.querySelector(`[data-element="${id}"] .site-button`);assert.equal(button.firstElementChild.tagName.toLowerCase(),'svg');assert.equal(button.querySelectorAll('svg').length,1);assert.ok(!button.textContent.includes('↗'));
 s.click('[data-action="button-icon"][data-icon=""]');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).buttonIcon,'');s.click('[data-action="undo"]');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).buttonIcon,'mail');
 s.click('[data-tab="navigation"]');s.click('[data-action="nav-item-add"]');const nav=s.stored().navigation.items.at(-1),row=`[data-nav-item="${nav.id}"]`;s.set(`${row} [data-nav-item-field="appearance"]`,'button');s.set(`${row} [data-nav-item-field="buttonIcon"]`,'calendar');s.set(`${row} [data-nav-item-field="buttonIconPosition"]`,'before');assert.equal(s.stored().navigation.items.at(-1).buttonIcon,'calendar');doc=s.find('#canvas').contentDocument;assert.equal([...doc.querySelectorAll('.nav-link.site-button')].at(-1).firstElementChild.tagName.toLowerCase(),'svg');assert.deepEqual(s.errors,[]);
});

test('editor gradient presets persist and can be undone without changing other theme settings',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-theme-group="colors"] [data-field="settings.swatchBackground"]','#eff0f1');assert.equal(s.find('[data-theme-group="background"] [data-field="settings.background"]').value,'#eff0f1');s.set('[data-theme-group="background"] [data-field="settings.background"]','#aabbcc');assert.equal(s.find('[data-theme-group="colors"] [data-field="settings.swatchBackground"]').value,'#eff0f1','the palette keeps its color');s.set('[data-field="settings.backgroundGradientMode"]','radial');assert.equal(s.find('[data-gradient-panel="background"] [data-gradient-angle]').hidden,true);
 s.click('[data-gradient-editor="background"] [data-gradient-stop="end"]');s.set('[data-gradient-editor="background"] [data-color-value]','#12345600');s.click('[data-action="gradient-preset"][data-prefix="background"][data-preset="forest"]');assert.equal(s.stored().settings.backgroundGradientMode,'linear');assert.equal(s.stored().settings.backgroundGradientStart,'#37664f');assert.equal(s.stored().settings.primary,s.initial.settings.primary);s.click('[data-action="undo"]');assert.equal(s.stored().settings.backgroundGradientMode,'radial');assert.equal(s.stored().settings.backgroundGradientEnd,'#12345600');assert.deepEqual(s.errors,[]);
});

test('gradient bar adds interpolated stops and edits color, opacity, position, drag and undo',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-field="settings.backgroundGradientMode"]','linear');
 const root='[data-gradient-editor="background"]',track=s.find(`${root} [data-gradient-track]`);track.getBoundingClientRect=()=>({left:100,width:400});
 const onBar=x=>track.dispatchEvent(new s.window.MouseEvent('click',{bubbles:true,clientX:x}));
 onBar(200);assert.equal(s.stored().settings.backgroundGradientStops.length,3);let id=s.find(root).dataset.gradientSelected;assert.equal(s.stored().settings.backgroundGradientStops.find(stop=>stop.id===id).position,25);
 s.set(`${root} [data-color-value]`,'#00ff00');s.set(`${root} [data-color-alpha]`,50);s.set(`${root} [data-gradient-position]`,42.5);assert.ok(s.find('.theme-preview').getAttribute('style').includes('#00ff0080 42.5%'));
 onBar(400);assert.equal(s.stored().settings.backgroundGradientStops.length,4);id=s.find(root).dataset.gradientSelected;const selected=`${root} [data-gradient-stop="${id}"]`,handle=s.find(selected);
 const pointer=(target,type,x)=>{const event=new s.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,button:0});Object.defineProperty(event,'pointerId',{value:7});target.dispatchEvent(event);};
 pointer(handle,'pointerdown',400);pointer(s.doc,'pointermove',180);pointer(s.doc,'pointermove',220);pointer(s.doc,'pointerup',220);assert.equal(s.stored().settings.backgroundGradientStops.find(stop=>stop.id===id).position,30);
 s.click('[data-action="undo"]');assert.equal(s.stored().settings.backgroundGradientStops.find(stop=>stop.id===id).position,75);s.click('[data-action="redo"]');assert.equal(s.stored().settings.backgroundGradientStops.find(stop=>stop.id===id).position,30);
 s.click(selected);s.find(selected).dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true,bubbles:true,cancelable:true}));assert.equal(s.stored().settings.backgroundGradientStops.find(stop=>stop.id===id).position,40);
 s.click(`${root} [data-gradient-remove]`);assert.equal(s.stored().settings.backgroundGradientStops.length,3);s.click(`${root} [data-gradient-remove]`);assert.equal(s.stored().settings.backgroundGradientStops.length,2);assert.equal(s.find(`${root} [data-gradient-remove]`).disabled,true);
 s.find(`${root} [data-gradient-stop]`).dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true}));assert.equal(s.stored().settings.backgroundGradientStops.length,2);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('multiple stops remain independent in wizard background, normal buttons and hover drafts',async t=>{
 const s=await studio(t),before=s.stored();s.click('[data-action="setup"]');s.goTo('buttons');
 s.set('[name="buttonGradientMode"]','linear');s.click('[data-gradient-editor="button"] [data-gradient-add]');s.set('[data-gradient-editor="button"] [data-color-value]','#ff0000');
 s.set('[name="buttonHoverGradientMode"]','radial');s.click('[data-gradient-editor="buttonHover"] [data-gradient-add]');s.set('[data-gradient-editor="buttonHover"] [data-color-value]','#0000ff80');s.set('[data-gradient-editor="buttonHover"] [data-gradient-position]',65);
 s.goTo('background');s.set('[name="backgroundGradientMode"]','linear');s.click('[data-gradient-editor="background"] [data-gradient-add]');s.click('[data-gradient-editor="background"] [data-gradient-add]');s.set('[data-gradient-editor="background"] [data-color-value]','#00ff00');assert.equal(s.doc.querySelectorAll('[data-gradient-editor="background"] [data-gradient-stop]').length,4);
 assert.deepEqual({...s.stored(),wizardDraft:undefined},{...before,wizardDraft:undefined});s.goTo('buttons');assert.equal(s.doc.querySelectorAll('[data-gradient-editor="button"] [data-gradient-stop]').length,3);assert.ok(s.find('.theme-preview').getAttribute('style').includes('#ff0000 50%'));assert.ok(s.find('.theme-preview').getAttribute('style').includes('#0000ff80 65%'));
 s.set('[data-gradient-editor="button"] [data-color-value]','ungültig');assert.equal(s.find('[data-gradient-editor="button"] [data-color-value]').checkValidity(),false);s.click('[data-gradient-editor="button"] [data-gradient-stop="end"]');assert.equal(s.find('[data-gradient-editor="button"] [data-color-value]').checkValidity(),true);
 s.finishSetup();for(const [prefix,count]of [['background',4],['button',3],['buttonHover',3]])assert.equal(s.stored().settings[`${prefix}GradientStops`].length,count);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('navigation editor mixes links, creates and renames pages, and keeps target references stable',async t=>{
 const s=await studio(t);s.click('[data-tab="navigation"]');s.click('[data-action="nav-item-add"]');assert.equal(s.stored().navigation.mode,'custom');const first=s.stored().navigation.items[0],row=`[data-nav-item="${first.id}"]`;
 s.set(`${row} [data-nav-item-field="label"]`,'Unser Start');assert.equal(s.stored().navigation.items[0].label,'Unser Start');s.click(`[data-action="nav-item-down"][data-id="${first.id}"]`);assert.equal(s.stored().navigation.items[1].id,first.id);s.click('[data-action="undo"]');assert.equal(s.stored().navigation.items[0].id,first.id);
 s.click('[data-action="nav-new-page"]');s.set('#page-form [name="name"]','Über uns');s.set('#page-form [name="slug"]','ueber-uns');s.find('#page-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));const created=s.stored().pages.at(-1),link=s.stored().navigation.items.at(-1);assert.equal(link.pageId,created.id);assert.equal(s.find('.rail [data-tab="settings"]').classList.contains('active'),true);
 s.click('[data-action="nav-manage-pages"]');s.click(`[data-action="edit-page"][data-id="${created.id}"]`);s.set('#page-edit-form [name="name"]','Unser Studio');s.set('#page-edit-form [name="slug"]','studio');s.find('#page-edit-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(s.stored().pages.at(-1).slug,'studio');
 const doc=await mountCanvas(s);assert.ok(doc.querySelector('.nav-link[href="studio.html"]'));assert.equal(doc.querySelector('.nav-link[href="studio.html"]').textContent,'Unser Studio');s.click('[data-tab="navigation"]');const added=`[data-nav-item="${link.id}"]`;s.set(`${added} [data-nav-item-field="type"]`,'section');s.set(`${added} [data-nav-item-field="sectionTarget"]`,`${s.initial.pages[0].id}|${s.initial.pages[0].sections[0].id}`);assert.equal(s.stored().navigation.items.at(-1).sectionId,s.initial.pages[0].sections[0].id);
 s.set(`${added} [data-nav-item-field="type"]`,'external');s.set(`${added} [data-nav-item-field="href"]`,'https://example.de/');assert.equal(s.stored().navigation.items.at(-1).href,'https://example.de/');s.click(`[data-action="nav-item-delete"][data-id="${link.id}"]`);assert.ok(!s.stored().navigation.items.some(i=>i.id===link.id));s.click('[data-action="undo"]');assert.equal(s.stored().navigation.items.at(-1).href,'https://example.de/');assert.deepEqual(s.errors,[]);
});

test('navigation layout, menu styling and toggle work on canvas with independent tablet design',async t=>{
 const s=await studio(t);s.click('[data-tab="navigation"]');s.set('[data-nav-field="desktopDisplay"]','toggle');s.click('[data-nav-panel="header"]');s.set('[data-nav-field="background.type"]','gradient');s.set('[data-nav-background="background"] [data-color-value]','#123456');s.set('[data-nav-field="paddingY"]',30);
 s.click('[data-device="tablet"]');s.set('[data-nav-field="paddingY"]',9);s.click('[data-nav-panel="menu"]');s.set('[data-nav-field="openStyle"]','fullscreen');s.set('[data-nav-field="menuTextColor"]','#abcdef');let doc=await mountCanvas(s);assert.equal(s.find('[data-action="nav-test-menu"]').getAttribute('aria-pressed'),'true');assert.equal(doc.querySelector('[data-nav-toggle]').getAttribute('aria-expanded'),'true');assert.equal(doc.querySelector('.nav-panel').hidden,false);
 s.set('[data-nav-field="toggleStyle"]','dots');assert.equal(doc.querySelector('.nav-panel').hidden,false);doc.querySelector('[data-nav-close]').click();assert.equal(doc.querySelector('.nav-panel').hidden,true);
 assert.equal(s.stored().navigation.paddingY,30);assert.equal(s.stored().navigation.openStyle,'right');assert.equal(s.stored().navigation.responsive.tablet.paddingY,9);assert.equal(s.stored().navigation.responsive.tablet.openStyle,'fullscreen');
 s.click('[data-device="desktop"]');assert.equal(s.find('[data-nav-field="openStyle"]').value,'right');s.click('[data-device="tablet"]');assert.equal(s.find('[data-nav-field="openStyle"]').value,'fullscreen');s.click('[data-action="nav-reset-device"]');assert.equal(s.stored().navigation.responsive.tablet,undefined);assert.equal(s.find('[data-nav-field="openStyle"]').value,'right');s.click('[data-action="undo"]');assert.equal(s.stored().navigation.responsive.tablet.openStyle,'fullscreen');assert.deepEqual(s.errors,[]);
});

test('navigation menu opens immediately, survives canvas resize and style edits, and closes from every panel',async t=>{
 const s=await studio(t),doc=await mountCanvas(s);s.click('[data-tab="navigation"]');
 assert.equal(s.find('[data-action="nav-test-menu"]').disabled,true);
 s.set('[data-nav-field="desktopDisplay"]','toggle');
 const expanded=()=>{assert.equal(doc.querySelector('.nav-panel').hidden,false);assert.equal(s.find('[data-action="nav-test-menu"]').getAttribute('aria-pressed'),'true');};
 expanded();doc.defaultView.dispatchEvent(new doc.defaultView.Event('resize'));expanded();
 s.click('[data-nav-panel="menu"]');
 for(const style of ['fullscreen','dropdown','left','right']){
  s.set('[data-nav-field="openStyle"]',style);expanded();
  assert.equal(Boolean(s.doc.querySelector('[data-nav-field="menuWidth"]')),['left','right'].includes(style));
  assert.equal(Boolean(s.doc.querySelector('[data-nav-field="menuRadius"]')),style==='dropdown');
  const input=s.find('[data-nav-field="menuGap"]');input.focus();input.value='25';input.dispatchEvent(new s.window.Event('input',{bubbles:true}));
  assert.equal(s.doc.activeElement,input,'Live changes must keep focus in the settings');expanded();
  input.dispatchEvent(new s.window.Event('change',{bubbles:true}));expanded();
 }
 const link=doc.querySelector('[data-edit-nav-item]'),row=`[data-nav-item="${link.dataset.editNavItem}"]`;link.click();expanded();
 assert.equal(s.find('[data-nav-panel="links"]').getAttribute('aria-selected'),'true');assert.equal(s.doc.activeElement,s.find(`${row} [data-nav-item-field="label"]`));
 s.set(`${row} [data-nav-item-field="label"]`,'Direkt im Menü geändert');assert.equal(doc.querySelector('.nav-link').textContent,'Direkt im Menü geändert');expanded();
 s.click('[data-action="nav-test-menu"]');assert.equal(doc.querySelector('.nav-panel').hidden,true);assert.equal(doc.body.style.overflow,'');
 s.click('[data-action="nav-test-menu"]');expanded();s.set('[data-nav-field="desktopDisplay"]','links');assert.equal(doc.querySelector('.nav-panel').hidden,false);assert.equal(doc.body.style.overflow,'');assert.equal(s.find('[data-action="nav-test-menu"]').disabled,true);
 assert.deepEqual(s.errors,[]);
});

test('navigation close tab edits independent colors, frames, corners and sizes with undo and device overrides',async t=>{
 const s=await studio(t),doc=await mountCanvas(s);s.click('[data-tab="navigation"]');s.set('[data-nav-field="desktopDisplay"]','toggle');s.click('[data-nav-panel="menu"]');s.set('[data-nav-field="toggleColor"]','#123456');s.set('[data-nav-field="toggleRadiusMode"]','round');const toggle=s.stored().navigation.toggleColor;
 s.click('[data-nav-panel="close"]');assert.equal(s.find('#nav-panel-close').hidden,false);assert.equal(doc.querySelector('.nav-panel').hidden,false);s.set('[data-nav-field="closeColor"]','#abcdef80');s.set('[data-nav-field="closeBackground"]','#654321');s.set('[data-nav-field="closeSize"]',64);s.set('[data-nav-field="closeFontSize"]',36);s.click('[data-nav-field="closeFrameEnabled"]');s.set('[data-nav-field="closeFrameWidth"]',4);s.set('[data-nav-field="closeFrameColor"]','#ff0000');s.set('[data-nav-field="closeRadius"]',12);s.set('[data-nav-field="closeRadiusMode"]','individual');s.set('[data-nav-field="closeRadiusTopLeft"]',32);
 const style=()=>doc.querySelector('[data-navigation]').style;assert.equal(style().getPropertyValue('--nav-close-radius'),'32px 12px 12px 12px');assert.equal(style().getPropertyValue('--nav-toggle-radius'),'999px');assert.equal(style().getPropertyValue('--nav-close-frame-top'),'4px solid #ff0000');assert.equal(s.stored().navigation.toggleColor,toggle);
 s.set('[data-nav-field="closeHoverBackground"]','#111111');s.set('[data-nav-field="closeHoverBorderColor"]','#00ff00');s.click('[data-action="undo"]');assert.equal(s.stored().navigation.closeHoverBorderColor,'');s.click('[data-action="redo"]');assert.equal(s.stored().navigation.closeHoverBorderColor,'#00ff00');
 s.click('[data-device="tablet"]');s.set('[data-nav-field="closeRadiusMode"]','round');s.set('[data-nav-field="closeSize"]',48);assert.equal(s.stored().navigation.closeSize,64);assert.equal(s.stored().navigation.responsive.tablet.closeSize,48);assert.equal(style().getPropertyValue('--nav-close-radius'),'999px');assert.equal(s.stored().navigation.toggleRadiusMode,'round');
 s.click('[data-action="nav-reset-device"]');assert.equal(style().getPropertyValue('--nav-close-radius'),'32px 12px 12px 12px');assert.equal(s.find('[data-nav-field="closeSize"]').value,'64');
 const closeTab=s.find('[data-nav-panel="close"]');closeTab.focus();closeTab.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));assert.equal(s.find('[data-nav-panel="links"]').getAttribute('aria-selected'),'true');s.find('[data-nav-panel="links"]').dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));assert.equal(s.find('[data-nav-panel="close"]').getAttribute('aria-selected'),'true');
 doc.querySelector('[data-nav-close]').click();assert.equal(doc.querySelector('.nav-panel').hidden,true);s.click('[data-nav-panel="close"]');assert.equal(doc.querySelector('.nav-panel').hidden,false);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(files['css/site.css'].includes('--nav-close-radius: 32px 12px 12px 12px'));assert.ok(files['css/site.css'].includes('--nav-close-hover-border-color: #00ff00'));assert.deepEqual(s.errors,[]);
});

test('navigation hover exposes only background and border color with palette selection and device overrides',async t=>{
 const s=await studio(t),doc=await mountCanvas(s);s.click('[data-tab="navigation"]');s.set('[data-nav-field="desktopDisplay"]','toggle');s.click('[data-nav-panel="menu"]');
 assert.equal(s.doc.querySelector('[data-nav-field="toggleHoverColor"]'),null);assert.equal(s.doc.querySelector('[data-nav-field="toggleBorder"]'),null);assert.equal(s.doc.querySelector('[data-nav-field="toggleBorderColor"]'),null);
 s.click('[data-nav-field="toggleFrameEnabled"]');s.set('[data-nav-field="toggleFrameWidth"]',5);s.set('[data-nav-field="toggleFrameColor"]','#00ff00');
 s.set('[data-nav-field="toggleColor"]','#12345680');s.set('[data-nav-field="toggleHoverBackground"]','#ff000080');await new Promise(resolve=>setImmediate(resolve));
 const hover=()=>s.find('[data-nav-field="toggleHoverBorderColor"]').closest('[data-color-field]');hover().querySelector('[data-color-toggle]').click();assert.equal(hover().querySelector('[data-color-popup]').hidden,false);assert.equal(hover().querySelector(':scope > [data-color-palette]'),null);
 hover().querySelector('[data-color-popup] [data-palette-color="primary"]').click();assert.equal(s.stored().navigation.toggleHoverBorderColor,s.initial.settings.primary);assert.equal(hover().querySelector('[data-color-popup]').hidden,false);assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-toggle-hover-color'),'#12345680');
 assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-toggle-hover-border-color'),s.initial.settings.primary);s.click('[data-action="undo"]');assert.equal(s.stored().navigation.toggleHoverBorderColor,'');assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-toggle-hover-border-color'),'#00ff00');s.click('[data-action="redo"]');
 s.click('[data-device="mobile"]');s.set('[data-nav-field="toggleHoverBorderColor"]','#abcdef80');assert.equal(s.stored().navigation.responsive.mobile.toggleHoverBorderColor,'#abcdef80');assert.equal(s.stored().navigation.toggleHoverBorderColor,s.initial.settings.primary);
 hover().querySelector('[data-action="nav-clear"]').click();assert.equal(s.stored().navigation.responsive.mobile.toggleHoverBorderColor,'');assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-toggle-hover-border-color'),'#00ff00');
 const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(files['css/site.css'].includes('--nav-toggle-hover-background: #ff000080'));assert.ok(files['css/site.css'].includes('--nav-toggle-hover-border-color: '+s.initial.settings.primary));assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('navigation toggle corners and overlay gradient editor save, undo and inherit independently',async t=>{
 const s=await studio(t),doc=await mountCanvas(s),originalSettings=s.stored().settings;
 s.click('[data-tab="navigation"]');s.set('[data-nav-field="desktopDisplay"]','toggle');s.click('[data-nav-panel="menu"]');
 s.click('[data-nav-field="toggleFrameEnabled"]');s.set('[data-nav-field="toggleFrameWidth"]',3);s.set('[data-nav-field="toggleRadius"]',18);s.set('[data-nav-field="toggleRadiusMode"]','individual');
 for(const corner of ['TopLeft','TopRight','BottomRight','BottomLeft'])assert.equal(s.find(`[data-nav-field="toggleRadius${corner}"]`).value,'18');
 s.set('[data-nav-field="toggleRadiusTopLeft"]',45);s.set('[data-nav-field="toggleRadiusBottomRight"]',0);assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-toggle-radius'),'45px 18px 0px 18px');
 s.set('[data-nav-field="toggleRadiusMode"]','round');assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-toggle-radius'),'999px');s.click('[data-action="undo"]');assert.equal(s.find('[data-nav-field="toggleRadiusMode"]').value,'individual');assert.equal(s.stored().navigation.toggleRadiusTopLeft,45);
 s.set('[data-nav-field="menuBackground.type"]','gradient');const editor='[data-nav-background="menuBackground"] [data-gradient-editor="background"]';
 assert.equal(s.doc.querySelectorAll(`${editor} [data-gradient-stop]`).length,2);s.click(`${editor} [data-gradient-add]`);s.click(`${editor} [data-gradient-add]`);assert.equal(s.stored().navigation.menuBackground.stops.length,4);
 const selected=s.find(editor).dataset.gradientSelected;s.set(`${editor} [data-color-value]`,'#ff000080');s.set(`${editor} [data-gradient-position]`,70);assert.ok(s.stored().navigation.menuBackground.stops.some(stop=>stop.id===selected&&stop.position===70&&stop.color==='#ff000080'));assert.ok(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-menu-background').includes('#ff000080 70%'));assert.equal(doc.querySelector('.nav-panel').hidden,false);
 s.click('[data-action="undo"]');assert.equal(s.stored().navigation.menuBackground.stops.find(stop=>stop.id===selected).position,25);s.click('[data-action="redo"]');assert.equal(s.stored().navigation.menuBackground.stops.find(stop=>stop.id===selected).position,70);
 s.click(`${editor} [data-gradient-stop="${selected}"]`);s.click(`${editor} [data-gradient-remove]`);assert.equal(s.stored().navigation.menuBackground.stops.length,3);
 const invalid=s.set(`${editor} [data-color-value]`,'red;display:none');assert.equal(invalid.checkValidity(),false);assert.equal(s.stored().navigation.menuBackground.stops.length,3);s.click(`${editor} [data-gradient-stop="end"]`);assert.equal(s.find(`${editor} [data-color-value]`).checkValidity(),true);
 s.set('[data-nav-field="menuBackground.gradientMode"]','radial');assert.equal(s.doc.querySelector('[data-nav-field="menuBackground.angle"]'),null);assert.equal(s.stored().navigation.menuBackground.stops.length,3);
 const desktopStops=s.stored().navigation.menuBackground.stops;s.click('[data-device="mobile"]');s.set('[data-nav-field="toggleRadiusMode"]','round');s.click(`${editor} [data-gradient-add]`);s.set(`${editor} [data-color-value]`,'#123456');assert.equal(s.stored().navigation.menuBackground.stops.length,3);assert.equal(s.stored().navigation.responsive.mobile.menuBackground.stops.length,4);assert.deepEqual(s.stored().navigation.menuBackground.stops,desktopStops);assert.equal(s.stored().navigation.toggleRadiusMode,'individual');
 s.click('[data-action="nav-reset-device"]');assert.equal(s.stored().navigation.responsive.mobile,undefined);assert.equal(s.find('[data-nav-field="toggleRadiusMode"]').value,'individual');assert.equal(s.doc.querySelectorAll(`${editor} [data-gradient-stop]`).length,3);
 assert.deepEqual(s.stored().settings,originalSettings);assert.deepEqual(normalizeProject(s.stored()),s.stored());const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(files['css/site.css'].includes('radial-gradient(circle at center'));assert.ok(files['css/site.css'].includes('--nav-toggle-radius: 45px 18px 0px 18px'));assert.deepEqual(s.errors,[]);
});

test('navigation size sliders update live, undo as one gesture and keep device settings separate',async t=>{
 const s=await studio(t,{prepare:p=>{p.settings.logo='data:image/png;base64,bG9nbw==';p.navigation.toggleImage=p.settings.logo;}}),doc=await mountCanvas(s);
 s.click('[data-tab="navigation"]');s.set('[data-nav-field="desktopDisplay"]','toggle');s.click('[data-nav-panel="header"]');
 assert.equal(s.doc.querySelector('.nav-background-preview'),null);assert.ok(s.find('[data-nav-field="background.color"]'));
 const logo=s.find('[data-nav-field="logoScale"]');assert.equal(logo.type,'range');logo.focus();
 for(const value of [120,150,200]){logo.value=value;logo.dispatchEvent(new s.window.Event('input',{bubbles:true}));assert.equal(s.doc.activeElement,logo);assert.equal(logo.closest('.nav-range').querySelector('output').textContent,`${value} %`);assert.equal(logo.getAttribute('aria-valuetext'),`${value} %`);assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-logo-height'),`${40*value/100}px`);}
 logo.dispatchEvent(new s.window.Event('change',{bubbles:true}));assert.equal(s.doc.activeElement,logo,'Finishing a slider change must preserve keyboard focus');assert.equal(s.stored().navigation.logoScale,200);s.click('[data-action="undo"]');assert.equal(s.find('[data-nav-field="logoScale"]').value,'100');s.click('[data-action="redo"]');
 s.click('[data-nav-panel="menu"]');s.set('[data-nav-field="toggleStyle"]','image');const image=s.find('[data-nav-field="toggleImageScale"]');assert.equal(image.type,'range');s.set('[data-nav-field="toggleImageScale"]',250);assert.equal(s.stored().navigation.toggleImageScale,250);assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-toggle-image-size'),'70px');
 s.set('[data-nav-field="menuAlign"]','right');s.set('[data-nav-field="menuVerticalAlign"]','bottom');assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-menu-margin-bottom'),'0');assert.equal(doc.querySelector('.nav-panel').hidden,false);
 assert.equal(s.doc.querySelector('.nav-background-preview'),null);assert.ok(s.find('[data-nav-field="menuBackground.color"]'));
 s.click('[data-device="tablet"]');s.set('[data-nav-field="menuAlign"]','center');s.set('[data-nav-field="menuVerticalAlign"]','top');s.set('[data-nav-field="toggleImageScale"]',125);assert.ok(doc.querySelector('.nav-icon-tablet img'));s.click('[data-nav-panel="header"]');s.set('[data-nav-field="logoScale"]',75);s.click('[data-nav-panel="menu"]');
 assert.equal(s.stored().navigation.logoScale,200);assert.equal(s.stored().navigation.menuVerticalAlign,'bottom');assert.equal(s.stored().navigation.responsive.tablet.logoScale,75);assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-logo-height'),'30px');
 s.click('[data-action="nav-reset-device"]');assert.equal(s.stored().navigation.responsive.tablet,undefined);assert.equal(s.find('[data-nav-field="menuVerticalAlign"]').value,'bottom');assert.equal(s.find('[data-nav-field="toggleImageScale"]').value,'250');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('navigation scroll modes and logo sizes persist and work on a scaled 960px desktop canvas',async t=>{
 const s=await studio(t,{prepare:p=>{p.settings.desktopViewport=960;p.settings.logo='data:image/png;base64,bG9nbw==';}}),doc=await mountCanvas(s),frame=s.find('#canvas'),surface=s.find('.canvas-surface'),scroller=s.find('.canvas-scroller');let position=0;
 const scale=()=>Number(surface.style.transform.match(/scale\(([^)]+)/)?.[1])||1;
 scroller.getBoundingClientRect=()=>({top:0,width:600});frame.getBoundingClientRect=()=>({top:-position*scale()});
 s.click('[data-tab="navigation"]');assert.equal(doc.querySelector('[data-navigation]').dataset.navDevice,'desktop');assert.equal(doc.defaultView.getComputedStyle(doc.querySelector('[data-nav-toggle]')).display,'none');
 s.set('[data-nav-field="desktopDisplay"]','toggle');assert.equal(doc.defaultView.getComputedStyle(doc.querySelector('[data-nav-toggle]')).display,'inline-flex');s.set('[data-nav-field="desktopDisplay"]','links');assert.equal(doc.defaultView.getComputedStyle(doc.querySelector('[data-nav-toggle]')).display,'none');assert.equal(doc.querySelector('.nav-panel').hidden,false);
 s.click('[data-nav-panel="header"]');s.set('[data-nav-field="scrollBehavior"]','sticky');assert.equal(s.stored().navigation.sticky,true);assert.equal(s.stored().navigation.hideOnScroll,false);
 s.set('[data-nav-field="scrollBehavior"]','smart');assert.equal(s.stored().navigation.hideOnScroll,true);let header=doc.querySelector('[data-navigation]');header.getBoundingClientRect=()=>({height:80});doc.defaultView.dispatchEvent(new doc.defaultView.Event('resize'));
 position=200;scroller.dispatchEvent(new s.window.Event('scroll'));assert.equal(header.style.getPropertyValue('--nav-sticky-top'),'200px');assert.equal(header.classList.contains('is-scroll-hidden'),true);
 position=170;scroller.dispatchEvent(new s.window.Event('scroll'));assert.equal(header.classList.contains('is-scroll-hidden'),false);
 s.set('[data-nav-field="scrollBehavior"]','static');assert.equal(s.stored().navigation.sticky,false);assert.equal(s.stored().navigation.hideOnScroll,false);assert.equal(doc.querySelector('[data-navigation]').classList.contains('is-sticky'),false);
 s.set('[data-nav-field="scrollBehavior"]','smart');s.set('[data-nav-field="logoHeight"]',72);s.set('[data-nav-field="logoWidth"]',260);assert.ok(doc.querySelector('.site-brand img'));assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-logo-height'),'72px');
 s.click('[data-device="tablet"]');s.set('[data-nav-field="logoHeight"]',44);s.set('[data-nav-field="logoWidth"]',180);assert.equal(s.stored().navigation.logoHeight,72);assert.equal(s.stored().navigation.responsive.tablet.logoHeight,44);assert.equal(doc.querySelector('[data-navigation]').style.getPropertyValue('--nav-logo-height'),'44px');
 s.click('[data-action="undo"]');assert.equal(s.find('[data-nav-field="logoWidth"]').value,'260');s.click('[data-device="desktop"]');assert.equal(s.find('[data-nav-field="logoHeight"]').value,'72');assert.equal(s.find('[data-nav-field="scrollBehavior"]').value,'smart');
 const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(files['index.html'].includes('data-scroll-behavior="smart"'));assert.ok(!files['index.html'].includes('data-nav-device='));assert.ok(files['css/site.css'].includes('--nav-logo-height: 72px'));assert.ok(files['css/site.css'].includes('--nav-logo-height: 44px'));assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('new content forms use placeholders and keep saved inputs when reopened',async t=>{
 const s=await studio(t);s.click('[data-tab="news"]');s.click('[data-action="news-new"]');
 for(const name of ['title','slug','date','category','author','excerpt','body','imageAlt']){const input=s.find(`#news-post-form [name="${name}"]`);assert.equal(input.value,'');assert.ok(input.placeholder);}
 assert.equal(s.find('#news-post-form').checkValidity(),false);s.set('#news-post-form [name="title"]','Mein eigener Beitrag');s.set('#news-post-form [name="body"]','Mein eigener Text.');s.set('#news-post-form [name="date"]','2026-11-01');s.find('#news-post-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));
 const post=s.stored().news.posts.at(-1);assert.equal(post.category,'');assert.equal(post.author,'');s.click(`[data-action="news-edit"][data-id="${post.id}"]`);assert.equal(s.find('#news-post-form [name="title"]').value,'Mein eigener Beitrag');assert.equal(s.find('#news-post-form [name="body"]').value,'Mein eigener Text.');assert.equal(s.find('#news-post-form [name="date"]').value,'2026-11-01');s.click('[data-action="close-modal"]');
 s.click('[data-tab="pages"]');s.click('[data-action="manage-structure"]');s.click('[data-structure-action="external"]');assert.equal(s.find('[data-structure-field="label"]').value,'');assert.ok(s.find('[data-structure-field="label"]').placeholder);assert.equal(s.find('[data-structure-field="href"]').value,'');s.set('[data-structure-field="label"]','Mein eigener Link');assert.equal(s.find('[data-structure-field="label"]').value,'Mein eigener Link');s.click('[data-action="close-modal"]');
 s.click('[data-tab="elements"]');s.click('[data-action="add-element"][data-type="form"]');s.click('[data-action="form-delivery"]');assert.equal(s.find('#form-delivery-form [name="formSubject"]').value,'');assert.ok(s.find('#form-delivery-form [name="formSubject"]').placeholder);s.set('#form-delivery-form [name="formSubject"]','Meine eigene Anfrage');s.find('#form-delivery-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(s.stored().settings.formSubject,'Meine eigene Anfrage');s.click('[data-action="form-delivery"]');assert.equal(s.find('#form-delivery-form [name="formSubject"]').value,'Meine eigene Anfrage');assert.deepEqual(s.errors,[]);
});

test('page dialogs ignore backdrop clicks and generate unique filenames while preserving manual addresses',async t=>{
 const s=await studio(t);s.click('[data-tab="navigation"]');s.click('[data-action="nav-new-page"]');
 assert.equal(s.find('#page-form [name="name"]').value,'');assert.equal(s.find('#page-form [name="slug"]').value,'');assert.ok(s.find('#page-form [name="name"]').placeholder);assert.ok(s.find('#page-form [name="slug"]').placeholder);assert.equal(s.find('#page-form').checkValidity(),false);
 const pageCount=s.stored().pages.length;s.find('#page-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(s.stored().pages.length,pageCount);
 s.set('#page-form [name="name"]','Ein erster Name');s.set('#page-form [name="name"]','');assert.equal(s.find('#page-form [name="slug"]').value,'');
 s.set('#page-form [name="name"]','Über uns & Grüße');assert.equal(s.find('#page-form [name="slug"]').value,'ueber-uns-gruesse');
 s.click('.modal-backdrop');assert.equal(s.find('#page-form [name="name"]').value,'Über uns & Grüße');
 s.set('#page-form [name="slug"]','team');s.set('#page-form [name="name"]','Unser Team');assert.equal(s.find('#page-form [name="slug"]').value,'team');
 s.click('[data-page-slug-auto]');assert.equal(s.find('#page-form [name="slug"]').value,'unser-team');
 s.find('#page-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));const created=s.stored().pages.at(-1);assert.equal(created.slug,'unser-team');
 s.click('[data-action="nav-new-page"]');s.set('#page-form [name="name"]','Unser Team');assert.equal(s.find('#page-form [name="slug"]').value,'unser-team-2');s.click('[data-action="close-modal"]');
 s.click('[data-action="nav-manage-pages"]');s.click(`[data-action="edit-page"][data-id="${created.id}"]`);s.set('#page-edit-form [name="name"]','Team & Büro');assert.equal(s.find('#page-edit-form [name="slug"]').value,'unser-team');
 s.click('.modal-backdrop');assert.equal(s.find('#page-edit-form [name="name"]').value,'Team & Büro');s.click('[data-page-slug-auto]');assert.equal(s.find('#page-edit-form [name="slug"]').value,'team-buero');
 s.find('#page-edit-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(s.stored().pages.at(-1).slug,'team-buero');
 s.click('[data-action="undo"]');assert.equal(s.stored().pages.at(-1).slug,'unser-team');
 s.click(`[data-action="edit-page"][data-id="${s.initial.pages[0].id}"]`);s.set('#page-edit-form [name="name"]','Willkommen');assert.equal(s.find('#page-edit-form [name="slug"]').value,'index');assert.equal(s.find('#page-edit-form [name="slug"]').readOnly,true);
 assert.deepEqual(s.errors,[]);
});

test('uploaded SVG toggle icons are sanitized, scoped to mobile and remain undoable',async t=>{
 const s=await studio(t);s.click('[data-tab="navigation"]');s.click('[data-device="mobile"]');s.click('[data-nav-panel="menu"]');s.set('[data-nav-field="toggleStyle"]','image');const file=new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" onload="bad()"><path d="M0 1h20"/><script>bad()</script></svg>'],{type:'image/svg+xml'});Object.defineProperty(file,'name',{value:'toggle.svg'});
 const input=s.find('[data-nav-upload="toggleImage"]');Object.defineProperty(input,'files',{value:[file],configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await new Promise(resolve=>setImmediate(resolve));const n=s.stored().navigation;assert.equal(n.toggleImage,'');assert.ok(n.responsive.mobile.toggleImage.startsWith('data:image/svg+xml;base64,'));const xml=Buffer.from(n.responsive.mobile.toggleImage.split(',')[1],'base64').toString();assert.ok(!xml.includes('onload'));assert.ok(!xml.includes('<script'));
 s.click('[data-action="nav-clear"][data-key="toggleImage"]');assert.equal(s.stored().navigation.responsive.mobile.toggleImage,'');s.click('[data-action="undo"]');assert.ok(s.stored().navigation.responsive.mobile.toggleImage);assert.deepEqual(s.errors,[]);
});

test('device controls isolate style changes, card resizing, resets and undo from desktop',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="heading"]');s.click('[data-inspector-tab="style"]');s.set('[data-field="element.fontSize"]',48);
 const id=s.stored().pages[0].sections[0].elements.at(-1).id,get=()=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id);
 const doc=await mountCanvas(s),resizeTo=width=>{for(let i=0;i<12;i++){const handle=doc.querySelector(`[data-resize-element="${id}"]`),current=Number(handle.getAttribute('aria-valuenow'));if(current===width)return;handle.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:current<width?'ArrowRight':'ArrowLeft',bubbles:true,cancelable:true}));}assert.fail('Canvas width did not reach target');};resizeTo(8);
 s.click('[data-device="tablet"]');s.set('[data-field="element.fontSize"]',26);resizeTo(5);s.set('[data-field="element.padding"]',14);
 assert.equal(get().fontSize,48);assert.equal(get().span,8);assert.deepEqual(get().responsive.tablet,{fontSize:26,span:5,padding:14});
 s.click('[data-device="desktop"]');assert.equal(s.find('[data-field="element.fontSize"]').value,'48');assert.equal(doc.querySelector(`[data-resize-element="${id}"]`).getAttribute('aria-valuenow'),'8');
 s.click('[data-device="mobile"]');assert.equal(s.find('[data-field="element.fontSize"]').value,'48');s.set('[data-field="element.fontSize"]',19);s.click('[data-device="tablet"]');assert.equal(s.find('[data-field="element.fontSize"]').value,'26');s.click('[data-action="reset-responsive"]');assert.equal(get().responsive.tablet,undefined);assert.equal(get().responsive.mobile.fontSize,19);
 s.click('[data-action="undo"]');s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${id}"]`);assert.equal(s.find('[data-field="element.fontSize"]').value,'26');
 s.click('[data-tab="elements"]');s.click('[data-action="add-element"][data-type="card"]');const cardId=s.stored().pages[0].sections[0].elements.at(-1).id,handle=doc.querySelector(`[data-resize-element="${cardId}"]`);handle.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));const card=s.stored().pages[0].sections[0].elements.find(e=>e.id===cardId);assert.equal(card.span,4);assert.equal(card.responsive.tablet.span,5);assert.equal(s.stored().pages[0].sections[0].layout,'manual');assert.equal(s.stored().pages[0].sections[0].responsive.tablet.layout,'flow');assert.deepEqual(s.errors,[]);
});
test('real editor iframe supports direct text changes, image replacement and undo',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="heading"]');let doc=await mountCanvas(s);
 const id=s.stored().pages[0].sections[0].elements.at(-1).id,node=doc.querySelector(`[data-element="${id}"] [data-inline-field="title"]`);assert.ok(node);node.click();node.textContent='Direkt auf der Seite';node.dispatchEvent(new s.window.Event('input',{bubbles:true}));node.blur();assert.equal(s.stored().pages[0].sections[0].elements.find(e=>e.id===id).title,'Direkt auf der Seite');assert.equal(s.doc.querySelector('[data-field="element.title"]'),null);
 s.click('[data-action="undo"]');assert.equal(s.stored().pages[0].sections[0].elements.find(e=>e.id===id).title,'Hier beginnt etwas Gutes.');
 s.click('[data-tab="elements"]');s.click('[data-action="add-element"][data-type="image"]');const imageId=s.stored().pages[0].sections[0].elements.at(-1).id;doc=s.find('#canvas').contentDocument;doc.querySelector(`[data-element="${imageId}"] [data-inline-media]`).click();
 const input=s.find('#canvas-image-upload');assert.equal(input.dataset.targetId,imageId);const file=new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="red"/></svg>'],{type:'image/svg+xml'});Object.defineProperty(file,'name',{value:'bild.svg'});Object.defineProperty(input,'files',{value:[file],configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await new Promise(resolve=>setImmediate(resolve));assert.ok(s.stored().pages[0].sections[0].elements.find(e=>e.id===imageId).src.startsWith('data:image/svg+xml;'));assert.deepEqual(s.errors,[]);
});

test('tablet pointer resize stores only tablet width and desktop positions remain unchanged',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="card"]');const before=s.stored(),base=before.pages[0].sections[0],card=base.elements.at(-1);s.click('[data-device="tablet"]');const doc=await mountCanvas(s),handle=doc.querySelector(`[data-resize-element="${card.id}"]`),grid=handle.closest('[data-grid]');grid.getBoundingClientRect=()=>({width:1184,left:0,top:0});
 const pointer=(target,type,x)=>{const event=new s.window.Event(type,{bubbles:true,cancelable:true});Object.defineProperties(event,{clientX:{value:x},button:{value:0},pointerId:{value:1}});target.dispatchEvent(event);};
 pointer(handle,'pointerdown',100);pointer(doc.body,'pointermove',300);pointer(doc.body,'pointerup',300);
 const after=s.stored().pages[0].sections[0],changed=after.elements.find(e=>e.id===card.id);assert.equal(changed.span,4);assert.equal(changed.responsive.tablet.span,6);assert.equal(after.layout,base.layout);assert.deepEqual(after.elements.map(e=>[e.id,e.col,e.row,e.span]),base.elements.map(e=>[e.id,e.col,e.row,e.span]));
 s.click('[data-device="desktop"]');s.click('[data-inspector-tab="style"]');assert.equal(s.doc.querySelector('[data-field="element.span"]'),null);assert.equal(doc.querySelector(`[data-resize-element="${card.id}"]`).getAttribute('aria-valuenow'),'4');s.click('[data-device="tablet"]');assert.equal(doc.querySelector(`[data-resize-element="${card.id}"]`).getAttribute('aria-valuenow'),'6');assert.deepEqual(s.errors,[]);
});
test('section style hides obsolete layout controls while existing automatic wrapping remains usable',async t=>{
 const s=await studio(t);s.click('[data-tab="layers"]');const section=s.initial.pages[0].sections[1];s.click(`[data-action="select-section"][data-id="${section.id}"]`);s.click('[data-inspector-tab="style"]');
 assert.equal(s.doc.querySelector('[data-field="section.layout"]'),null);assert.equal(s.doc.querySelector('[data-field="section.cardSpan"]'),null);assert.equal(s.doc.querySelector('#inspector .responsive-note'),null);assert.ok(s.find('[data-field="section.padding"]'));
 s.click('[data-device="tablet"]');assert.ok(s.find('#inspector [data-action="reset-responsive"]'));s.click('[data-device="desktop"]');s.click('[data-tab="elements"]');s.click('[data-action="add-element"][data-type="card"]');const saved=s.stored().pages[0].sections[1];assert.equal(saved.layout,section.layout);assert.equal(saved.cardSpan,section.cardSpan);assert.equal(saved.elements.at(-1).span,section.cardSpan);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

function mockGoogleFont({fail=false}={}){
 const requests=[],originalFetch=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{
  if(!String(url).startsWith('https://'))return originalFetch(url,options);url=String(url);
  requests.push(url);return {ok:!fail,text:async()=>url.includes('OFL.txt')?'SIL OPEN FONT LICENSE Version 1.1':'/* latin */ @font-face{font-style:normal;font-weight:400;src:url(https://fonts.gstatic.com/s/inter/latin.woff2);unicode-range:U+0000-00FF;}',arrayBuffer:async()=>Uint8Array.from('wOF2fakefont1234',c=>c.charCodeAt(0)).buffer};
 };
 return requests;
}
test('complete font search filters each picker without changing selection or saved project',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');
 const picker='[data-font-picker]:has([data-field="settings.headingFont"])',search=`${picker} [data-font-search]`;
 s.find('[data-theme-group="fonts"]>summary').click();s.click(`${picker} [data-font-toggle]`);
 assert.equal(s.doc.activeElement,s.find(search));assert.equal(s.find(`${picker} [data-font-popup]`).hidden,false);
 // The visitor learns before choosing that the browser fetches Google Fonts from Google.
 assert.match(s.find(`${picker} .font-picker-note`).textContent,/direkt von Google/);assert.equal(s.find(`${picker} [data-font-popup]`).getAttribute('aria-describedby'),s.find(`${picker} .font-picker-note`).id);
 assert.equal(s.find('[data-field="settings.headingFont"]').querySelectorAll('optgroup[label="Google Fonts"] option').length,googleFontCatalog.length);
 const before=s.stored();s.set(search,'abeezee');assert.equal(s.find('[data-field="settings.headingFont"]').querySelectorAll('optgroup[label="Google Fonts"] option').length,1);assert.deepEqual(s.stored(),before);
 s.click(`${picker} [data-font-option="google-abeezee"]`);assert.equal(s.stored().settings.headingFont,'google-abeezee');assert.ok(s.find('.theme-preview link[data-google-fonts]').href.includes('family=ABeeZee:wght@400'));
 assert.equal(s.find(`${picker} [data-font-popup]`).hidden,true);assert.equal(s.find(`${picker} [data-font-label]`).textContent,'ABeeZee');s.click(`${picker} [data-font-toggle]`);
 s.set(search,'nothing-matches-123');assert.equal(s.find('[data-field="settings.headingFont"]').value,'google-abeezee');assert.ok(s.find('[data-font-picker]:has([data-field="settings.headingFont"]) .font-search-count').textContent.startsWith('0 '));
 s.set(search,'');assert.equal(s.find('[data-field="settings.headingFont"]').querySelectorAll('optgroup[label="Google Fonts"] option').length,googleFontCatalog.length);assert.equal(s.find('[data-field="settings.headingFont"]').value,'google-abeezee');
 const input=s.find(search);input.focus();input.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(s.doc.activeElement,s.find(`${picker} [data-font-toggle]`));assert.equal(s.find(`${picker} [data-font-popup]`).hidden,true);assert.deepEqual(s.stored().settings.googleFonts,[]);assert.deepEqual(s.errors,[]);
});
test('wizard and button font searches use the same complete catalog without submitting the wizard',async t=>{
 const s=await studio(t);s.click('[data-action="setup"]');s.goTo('buttons');
 
 const picker=s.find('[data-font-picker]:has([name="buttonFont"])'),search=picker.querySelector('[data-font-search]');picker.querySelector('[data-font-toggle]').click();search.value='buda';search.dispatchEvent(new s.window.Event('input',{bubbles:true}));assert.equal(picker.querySelectorAll('optgroup[label="Google Fonts"] option').length,1);
 search.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert.ok(s.find('#wizard-form').textContent.includes('DEINE BUTTONS'));
 assert.equal(picker.querySelector('[name="buttonFont"]').value,'google-buda');assert.equal(picker.querySelector('[data-font-label]').textContent,'Buda');assert.equal(s.stored().settings.buttonFont,'inherit');s.finishSetup();assert.equal(s.stored().settings.buttonFont,'google-buda');assert.deepEqual(s.stored().settings.googleFonts,[]);assert.deepEqual(s.errors,[]);
});

test('integrated font menu supports paging, arrows, empty results, dismissal and undo',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.find('[data-theme-group="fonts"]>summary').click();
 const picker=s.find('[data-font-picker]:has([data-field="settings.font"])'),trigger=picker.querySelector('[data-font-toggle]'),search=picker.querySelector('[data-font-search]');
 const key=value=>search.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:value,bubbles:true,cancelable:true}));
 trigger.click();const rows=picker.querySelectorAll('[data-font-option]').length;picker.querySelector('[data-font-more]').click();assert.equal(picker.querySelectorAll('[data-font-option]').length,rows+80);
 search.value='noto sans jp';search.dispatchEvent(new s.window.Event('input',{bubbles:true}));key('Enter');assert.equal(s.stored().settings.font,'google-notosansjp');assert.equal(s.doc.activeElement,trigger);
 trigger.click();search.value='not-a-real-font-xyz';search.dispatchEvent(new s.window.Event('input',{bubbles:true}));const before=s.stored();key('Enter');assert.deepEqual(s.stored(),before);assert.equal(picker.querySelector('[data-font-popup]').hidden,false);
 key('Escape');assert.equal(picker.querySelector('[data-font-popup]').hidden,true);trigger.click();key('ArrowDown');key('ArrowDown');key('Enter');assert.equal(s.stored().settings.font,'editorial');
 s.click('[data-action="undo"]');assert.equal(s.stored().settings.font,'google-notosansjp');const current=s.find('[data-font-picker]:has([data-field="settings.font"])');assert.equal(current.querySelector('[data-font-label]').textContent,'Noto Sans JP');current.querySelector('[data-font-toggle]').click();assert.ok(current.querySelector('[data-font-option="google-notosansjp"]'));
 s.click('[data-font-picker]:has([data-field="settings.headingFont"]) [data-font-toggle]');assert.equal(current.querySelector('[data-font-popup]').hidden,true);s.click('.panel-heading');assert.equal(s.doc.querySelectorAll('[data-font-popup]:not([hidden])').length,0);assert.deepEqual(s.errors,[]);
});

test('typography samples reflect draft sizes and fonts without saving before acceptance',async t=>{
 const s=await studio(t);const before=s.stored();s.click('[data-action="setup"]');s.goTo('fonts');
 s.set('[name="headingSize"]',32);s.set('[name="heroSize"]',72);s.set('[name="headingFont"]','editorial');
 let sample=s.find('#wizard-form [data-type-samples="heading"] p');assert.equal(sample.style.fontSize,'32px');assert.ok(sample.style.fontFamily.includes('Georgia'));
 assert.equal(s.doc.querySelectorAll('.wizard-design-art [data-preview-type]').length,7);
 assert.equal(s.find('.wizard-design-art [data-preview-type="h1"] p').style.fontSize,'72px');assert.equal(s.find('.wizard-design-art [data-preview-type="h2"] p').style.fontSize,'32px');assert.ok(s.find('.wizard-design-art [data-preview-type="h2"] p').style.fontFamily.includes('Georgia'));
 s.set('#wizard-form [data-heading-level]','h1');sample=s.find('#wizard-form [data-type-samples="heading"] p');assert.equal(sample.style.fontSize,'72px');assert.equal(s.doc.querySelectorAll('#wizard-form [data-heading-panel]:not([hidden])').length,1);assert.deepEqual({...s.stored(),wizardDraft:undefined},{...before,wizardDraft:undefined});
 assert.equal(s.find('.wizard-design-art [data-preview-type][aria-current]').dataset.previewType,'h1');
 s.set('[name="h1Weight"]','700');s.set('[name="h1LetterSpacing"]',1);s.set('[name="h1LineHeight"]',1.4);s.set('[name="fontSize"]',18);s.set('[name="bodyLetterSpacing"]',0.5);
 const rightHeading=s.find('.wizard-design-art [data-preview-type="h1"] p'),rightBody=s.find('.wizard-design-art [data-preview-type="body"] p');assert.equal(rightHeading.style.fontWeight,'700');assert.equal(rightHeading.style.letterSpacing,'1px');assert.equal(rightHeading.style.lineHeight,'1.4');assert.equal(rightBody.style.fontSize,'18px');assert.equal(rightBody.style.letterSpacing,'0.5px');assert.deepEqual({...s.stored(),wizardDraft:undefined},{...before,wizardDraft:undefined});
 const picker=s.find('#wizard-form [data-font-picker]');picker.querySelector('[data-font-toggle]').click();picker.querySelector('[data-font-search]').dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.ok(s.find('#wizard-form'));assert.equal(picker.querySelector('[data-font-popup]').hidden,true);
 s.submit();assert.equal(s.doc.querySelector('.wizard-design-art [data-preview-type]'),null);s.finishSetup();assert.equal(s.stored().settings.headingSize,32);assert.equal(s.stored().settings.heroSize,72);assert.equal(s.stored().settings.headingFont,'editorial');assert.deepEqual(s.errors,[]);
});

test('heading levels keep independent typography through switching, undo and export',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');const before=s.stored();
 s.set('[data-heading-level]','h6');assert.deepEqual(s.stored(),before);
 s.set('[data-field="settings.h6Size"]',19);s.set('[data-field="settings.h6Weight"]','800');s.set('[data-field="settings.h6LetterSpacing"]',1.5);s.set('[data-field="settings.h6LineHeight"]',1.6);
 s.set('[data-field="settings.bodyWeight"]','300');s.set('[data-field="settings.bodyLetterSpacing"]',0.75);
 let sample=s.find('[data-type-samples="heading"] p');assert.equal(sample.style.fontSize,'19px');assert.equal(sample.style.fontWeight,'800');assert.equal(sample.style.letterSpacing,'1.5px');assert.equal(sample.style.lineHeight,'1.6');
 const body=s.find('[data-type-samples="body"] p');assert.equal(body.style.fontWeight,'300');assert.equal(body.style.letterSpacing,'0.75px');
 s.set('[data-heading-level]','h2');assert.equal(s.find('[data-type-samples="heading"] p').style.fontSize,'40px');
 s.set('[data-heading-level]','h6');assert.equal(s.find('[data-field="settings.h6Size"]').value,'19');
 s.click('[data-action="undo"]');assert.equal(s.find('[data-heading-level]').value,'h6');assert.equal(s.find('[data-type-samples="body"] p').style.letterSpacing,'0px');s.click('[data-action="redo"]');assert.equal(s.stored().settings.bodyLetterSpacing,0.75);
 s.click('[data-action="preview"]');const html=await s.previewHTML();assert.ok(html.includes('--h6-size:19px'));assert.ok(html.includes('--h6-weight:800'));assert.ok(html.includes('--body-tracking:0.75px'));assert.deepEqual(s.errors,[]);
});

test('font changes update available weights including inherited headings in drafts and saved settings',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-field="settings.h2Weight"]','800');s.set('[data-field="settings.font"]','google-abeezee');
 const values=selector=>[...s.find(selector).options].map(option=>option.value);
 assert.deepEqual(values('[data-field="settings.bodyWeight"]'),['400']);assert.deepEqual(values('[data-field="settings.h2Weight"]'),['400']);assert.equal(s.stored().settings.h2Weight,'400');
 s.set('[data-field="settings.headingFont"]','google-inter');assert.ok(values('[data-field="settings.h2Weight"]').includes('900'));s.set('[data-field="settings.h2Weight"]','900');assert.ok(s.find('.theme-preview link[data-google-fonts]').href.includes('700;900'));
 s.set('[data-field="settings.headingFont"]','google-buda');assert.deepEqual(values('[data-field="settings.h2Weight"]'),['300']);assert.equal(s.stored().settings.h2Weight,'300');
 const before=s.stored();s.click('[data-action="setup"]');s.goTo('fonts');s.set('[name="font"]','google-inter');s.set('[name="headingFont"]','inherit');s.set('#wizard-form [data-heading-level]','h3');s.set('[name="h3Weight"]','800');s.set('[name="h3LetterSpacing"]',-.02);
 assert.equal(s.find('#wizard-form [data-type-samples="heading"] p').style.fontWeight,'800');assert.deepEqual({...s.stored(),wizardDraft:undefined},{...before,wizardDraft:undefined});
 s.submit();s.click('[data-action="wizard-back"]');assert.equal(s.find('#wizard-form [data-heading-level]').value,'h3');assert.equal(s.find('[name="h3Weight"]').value,'800');
 s.finishSetup();assert.equal(s.stored().settings.h3Weight,'800');assert.equal(s.stored().settings.h3LetterSpacing,-.02);assert.deepEqual(s.errors,[]);
});

test('individual heading families remain independent through selection, defaults, undo and wizard drafts',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-heading-level]','h1');s.set('[data-field="settings.h1Font"]','google-inter');s.set('[data-field="settings.h1Weight"]','900');
 s.set('[data-heading-level]','h2');s.set('[data-field="settings.h2Font"]','google-buda');assert.deepEqual([...s.find('[data-field="settings.h2Weight"]').options].map(option=>option.value),['300']);
 s.click('[data-action="undo"]');assert.equal(s.find('[data-field="settings.h2Font"]').value,'heading');assert.equal(s.stored().settings.h1Font,'google-inter');s.click('[data-action="redo"]');assert.equal(s.find('[data-field="settings.h2Font"]').value,'google-buda');
 s.set('[data-field="settings.headingFont"]','editorial');s.set('[data-heading-level]','h1');assert.equal(s.find('[data-field="settings.h1Font"]').value,'google-inter');assert.equal(s.find('[data-field="settings.h1Weight"]').value,'900');assert.ok(s.find('[data-type-samples="heading"] p').style.fontFamily.includes('Inter'));
 s.set('[data-heading-level]','h3');assert.equal(s.find('[data-field="settings.h3Font"]').value,'heading');assert.ok(s.find('[data-type-samples="heading"] p').style.fontFamily.includes('Georgia'));
 const before=s.stored();s.click('[data-action="setup"]');s.goTo('fonts');s.set('#wizard-form [data-heading-level]','h2');assert.equal(s.find('[name="h2Font"]').value,'google-buda');s.set('[name="h2Font"]','mono');
 assert.ok(s.find('.wizard-design-art [data-preview-type="h2"] p').style.fontFamily.includes('Courier'));assert.ok(s.find('.wizard-design-art [data-preview-type="h1"] p').style.fontFamily.includes('Inter'));assert.deepEqual({...s.stored(),wizardDraft:undefined},{...before,wizardDraft:undefined});
 s.set('#wizard-form [data-heading-level]','h4');s.set('#wizard-form [data-heading-level]','h2');assert.equal(s.find('[name="h2Font"]').value,'mono');s.finishSetup();assert.equal(s.stored().settings.h2Font,'mono');assert.equal(s.stored().settings.h1Font,'google-inter');assert.deepEqual(s.errors,[]);
});

test('length unit choices convert numbers, preview correctly and persist without losing drafts',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-field="settings.fontSizeUnit"]','rem');assert.equal(s.find('[data-field="settings.fontSize"]').value,'1');
 s.set('[data-field="settings.fontSize"]',1.25);s.set('[data-field="settings.headingSizeUnit"]','em');assert.equal(s.find('[data-field="settings.headingSize"]').value,'2');assert.equal(s.find('[data-type-samples="heading"] p').style.fontSize,'2em');assert.equal(s.find('[data-type-samples="heading"] p').parentElement.style.fontSize,'1.25rem');
 s.set('[data-field="settings.h2LetterSpacing"]',1);assert.equal(s.doc.querySelector('[data-field="settings.h2LetterSpacingUnit"]'),null);assert.equal(s.find('[data-type-samples="heading"] p').style.letterSpacing,'1px');
 s.click('[data-action="undo"]');assert.equal(s.find('[data-field="settings.h2LetterSpacing"]').value,'-0.5');s.click('[data-action="redo"]');assert.equal(s.stored().settings.h2LetterSpacing,1);
 const before=s.stored();s.click('[data-action="setup"]');s.goTo('fonts');s.set('[name="fontSizeUnit"]','em');assert.equal(s.find('[name="fontSize"]').value,'1.25');s.set('[name="headingSizeUnit"]','rem');assert.equal(s.find('[name="headingSize"]').value,'2.5');
 assert.equal(s.find('.wizard-design-art [data-preview-type="h2"] p').style.fontSize,'2.5rem');assert.equal(s.find('.wizard-design-art [data-preview-type="body"] p').style.fontSize,'1.25em');assert.deepEqual({...s.stored(),wizardDraft:undefined},{...before,wizardDraft:undefined});
 s.submit();s.click('[data-action="wizard-back"]');assert.equal(s.find('[name="headingSizeUnit"]').value,'rem');assert.equal(s.find('[name="headingSize"]').value,'2.5');s.finishSetup();assert.equal(s.stored().settings.headingSizeUnit,'rem');assert.equal(s.stored().settings.headingSize,2.5);assert.equal(s.stored().settings.fontSizeUnit,'em');assert.deepEqual(s.errors,[]);
});

test('font option clicks survive focus loss between mouse press and release in the wizard',async t=>{
 const s=await studio(t);s.click('[data-action="setup"]');s.goTo('fonts');
 for(const [name,value]of [['font','google-abeezee'],['headingFont','editorial']]){
  const picker=s.find(`#wizard-form [data-font-picker]:has([name="${name}"])`),search=picker.querySelector('[data-font-search]');picker.querySelector('[data-font-toggle]').click();
  const row=picker.querySelector(`[data-font-option="${value}"]`),press=new s.window.MouseEvent('mousedown',{bubbles:true,cancelable:true,button:0});row.dispatchEvent(press);
  if(!press.defaultPrevented)search.blur();await Promise.resolve();
  assert.equal(picker.querySelector('[data-font-popup]').hidden,false,'The option must stay visible until click');row.querySelector('span').click();assert.equal(picker.querySelector('select').value,value);
  // Touch and browser focus transitions can also report no next focused element.
  picker.querySelector('[data-font-toggle]').click();search.value='buda';search.dispatchEvent(new s.window.Event('input',{bubbles:true}));search.blur();await Promise.resolve();assert.equal(picker.querySelector('[data-font-popup]').hidden,false);picker.querySelector('[data-font-option="google-buda"] span').click();
  assert.equal(picker.querySelector('select').value,'google-buda');
 }
 s.submit();s.click('[data-action="wizard-back"]');assert.equal(s.find('[name="font"]').value,'google-buda');assert.equal(s.find('[name="headingFont"]').value,'google-buda');
 s.finishSetup();assert.equal(s.stored().settings.font,'google-buda');assert.equal(s.stored().settings.headingFont,'google-buda');assert.deepEqual(s.errors,[]);
});

test('font keyboard navigation scrolls only the results and Tab still closes the menu',async t=>{
 const s=await studio(t);s.click('[data-action="setup"]');s.goTo('fonts');
 let ancestorScrolls=0;s.window.HTMLElement.prototype.scrollIntoView=function(){ancestorScrolls++;s.find('#wizard-form').dispatchEvent(new s.window.Event('scroll'));};
 const picker=s.find('#wizard-form [data-font-picker]:has([name="font"])');picker.querySelector('[data-font-toggle]').click();
 const list=picker.querySelector('[role="listbox"]'),search=picker.querySelector('[data-font-search]');list.getBoundingClientRect=()=>({top:10,bottom:110});picker.querySelector('[data-font-option]').getBoundingClientRect=()=>({top:150,bottom:188});
 search.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true,cancelable:true}));assert.equal(list.scrollTop,78);assert.equal(ancestorScrolls,0);assert.equal(picker.querySelector('[data-font-popup]').hidden,false);
 s.find('[name="fontSize"]').focus();assert.equal(picker.querySelector('[data-font-popup]').hidden,true);assert.deepEqual(s.errors,[]);
});

test('Enter in wizard fields never advances steps while font selection and explicit Next still work',async t=>{
 const s=await studio(t);s.click('[data-action="setup"]');
 const enter=selector=>{
  const input=s.find(selector);input.focus();const event=new s.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});input.dispatchEvent(event);
  // JSDOM does not perform the browser's implicit form submission on Enter.
  if(!event.defaultPrevented)input.closest('form').requestSubmit();assert.equal(event.defaultPrevented,true,'Enter must not implicitly submit a wizard field');
 };
 enter('[name="brand"]');assert.equal(s.find('#wizard-form').dataset.wizardStep,'0');s.click('#wizard-form button[type="submit"]');
 assert.equal(s.find('#wizard-form').dataset.wizardStage,'colors');s.goTo('fonts');enter('[name="fontSize"]');assert.equal(s.find('#wizard-form').dataset.wizardStage,'fonts');
 const picker=s.find('#wizard-form [data-font-picker]:has([name="font"])');picker.querySelector('[data-font-toggle]').click();const search=picker.querySelector('[data-font-search]');search.value='buda';search.dispatchEvent(new s.window.Event('input',{bubbles:true}));enter('#wizard-form [data-font-picker]:has([name="font"]) [data-font-search]');assert.equal(picker.querySelector('select').value,'google-buda');assert.equal(s.find('#wizard-form').dataset.wizardStage,'fonts');
 s.click('#wizard-form button[type="submit"]');assert.equal(s.find('#wizard-form').dataset.wizardStage,'buttons');s.goTo('seo');enter('[name="title"]');assert.equal(s.find('#wizard-form').dataset.wizardStage,'seo');const textarea=s.find('[name="description"]'),newline=new s.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});textarea.dispatchEvent(newline);assert.equal(newline.defaultPrevented,false,'Textarea keeps its newline');
 s.click('#wizard-form button[type="submit"]');assert.equal(s.doc.querySelector('#wizard-form'),null);assert.equal(s.stored().settings.font,'google-buda');assert.deepEqual(s.errors,[]);
});

test('font selections load the Google CSS API externally without downloading project binaries',async t=>{
 const s=await studio(t),requests=mockGoogleFont();s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-field="settings.headingFont"]','google-inter');s.set('[data-field="settings.buttonFont"]','google-playfairdisplay');
 assert.deepEqual(requests,[]);assert.deepEqual(s.stored().settings.googleFonts,[]);assert.equal(s.stored().settings.headingFont,'google-inter');
 const link=s.find('.theme-preview link[data-google-fonts]');assert.ok(link.href.includes('https://fonts.googleapis.com/css2?'));assert.ok(link.href.includes('family=Inter:'));assert.ok(link.href.includes('family=Playfair+Display:'));assert.ok(!s.find('.theme-preview style').textContent.includes('data:font'));
 s.click('[data-action="preview"]');assert.ok((await s.previewHTML()).includes('fonts.googleapis.com'));s.click('[data-action="close-modal"]');
 s.click('[data-action="undo"]');assert.equal(s.stored().settings.buttonFont,'inherit');assert.equal(s.stored().settings.headingFont,'google-inter');assert.deepEqual(s.errors,[]);
});
test('wizard font selection stays a lightweight draft while open and is kept when the set-up closes',async t=>{
 const s=await studio(t),requests=mockGoogleFont();s.click('[data-action="setup"]');s.goTo('fonts');s.set('[name="headingFont"]','google-inter');assert.ok(s.find('#modal-root .theme-preview link[data-google-fonts]'));assert.equal(s.stored().settings.headingFont,'inherit','a draft while the set-up is open');
 s.click('.modal-close');assert.equal(s.stored().settings.headingFont,'google-inter','closing keeps the choice');assert.deepEqual(s.stored().settings.googleFonts,[]);assert.deepEqual(requests,[]);assert.deepEqual(s.errors,[]);
});
function captureDownloads(s,t){
 const downloads=[],originalCreate=URL.createObjectURL,originalRevoke=URL.revokeObjectURL;
 URL.createObjectURL=blob=>{downloads.push(blob);return 'blob:export-test';};URL.revokeObjectURL=()=>{};
 t.after(()=>{URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke;});
 s.doc.addEventListener('click',event=>{if(event.target.closest('a[download]'))event.preventDefault();});return downloads;
}

test('wizard saves edits automatically, ignores backdrop clicks and keeps the entries when it closes',async t=>{
 const s=await studio(t,{fresh:true});s.click('[data-action="startup-skip"]');const initialPrimary=s.stored().settings.primary;s.click('[data-action="setup"]');
 assert.equal(s.find('.wizard-project-actions [data-action="save-project"]').textContent,'Projekt speichern');
 assert.equal(s.find('.wizard-project-actions [data-action="projects"]').textContent,'Projekt laden');assert.equal(s.doc.querySelector('.wizard-save-note'),null);assert.equal(s.find('[data-wizard-save-state]').hidden,true);
 assert.equal(s.find('.modal-close').getAttribute('aria-label'),'Einstellungen übernehmen und schließen');
 s.click('.wizard-project-actions [data-action="projects"]');await new Promise(resolve=>setImmediate(resolve));assert.ok(s.find('.project-library'));s.click('[data-action="close-modal"]');s.click('[data-action="setup"]');
 s.set('[name="brand"]','Entwurf Studio');s.click('.modal-backdrop');
 assert.equal(s.find('#wizard-form').dataset.wizardStage,'identity');
 await new Promise(resolve=>setTimeout(resolve,550));
 assert.equal(s.stored().wizardDraft.settings.brand,'Entwurf Studio');
 s.submit();assert.equal(s.stored().wizardDraft.step,wizardStepIndex('colors'));
 s.set('[name="primary"]','#abcdef');s.click('.modal-close');
 assert.equal(s.doc.querySelector('#wizard-form'),null);assert.equal(s.stored().wizardDraft,undefined);
 assert.equal(s.stored().settings.primary,'#abcdef');assert.equal(s.stored().settings.brand,'Entwurf Studio');
 s.click('[data-action="undo"]');assert.equal(s.stored().settings.primary,initialPrimary,'one undo takes the whole set-up back');
 s.click('[data-action="setup"]');s.set('[name="brand"]','Mit Escape');s.find('[name="brand"]').dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(s.doc.querySelector('#wizard-form'),null);assert.equal(s.stored().settings.brand,'Mit Escape');
 assert.deepEqual(s.errors,[]);
});

test('wizard resumes normalized project drafts and saves a portable file with its last step and uploads',async t=>{
 const logo='data:image/png;base64,iVBORw0KGgo=';
 const s=await studio(t,{prepare:p=>{p.wizardDraft={step:wizardStepIndex('colors'),settings:{...p.settings,brand:'Fortsetzen',title:'Fortsetzen – Website',primary:'#123456',logo},template:'blank',initial:true};}}),downloads=captureDownloads(s,t);s.click('[data-action="setup"]');
 assert.equal(s.find('#wizard-form').dataset.wizardStage,'colors');
 assert.equal(s.find('[name="primary"]').value,'#123456');
 s.set('[name="primary"]','#654321');s.click('.wizard-project-actions [data-action="save-project"]');await new Promise(resolve=>setImmediate(resolve));
 const saved=normalizeProject(JSON.parse(await downloads[0].text()));
 assert.equal(saved.wizardDraft.step,wizardStepIndex('colors'));assert.equal(saved.wizardDraft.settings.primary,'#654321');assert.equal(saved.wizardDraft.settings.logo,logo);assert.equal(saved.wizardDraft.initial,true);assert.equal(saved.wizardDraft.template,'blank');
 s.set('[name="primary"]','#abcdef');const shortcut=new s.window.KeyboardEvent('keydown',{key:'s',ctrlKey:true,bubbles:true,cancelable:true});s.find('[name="primary"]').dispatchEvent(shortcut);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(shortcut.defaultPrevented,true);assert.equal(JSON.parse(await downloads[1].text()).wizardDraft.settings.primary,'#abcdef');assert.equal(s.find('#wizard-form').dataset.wizardStage,'colors');
 s.finishSetup();
 assert.deepEqual(s.stored().pages,s.initial.pages);assert.equal(s.stored().wizardDraft,undefined);assert.deepEqual(s.errors,[]);
});

test('wizard flushes pending input on page hide and reports storage failures without discarding the draft',async t=>{
 const s=await studio(t,{fresh:true});s.click('[data-action="startup-skip"]');s.click('[data-action="setup"]');s.set('[name="brand"]','Beim Verlassen sichern');s.window.dispatchEvent(new s.window.Event('pagehide'));
 assert.equal(s.stored().wizardDraft.settings.brand,'Beim Verlassen sichern');
 const prototype=Object.getPrototypeOf(s.window.localStorage),original=prototype.setItem;prototype.setItem=function(){throw Error('Quota');};
 try{s.set('[name="brand"]','Datei trotz Speicherfehler');s.submit();await new Promise(resolve=>setImmediate(resolve));assert.match(s.find('[data-wizard-save-state]').textContent,/fehlgeschlagen/);s.click('[data-action="close-modal"]');s.click('[data-action="setup"]');s.goTo('identity');assert.equal(s.find('[name="brand"]').value,'Datei trotz Speicherfehler');}finally{prototype.setItem=original;}
 assert.deepEqual(s.errors,[]);
});
test('ZIP click localizes fonts, keeps project data small and reports download failure with retry',async t=>{
 const s=await studio(t),downloads=captureDownloads(s,t),names=[];s.doc.addEventListener('click',event=>{const link=event.target.closest('a[download]');if(link)names.push(link.download);});let requests=mockGoogleFont({fail:true});s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-field="settings.font"]','google-inter');s.set('[data-field="settings.headingFont"]','google-inter');const before=s.stored();
 s.click('[data-action="export"]');assert.deepEqual(requests,[]);s.click('[data-action="download-zip"]');assert.equal(s.find('[data-action="download-zip"]').disabled,true);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(downloads.length,0);assert.equal(s.find('[data-action="download-zip"]').disabled,false);assert.ok(s.find('[data-export-status]').textContent.includes('Export nicht erstellt'));assert.deepEqual(s.stored(),before);
 requests=mockGoogleFont();s.click('[data-action="download-zip"]');await new Promise(resolve=>setImmediate(resolve));assert.equal(downloads.length,1);assert.deepEqual(names,['meine-testfirma-website.zip']);assert.equal(requests.filter(url=>url.includes('fonts.googleapis.com')).length,1);assert.deepEqual(s.stored(),before);
 const zip=Buffer.from(await downloads[0].arrayBuffer());assert.ok(zip.includes(Buffer.from('assets/fonts/inter-1.woff2')));assert.ok(zip.includes(Buffer.from('assets/fonts/inter-OFL.txt')));assert.ok(!zip.includes(Buffer.from('fonts.googleapis.com')));assert.deepEqual(s.errors,[]);
});
test('export dialog offers a complete ZIP with separate source files',async t=>{
 const s=await studio(t);s.click('[data-action="export"]');assert.ok(s.find('[data-action="download-zip"]'));assert.equal(s.doc.querySelector('[data-action="download-html"]'),null);assert.ok(s.find('.standard-modal').textContent.includes('css/site.css'));assert.ok(s.find('.standard-modal').textContent.includes('js/site.js'));assert.deepEqual(s.errors,[]);
});

test('global colors, button design and image settings update, persist, and undo through real DOM events',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');
 s.set('[data-field="settings.primary"]','#123456');assert.equal(s.stored().settings.primary,'#123456');assert.ok(s.find('.theme-preview').getAttribute('style').includes('--primary:#123456'));
 s.set('[data-field="settings.buttonStyle"]','outline');assert.equal(s.stored().settings.buttonStyle,'outline');assert.ok(s.find('.theme-preview').getAttribute('style').includes('--button-fill:transparent'));
 s.set('[data-field="settings.buttonRadius"]',27);assert.equal(s.stored().settings.buttonShape,'custom');assert.equal(s.find('[data-field="settings.buttonShape"]').value,'custom');
 s.set('[data-field="settings.imageMaxWidth"]',1280);assert.equal(s.stored().settings.imageMaxWidth,1280);
 s.set('[data-field="settings.lineHeight"]',1.85);assert.equal(s.stored().settings.lineHeight,1.85);
 s.click('[data-action="undo"]');assert.equal(s.stored().settings.lineHeight,1.65);s.click('[data-action="redo"]');assert.equal(s.stored().settings.lineHeight,1.85);
 assert.deepEqual(s.errors,[]);
});

test('design setup shows one topic and matching examples per step and preserves all drafts until acceptance',async t=>{
 const s=await studio(t),before=s.stored();s.click('[data-action="setup"]');s.goTo('colors');
 assert.equal(s.doc.querySelectorAll('#wizard-form [data-theme-group]').length,0);assert.equal(s.doc.querySelector('#wizard-form [name="font"]'),null);assert.equal(s.doc.querySelector('#wizard-form [name="buttonStyle"]'),null);assert.equal(s.doc.querySelectorAll('.wizard-design-art .preview-color-swatches > div').length,6);
 s.set('[name="primary"]','#123456');s.click('#wizard-form [data-action="custom-color-add"]');assert.equal(s.doc.activeElement.name,'customColorName_c1');s.set('[name="customColorName_c1"]','Moos');s.set('[name="customColor_c1"]','#654321');assert.ok(s.find('.wizard-design-art .theme-preview').getAttribute('style').includes('--primary:#123456'));assert.equal(s.doc.querySelectorAll('.wizard-design-art .preview-color-swatches > div').length,7);
 s.submit();assert.equal(s.find('#wizard-form').dataset.wizardStage,'fonts');assert.equal(s.doc.querySelectorAll('.wizard-design-art [data-preview-type]').length,7);assert.equal(s.doc.querySelector('#wizard-form [name="primary"]'),null);s.set('[name="headingFont"]','editorial');
 s.submit();assert.equal(s.find('#wizard-form').dataset.wizardStage,'buttons');s.set('[name="buttonStyle"]','outline');s.set('[name="buttonRadius"]',22);s.set('[name="buttonHoverColor"]','#aabbcc');assert.ok(s.find('.wizard-design-art .theme-preview-button.is-hover'));assert.ok(s.find('.wizard-design-art .theme-preview').getAttribute('style').includes('--button-hover-fill:#aabbcc'));
 s.submit();assert.equal(s.find('#wizard-form').dataset.wizardStage,'background');assert.equal(s.doc.querySelector('[name="backgroundOpacity"]'),null);s.set('#wizard-form [data-color-field="backgroundOverlay"] [data-color-alpha]',35);assert.ok(s.find('.wizard-design-art .preview-background-scene'));assert.ok(s.find('.wizard-design-art .preview-example-note').textContent.includes('35 %'));
 s.submit();assert.equal(s.find('#wizard-form').dataset.wizardStage,'images');s.set('[name="imageQuality"]',67);s.set('[name="imageMaxWidth"]',1280);assert.ok(s.find('.wizard-design-art .preview-image-example').textContent.includes('1280 px'));assert.ok(s.find('.wizard-design-art .preview-image-example').textContent.includes('67 %'));assert.deepEqual({...s.stored(),wizardDraft:undefined},{...before,wizardDraft:undefined});
 s.goTo('colors');assert.equal(s.find('[name="primary"]').value,'#123456');assert.equal(s.find('[name="customColor_c1"]').value,'#654321');assert.equal(s.find('[name="customColorName_c1"]').value,'Moos');s.goTo('fonts');assert.equal(s.find('[name="headingFont"]').value,'editorial');s.goTo('buttons');assert.equal(s.find('[name="buttonShape"]').value,'custom');assert.equal(s.find('[name="buttonRadius"]').value,'22');
 s.finishSetup();const saved=s.stored();assert.deepEqual(saved.settings.customColors,[{id:'c1',name:'Moos',color:'#654321'}]);assert.equal(saved.settings.primary,'#123456');assert.equal(saved.settings.imageQuality,67);assert.equal(saved.settings.backgroundOpacity,100);assert.equal(saved.settings.backgroundOverlay,'#ffffff59');assert.equal(saved.settings.buttonHoverColor,'#aabbcc');s.click('[data-action="undo"]');assert.deepEqual({...s.stored(),wizardDraft:undefined},{...before,wizardDraft:undefined});assert.deepEqual(s.errors,[]);
});

test('own colors are added, named, offered in every picker, removed and limited, with undo',async t=>{
 const s=await studio(t),own=()=>s.stored().settings.customColors;s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.find('[data-theme-group="colors"]>summary').click();
 assert.deepEqual([...s.doc.querySelectorAll('#left-panel .theme-palette .theme-color-grid > .theme-color')].map(node=>node.dataset.colorField),['primary','accent','swatchBackground','swatchText','swatchHeadingColor','selectionColor']);assert.equal(s.doc.querySelector('[data-action="theme-add-color"]'),null);
 s.click('[data-action="custom-color-add"]');assert.equal(own().length,1);s.set('[data-field="settings.customColorName_c1"]','Sand');s.set('[data-field="settings.customColor_c1"]','#e5d3b3');assert.deepEqual(own(),[{id:'c1',name:'Sand',color:'#e5d3b3'}]);
 s.set('[data-field="settings.customColor_c1"]','kaputt');assert.equal(own()[0].color,'#e5d3b3','invalid colors are ignored');
 assert.equal(s.find('[data-theme-group="colors"]').open,true);s.click('[data-theme-group="background"] > summary');s.click('[data-theme-group="background"] [data-color-field="background"] [data-color-toggle]');assert.equal(s.find('[data-theme-group="background"] [data-color-field="background"] [data-palette-color="custom-c1"]').getAttribute('aria-label'),'Sand: #e5d3b3');
 while(s.doc.querySelector('[data-action="custom-color-add"]'))s.click('[data-action="custom-color-add"]');assert.equal(own().length,12);assert.match(s.find('.theme-custom-colors').textContent,/bereits 12 eigene Farben/);
 s.click('[data-action="custom-color-remove"][data-id="c1"]');assert.equal(own().length,11);assert.equal(own().some(entry=>entry.id==='c1'),false);s.click('[data-action="undo"]');assert.deepEqual(own()[0],{id:'c1',name:'Sand',color:'#e5d3b3'});
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});
test('native color picker keeps hex fields, saving and undo synchronized',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-theme-picker="primary"]','#abcdef');assert.equal(s.find('[data-field="settings.primary"]').value,'#abcdef');assert.equal(s.stored().settings.primary,'#abcdef');s.click('[data-action="undo"]');assert.equal(s.stored().settings.primary,s.initial.settings.primary);
 const input=s.set('[data-field="settings.primary"]','invalid');assert.equal(input.checkValidity(),false);assert.equal(s.stored().settings.primary,s.initial.settings.primary);
});

test('color fields start in HEX and support RGBA, opacity, the custom picker and undo',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');const root='[data-color-field="primary"]',before=s.stored();
 assert.equal(s.find(`${root} [data-color-format]`).value,'hex');s.set(`${root} [data-color-format]`,'rgba');assert.deepEqual(s.stored(),before);assert.ok(s.find('[data-field="settings.primary"]').value.startsWith('rgba('));
 s.set('[data-field="settings.primary"]','rgba(10, 20, 30, 0.5)');assert.equal(s.stored().settings.primary,'#0a141e80');assert.equal(s.find(`${root} [data-color-alpha]`).value,'50');assert.equal(s.find('[data-field="settings.primary"]').value,'rgba(10, 20, 30, 0.502)');
 s.set(`${root} [data-color-format]`,'hex');assert.equal(s.find('[data-field="settings.primary"]').value,'#0a141e80');s.set(`${root} [data-color-alpha]`,0);assert.equal(s.stored().settings.primary,'#0a141e00');
 s.click('[data-action="undo"]');assert.equal(s.stored().settings.primary,'#0a141e80');assert.equal(s.find(`${root} [data-color-format]`).value,'hex');const saved=s.stored();s.set('[data-field="settings.primary"]','rgba(300, 0, 0, 1)');assert.equal(s.find('[data-field="settings.primary"]').checkValidity(),false);assert.deepEqual(s.stored(),saved);s.set('[data-field="settings.primary"]','#0a141e80');
 const toggle=s.find(`${root} [data-color-toggle]`),popup=s.find(`${root} [data-color-popup]`);toggle.getBoundingClientRect=()=>({left:s.window.innerWidth-50,top:s.window.innerHeight-45,bottom:s.window.innerHeight-17,width:28,height:28});popup.getBoundingClientRect=()=>({height:310,width:300});
 s.click(`${root} [data-color-toggle]`);assert.equal(popup.hidden,false);assert.equal(s.find(`${root} [data-theme-picker]`).hidden,true);assert.ok(parseFloat(popup.style.top)+310<=s.window.innerHeight-12);assert.ok(parseFloat(popup.style.top)<toggle.getBoundingClientRect().top);assert.ok(parseFloat(popup.style.left)+300<=s.window.innerWidth-12);
 s.set(`${root} [data-color-alpha-popup]`,25);assert.equal(s.stored().settings.primary,'#0a141e40');assert.equal(s.find(`${root} > .theme-color-opacity [data-color-alpha]`).value,'25');s.set(`${root} > .theme-color-opacity [data-color-alpha]`,50);assert.equal(s.find(`${root} [data-color-alpha-popup]`).value,'50');assert.ok([...s.doc.querySelectorAll(`${root} [data-color-alpha-label]`)].every(output=>output.textContent==='50 %'));
 s.set(`${root} [data-color-hsv="h"]`,120);s.click(`${root} .color-fine-controls > summary`);s.set(`${root} [data-color-hsv="s"]`,100);s.set(`${root} [data-color-hsv="v"]`,100);assert.equal(s.stored().settings.primary,'#00ff0080');
 const plane=s.find(`${root} [data-color-plane]`);plane.getBoundingClientRect=()=>({left:0,top:0,width:100,height:100});plane.dispatchEvent(new s.window.MouseEvent('pointerdown',{clientX:0,clientY:50,button:0,bubbles:true}));s.doc.dispatchEvent(new s.window.MouseEvent('pointerup',{bubbles:true}));assert.equal(s.stored().settings.primary,'#80808080');
 s.find(`${root} [data-color-hsv="v"]`).dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(s.find(`${root} [data-color-popup]`).hidden,true);assert.equal(s.doc.activeElement,s.find(`${root} [data-color-toggle]`));assert.deepEqual(s.errors,[]);
});

test('transparent button backgrounds and dimension units persist independently in wizard previews and export',async t=>{
 const s=await studio(t),before=s.stored();s.click('[data-action="setup"]');s.goTo('buttons');s.set('[name="buttonStyle"]','outline');
 const background='#wizard-form [data-color-field="buttonBackground"]',hover='#wizard-form [data-color-field="buttonHoverColor"]';
 s.set(`${background} [data-color-alpha]`,0);s.set(`${hover} [data-color-alpha]`,0);let tokens=s.find('.wizard-design-art .theme-preview').getAttribute('style');for(const token of ['--button-fill:#00000000','--button-hover-fill:#7764df00','--button-hover-color:#7764df','--button-hover-border:#7764df'])assert.ok(tokens.includes(token),token);assert.ok(s.find('.wizard-design-art .theme-preview-button.is-hover-preview'));
 s.click(`${hover} [data-color-toggle]`);s.find(`${hover} [data-color-hsv="h"]`).dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(s.find(`${hover} [data-color-popup]`).hidden,true);assert.equal(s.find('#wizard-form').dataset.wizardStage,'buttons');
 s.set('[name="buttonRadius"]',8);s.set('[name="buttonRadiusUnit"]','rem');s.set('[name="buttonPaddingXUnit"]','rem');s.set('[name="buttonPaddingYUnit"]','em');s.set('[name="buttonBorderWidthUnit"]','rem');s.set('[name="buttonSizeUnit"]','rem');
 assert.equal(s.find('[name="buttonRadius"]').value,'0.5');assert.equal(s.find('[name="buttonShape"]').value,'custom');assert.equal(s.find('[name="buttonPaddingX"]').value,'1.5');assert.equal(s.find('[name="buttonPaddingY"]').value,'0.8571');assert.equal(s.find('[name="buttonBorderWidth"]').value,'0.0625');assert.equal(s.find('[name="buttonSize"]').value,'0.875');assert.deepEqual({...s.stored(),wizardDraft:undefined},{...before,wizardDraft:undefined});
 s.submit();s.click('[data-action="wizard-back"]');assert.equal(s.find('[name="buttonBackground"]').value,'#00000000');assert.equal(s.find('[name="buttonHoverColor"]').value,'#7764df00');assert.equal(s.find('[name="buttonPaddingYUnit"]').value,'em');assert.equal(s.find(`${hover} [data-color-format]`).value,'hex');
 s.finishSetup();assert.equal(s.stored().settings.buttonBackground,'#00000000');assert.equal(s.stored().settings.buttonHoverColor,'#7764df00');assert.equal(s.stored().settings.buttonRadiusUnit,'rem');s.click('[data-action="preview"]');const html=await s.previewHTML();assert.ok(html.includes('--button-fill:#00000000'));assert.ok(html.includes('--button-border:0.0625rem'));assert.deepEqual(s.errors,[]);
});
test('hover colors can be configured, undone and reset in the Design panel and wizard',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');
 for(const [key,value]of Object.entries({buttonHoverColor:'#123456',buttonHoverText:'#abcdef',buttonHoverBorder:'#654321'})){s.set(`[data-field="settings.${key}"]`,value);assert.equal(s.stored().settings[key],value);}
 const tokens=s.find('.theme-preview').getAttribute('style');assert.ok(tokens.includes('--button-hover-fill:#123456'));assert.ok(tokens.includes('--button-hover-color:#abcdef'));assert.ok(tokens.includes('--button-hover-border:#654321'));
 s.click('[data-action="undo"]');assert.equal(s.stored().settings.buttonHoverBorder,'');s.click('[data-action="redo"]');assert.equal(s.stored().settings.buttonHoverBorder,'#654321');
 s.click('[data-action="theme-reset"][data-key="buttonHoverColor"]');assert.equal(s.stored().settings.buttonHoverColor,'');
 s.click('[data-action="setup"]');s.goTo('buttons');s.set('[name="buttonHoverColor"]','#ffffff');s.set('[name="buttonHoverText"]','#222222');s.set('[name="buttonHoverBorder"]','#333333');s.finishSetup();assert.equal(s.stored().settings.buttonHoverColor,'#ffffff');assert.equal(s.stored().settings.buttonHoverText,'#222222');assert.equal(s.stored().settings.buttonHoverBorder,'#333333');assert.deepEqual(s.errors,[]);
});
test('onboarding validates each focused step and carries design choices backwards and forwards',async t=>{
 const s=await studio(t,{fresh:true});s.click('[data-action="startup-skip"]');s.click('[data-action="setup"]');assert.ok(s.find('#wizard-form').textContent.includes('DEINE WEBSITE'));
 s.set('[name="brand"]','');assert.equal(s.find('#wizard-form').checkValidity(),false);s.set('[name="brand"]','Mein Studio');s.submit();
 assert.equal(s.find('#wizard-form').dataset.wizardStage,'colors');s.set('[name="primary"]','#aabbcc');s.goTo('fonts');s.set('[name="headingFont"]','editorial');s.goTo('buttons');s.set('[name="buttonStyle"]','outline');s.set('[name="buttonRadius"]',22);
 s.goTo('identity');assert.equal(s.find('[name="brand"]').value,'Mein Studio');s.goTo('colors');assert.equal(s.find('[name="primary"]').value,'#aabbcc');s.goTo('fonts');assert.equal(s.find('[name="headingFont"]').value,'editorial');s.goTo('buttons');assert.equal(s.find('[name="buttonShape"]').value,'custom');s.goTo('seo');
 s.set('[name="title"]','Mein Studio – Website');s.set('[name="lang"]','wrong');assert.equal(s.find('#wizard-form').checkValidity(),false);s.set('[name="lang"]','de-DE');s.set('[name="siteUrl"]','https://example.de/');s.submit();
 const project=s.stored();assert.equal(project.settings.primary,'#aabbcc');assert.equal(project.settings.buttonStyle,'outline');assert.equal(project.settings.buttonRadius,22);assert.equal(project.settings.lang,'de-DE');assert.equal(project.pages[0].sections[0].elements.length,0);assert.equal(s.doc.querySelector('#wizard-form'),null);assert.deepEqual(s.errors,[]);
});
test('reopening settings preserves the website and closing keeps the entries',async t=>{
 const s=await studio(t);s.click('[data-action="setup"]');s.set('[name="brand"]','Übernommen beim Schließen');s.click('[data-action="close-modal"]');assert.equal(s.stored().settings.brand,'Übernommen beim Schließen');
 s.click('[data-action="setup"]');assert.equal(s.find('[name="brand"]').value,'Übernommen beim Schließen');s.goTo('buttons');s.set('[name="buttonSize"]',19);s.finishSetup();assert.equal(s.stored().settings.buttonSize,19);assert.deepEqual(s.stored().pages,s.initial.pages);
});
test('palette presets and automatic button colors are editable after setup',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.click('[data-action="theme-preset"][data-preset="forest"]');assert.equal(s.stored().settings.primary,'#37664f');assert.equal(s.stored().settings.link,'#37664f');s.set('[data-field="settings.buttonColor"]','#ff0000');assert.equal(s.stored().settings.buttonColor,'#ff0000');s.click('[data-action="theme-reset"][data-key="buttonColor"]');assert.equal(s.stored().settings.buttonColor,'');assert.ok(s.find('.theme-preview').getAttribute('style').includes('--button-bg:#37664f'));
});
test('SVG logo uploads in the Design panel are sanitized, saved and removable',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');const file=new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="bad()"><style>.logo{fill:#123456}</style><path class="logo" d="M0 0h100v100z"/><script>bad()</script></svg>'],{type:'image/svg+xml'});Object.defineProperty(file,'name',{value:'logo.svg'});
 const input=s.find('[data-upload="logo"]');Object.defineProperty(input,'files',{value:[file],configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await new Promise(resolve=>setImmediate(resolve));
 const saved=s.stored().settings.logo;assert.ok(saved.startsWith('data:image/svg+xml;base64,'));const text=Buffer.from(saved.split(',')[1],'base64').toString('utf8');assert.ok(!text.includes('onload'));assert.ok(!text.includes('<script'));assert.ok(text.includes('fill="#123456"'));s.click('[data-action="theme-remove"][data-key="logo"]');assert.equal(s.stored().settings.logo,'');assert.deepEqual(s.errors,[]);
});

test('SVG favicon uploads use the square PNG pipeline and survive project normalization',async t=>{
 const s=await studio(t);s.click('[data-action="setup"]');const originalImage=globalThis.Image,originalReader=globalThis.FileReader,originalCreate=s.doc.createElement,calls=[];
 globalThis.Image=class{constructor(){this.width=200;this.height=100;}set src(value){assert.ok(value.startsWith('blob:'));queueMicrotask(()=>this.onload());}close(){calls.push('closed');}};
 globalThis.FileReader=class{async readAsDataURL(blob){this.result=`data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`;this.onload();}};
 s.doc.createElement=function(tag,...args){if(tag!=='canvas')return originalCreate.call(this,tag,...args);const canvas={width:0,height:0,getContext(){return{drawImage(){calls.push([canvas.width,canvas.height]);}};},toBlob(callback,type){calls.push(type);callback(new Blob(['encoded-icon'],{type}));}};return canvas;};
 try{
  const file=new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" onload="bad()"><path d="M0 0h200v100z"/><script>bad()</script></svg>'],{type:'image/svg+xml'});Object.defineProperty(file,'name',{value:'icon.svg'});const input=s.find('[data-upload="wizard-favicon"]');Object.defineProperty(input,'files',{value:[file],configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await new Promise(resolve=>setImmediate(resolve));
  s.finishSetup();const project=s.stored();assert.ok(project.settings.favicon.startsWith('data:image/png;base64,'));assert.equal(normalizeProject(project).settings.favicon,project.settings.favicon);assert.ok(calls.some(value=>Array.isArray(value)&&value[0]===512&&value[1]===512));assert.ok(calls.includes('image/png'));assert.ok(calls.includes('closed'));assert.equal(project.settings.logo,'');assert.deepEqual(s.errors,[]);
 }finally{globalThis.Image=originalImage;globalThis.FileReader=originalReader;s.doc.createElement=originalCreate;}
});

test('local project copies switch independently and preserve edits and undo boundaries',async t=>{
 const s=await studio(t),wait=()=>new Promise(resolve=>setTimeout(resolve,35));s.click('[data-action="projects"]');await wait();const first=s.find('[data-project-id][aria-current]').dataset.projectId;s.set('#project-library-name [name="projectName"]','Website A');s.find('#project-library-name').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));await wait();s.click('[data-action="project-copy"]');await wait();s.click('[data-action="add-element"][data-type="pdf"]');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).type,'pdf');s.click('[data-action="projects"]');await wait();const second=s.find('[data-project-id][aria-current]').dataset.projectId;assert.notEqual(first,second);s.click('[data-project-id="'+first+'"]');await wait();assert.notEqual(s.stored().pages[0].sections[0].elements.at(-1).type,'pdf');s.click('[data-action="projects"]');await wait();s.click('[data-project-id="'+second+'"]');await wait();assert.equal(s.stored().pages[0].sections[0].elements.at(-1).type,'pdf');assert.equal(s.find('[data-action="undo"]').disabled,true);assert.deepEqual(s.errors,[]);
});

test('button row controls, full width and file uploads persist through the inspector',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="button"]');s.set('[data-field="element.href"]','https://example.org/button');s.click('[data-action="add-button-beside"]');const elements=s.stored().pages[0].sections[0].elements,buttons=elements.filter(e=>e.type==='button'),last=buttons.at(-1);assert.equal(buttons.length,2);assert.equal(last.href,'');assert.equal(last.parentId,buttons.at(-2).parentId);s.click('[data-inspector-tab="style"]');const full=[...s.doc.querySelectorAll('#inspector .quick-chip')].find(b=>b.textContent==='Volle Breite');full.click();assert.equal(s.stored().pages[0].sections[0].elements.find(e=>e.id===last.id).buttonFullWidth,true);s.click('[data-action="add-element"][data-type="form"]');s.click('[data-form-action="add-file"]');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).formFields.at(-1).type,'file');assert.deepEqual(s.errors,[]);
});

test('AI key is session only and generated text can be reviewed and inserted',async t=>{
 const s=await studio(t),originalFetch=globalThis.fetch;let calls=0;globalThis.fetch=async(url,options)=>{if(String(url).startsWith('https://api.openai.com/')){calls++;assert.equal(JSON.parse(options.body).input,'Ein freundlicher Text');assert.equal(JSON.parse(options.body).model,'gpt-5.4-mini');return {ok:true,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:'Dein neuer Website-Text.'}]}]})};}return originalFetch(url,options);};s.click('[data-action="ai"]');assert.equal(s.find('#ai-assistant [name="textModel"]').value,'');assert.equal(s.find('#ai-assistant [name="imageModel"]').value,'');assert.ok(s.find('#ai-assistant [name="textModel"]').placeholder);s.set('#ai-assistant [name="apiKey"]','sk-test-only-not-a-real-credential');s.set('#ai-assistant [name="prompt"]','Ein freundlicher Text');s.find('#ai-assistant').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(resolve=>setTimeout(resolve,15));assert.equal(calls,1);assert.equal(s.find('#ai-assistant [name="apiKey"]').value,'');assert.equal(s.find('[data-ai-result]').hidden,false);s.set('#ai-assistant [name="resultText"]','Mein bearbeiteter Text.');s.click('[data-ai-apply]');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).text,'Mein bearbeiteter Text.');assert.ok(!JSON.stringify(s.window.localStorage).includes('sk-test'));s.click('[data-action="ai"]');assert.equal(s.find('#ai-assistant [name="apiKey"]').placeholder,'Für diese Sitzung hinterlegt');s.click('[data-ai-forget]');assert.equal(s.find('#ai-assistant [name="apiKey"]').placeholder,'API-Key eingeben');assert.deepEqual(s.errors,[]);
});

test('AI layout images upload locally and create an editable page without persisting the reference',async t=>{
 const s=await studio(t),originalFetch=globalThis.fetch,originalBitmap=globalThis.createImageBitmap,originalReader=globalThis.FileReader,originalCreate=s.doc.createElement;let calls=0,body;
 globalThis.createImageBitmap=async()=>({width:1200,height:800,close(){}});globalThis.FileReader=class{async readAsDataURL(blob){this.result=`data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`;this.onload();}};
 s.doc.createElement=function(tag,...args){if(tag!=='canvas')return originalCreate.call(this,tag,...args);return {width:0,height:0,getContext:()=>({drawImage(){}}),toBlob:callback=>callback(new Blob(['layout-reference-only'],{type:'image/webp'}))};};
 globalThis.fetch=async(url,options)=>{if(!String(url).startsWith('https://api.openai.com/'))return originalFetch(url,options);calls++;body=JSON.parse(options.body);return {ok:true,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(layoutFixture())}]}]})};};
 t.after(()=>{globalThis.createImageBitmap=originalBitmap;globalThis.FileReader=originalReader;globalThis.fetch=originalFetch;s.doc.createElement=originalCreate;});
 const until=async condition=>{for(let i=0;i<100&&!condition();i++)await new Promise(resolve=>setImmediate(resolve));assert.ok(condition(),'AI image operation should finish');};
 s.click('[data-tab="ai"]');s.click('[data-action="ai-page"]');s.set('#ai-assistant [name="apiKey"]','sk-test-only-not-a-real-credential');const input=s.find('[data-ai-reference-upload]'),file=Object.assign(new Blob([new Uint8Array(200)],{type:'image/png'}),{name:'Seitenlayout.png'});Object.defineProperty(input,'files',{value:[file],configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await until(()=>!s.find('[data-ai-reference-image]').hidden);
 const reference=s.find('[data-ai-reference-image]').src;assert.equal(calls,0);assert.equal(s.find('#ai-assistant [name="prompt"]').required,false);assert.equal(s.find('[data-ai-reference-name]').textContent,'Seitenlayout.png');assert.ok(!JSON.stringify(s.stored()).includes(reference));
 const before=s.stored();s.find('#ai-assistant').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));await until(()=>!s.find('[data-ai-result]').hidden);assert.equal(calls,1);assert.equal(body.input[0].content[1].type,'input_image');assert.equal(body.input[0].content[1].image_url,reference);assert.equal(body.text.format.strict,true);assert.equal(body.store,false);assert.equal(s.find('[data-ai-layout-frame]').getAttribute('sandbox'),'');
 s.click('[data-ai-apply]');const project=s.stored();assert.equal(project.pages.length,before.pages.length+1);assert.deepEqual(project.pages[0],before.pages[0]);assert.ok(project.pages.at(-1).sections[0].elements.some(e=>e.type==='flex-container'));assert.ok(!JSON.stringify(project).includes(reference));assert.ok(!JSON.stringify(s.window.localStorage).includes('sk-test'));s.click('[data-action="undo"]');assert.deepEqual(s.stored().pages,before.pages);s.click('[data-action="ai-page"]');assert.equal(s.find('[data-ai-reference-preview]').hidden,true);assert.deepEqual(s.errors,[]);
});

test('AI page generation starts in its own tab, previews real blocks and creates an undoable page',async t=>{
 const s=await studio(t,{prepare:project=>{project.navigation.mode='custom';project.navigation.items=[];}}),before=s.stored(),originalFetch=globalThis.fetch;let calls=0;
 globalThis.fetch=async(url,options)=>{
  if(!String(url).startsWith('https://api.openai.com/'))return originalFetch(url,options);
  calls++;const body=JSON.parse(options.body);assert.equal(body.text.format.strict,true);assert.equal(JSON.parse(body.input).description,'Eine Seite für unser Fotostudio');
  return {ok:true,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(layoutFixture())}]}]})};
 };
 assert.equal(s.doc.querySelector('#left-panel [data-action="ai-page"]'),null);assert.equal(s.doc.querySelector('#left-panel [data-action="ai-section"]'),null);
 s.click('[data-tab="ai"]');assert.ok(s.find('[data-tab="ai"]').classList.contains('active'));assert.equal(s.doc.querySelector('#left-panel [data-palette-group]'),null);
 s.click('#left-panel [data-action="ai-section"]');assert.equal(s.find('#ai-assistant [name="mode"]').value,'section');s.click('[data-action="close-modal"]');
 s.click('[data-tab="elements"]');assert.ok(s.find('[data-palette-group="layout"]').open);assert.equal(s.doc.querySelector('#left-panel [data-action="ai-page"]'),null);
 s.click('[data-tab="ai"]');s.click('#left-panel [data-action="ai-page"]');assert.equal(s.find('#ai-assistant [name="mode"]').value,'page');
 s.set('#ai-assistant [name="apiKey"]','sk-test-only-not-a-real-credential');s.set('#ai-assistant [name="prompt"]','Eine Seite für unser Fotostudio');
 s.find('#ai-assistant').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(resolve=>setTimeout(resolve,25));
 assert.equal(calls,1);assert.deepEqual(s.stored(),before);assert.equal(s.find('[data-ai-layout]').hidden,false);assert.equal(s.find('[data-ai-text]').hidden,true);assert.equal(s.find('[data-ai-layout-sections]').children.length,3);
 const frame=s.find('[data-ai-layout-frame]');assert.equal(frame.getAttribute('sandbox'),'');assert.ok(frame.srcdoc.includes('Content-Security-Policy'));assert.ok(frame.srcdoc.includes('Bilder, die bleiben.'));assert.ok(frame.srcdoc.includes('layout-flex'));assert.ok(frame.srcdoc.includes('layout-grid'));
 s.set('[name="layoutDevice"]',390);assert.equal(frame.style.width,'390px');s.set('[name="layoutName"]','Unsere Fotografie');s.click('[data-ai-apply]');
 const result=s.stored();assert.equal(result.pages.length,2);assert.deepEqual(result.pages[0],before.pages[0]);assert.equal(result.pages[1].slug,'unsere-fotografie');assert.equal(result.pages[1].sections.length,3);assert.ok(result.pages[1].sections[0].elements.some(e=>e.parentId));assert.equal(s.find('#page-select').value,result.pages[1].id);assert.ok(result.navigation.items.some(item=>item.type==='page'&&item.pageId===result.pages[1].id));assert.ok(!JSON.stringify(s.window.localStorage).includes('sk-test'));
 s.click('[data-action="undo"]');assert.deepEqual(s.stored(),before);s.click('[data-action="redo"]');assert.deepEqual(s.stored(),result);assert.deepEqual(s.errors,[]);
});

test('AI grid rows grow with content and the option remains editable per device',async t=>{
 const s=await studio(t);s.click('[data-type="grid-container"]');const saved=()=>s.stored().pages[0].sections[0].elements.at(-1);assert.equal(saved().containerAutoRows,false);
 s.click('[data-field="element.containerAutoRows"]');assert.equal(saved().containerAutoRows,true);
 let doc=await mountCanvas(s);assert.match(doc.querySelector(`[data-container-layout="${saved().id}"]`).style.getPropertyValue('--container-row-template'),/minmax\(100px,auto\)/);
 s.click('[data-device="tablet"]');s.click('[data-field="element.containerAutoRows"]');assert.equal(saved().responsive.tablet.containerAutoRows,false);assert.equal(saved().containerAutoRows,true);
 s.click('[data-device="mobile"]');s.click('[data-field="element.containerAutoRows"]');assert.equal(saved().responsive.mobile.containerAutoRows,false);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('AI sections append or replace the captured section and page replacements preserve identity',async t=>{
 const s=await studio(t),before=s.stored(),originalFetch=globalThis.fetch;let sectionOnly=true;
 globalThis.fetch=async(url,options)=>{
  if(!String(url).startsWith('https://api.openai.com/'))return originalFetch(url,options);
  const value=layoutFixture();if(sectionOnly)value.sections=[value.sections[2]];
  return {ok:true,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(value)}]}]})};
 };
 const generate=async()=>{s.set('[name="prompt"]','Kontaktbereich');s.find('#ai-assistant').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(resolve=>setTimeout(resolve,25));assert.equal(s.find('[data-ai-result]').hidden,false);};
 s.click('[data-tab="ai"]');s.click('[data-action="ai-section"]');s.set('[name="apiKey"]','sk-test-only-not-a-real-credential');await generate();s.click('[data-ai-apply]');
 assert.equal(s.stored().pages[0].sections.length,before.pages[0].sections.length+1);assert.deepEqual(s.stored().pages[0].sections.slice(0,-1),before.pages[0].sections);s.click('[data-action="undo"]');
 s.click('[data-action="ai-section"]');await generate();s.set('[name="placement"]','replace-section');s.click('[data-ai-apply]');assert.equal(s.stored().pages[0].sections.length,before.pages[0].sections.length);assert.equal(s.stored().pages[0].sections[0].name,'Kontakt');s.click('[data-action="undo"]');assert.deepEqual(s.stored(),before);
 sectionOnly=false;s.click('[data-action="ai-page"]');await generate();s.set('[name="placement"]','replace-page');s.click('[data-ai-apply]');assert.equal(s.stored().pages.length,1);assert.equal(s.stored().pages[0].id,before.pages[0].id);assert.equal(s.stored().pages[0].slug,'index');assert.equal(s.stored().pages[0].sections[0].name,'Willkommen');s.click('[data-action="undo"]');assert.deepEqual(s.stored(),before);assert.deepEqual(s.errors,[]);
});

test('closing AI layout generation aborts pending work and late results never change the project',async t=>{
 const s=await studio(t),before=s.stored(),originalFetch=globalThis.fetch;let complete,signal;
 globalThis.fetch=async(url,options)=>{
  if(!String(url).startsWith('https://api.openai.com/'))return originalFetch(url,options);
  signal=options.signal;return new Promise(resolve=>{complete=()=>resolve({ok:true,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(layoutFixture())}]}]})});});
 };
 s.click('[data-tab="ai"]');s.click('[data-action="ai-page"]');s.set('[name="apiKey"]','sk-test-only-not-a-real-credential');s.set('[name="prompt"]','Seite');s.find('#ai-assistant').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));
 assert.equal(s.find('[data-ai-generate]').disabled,true);s.click('[data-action="close-modal"]');assert.equal(signal.aborted,true);complete();await new Promise(resolve=>setTimeout(resolve,25));assert.deepEqual(s.stored(),before);assert.equal(s.doc.querySelector('#ai-assistant'),null);assert.deepEqual(s.errors,[]);
});

test('maximum page width and surrounding background are editable and saved in Design',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');assert.equal(s.doc.querySelector('[data-field="settings.desktopViewport"]'),null);assert.equal(s.find('[data-page-width]').hidden,true);s.set('[data-field="settings.pageLayout"]','boxed');assert.equal(s.find('[data-page-width]').hidden,false);s.set('[data-field="settings.pageWidth"]',1920);s.set('[data-field="settings.surroundColor"]','#123456');assert.equal(s.stored().settings.pageWidth,1920);assert.equal(s.stored().settings.pageLayout,'boxed');const doc=await mountCanvas(s);assert.equal(doc.querySelector('#website-root').style.getPropertyValue('--site-width'),'1920px');assert.equal(s.find('.canvas-surface').style.width,'2020px');assert.equal(doc.querySelector('.site-surround').style.backgroundColor,'rgb(18, 52, 86)');
 s.click('[data-action="setup"]');s.goTo('background');assert.equal(s.doc.querySelector('[name="desktopViewport"]'),null);assert.equal(s.find('#wizard-form [data-page-width]').hidden,false);s.set('[name="pageLayout"]','fluid');assert.equal(s.find('#wizard-form [data-page-width]').hidden,true);s.set('[name="pageLayout"]','boxed');assert.equal(s.find('#wizard-form [data-page-width]').hidden,false);assert.equal(s.find('[name="pageWidth"]').value,'1920');s.finishSetup();assert.equal(s.stored().settings.pageWidth,1920);assert.deepEqual(s.errors,[]);
});

test('boxed previews fit the maximum page width and fluid previews preserve legacy dimensions',async t=>{
 const s=await studio(t,{prepare:p=>{p.settings.desktopViewport=2560;}}),scroller=s.find('.canvas-scroller'),wrap=s.find('#canvas-wrap'),surface=s.find('.canvas-surface');let available=1600;
 Object.defineProperty(scroller,'clientWidth',{get:()=>available,configurable:true});scroller.style.padding='30px';wrap.style.maxWidth='1240px';wrap.style.border='1px solid black';
 const doc=await mountCanvas(s);Object.defineProperty(doc.body,'scrollHeight',{value:900,configurable:true});s.window.dispatchEvent(new s.window.Event('resize'));
 assert.equal(surface.style.width,s.initial.settings.desktopViewport+'px');s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-field="settings.pageLayout"]','boxed');s.set('[data-field="settings.pageWidth"]',1600);
 assert.equal(surface.style.width,'1700px');assert.equal(s.stored().settings.desktopViewport,s.initial.settings.desktopViewport);assert.equal(doc.querySelector('#website-root').style.getPropertyValue('--site-width'),'1600px');
 assert.equal(s.doc.querySelector('[data-field="settings.desktopViewport"]'),null);assert.equal(surface.style.width,'1700px');assert.equal(parseFloat(wrap.style.width),1240);let scale=Number(surface.style.transform.match(/scale\(([^)]+)/)[1]);assert.ok(Math.abs(scale*1700-1238)<.001);assert.equal(s.find('#canvas-size').textContent,'1700 px \u00b7 Desktop');assert.equal(Number(doc.documentElement.style.getPropertyValue('--editor-ui-scale')),1/scale);
 available=620;s.window.dispatchEvent(new s.window.Event('resize'));assert.equal(parseFloat(wrap.style.width),560);scale=Number(surface.style.transform.match(/scale\(([^)]+)/)[1]);assert.ok(Math.abs(scale*1700-558)<.001);
 s.set('[data-field="settings.pageWidth"]',3200);assert.equal(surface.style.width,'3300px');assert.equal(parseFloat(wrap.style.width),560);
 s.click('[data-device="tablet"]');assert.equal(surface.style.width,'768px');assert.equal(parseFloat(wrap.style.width),560);s.click('[data-device="mobile"]');assert.equal(surface.style.width,'390px');assert.equal(parseFloat(wrap.style.width),392);s.click('[data-device="desktop"]');assert.equal(surface.style.width,'3300px');
 s.click('[data-action="preview"]');const frame=s.find('#preview-frame'),stage=s.find('.preview-stage');Object.defineProperty(stage,'clientWidth',{value:1000,configurable:true});Object.defineProperty(stage,'clientHeight',{value:600,configurable:true});s.window.dispatchEvent(new s.window.Event('resize'));assert.equal(frame.style.width,'3300px');assert.equal(frame.style.height,'1980px');assert.equal(frame.style.transform,'scale('+1000/3300+')');assert.ok(!(await s.previewHTML()).includes('container-editor-bar'));s.click('[data-action="close-modal"]');
 s.set('[data-field="settings.pageLayout"]','fluid');assert.equal(s.find('[data-page-width]').hidden,true);assert.equal(s.stored().settings.pageWidth,3200);assert.equal(surface.style.width,'2560px');assert.equal(doc.querySelector('#website-root').style.getPropertyValue('--site-width'),'none');s.click('[data-action="preview"]');assert.equal(s.find('#preview-frame').style.width,'2560px');assert.deepEqual(s.errors,[]);
});

test('news page editor saves an independent template and supports undo and new drafts',async t=>{
 const s=await studio(t);
 s.click('[data-tab="news"]');
 s.click('[data-action="news-new"]');
 s.set('#news-post-form [name="title"]','Erster Beitrag');
 s.set('#news-post-form [name="body"]','Unser Text');
 s.click('[data-news-design]');
 const original=s.stored().news.posts[0];
 assert.ok(original.sections[0].elements.some(e=>e.text==='Unser Text'));
 assert.equal(s.find('#page-select').value,'post:'+original.id);
 s.click('[data-action="add-element"][data-type="button"]');
 s.click('[data-action="news-save-template"]');
 const template=s.stored().news.template;
 assert.ok(template.sections[0].elements.some(e=>e.type==='button'));
 s.click('[data-action="add-section"]');
 assert.equal(s.stored().news.posts[0].sections.length,2);
 s.click('[data-action="undo"]');
 assert.equal(s.stored().news.posts[0].sections.length,1);
 assert.equal(s.find('#page-select').value,'post:'+original.id);
 s.click('[data-tab="news"]');
 s.click('[data-action="news-from-template"]');
 s.set('#news-post-form [name="title"]','Noch ein Beitrag');
 s.click('[data-news-design]');
 const next=s.stored().news.posts[1];
 assert.equal(next.status,'draft');
 assert.notEqual(next.sections[0].id,template.sections[0].id);
 assert.equal(next.sections[0].elements.find(e=>e.type==='heading').title,'Noch ein Beitrag');
 assert.deepEqual(s.stored().news.template,template);
 s.click('[data-action="news-edit"]');
 s.set('#news-post-form [name="status"]','published');
 s.click('[data-news-save]');
 assert.equal(s.stored().news.posts[1].status,'published');
 assert.deepEqual(s.stored().news.posts[1].sections,next.sections);
 assert.deepEqual(s.errors,[]);
});

test('news drafts publish through the builder and feed controls save with the project',async t=>{
 const s=await studio(t);s.click('[data-tab="news"]');s.click('[data-action="news-new"]');s.set('#news-post-form [name="title"]','Unser neuer Auftritt');s.set('#news-post-form [name="excerpt"]','Es gibt etwas Neues.');s.find('#news-post-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(s.stored().news.posts.length,1);assert.equal(s.stored().news.posts[0].status,'draft');const id=s.stored().news.posts[0].id;s.click('[data-tab="elements"]');s.click('[data-action="add-element"][data-type="news"]');let doc=await mountCanvas(s);assert.ok(!doc.querySelector('.news-card'));s.click('[data-action="news-manage"]');s.click('[data-action="news-edit"][data-id="'+id+'"]');s.set('#news-post-form [name="body"]','Das ist unser erster Beitrag.\n\nSchön, dass du da bist.');s.set('#news-post-form [name="category"]','Studio');s.set('#news-post-form [name="status"]','published');s.find('#news-post-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(s.stored().news.posts[0].status,'published');assert.equal(doc.querySelector('.news-card h3').textContent,'Unser neuer Auftritt');s.click('[data-inspector-tab="style"]');s.set('[data-field="element.newsLayout"]','list');s.set('[data-field="element.newsCardRadius"]',24);assert.ok(doc.querySelector('.news-list'));assert.equal(s.stored().pages[0].sections[0].elements.at(-1).newsCardRadius,24);assert.deepEqual(s.errors,[]);
});

test('news preview navigates generated pages and copied or deleted posts remain undoable',async t=>{
 const s=await studio(t,{prepare:p=>{p.news={title:'Neuigkeiten',posts:[{id:'post-a',title:'Hallo News',slug:'hallo-news',date:'2026-10-23',category:'Studio',author:'',excerpt:'Kurztext',body:'Unser Beitrag.',image:'',imageAlt:'',status:'published',pinned:false}]};}});s.click('[data-tab="news"]');s.click('[data-action="news-preview"][data-id="post-a"]');await new Promise(resolve=>setTimeout(resolve,20));assert.ok((await s.previewHTML()).includes('Unser Beitrag.'));s.click('[data-action="close-modal"]');s.click('[data-action="news-duplicate"][data-id="post-a"]');assert.equal(s.stored().news.posts.length,2);assert.equal(s.stored().news.posts[1].status,'draft');s.click('[data-action="news-delete"][data-id="post-a"]');s.click('#confirm-action');assert.equal(s.stored().news.posts.length,1);s.click('[data-action="undo"]');assert.equal(s.stored().news.posts.length,2);s.click('[data-action="news-index-preview"]');await new Promise(resolve=>setTimeout(resolve,20));assert.ok((await s.previewHTML()).includes('news-hallo-news.html'));assert.ok(!(await s.previewHTML()).includes('Hallo News Kopie'));assert.deepEqual(s.errors,[]);
});

test('news cannot publish an empty body and sidebar title and search remain usable',async t=>{
 const s=await studio(t);s.click('[data-tab="news"]');s.set('#news-title-form [name="newsTitle"]','Unsere Geschichten');s.find('#news-title-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(s.stored().news.title,'Unsere Geschichten');s.click('[data-action="news-new"]');s.set('#news-post-form [name="title"]','Ankündigung');s.set('#news-post-form [name="status"]','published');s.find('#news-post-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(s.stored().news.posts.length,0);assert.match(s.find('[data-news-editor-status]').textContent,/Inhalt/);s.set('#news-post-form [name="status"]','draft');s.find('#news-post-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));s.set('[data-news-search]','unauffindbar');assert.equal(s.find('[data-news-search-item]').hidden,true);s.set('[data-news-search]','Ankündigung');assert.equal(s.find('[data-news-search-item]').hidden,false);assert.deepEqual(s.errors,[]);
});

test('stack layout creates absolute layers and exposes z-index only inside that layout',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="stack-container"]');let owner=s.stored().pages[0].sections[0].elements.at(-1);assert.equal(owner.stackClip,true);s.click('[data-action="stack-add"][data-type="image"]');let image=s.stored().pages[0].sections[0].elements.at(-1);assert.equal(image.parentId,owner.id);assert.equal(image.stackZ,1);const doc=await mountCanvas(s);s.click('[data-inspector-tab="style"]');s.set('[data-field="element.stackZ"]',8);s.set('[data-field="element.stackWidth"]',60);assert.equal(doc.querySelector('[data-element="'+image.id+'"]').style.zIndex,'8');assert.equal(doc.querySelector('[data-element="'+image.id+'"]').style.width,'60%');s.click('[data-action="select-element"][data-id="'+owner.id+'"]');s.click('[data-inspector-tab="content"]');assert.ok(s.find('.stack-layer-list').textContent.includes('z-index 8'));s.click('[data-action="stack-add"][data-type="text"]');const text=s.stored().pages[0].sections[0].elements.at(-1);assert.equal(text.stackZ,9);s.click('[data-inspector-tab="style"]');s.set('[data-field="element.stackY"]',20);assert.equal(doc.querySelector('[data-element="'+text.id+'"]').style.top,'20%');s.click('[data-action="deselect"]');s.click('[data-action="add-element"][data-type="text"]');s.click('[data-inspector-tab="style"]');assert.equal(s.doc.querySelector('[data-field="element.stackZ"]'),null);assert.deepEqual(s.errors,[]);
});

test('multiple font uploads stay independently selectable in Design and wizard and portable JSON',async t=>{
 const s=await studio(t),downloads=captureDownloads(s,t),originalReader=globalThis.FileReader;
 globalThis.FileReader=class{async readAsDataURL(blob){this.result=`data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`;this.onload();}};
 const font=name=>Object.assign(new Blob(['wOF2font-bytes'],{type:'font/woff2'}),{name});
 const upload=async(selector,files)=>{const input=s.find(selector);assert.equal(input.multiple,true);Object.defineProperty(input,'files',{value:files,configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,40));};
 try{
  s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');await upload('[data-upload="font"]',[font('Brand Sans.woff2'),font('Brand Serif.woff2')]);
  const fonts=s.stored().settings.customFonts;assert.equal(fonts.length,2);assert.equal(fonts[0].name,'Brand Sans');const second=`custom-${fonts[1].id}`;
  s.click('[data-font-picker]:has([data-field="settings.headingFont"]) [data-font-toggle]');s.click(`[data-font-option="${second}"]`);assert.equal(s.stored().settings.headingFont,second);assert.equal(s.find('[data-font-picker]:has([data-field="settings.headingFont"]) [data-font-label]').textContent,'Brand Serif');
  s.click('[data-action="setup"]');s.goTo('fonts');await upload('[data-upload="wizard-font"]',[font('Brand Display.woff2')]);s.finishSetup();assert.equal(s.stored().settings.customFonts.length,3);assert.equal(s.stored().settings.headingFont,second);
  s.click('[data-action="save-project"]');await new Promise(resolve=>setTimeout(resolve,30));const saved=normalizeProject(JSON.parse(await downloads[0].text()));assert.equal(saved.settings.customFonts.length,3);assert.ok(saved.settings.customFonts.every(font=>font.data.startsWith('data:font/woff2;base64,')));assert.deepEqual(s.errors,[]);
 }finally{globalThis.FileReader=originalReader;}
});

test('global text case and page and button frame gradients work in Design and every wizard preview',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-field="settings.bodyTextCase"]','lowercase');s.set('[data-field="settings.buttonTextCase"]','uppercase');s.set('[data-field="settings.h2TextCase"]','small-caps');
 s.click('[data-field="settings.buttonFrameEnabled"]');s.set('[data-field="settings.buttonFramePaint"]','gradient');s.set('[data-field="settings.buttonFrameWidth"]',5);s.click('[data-gradient-editor="buttonFrame"] [data-gradient-add]');s.set('[data-gradient-editor="buttonFrame"] [data-color-value]','#123456');
 s.click('[data-field="settings.buttonHoverFrameEnabled"]');s.set('[data-field="settings.buttonHoverFramePaint"]','gradient');s.set('[data-field="settings.buttonHoverFrameGradientMode"]','radial');
 s.click('[data-field="settings.frameEnabled"]');s.set('[data-field="settings.framePaint"]','gradient');s.click('[data-gradient-editor="frame"] [data-gradient-add]');s.set('[data-gradient-editor="frame"] [data-color-value]','#abcdef');
 let saved=s.stored();assert.equal(saved.settings.buttonFrameGradientStops.length,3);assert.equal(saved.settings.frameGradientStops.length,3);assert.ok(saved.settings.frameGradientStops.some(stop=>stop.color==='#abcdef'));assert.ok(saved.settings.buttonFrameGradientStops.some(stop=>stop.color==='#123456'));
 s.click('[data-tab="elements"]');s.click('[data-action="add-element"][data-type="button"]');s.click('[data-inspector-tab="style"]');s.set('[data-field="element.textCase"]','capitalize');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).textCase,'capitalize');
 s.click('[data-action="setup"]');s.goTo('buttons');assert.ok(s.find('.theme-preview').getAttribute('style').includes('--button-hover-frame-gradient:radial-gradient'));s.set('[name="buttonHoverFramePaint"]','color');s.set('[name="buttonHoverFrameColor"]','#ff0000');assert.ok(s.find('.theme-preview').getAttribute('style').includes('--button-hover-frame-top:1px solid #ff0000'));
 s.finishSetup();saved=s.stored();assert.equal(saved.settings.buttonHoverFrameColor,'#ff0000');assert.deepEqual(normalizeProject(saved),saved);assert.deepEqual(s.errors,[]);
});

test('header Save and Save As reuse the chosen file and ordinary file selection loads editable projects',async t=>{
 const s=await studio(t),writes=[],picked=[],files=['Website A.json','Website B.json'].map(name=>({name,createWritable:async()=>({write:async content=>writes.push({name,project:JSON.parse(content)}),close:async()=>{}})}));
 s.window.showSaveFilePicker=async options=>{picked.push(options);return files.shift();};const wait=()=>new Promise(resolve=>setTimeout(resolve,35));
 assert.ok(s.find('#save-state').nextElementSibling.classList.contains('header-save-group'));s.click('.header-save-group [data-action="save-project"]');await wait();assert.equal(writes.length,1);assert.equal(picked[0].suggestedName,'meine-testfirma-website.json');
 s.click('[data-action="add-element"][data-type="text"]');s.click('.header-save-group [data-action="save-project"]');await wait();assert.equal(writes[1].name,'Website A.json');assert.equal(picked.length,1);
 s.find('.header-save-menu').open=true;s.click('.header-save-group [data-action="save-project-as"]');await wait();assert.equal(writes[2].name,'Website B.json');assert.equal(picked.length,2);assert.equal(s.find('.header-save-menu').open,false);
 const source=newProject();source.settings.brand='Geöffnetes Projekt';const importedWrites=[];s.window.showOpenFilePicker=()=>assert.fail('Loading uses the ordinary file input');const input=s.find('#project-import');let opened=0;input.click=()=>{opened++;};
 s.click('.header-save-group [data-action="import-project"]');assert.equal(opened,1);Object.defineProperty(input,'files',{configurable:true,value:[{name:'Imported.json',size:Buffer.byteLength(JSON.stringify(source)),text:async()=>JSON.stringify(source)}]});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await wait();assert.equal(s.stored().settings.brand,'Geöffnetes Projekt');
 files.push({name:'Imported.json',queryPermission:async()=>'granted',requestPermission:()=>assert.fail('Saving must not request permission'),createWritable:async()=>({write:async content=>importedWrites.push(JSON.parse(content)),close:async()=>{}})});s.click('.header-save-group [data-action="save-project"]');await wait();assert.equal(importedWrites.length,1);assert.equal(picked.length,3);
 s.click('.header-save-group [data-action="save-project"]');await wait();assert.equal(importedWrites.length,2);assert.equal(picked.length,3);
 s.click('[data-action="projects"]');await wait();assert.equal(s.doc.querySelectorAll('[data-project-id]').length,2);assert.deepEqual(s.errors,[]);
});

test('mobile layer position and clipping are independent and survive project normalization',async t=>{
 const s=await studio(t);s.click('[data-action="add-element"][data-type="stack-container"]');const ownerID=s.stored().pages[0].sections[0].elements.at(-1).id;s.click('[data-action="stack-add"][data-type="text"]');const childID=s.stored().pages[0].sections[0].elements.at(-1).id;s.click('[data-device="mobile"]');s.click('[data-inspector-tab="style"]');s.set('[data-field="element.stackX"]',15);s.set('[data-field="element.stackZ"]',12);let child=s.stored().pages[0].sections[0].elements.find(e=>e.id===childID);assert.equal(child.stackX,10,'new text layers start inset');assert.equal(child.responsive.mobile.stackX,15);assert.equal(child.responsive.mobile.stackZ,12);s.click('[data-action="select-element"][data-id="'+ownerID+'"]');s.click('[data-inspector-tab="content"]');s.find('[data-field="element.stackClip"]').click();const project=s.stored(),owner=project.pages[0].sections[0].elements.find(e=>e.id===ownerID);assert.equal(owner.stackClip,true);assert.equal(owner.responsive.mobile.stackClip,false);assert.deepEqual(normalizeProject(project),project);assert.deepEqual(s.errors,[]);
});

test('chrome dialogs stay open outside their bounds and close only through explicit controls',async t=>{
 const s=await studio(t);s.click('.rail [data-tab="settings"]');
 for(const kind of ['header','footer']){
  s.click(`[data-action="chrome-${kind}"]`);s.click('[data-chrome-action="target"][data-zone="center"]');
  const backdrop=s.find('.modal-backdrop'),editor=s.find('[data-chrome-editor]');
  editor.dispatchEvent(new s.window.MouseEvent('mouseleave',{relatedTarget:backdrop}));backdrop.dispatchEvent(new s.window.MouseEvent('mousemove',{bubbles:true}));
  assert.ok(s.doc.querySelector('.chrome-element-picker'));
  s.click('.chrome-element-grid [data-chrome-type="text"]');s.set('[data-chrome-field="block.text"]','Bleibt offen');
  s.find('[data-chrome-field="block.text"]').dispatchEvent(new s.window.MouseEvent('mousedown',{bubbles:true}));backdrop.dispatchEvent(new s.window.MouseEvent('mouseup',{bubbles:true}));backdrop.click();
  assert.equal(s.doc.querySelector('[data-chrome-editor]'),editor);assert.equal(s.find('[data-chrome-field="block.text"]').value,'Bleibt offen');
  s.click('[data-chrome-action="target"][data-zone="center"]');s.doc.body.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(s.doc.querySelector('.chrome-element-picker'),null);assert.ok(s.doc.querySelector('[data-chrome-editor]'));
  s.click('[data-chrome-action="done"]');assert.equal(s.doc.querySelector('[data-chrome-editor]'),null);
  s.click(`[data-action="chrome-${kind}"]`);s.click('.modal-close');assert.equal(s.doc.querySelector('[data-chrome-editor]'),null);
  s.click(`[data-action="chrome-${kind}"]`);s.doc.body.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(s.doc.querySelector('[data-chrome-editor]'),null);
 }
 assert.deepEqual(s.errors,[]);
});

test('chrome element picker creates editable social dropdowns and language flags with undo and persistence',async t=>{
 const s=await studio(t);s.click('.rail [data-tab="settings"]');s.click('[data-action="chrome-header"]');s.click('[data-chrome-action="target"][data-zone="center"]');
 for(const type of ['button','brand','text','icon','social','languages'])assert.ok(s.find(`.chrome-element-grid [data-chrome-type="${type}"]`));
 s.click('.chrome-element-grid [data-chrome-type="social"]');assert.equal(s.doc.querySelector('.chrome-element-picker'),null);s.click('[data-chrome-action="link-add"]');assert.equal(s.find('[data-chrome-link-index="0"]').open,true);
 s.set('[data-chrome-field="link.href"]','https://instagram.com/mein-studio');s.set('[data-chrome-field="link.text"]','Unser Instagram');s.set('[data-chrome-field="link.icon"]','auto');assert.equal(s.find('[data-chrome-link-index="0"]').open,true);
 s.set('[data-chrome-field="target.icon"]','mail');s.click('[data-chrome-action="link-add"]');s.set('[data-chrome-link-index="1"] [data-chrome-field="link.href"]','mailto:team@example.org');s.click('[data-chrome-action="link-up"][data-index="1"]');
 const links=()=>s.stored().settings.headerBuilder.rows[0].zones.center[0].links;assert.equal(links()[0].icon,'mail');assert.equal(links()[1].text,'Unser Instagram');s.click('[data-chrome-action="link-remove"][data-index="0"]');assert.equal(links().length,1);s.click('[data-chrome-action="undo"]');assert.equal(links().length,2);
 s.click('[data-chrome-action="target"][data-zone="right"]');s.click('.chrome-element-grid [data-chrome-type="languages"]');s.set('[data-chrome-field="target.icon"]','flag:gb');s.click('[data-chrome-action="link-add"]');s.set('[data-chrome-field="link.href"]','en/index.html');
 let config=s.stored().settings.headerBuilder;assert.equal(config.rows[0].zones.right.at(-1).links[0].icon,'flag:gb');assert.equal(config.rows[0].zones.right.at(-1).links[0].href,'en/index.html');
 s.click('[data-chrome-action="done"]');s.click('[data-action="chrome-header"]');config=s.stored().settings.headerBuilder;assert.equal(config.rows[0].zones.center[0].links.length,2);s.click('[data-chrome-action="done"]');const canvas=await mountCanvas(s);canvas.querySelector(`[data-chrome-item="${config.rows[0].zones.center[0].id}"] a`).click();assert.ok(s.find('[data-chrome-field="link.href"]'));assert.equal(s.find('[data-chrome-field="link.href"]').value,'mailto:team@example.org');assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('header menu design offers design fonts plus the full font search and can go back to inherited',async t=>{
 const s=await studio(t);s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-field="settings.headingFont"]','editorial');s.click('.rail [data-tab="settings"]');s.click('[data-action="chrome-header"]');
 const menu=()=>Object.values(s.stored().settings.headerBuilder.rows[0].zones).flat().find(block=>block.type==='menu');s.click(`[data-chrome-action="select"][data-chrome-id="${[...s.doc.querySelectorAll('[data-chrome-action="select"]')].find(chip=>chip.textContent.startsWith('Menü')).dataset.chromeId}"]`);s.click('[data-chrome-action="panel"][data-panel="design"]');
 const font='[data-chrome-field="style.fontFamily"]';assert.deepEqual([...s.find(font).options].slice(0,3).map(option=>option.textContent),['Übernehmen','Systemschrift · Fließtext','Georgia · H1']);assert.ok(s.find(font).options.length>1000);assert.equal(s.find('[data-chrome-editor] [data-font-label]').textContent,'Übernehmen');
 s.set(font,'h1');assert.equal(menu().style.fontFamily,'h1');
 s.click('[data-chrome-editor] [data-font-toggle]');const search=s.find('[data-chrome-editor] [data-font-search]');search.value='lobster two';search.dispatchEvent(new s.window.Event('input',{bubbles:true}));s.click('[data-chrome-editor] [data-font-option="google-lobstertwo"]');
 assert.equal(menu().style.fontFamily,'google-lobstertwo');assert.equal(s.find('[data-chrome-editor] [data-font-label]').textContent,'Lobster Two');
 s.click('[data-chrome-action="device"][data-value="mobile"]');assert.equal(s.find(font).value,'google-lobstertwo');s.set(font,'mono');assert.equal(menu().responsive.mobile.fontFamily,'mono');s.click('[data-chrome-action="device"][data-value="desktop"]');s.set(font,'');assert.equal(menu().style.fontFamily,undefined);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('chrome element design separates desktop and mobile styling and restores inherited values',async t=>{
 const s=await studio(t);s.click('.rail [data-tab="settings"]');s.click('[data-action="chrome-footer"]');s.click('[data-chrome-action="add"][data-chrome-type="button"]');s.click('[data-chrome-action="panel"][data-panel="design"]');
 assert.equal(s.find('#chrome-panel-design').hidden,false);assert.equal(s.find('#chrome-panel-content').hidden,true);s.set('[data-chrome-field="style.color"]','#123456');s.set('[data-chrome-field="style.fontSize"]',24);s.set('[data-chrome-field="style.fontWeight"]','700');s.set('[data-chrome-field="style.radius"]',16);
 const block=()=>s.stored().settings.footerBuilder.rows[0].zones.left.at(-1);s.click('[data-chrome-action="device"][data-value="mobile"]');assert.equal(s.find('[data-chrome-field="style.fontSize"]').value,'24');s.set('[data-chrome-field="style.fontSize"]',18);s.set('[data-chrome-field="style.color"]','#abcdef');assert.equal(block().style.fontSize,24);assert.equal(block().responsive.mobile.fontSize,18);
 s.click('[data-chrome-action="reset-block-style"]');assert.equal(block().responsive.mobile,undefined);assert.equal(s.find('[data-chrome-field="style.fontSize"]').value,'24');s.click('[data-chrome-action="undo"]');assert.equal(block().responsive.mobile.fontSize,18);s.click('[data-chrome-action="device"][data-value="desktop"]');s.set('[data-chrome-field="style.fontSize"]','');assert.equal(block().style.fontSize,undefined);assert.equal(block().style.fontWeight,700);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('header builder places and moves blocks, keeps changes in history and preserves page content',async t=>{
 const s=await studio(t),before=s.stored();s.click('.rail [data-tab="settings"]');s.click('[data-action="chrome-header"]');
 assert.equal(s.stored().settings.headerBuilder,null);assert.equal(s.doc.querySelectorAll('.chrome-board-zone').length,3);
 s.click('[data-chrome-action="target"][data-row="main"][data-zone="left"]');s.click('[data-chrome-action="add"][data-chrome-type="text"]');
 s.set('[data-chrome-field="block.text"]','Ruf uns an');s.set('[data-chrome-field="block.href"]','tel:+493012345');let config=s.stored().settings.headerBuilder;const id=config.rows[0].zones.left.at(-1).id;
 assert.equal(config.rows[0].visible.desktop,true);assert.equal(config.rows[0].zones.left.at(-1).text,'Ruf uns an');assert.equal(config.rows[0].zones.left.at(-1).href,'tel:+493012345');
 s.set('[data-chrome-field="position.zone"]','center');config=s.stored().settings.headerBuilder;assert.equal(config.rows[0].zones.center[0].id,id);assert.equal(config.rows[0].zones.left.length,1);
 const transfer={setData(){},effectAllowed:'',dropEffect:''},event=type=>{const ev=new s.window.Event(type,{bubbles:true,cancelable:true});Object.defineProperty(ev,'dataTransfer',{value:transfer});return ev;};
 s.find('[data-chrome-id="header-brand"]').dispatchEvent(event('dragstart'));s.find('[data-chrome-drop-row="main"][data-chrome-drop-zone="center"]').dispatchEvent(event('drop'));
 assert.equal(s.stored().settings.headerBuilder.rows[0].zones.center.at(-1).id,'header-brand');s.click('[data-chrome-action="undo"]');assert.equal(s.stored().settings.headerBuilder.rows[0].zones.left[0].id,'header-brand');s.click('[data-chrome-action="redo"]');assert.equal(s.stored().settings.headerBuilder.rows[0].zones.center.at(-1).id,'header-brand');
 s.click('[data-chrome-action="done"]');assert.equal(s.doc.querySelector('[data-chrome-editor]'),null);assert.deepEqual(s.stored().pages,before.pages);s.click('[data-action="chrome-header"]');assert.ok(s.find('[data-chrome-id="'+id+'"]'));assert.deepEqual(s.errors,[]);
});

test('header and footer builder device styles, visibility and footer text remain independent and portable',async t=>{
 const s=await studio(t);s.click('.rail [data-tab="settings"]');s.click('[data-action="chrome-header"]');s.click('[data-chrome-action="row"][data-row="main"]');s.set('[data-chrome-field="row.background"]','#aabbcc');
 s.click('[data-chrome-action="device"][data-value="mobile"]');s.set('[data-chrome-field="row.background"]','#112233');s.set('[data-chrome-field="row.layout"]','stack');
 s.click('[data-chrome-action="select"][data-chrome-id="header-brand"]');s.click('[data-chrome-field="block.visible"]');let header=s.stored().settings.headerBuilder;
 assert.equal(header.rows[0].background,'#aabbcc');assert.equal(header.rows[0].responsive.mobile.background,'#112233');assert.equal(header.rows[0].responsive.mobile.layout,'stack');assert.equal(header.rows[0].zones.left[0].visible.mobile,false);assert.equal(header.rows[0].zones.left[0].visible.desktop,true);
 s.click('[data-chrome-action="done"]');s.click('[data-action="chrome-footer"]');s.click('[data-chrome-action="select"][data-chrome-id="footer-copyright"]');s.set('[data-chrome-field="block.text"]','© {year} {brand} · Alle Rechte vorbehalten');
 s.click('[data-chrome-action="target"][data-row="main"][data-zone="right"]');s.click('[data-chrome-action="add"][data-chrome-type="button"]');s.set('[data-chrome-field="block.text"]','Impressum');s.set('[data-chrome-field="block.href"]','impressum.html');s.click('[data-chrome-action="done"]');
 assert.deepEqual(s.stored().settings.headerBuilder,header);const files=websiteFiles(s.stored(),siteCSS,'');assert.match(files['index.html'],/Alle Rechte vorbehalten/);assert.match(files['index.html'],/impressum.html/);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('single header and footer areas stack their elements and expose an undoable remove cross on every block',async t=>{
 const s=await studio(t);s.click('.rail [data-tab="settings"]');s.click('[data-action="chrome-header"]');
 assert.equal(s.doc.querySelectorAll('[data-chrome-board-row]').length,1);assert.equal(s.doc.querySelector('[data-chrome-field="position.row"]'),null);assert.ok(!s.find('[data-chrome-board]').textContent.match(/Obere|Untere|Hauptzeile/));
 s.click('[data-chrome-action="select"][data-chrome-id="header-brand"]');s.set('[data-chrome-field="row.leftFlow"]','column');s.click('[data-chrome-action="add"][data-chrome-type="text"]');s.set('[data-chrome-field="block.text"]','Unter dem Logo');
 assert.equal(s.stored().settings.headerBuilder.rows.length,1);assert.equal(s.stored().settings.headerBuilder.rows[0].leftFlow,'column');assert.equal(s.doc.querySelectorAll('.chrome-chip-remove').length,3);
 s.click('.chrome-chip-remove[data-chrome-id="header-brand"]');assert.equal(s.doc.querySelector('[data-chrome-id="header-brand"]'),null);assert.equal(s.stored().settings.headerBuilder.rows[0].zones.left[0].text,'Unter dem Logo');
 s.click('[data-chrome-action="undo"]');assert.ok(s.find('.chrome-chip-remove[data-chrome-id="header-brand"]'));s.click('.chrome-chip-remove[data-chrome-id="header-menu"]');assert.equal(s.stored().settings.headerBuilder.rows[0].zones.right.length,0);s.click('[data-chrome-action="undo"]');assert.ok(s.find('.chrome-chip-remove[data-chrome-id="header-menu"]'));
 s.click('[data-chrome-action="done"]');s.click('[data-action="chrome-footer"]');s.click('[data-chrome-action="select"][data-chrome-id="footer-copyright"]');s.set('[data-chrome-field="block.text"]','Mein Copyright');
 s.click('.chrome-chip-remove[data-chrome-id="footer-copyright"]');assert.equal(s.stored().settings.footerBuilder.rows[0].zones.right.length,0);s.click('[data-chrome-action="undo"]');assert.equal(s.stored().settings.footerBuilder.rows[0].zones.right[0].text,'Mein Copyright');
 const header=s.stored().settings.headerBuilder;assert.equal(header.rows[0].zones.left.length,2);assert.equal(header.rows[0].zones.right.length,1);assert.deepEqual(s.errors,[]);
});

test('customizer opens fresh projects on an empty canvas with the requested hierarchy and adjacent project actions',async t=>{
 const s=await studio(t,{fresh:true});s.click('[data-action="startup-skip"]');
 assert.equal(s.doc.querySelector('#wizard-form'),null);
 assert.equal(s.stored().pages[0].sections[0].elements.length,0);
 assert.equal(s.stored().wizardDraft,undefined);
 assert.deepEqual([...s.doc.querySelectorAll('.rail [data-tab]')].map(b=>b.getAttribute('aria-label')),['Seiteneinstellungen','Designeinstellungen','Layout','Ebenen','Vorlagen','Mit KI erstellen']);
 assert.equal(s.find('.header-save-group [data-action="save-project"]').textContent,'Projekt speichern');
 assert.equal(s.find('.header-save-group [data-action="projects"]').textContent,'Projekt laden');
 const canvas=new JSDOM(s.find('#canvas').srcdoc).window.document;
 assert.equal(canvas.querySelector('.site-header,.site-footer,.raster-element'),null);
 s.click('[data-tab="settings"]');s.click('#left-panel [data-tab="pages"]');
 assert.equal(s.find('.rail [data-tab="settings"]').getAttribute('aria-current'),'page');
 s.click('.settings-back');s.click('#left-panel [data-tab="navigation"]');
 assert.equal(s.find('.rail [data-tab="settings"]').classList.contains('active'),true);
 assert.ok(s.find('.settings-back'));assert.deepEqual(s.errors,[]);
});

test('customizer direct stage changes keep previews and drafts and accept design without replacing existing content',async t=>{
 const s=await studio(t),before=s.stored();
 s.click('.rail [data-tab="design"]');s.click('[data-action="setup-stage"][data-stage="fonts"]');
 assert.equal(s.find('#wizard-form').dataset.wizardStage,'fonts');
 assert.equal(s.find('.wizard-navigation [data-stage="fonts"]').getAttribute('aria-current'),'step');
 s.set('[name="fontSize"]',21);
 assert.equal(s.find('.wizard-design-art [data-preview-type="body"] p').style.fontSize,'21px');
 s.click('.wizard-navigation [data-stage="identity"]');s.set('[name="brand"]','Neue Marke');
 s.click('.wizard-navigation [data-stage="colors"]');s.set('[name="primary"]','#123456');
 s.click('.wizard-navigation [data-stage="fonts"]');assert.equal(s.find('[name="fontSize"]').value,'21');
 assert.equal(s.stored().settings.fontSize,before.settings.fontSize);assert.equal(s.stored().settings.brand,before.settings.brand);
 s.click('[data-action="close-modal"]');
 assert.equal(s.doc.querySelector('#wizard-form'),null);assert.equal(s.stored().settings.fontSize,21,'closing keeps the entries');
 assert.equal(s.stored().settings.brand,'Neue Marke');assert.equal(s.stored().settings.primary,'#123456');
 assert.deepEqual(s.stored().pages,before.pages);assert.equal(s.stored().wizardDraft,undefined);
 s.click('[data-action="undo"]');assert.equal(s.stored().settings.fontSize,before.settings.fontSize);assert.deepEqual(s.stored().pages,before.pages);
 s.click('[data-action="redo"]');assert.equal(s.stored().settings.fontSize,21);assert.deepEqual(s.errors,[]);
});

test('customizer keeps paused legacy setup drafts out of the startup flow and never replaces saved pages',async t=>{
 const s=await studio(t,{prepare:p=>{p.wizardDraft={step:wizardStepIndex('colors'),settings:{...p.settings,brand:'Pausierter Entwurf',primary:'#123456'},initial:true,template:'business'};}});
 assert.equal(s.doc.querySelector('#wizard-form'),null);assert.deepEqual(s.stored().pages,s.initial.pages);
 s.click('.rail [data-tab="settings"]');s.click('[data-action="setup-stage"][data-stage="identity"]');
 assert.equal(s.find('[name="brand"]').value,'Pausierter Entwurf');
 s.click('.wizard-navigation [data-stage="colors"]');assert.equal(s.find('[name="primary"]').value,'#123456');
 s.click('[data-action="wizard-apply"]');assert.equal(s.stored().settings.brand,'Pausierter Entwurf');
 assert.deepEqual(s.stored().pages,s.initial.pages);assert.equal(s.stored().wizardDraft,undefined);assert.deepEqual(s.errors,[]);
});

test('customizer header and footer switches render and export independently and stay undoable',async t=>{
 const s=await studio(t,{fresh:true});s.click('[data-action="startup-skip"]');s.click('.rail [data-tab="settings"]');
 s.click('[data-field="settings.siteHeaderEnabled"]');
 let canvas=new JSDOM(s.find('#canvas').srcdoc).window.document;
 assert.ok(canvas.querySelector('[data-navigation]'));assert.equal(canvas.querySelector('.site-footer'),null);
 s.click('[data-field="settings.siteFooterEnabled"]');canvas=new JSDOM(s.find('#canvas').srcdoc).window.document;
 assert.ok(canvas.querySelector('.site-footer'));const files=websiteFiles(s.stored(),siteCSS,'');assert.match(files['index.html'],/class="site-footer/);
 s.click('[data-action="undo"]');assert.equal(s.stored().settings.siteFooterEnabled,false);assert.equal(s.stored().settings.siteHeaderEnabled,true);
 s.click('[data-action="undo"]');assert.equal(s.stored().settings.siteHeaderEnabled,false);assert.deepEqual(s.errors,[]);
});

test('customizer project loading can create a blank project and return to an existing project with its paused draft',async t=>{
 const s=await studio(t),before=s.stored(),wait=()=>new Promise(resolve=>setTimeout(resolve,35));
 s.click('[data-action="setup"]');s.set('[name="brand"]','Entwurf behalten');s.click('.wizard-project-actions [data-action="projects"]');await wait();
 assert.ok(s.find('.project-library'));assert.equal(s.doc.querySelector('#wizard-form'),null);
 const first=s.find('[data-project-id][aria-current]').dataset.projectId;
 s.click('[data-action="project-new"]');await wait();assert.ok(s.find('[data-startup-form]'));s.click('[data-action="startup-skip"]');
 assert.equal(s.doc.querySelector('#wizard-form'),null);assert.equal(s.stored().pages[0].sections[0].elements.length,0);assert.equal(s.stored().wizardDraft,undefined);
 s.click('.header-save-group [data-action="projects"]');await wait();s.click('[data-project-id="'+first+'"]');await wait();
 assert.equal(s.doc.querySelector('#wizard-form'),null);assert.deepEqual(s.stored().pages,before.pages);assert.equal(s.stored().settings.brand,before.settings.brand);
 s.click('[data-action="setup"]');assert.equal(s.find('[name="brand"]').value,'Entwurf behalten');assert.deepEqual(s.errors,[]);
});

test('customizer closed with X keeps its colors and later direct settings edits survive a second set-up',async t=>{
 const s=await studio(t,{fresh:true});s.click('[data-action="startup-skip"]');s.click('.rail [data-tab="design"]');s.click('[data-action="setup-stage"][data-stage="colors"]');
 s.set('[name="primary"]','#123456');s.click('.modal-close');assert.equal(s.stored().settings.primary,'#123456');assert.equal(s.stored().wizardDraft,undefined);
 s.click('.rail [data-tab="settings"]');s.click('[data-field="settings.siteHeaderEnabled"]');
 s.click('.rail [data-tab="design"]');s.click('[data-action="design-tools"]');s.set('[data-field="settings.fontSize"]',19);
 s.click('.settings-back');s.click('[data-action="design-cookies"]');assert.equal(s.find('[data-theme-group="cookies"]').open,true);
 s.click('.settings-back');s.click('[data-action="setup-stage"][data-stage="colors"]');
 assert.equal(s.find('[name="primary"]').value,'#123456');s.click('[data-action="wizard-apply"]');
 assert.equal(s.stored().settings.primary,'#123456');assert.equal(s.stored().settings.siteHeaderEnabled,true);assert.equal(s.stored().settings.fontSize,19);
 assert.deepEqual(s.errors,[]);
});

test('setup keeps pages, news and navigation in the editor sidebar while retaining its settings draft',async t=>{
 const s=await studio(t,{fresh:true});s.set('[name="brand"]','Meine Website');s.submit();
 assert.deepEqual([...s.find('.wizard-navigation').querySelectorAll('[data-stage]')].map(button=>button.dataset.stage),['identity','seo','colors','fonts','buttons','background','images']);
 assert.equal(s.doc.querySelector('.wizard-navigation [data-panel],#wizard-management'),null);
 s.set('[name="primary"]','#123456');s.click('.modal-close');
 s.click('.rail [data-tab="settings"]');
 for(const [panel,control] of [['pages','.page-list'],['news','#news-title-form'],['navigation','[data-nav-panel="header"]']]){
  s.click('#left-panel [data-tab="'+panel+'"]');assert.ok(s.find('#left-panel '+control));assert.equal(s.doc.querySelector('.wizard-modal'),null);s.click('.settings-back');
 }
 s.click('[data-action="setup-stage"][data-stage="identity"]');assert.equal(s.find('[name="brand"]').value,'Meine Website');
 s.click('.wizard-navigation [data-stage="colors"]');assert.equal(s.find('[name="primary"]').value,'#123456');s.finishSetup();
 assert.equal(s.stored().settings.brand,'Meine Website');assert.equal(s.stored().settings.primary,'#123456');assert.deepEqual(s.errors,[]);
});

test('SEO suggests uploaded asset URLs from the public address while retaining manual overrides and portable exports',async t=>{
 const logo='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10H0z"/></svg>'),icon='data:image/png;base64,aGVsbG8=';
 const s=await studio(t,{prepare:p=>Object.assign(p.settings,{logo,favicon:icon,siteUrl:'https://example.org/studio/index.html?old=1#top'})});
 s.click('[data-action="setup"]');s.click('.wizard-navigation [data-stage="seo"]');
 assert.equal(s.find('[name="logoUrl"]').value,'https://example.org/studio/assets/logo.svg');
 assert.equal(s.find('[name="faviconUrl"]').value,'https://example.org/studio/assets/site-icon.png');
 s.set('[name="siteUrl"]','https://neu.example.org/kunst');
 assert.equal(s.find('[name="logoUrl"]').value,'https://neu.example.org/kunst/assets/logo.svg');
 assert.equal(s.find('[name="faviconUrl"]').value,'https://neu.example.org/kunst/assets/site-icon.png');
 s.set('[name="logoUrl"]','https://cdn.example.org/eigenes-logo.svg');s.set('[name="siteUrl"]','https://final.example.org/');
 assert.equal(s.find('[name="logoUrl"]').value,'https://cdn.example.org/eigenes-logo.svg');
 assert.equal(s.find('[name="faviconUrl"]').value,'https://final.example.org/assets/site-icon.png');
 s.finishSetup();s.click('[data-action="setup"]');s.click('.wizard-navigation [data-stage="seo"]');
 assert.equal(s.find('[name="logoUrl"]').value,'https://cdn.example.org/eigenes-logo.svg');
 assert.equal(s.find('[name="faviconUrl"]').value,'https://final.example.org/assets/site-icon.png');
 s.set('[name="logoUrl"]','');assert.equal(s.find('[name="logoUrl"]').value,'https://final.example.org/assets/logo.svg');s.finishSetup();
 const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(files['assets/logo.svg']);assert.ok(files['assets/site-icon.png']);
 assert.ok(files['index.html'].includes('href="assets/site-icon.png"'));assert.ok(files['index.html'].includes('https://final.example.org/assets/logo.svg'));
 assert.deepEqual(s.errors,[]);
});

test('SEO leaves asset URL suggestions empty without uploaded assets or a valid public address',async t=>{
 const s=await studio(t);s.click('[data-action="setup"]');s.click('.wizard-navigation [data-stage="seo"]');s.set('[name="siteUrl"]','https://example.org/');
 assert.equal(s.find('[name="logoUrl"]').value,'');assert.equal(s.find('[name="faviconUrl"]').value,'');
 s.set('[name="logoUrl"]','https://cdn.example.org/logo.png');s.set('[name="siteUrl"]','');assert.equal(s.find('[name="logoUrl"]').value,'https://cdn.example.org/logo.png');
 assert.equal(s.find('[name="faviconUrl"]').value,'');assert.deepEqual(s.errors,[]);
});

test('review project files report bad JSON, preserve the current project and allow another import',async t=>{
 const s=await studio(t),fileInput=s.find('#project-import');
 const load=async text=>{
  Object.defineProperty(fileInput,'files',{configurable:true,value:[{name:'project.json',size:Buffer.byteLength(text),text:async()=>text}]});
  fileInput.dispatchEvent(new s.window.Event('change',{bubbles:true}));
  assert.match(s.find('.project-progress').textContent,/Projekt wird geöffnet/);
  fileInput.dispatchEvent(new s.window.Event('change',{bubbles:true}));
  assert.equal(s.doc.querySelectorAll('.project-progress').length,1);
  for(let i=0;i<10;i++)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(s.doc.querySelector('.project-progress'),null);
 };
 s.click('[data-tab="elements"]');s.click('[data-type="heading"]');
 const before=s.stored();
 for(const [text,reason] of [['{}',/webdoodle-Projektdatei/],['{"version":',/beschädigt/],['{"version":1,"pages":[{}]}',/beschädigt/]]){
  await load(text);assert.match(s.find('.import-error [role="alert"]').textContent,reason);
  assert.ok(s.find('.import-error [data-action="import-project"]'));assert.ok(s.find('.import-error [data-action="local-backups"]'));
  assert.deepEqual(s.stored(),before);
 }
 const next=newProject('blank');next.settings.brand='Neues Atelier';await load(JSON.stringify(next));
 assert.equal(s.doc.querySelector('.import-error'),null);assert.equal(s.stored().settings.brand,'Neues Atelier');assert.deepEqual(s.errors,[]);
});

test('review search synonyms and the empty result action restore the palette',async t=>{
 const s=await studio(t);s.click('[data-tab="elements"]');
 for(const [word,type] of [['Foto','image'],['Schaltfläche','button'],['Popup','modal'],['Absatz','text'],...Array.from({length:6},(_,i)=>['H'+(i+1),'heading'])]){
  s.set('#element-search',word);assert.ok(s.find('.palette-item[data-type="'+type+'"]'));
 }
 s.set('#element-search','gibtesnicht');assert.doesNotMatch(s.find('#left-panel').textContent,/Anklicken oder ins Raster ziehen/);
 s.click('[data-action="clear-search"]');assert.equal(s.find('#element-search').value,'');
 assert.equal(s.doc.activeElement,s.find('#element-search'));assert.ok(s.find('[data-type="image"]'));assert.deepEqual(s.errors,[]);
});

test('review new page offers the hidden header and respects opting out of the menu',async t=>{
 const s=await studio(t,{fresh:true});s.click('[data-action="startup-skip"]');
 for(const menu of [false,true]){
  s.click('[data-tab="templates"]');s.click('[data-template="blank"]');
  s.set('#page-form [name=name]',menu?'Kurse':'Danke');
  assert.match(s.find('.page-menu-note').textContent,/ausgeblendet/);
  s.click(menu?'[name=showHeader]':'[name=inNavigation]');
  s.find('#page-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));
  const project=s.stored();assert.equal(project.settings.siteHeaderEnabled,menu);
  const html=websiteFiles(project,siteCSS,'')['index.html'];
  assert.doesNotMatch(html,/href="danke.html"/);if(menu)assert.match(html,/href="kurse.html"/);
 }
 assert.deepEqual(s.errors,[]);
});

test('review SEO distinguishes suggestions, automatic titles, hidden pages and homepage overrides',async t=>{
 const s=await studio(t,{prepare:p=>{
  p.pages[0].seo={title:'Eigener Starttitel'};p.settings.siteUrl='https://atelier.example/';
  p.pages.push({id:'kurse',slug:'kurse',name:'Kurse',sections:[makeSection('Text',{elements:[makeElement('text',{text:'Unsere Angebote'})]})]});
 }});
 s.click('[data-tab=settings]');s.click('[data-action="setup-stage"][data-stage="seo"]');
 assert.equal(s.find('#search-preview strong').textContent,'Eigener Starttitel');
 s.set('[name=title]','Standardtitel');assert.equal(s.find('#search-preview strong').textContent,'Eigener Starttitel');s.finishSetup();
 s.click('[data-tab=pages]');s.click('[data-action="edit-page"][data-id="kurse"]');
 s.click('[data-seo-suggest]');s.click('[data-use-seo=description]');s.click('[data-apply-seo]');
 assert.equal(s.find('[name="seo.title"]').value,'');s.set('#page-edit-form [name=name]','Workshops');
 assert.equal(s.find('[data-seo-preview-title]').textContent,'Workshops · Meine Testfirma');
 s.click('[data-seo-suggest]');s.click('[data-use-seo=title]');s.click('[data-apply-seo]');
 s.set('#page-edit-form [name=name]','Kreativkurse');assert.equal(s.find('[data-seo-preview-title]').textContent,'Workshops · Meine Testfirma');
 s.click('[data-seo-default=title]');assert.equal(s.find('[data-seo-preview-title]').textContent,'Kreativkurse · Meine Testfirma');
 s.click('[name="seo.visible"]');assert.equal(s.find('[data-seo-hidden]').hidden,false);
 s.find('#page-edit-form').dispatchEvent(new s.window.Event('submit',{bubbles:true,cancelable:true}));
 const files=websiteFiles(s.stored(),siteCSS,'');assert.match(files['index.html'],/<title>Eigener Starttitel<\/title>/);
 assert.match(files['kurse.html'],/noindex, follow/);assert.doesNotMatch(files['sitemap.xml'],/kurse.html/);
 s.click('[data-action=export]');assert.match(s.find('.seo-visibility').textContent,/1 Seite/);assert.deepEqual(s.errors,[]);
});

test('review resetting font size also clears the unit and preserves alignment, colors and tablet sizes',async t=>{
 const heading=makeElement('heading',{fontSize:44,fontSizeUnit:'px',color:'#7764df',responsive:{tablet:{fontSize:30},mobile:{fontSize:1.5,fontSizeUnit:'rem',align:'center'}}});
 const s=await studio(t,{prepare:p=>{p.pages[0].sections=[makeSection('Text',{elements:[heading]})];}});
 s.click('[data-device=mobile]');s.click('[data-tab=layers]');s.click('[data-action=select-element][data-id="'+heading.id+'"]');s.click('[data-inspector-tab=style]');
 assert.match(s.find('.inspector-quick').textContent,/Fest · #7764df/i);
 s.click('[data-responsive-reset="element.fontSize"]');
 const saved=()=>s.stored().pages[0].sections[0].elements[0];
 assert.deepEqual(saved().responsive.mobile,{align:'center'});assert.equal(saved().responsive.tablet.fontSize,30);
 assert.match(s.find('.quick-value').textContent,/44 px · Von Desktop/);
 s.click('[data-action=reset-responsive]');assert.equal(saved().responsive.mobile,undefined);assert.equal(saved().responsive.tablet.fontSize,30);
 assert.deepEqual(s.errors,[]);
});

test('keyboard uploads keep native file activation and the wizard heading labels each step',async t=>{
 const s=await studio(t,{fresh:true});
 const heading=()=>s.doc.getElementById(s.find('#modal-root [role="dialog"]').getAttribute('aria-labelledby'));
 const enter=input=>input.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
 assert.equal(heading(),s.find('#wizard-form h2'));
 assert.equal(enter(s.find('#wizard-form [name="brand"]')),false);
 for(const key of ['logo','favicon']){
  const file=s.find('[data-upload="wizard-'+key+'"]');
  assert.equal(file.hidden,false);assert.equal(file.tabIndex,0);
  assert.equal(file.getAttribute('aria-label'),file.closest('label').querySelector('strong').textContent);
  file.focus();assert.equal(enter(file),true);
  file.dispatchEvent(new s.window.Event('cancel',{bubbles:true}));assert.equal(s.doc.activeElement,file);
 }
 s.set('[name="brand"]','Atelier Abendrot');s.submit();
 assert.equal(heading(),s.find('#wizard-form h2'));assert.match(heading().textContent,/Farbe bekennen/);
 assert.deepEqual(s.errors,[]);
});

test('keyboard dialogs keep the export opener across delivery and return to rebuilt sidebar actions',async t=>{
 const s=await studio(t,{prepare:p=>{p.settings.formRecipient='';}});
 const open=selector=>{const el=s.find(selector);el.focus();el.click();};
 const checkHeading=()=>assert.equal(s.doc.getElementById(s.find('#modal-root [role="dialog"]').getAttribute('aria-labelledby')),s.find('#modal-root h2'));
 const escape=()=>s.doc.activeElement.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 const trigger='[data-action="export"]',settings='[data-action="setup-stage"][data-stage="identity"]';
 open(trigger);checkHeading();open('[data-action="form-delivery-skip"]');checkHeading();
 s.find('[data-action="download-zip"]').focus();escape();assert.equal(s.doc.activeElement,s.find(trigger));
 open(trigger);open('.modal-close');assert.equal(s.doc.activeElement,s.find(trigger));
 s.click('.rail [data-tab="settings"]');open(settings);checkHeading();
 s.find('#wizard-form [name="brand"]').focus();escape();await Promise.resolve();
 assert.equal(s.doc.activeElement,s.find(settings));assert.deepEqual(s.errors,[]);
});

test('short startup continues through setup while retaining identity and applying settings at the end',async t=>{
 const s=await studio(t,{fresh:true}),form=s.find('[data-startup-form]');
 assert.ok(s.find('.startup-modal'));assert.equal(form.querySelector('[name="brand"]').value,'');assert.equal(form.querySelector('[name="brand"]').placeholder,'Mein Fotostudio');
 assert.deepEqual([...form.querySelectorAll('input:not([type=file])')].map(input=>input.name),['brand']);
 assert.equal(form.querySelectorAll('input[type=file]').length,2);
 assert.ok(form.textContent.includes('Gib deiner Website einen Namen. Logo und Browser-Symbol kannst du jetzt hinzufügen oder später ergänzen.'));
 assert.ok(form.textContent.includes('Name deiner Website'));assert.ok(form.textContent.includes('Logo · optional'));assert.ok(form.textContent.includes('Browser-Symbol (Favicon) · optional'));
 assert.ok(form.textContent.includes('Das kleine Symbol im Browser-Tab. PNG oder SVG.'));
 assert.equal(s.doc.querySelector('.wizard-navigation,.wizard-progress,.wizard-next-step,.ready-note'),null);
 assert.equal(s.doc.querySelector('.startup-modal .theme-preview-button'),null);
 assert.equal(s.find('#wizard-form button[type=submit]').textContent.trim(),'Weiter →');
 s.set('[name="brand"]','Meine neue Website');assert.equal(s.find('.preview-brand-example strong').textContent,'Meine neue Website');assert.ok(s.find('.preview-browser-example').textContent.includes('Meine neue Website'));
 s.submit();assert.equal(s.find('#wizard-form').dataset.wizardStage,'colors');assert.equal(s.doc.querySelector('.startup-modal,[data-startup-form]'),null);assert.ok(s.find('.wizard-navigation'));
 assert.equal(s.stored().wizardDraft.settings.brand,'Meine neue Website');assert.equal(s.stored().setupPending,true);s.set('[name="primary"]','#123456');
 s.click('[data-action="wizard-back"]');assert.equal(s.find('[name="brand"]').value,'Meine neue Website');s.submit();assert.equal(s.find('[name="primary"]').value,'#123456');
 for(const stage of ['fonts','buttons','background','images','seo']){s.submit();assert.equal(s.find('#wizard-form').dataset.wizardStage,stage);}
 assert.equal(s.find('[name="title"]').value,'Meine neue Website');
 s.submit();assert.equal(s.doc.querySelector('.wizard-modal'),null);assert.equal(s.stored().settings.brand,'Meine neue Website');assert.equal(s.stored().settings.title,'Meine neue Website');assert.equal(s.stored().settings.primary,'#123456');
 assert.equal(s.stored().setupPending,undefined);assert.equal(s.stored().wizardDraft,undefined);assert.equal(s.stored().pages[0].sections[0].elements.length,0);assert.deepEqual(s.errors,[]);
});

test('short startup can be skipped without a name and leaves the editor and all later settings available',async t=>{
 const s=await studio(t,{fresh:true});assert.equal(s.find('#wizard-form').checkValidity(),false);s.click('[data-action="startup-skip"]');
 assert.equal(s.doc.querySelector('.wizard-modal'),null);assert.equal(s.stored().settings.brand,'');assert.equal(s.stored().settings.title,'');assert.equal(s.stored().setupPending,undefined);assert.equal(s.stored().wizardDraft,undefined);
 s.click('.rail [data-tab="settings"]');s.click('[data-action="setup-stage"][data-stage="identity"]');assert.ok(s.find('.wizard-navigation'));assert.equal(s.doc.querySelector('[data-startup-form]'),null);assert.equal(s.find('[name="brand"]').value,'');
 s.finishSetup();assert.equal(s.doc.querySelector('.wizard-modal'),null);assert.deepEqual(s.errors,[]);
});

test('short startup keeps the name and both uploads when skipped and lets one undo remove them',async t=>{
 const logo='data:image/png;base64,iVBORw0KGgo=',favicon='data:image/png;base64,aGVsbG8=';
 const s=await studio(t,{prepare:p=>{
  p.setupPending=true;
  p.wizardDraft={step:0,settings:{...p.settings,logo,favicon},template:'blank',initial:false};
 }});
 s.set('[name="brand"]','Atelier Abendrot');s.click('[data-action="startup-skip"]');
 const {settings,setupPending,wizardDraft}=s.stored();assert.equal(s.doc.querySelector('.wizard-modal'),null);
 assert.equal(setupPending,undefined);assert.equal(wizardDraft,undefined);
 assert.equal(settings.brand,'Atelier Abendrot');assert.equal(settings.title,'Atelier Abendrot');assert.equal(settings.logo,logo);assert.equal(settings.favicon,favicon);
 s.click('[data-action="undo"]');const previous=s.stored();assert.equal(previous.settings.brand,s.initial.settings.brand);assert.ok(!previous.settings.logo&&!previous.settings.favicon);
 assert.equal(previous.setupPending,undefined);assert.equal(previous.wizardDraft,undefined);assert.deepEqual(s.errors,[]);
});

test('short startup applies the current name when closed with the close button',async t=>{
 const s=await studio(t,{fresh:true});s.set('[name="brand"]','Bei Klick behalten');s.click('.modal-close');
 assert.equal(s.doc.querySelector('.wizard-modal'),null);assert.equal(s.stored().settings.brand,'Bei Klick behalten');
 assert.equal(s.stored().setupPending,undefined);assert.equal(s.stored().wizardDraft,undefined);assert.deepEqual(s.errors,[]);
});

test('short startup resumes an unfinished draft on reload while completed projects open directly in the editor',async t=>{
 const s=await studio(t,{prepare:p=>{p.setupPending=true;p.wizardDraft={step:0,settings:{...p.settings,brand:'Unfertige Website',logo:'data:image/png;base64,iVBORw0KGgo='},template:'blank',initial:false};}});
 assert.ok(s.find('[data-startup-form]'));assert.equal(s.find('[name="brand"]').value,'Unfertige Website');assert.ok(s.find('.preview-brand-example img'));
 s.submit();assert.equal(s.find('#wizard-form').dataset.wizardStage,'colors');s.finishSetup();assert.equal(s.stored().settings.brand,'Unfertige Website');assert.equal(s.stored().setupPending,undefined);assert.deepEqual(s.stored().pages,s.initial.pages);
 s.click('[data-action="setup"]');assert.equal(s.doc.querySelector('[data-startup-form]'),null);assert.ok(s.find('.wizard-navigation'));assert.deepEqual(s.errors,[]);
});

test('unfinished startup resumes the saved setup step after reload and retains earlier changes',async t=>{
 const s=await studio(t,{prepare:p=>{p.setupPending=true;p.wizardDraft={step:wizardStepIndex('fonts'),settings:{...p.settings,brand:'Fortgesetzte Website',primary:'#123456'},template:'blank',initial:false};}});
 assert.equal(s.find('#wizard-form').dataset.wizardStage,'fonts');assert.equal(s.doc.querySelector('[data-startup-form]'),null);
 s.click('[data-action="wizard-back"]');assert.equal(s.find('[name="primary"]').value,'#123456');
 s.click('[data-action="close-modal"]');assert.equal(s.doc.querySelector('#wizard-form'),null,'closing keeps the entries and ends the set-up');
 assert.equal(s.stored().settings.brand,'Fortgesetzte Website');assert.equal(s.stored().settings.primary,'#123456');assert.equal(s.stored().setupPending,undefined);assert.equal(s.stored().wizardDraft,undefined);assert.deepEqual(s.errors,[]);
});

test('short startup opens immediately when creating another local project and preserves the previous project',async t=>{
 const s=await studio(t),before=s.stored(),wait=()=>new Promise(resolve=>setTimeout(resolve,35));assert.equal(s.doc.querySelector('.wizard-modal'),null);
 s.click('[data-action="projects"]');await wait();const first=s.find('[data-project-id][aria-current]').dataset.projectId;
 s.click('[data-action="project-new"]');await wait();assert.ok(s.find('[data-startup-form]'));assert.equal(s.doc.querySelector('#new-local-project'),null);
 s.set('[name="brand"]','Zweite Website');s.submit();s.finishSetup();assert.equal(s.stored().settings.brand,'Zweite Website');assert.equal(s.stored().pages[0].sections[0].elements.length,0);
 s.click('[data-action="projects"]');await wait();assert.ok(s.find('[data-project-id][aria-current]').textContent.includes('Zweite Website'));
 s.click('[data-project-id="'+first+'"]');await wait();assert.equal(s.doc.querySelector('.wizard-modal'),null);assert.deepEqual(s.stored().pages,before.pages);assert.equal(s.stored().settings.brand,before.settings.brand);assert.deepEqual(s.errors,[]);
});

test('short startup loads an existing project without a name and preserves the unfinished setup',async t=>{
 const s=await studio(t),before=s.stored(),wait=()=>new Promise(resolve=>setTimeout(resolve,35));
 s.click('[data-action="projects"]');await wait();const first=s.find('[data-project-id][aria-current]').dataset.projectId;
 s.click('[data-action="project-new"]');await wait();assert.equal(s.find('#wizard-form').checkValidity(),false);
 assert.equal(s.find('[data-startup-form]').textContent.includes('Dein Projekt wird lokal in diesem Browser gespeichert.'),false);
 s.click('.startup-project-load [data-action="projects"]');await wait();assert.ok(s.find('.project-library'));
 const second=s.find('[data-project-id][aria-current]').dataset.projectId;assert.equal(s.stored().setupPending,true);
 s.click('[data-project-id="'+first+'"]');await wait();assert.equal(s.doc.querySelector('.wizard-modal'),null);assert.deepEqual(s.stored().pages,before.pages);
 s.click('[data-action="projects"]');await wait();s.click('[data-project-id="'+second+'"]');await wait();assert.ok(s.find('[data-startup-form]'));
 s.set('[name="brand"]','Fortsetzbarer Entwurf');s.click('.startup-project-load [data-action="projects"]');await wait();
 assert.equal(s.stored().wizardDraft.settings.brand,'Fortsetzbarer Entwurf');assert.ok(s.find('.project-library [data-action="import-project"]'));
 s.click('[data-project-id="'+first+'"]');await wait();s.click('[data-action="projects"]');await wait();s.click('[data-project-id="'+second+'"]');await wait();
 assert.equal(s.find('[name="brand"]').value,'Fortsetzbarer Entwurf');assert.deepEqual(s.errors,[]);
});

test('short startup closes to the editor with Escape without reopening when settings are opened later',async t=>{
 const s=await studio(t,{fresh:true});s.set('[name="brand"]','Bei Escape behalten');s.find('[name="brand"]').dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 assert.equal(s.stored().settings.brand,'Bei Escape behalten');
 assert.equal(s.doc.querySelector('.wizard-modal'),null);assert.equal(s.stored().setupPending,undefined);assert.equal(s.stored().wizardDraft,undefined);
 s.click('[data-action="setup"]');assert.ok(s.find('.wizard-navigation'));assert.equal(s.doc.querySelector('[data-startup-form]'),null);assert.deepEqual(s.errors,[]);
});

test('short startup sanitizes an optional SVG logo and retains it through setup with the website name',async t=>{
 const s=await studio(t,{fresh:true});s.set('[name="brand"]','Website mit Logo');
 const file=new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40" onload="bad()"><path fill="#123456" d="M0 0h80v40H0z"/><script>bad()</script></svg>'],{type:'image/svg+xml'});Object.defineProperty(file,'name',{value:'logo.svg'});
 const input=s.find('[data-upload="wizard-logo"]');input.focus();Object.defineProperty(input,'files',{value:[file],configurable:true});input.dispatchEvent(new s.window.Event('change',{bubbles:true}));await new Promise(resolve=>setImmediate(resolve));
 assert.equal(s.doc.activeElement,s.find('[data-upload="wizard-logo"]'));
 assert.ok(s.find('[data-startup-form]'));const logo=s.stored().wizardDraft.settings.logo;assert.equal(s.find('.preview-brand-example img').getAttribute('src'),logo);
 const svg=Buffer.from(logo.split(',')[1],'base64').toString('utf8');assert.ok(!svg.includes('onload'));assert.ok(!svg.includes('<script'));
 s.submit();assert.equal(s.stored().wizardDraft.settings.logo,logo);s.finishSetup();assert.equal(s.stored().settings.logo,logo);assert.equal(s.stored().settings.brand,'Website mit Logo');assert.equal(s.stored().setupPending,undefined);assert.deepEqual(s.errors,[]);
});


test('an empty browser offers the newest disk backup on the startup screen and restores it',async t=>{
 const saved=newProject();saved.settings.brand='Gesicherte Firma';
 const s=await studio(t,{fresh:true,backups:[{name:'Ältere Sicherung',body:JSON.stringify(newProject()),createdAt:'2026-11-20T10:00:00.000Z'},{name:'Gesicherte Firma (automatisch)',body:JSON.stringify(saved),createdAt:'2026-11-21T14:00:00.000Z'}]});
 let offer;for(let i=0;i<200&&!offer;i++){offer=s.doc.querySelector('.startup-backup-offer');if(!offer)await new Promise(resolve=>setImmediate(resolve));}
 assert.ok(offer,'backup offer missing');assert.match(offer.textContent,/Gesicherte Firma \(automatisch\)/);assert.match(offer.textContent,/2 Sicherungen/);assert.ok(offer.querySelector('[data-action="local-backups"]'));
 s.click('.startup-backup-offer [data-action="restore-local-backup"]');
 for(let i=0;i<200&&s.stored().settings.brand!=='Gesicherte Firma';i++)await new Promise(resolve=>setTimeout(resolve,5));
 assert.equal(s.stored().settings.brand,'Gesicherte Firma');assert.equal(s.doc.querySelector('[data-startup-form]'),null);assert.deepEqual(s.errors,[]);
});

test('projects already in the browser do not get a backup offer',async t=>{
 const s=await studio(t,{backups:[{name:'Irgendwas',body:JSON.stringify(newProject())}]});
 for(let i=0;i<20;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(s.doc.querySelector('.startup-backup-offer'),null);assert.deepEqual(s.errors,[]);
});

test('shared heading values reach every level, also deviating ones, in the design panel and wizard',async t=>{
 const prepare=p=>Object.assign(p.settings,{h3LetterSpacing:4,h3LetterSpacingCustom:true,h5LineHeight:1.6,h5LineHeightCustom:true});
 const s=await studio(t,{prepare});s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');
 assert.equal(s.doc.querySelector('[data-field="settings.headingLetterSpacingUnit"]'),null);assert.equal(s.find('[data-heading-shared] .type-length-unit').textContent,'px');
 s.set('[data-field="settings.headingLetterSpacing"]',3);
 const p=s.stored().settings;for(const level of [1,2,3,4,5,6]){assert.equal(p[`h${level}LetterSpacing`],3);assert.equal(p[`h${level}LetterSpacingCustom`],false);}
 assert.equal(p.h5LineHeight,1.6);assert.equal(s.find('[data-type-samples="heading"] p').style.letterSpacing,'3px');
 s.click('[data-action="undo"]');assert.equal(s.stored().settings.h3LetterSpacing,4);assert.equal(s.stored().settings.h3LetterSpacingCustom,true);
 s.click('[data-action="setup"]');s.goTo('fonts');s.set('[name="headingLetterSpacing"]',2);s.set('#wizard-form [data-heading-level]','h3');assert.equal(s.find('[name="h3LetterSpacing"]').value,'2');
 s.set('[name="h3LetterSpacing"]',5);s.set('[name="headingLineHeight"]',1.4);
 s.finishSetup();const w=s.stored().settings;assert.equal(w.h3LetterSpacing,5);assert.equal(w.h3LetterSpacingCustom,true);assert.equal(w.h4LetterSpacing,2);assert.equal(w.h5LineHeight,1.4);assert.equal(w.h5LineHeightCustom,false);assert.deepEqual(s.errors,[]);
});

test('animations spring with a live curve, split text and the preview in the inspector',async t=>{
 const s=await studio(t),saved=()=>s.stored().pages[0].sections[0].elements.at(-1);s.click('[data-tab="elements"]');s.click('[data-action="add-element"][data-type="heading"]');s.click('[data-inspector-tab="motion"]');
 assert.equal(s.doc.querySelector('[data-field="element.motionTrigger"]'),null);
 s.set('[data-field="element.animation"]','rise');assert.ok(s.find('[data-field="element.motionTrigger"]'));assert.equal(s.doc.querySelector('[data-field="element.motionBounce"]'),null);
 s.set('[data-field="element.motionEase"]','spring');const curve=s.find('[data-motion-curve-editor] path').getAttribute('d'),range=s.find('[data-field="element.motionBounce"]');
 range.value='70';range.dispatchEvent(new s.window.Event('input',{bubbles:true}));assert.equal(s.find('[data-motion-bounce-value]').textContent,'70 %');assert.notEqual(s.find('[data-motion-curve-editor] path').getAttribute('d'),curve);assert.equal(s.find('[data-field="element.motionBounce"]'),range,'dragging keeps the slider');
 range.dispatchEvent(new s.window.Event('change',{bubbles:true}));assert.equal(saved().motionBounce,70);assert.equal(saved().motionEase,'spring');
 s.set('[data-field="element.motionSplit"]','letters');assert.equal(saved().motionSplit,'letters');assert.ok(s.find('[data-field="element.motionStagger"]'));
 s.click('[data-action="motion-preview"]');assert.ok(s.doc.querySelectorAll('[data-motion-sample] [data-motion-part]').length>3);
 s.set('[data-field="element.motionTrigger"]','scroll');assert.equal(saved().motionTrigger,'scroll');assert.equal(s.doc.querySelector('[data-field="element.motionDuration"]'),null);
 s.set('[data-field="element.animation"]','parallax');assert.equal(s.doc.querySelector('[data-field="element.motionTrigger"]'),null);assert.ok(s.find('[data-field="element.motionDistance"]'));
 s.click('[data-action="undo"]');assert.equal(saved().animation,'rise');
 const files=websiteFiles(s.stored(),siteCSS,'');assert.match(files['index.html'],/data-motion-split="letters"/);assert.deepEqual(s.errors,[]);
});

test('design settings set the starting values that newly chosen animations take over',async t=>{
 const s=await studio(t),elements=()=>s.stored().pages[0].sections[0].elements;s.click('[data-tab="elements"]');s.click('[data-action="add-element"][data-type="text"]');s.click('[data-inspector-tab="motion"]');s.set('[data-field="element.animation"]','rise');const first=elements().at(-1).id;
 assert.equal(elements().at(-1).motionEase,'easeOut');
 s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.click('[data-theme-group="motion"]>summary');assert.equal(s.find('[data-motion-default-bounce]').hidden,true);
 s.set('[data-field="settings.motionDefaultEase"]','spring');assert.equal(s.find('[data-motion-default-bounce]').hidden,false);
 const range=s.find('[data-field="settings.motionDefaultBounce"]');range.value='60';range.dispatchEvent(new s.window.Event('input',{bubbles:true}));assert.equal(s.find('[data-theme-group="motion"] [data-motion-bounce-value]').textContent,'60 %');range.dispatchEvent(new s.window.Event('change',{bubbles:true}));
 s.set('[data-field="settings.motionDefaultDuration"]',1200);assert.deepEqual([s.stored().settings.motionDefaultEase,s.stored().settings.motionDefaultBounce,s.stored().settings.motionDefaultDuration],['spring',60,1200]);
 s.click('[data-tab="elements"]');s.click('[data-action="add-element"][data-type="text"]');s.click('[data-inspector-tab="motion"]');s.set('[data-field="element.animation"]','fade');
 let added=elements().at(-1);assert.deepEqual([added.motionEase,added.motionBounce,added.motionDuration],['spring',60,1200]);assert.ok(s.find('#inspector [data-field="element.motionBounce"]'));
 s.set('[data-field="element.motionDuration"]',500);s.set('[data-field="element.animation"]','zoom');added=elements().at(-1);assert.equal(added.motionDuration,500,'switching the animation keeps own values');
 const existing=elements().find(e=>e.id===first);assert.equal(existing.motionEase,'easeOut','existing animations stay as they are');
 assert.deepEqual(s.errors,[]);
});

test('dragging the motion curve shapes an own curve or sets the bounce, also by keyboard and with undo',async t=>{
 const s=await studio(t),saved=()=>s.stored().pages[0].sections[0].elements.at(-1);s.click('[data-tab="elements"]');s.click('[data-action="add-element"][data-type="text"]');s.click('[data-inspector-tab="motion"]');s.set('[data-field="element.animation"]','rise');
 const figure=()=>s.find('#inspector [data-motion-curve-editor]'),svgBox={left:0,top:0,width:160,height:100,right:160,bottom:100,x:0,y:0};s.window.SVGSVGElement.prototype.getBoundingClientRect=()=>svgBox;
 const pointer=(type,target,x,y)=>target.dispatchEvent(new s.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y}));
 s.set('[data-field="element.motionEase"]','spring');pointer('pointerdown',figure().querySelector('[data-curve-handle="peak"]'),80,22);pointer('pointerup',s.doc,80,22);
 assert.equal(saved().motionBounce,bounceForPeak(1.25));assert.ok(saved().motionBounce>50);assert.equal(s.find('[data-motion-bounce-value]').textContent,`${bounceForPeak(1.25)} %`);
 s.set('[data-field="element.motionEase"]','backOut');const stable=figure();pointer('pointerdown',figure().querySelector('[data-curve-handle="2"]'),40,50);pointer('pointermove',s.doc,80,20);
 assert.equal(figure(),stable,'the figure stays while dragging');assert.equal(s.find('[data-field="element.motionEase"]').value,'custom');pointer('pointerup',s.doc,80,20);
 assert.equal(saved().motionEase,'custom');assert.deepEqual(saved().motionCurve,[0.33,1.53,0.5,1.3]);assert.equal(figure().dataset.curve,'0.33,1.53,0.5,1.3');
 figure().querySelector('[data-curve-handle="1"]').focus();s.doc.activeElement.dispatchEvent(new s.window.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));assert.deepEqual(saved().motionCurve,[0.33,1.51,0.5,1.3]);assert.equal(s.doc.activeElement.dataset.curveHandle,'1','focus stays on the handle');
 s.click('[data-action="undo"]');assert.deepEqual(saved().motionCurve,[0.33,1.53,0.5,1.3]);
 const files=websiteFiles(s.stored(),siteCSS,'');assert.match(files['index.html'],/data-motion-ease="custom"/);assert.match(files['index.html'],/data-motion-curve="0.33,1.53,0.5,1.3"/);assert.deepEqual(s.errors,[]);
});

test('palette colors change only in the palette while other color fields keep their own copy',async t=>{
 const s=await studio(t),settings=()=>s.stored().settings,palette='.theme-palette';s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.click('[data-theme-group="colors"] > summary');
 s.set(`${palette} [data-field="settings.swatchBackground"]`,'#ff0000');assert.equal(settings().background,'#ff0000','the page background follows its palette color');
 s.click('[data-theme-group="background"] > summary');s.click('[data-theme-group="background"] [data-field="settings.background"]');const swatch=[...s.doc.querySelectorAll('[data-theme-group="background"] [data-palette-color="background"]')][0];swatch.click();
 s.set('[data-theme-group="background"] [data-field="settings.background"]','#ca6565');assert.equal(settings().background,'#ca6565');assert.equal(settings().swatchBackground,'#ff0000','the palette keeps its color');
 assert.equal(s.find(`${palette} [data-field="settings.swatchBackground"]`).value,'#ff0000');assert.equal(swatch.getAttribute('aria-label'),'Seitenhintergrund: #ff0000');
 s.set(`${palette} [data-field="settings.swatchBackground"]`,'#00ff00');assert.equal(settings().background,'#ca6565','a field with its own color no longer follows');
 s.set(`${palette} [data-field="settings.swatchText"]`,'#123456');assert.equal(settings().text,'#123456');assert.equal(settings().swatchText,'');
 s.click('[data-action="undo"]');assert.equal(settings().text,normalizeProject(newProject()).settings.text);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('the wizard background step never overwrites the palette color it started from',async t=>{
 const s=await studio(t);s.click('[data-action="setup"]');s.goTo('colors');s.set('#wizard-form [name="swatchBackground"]','#ff0000');s.goTo('background');
 assert.equal(s.find('#wizard-form [name="background"]').value,'#ff0000');s.set('#wizard-form [name="background"]','#ca6565');s.goTo('colors');
 assert.equal(s.find('#wizard-form [name="swatchBackground"]').value,'#ff0000');s.finishSetup();assert.equal(s.stored().settings.background,'#ca6565');assert.equal(s.stored().settings.swatchBackground,'#ff0000');assert.deepEqual(s.errors,[]);
});

test('wizard keeps the clicked control, offers loading from the start and places “Später einrichten” after “Weiter geht’s”',async t=>{
 const fresh=await studio(t,{fresh:true});assert.ok(fresh.find('[data-startup-form] [data-action="import-project"]'));assert.ok(fresh.find('[data-startup-form] [data-action="projects"]'));
 const s=await studio(t);s.click('[data-action="setup"]');s.goTo('buttons');const actions=[...s.find('#wizard-form .wizard-actions').children].map(node=>node.dataset.action||node.type);
 assert.deepEqual(actions,['wizard-back','submit','wizard-apply']);assert.equal(s.find('#wizard-form [data-action="wizard-apply"]').textContent,'Später einrichten');
 const box=s.find('#wizard-form [name="buttonHoverFrameEnabled"]');box.focus();box.click();box.dispatchEvent(new s.window.Event('change',{bubbles:true}));
 assert.equal(s.doc.activeElement.name,'buttonHoverFrameEnabled','focus returns to the ticked box instead of the first field');assert.equal(s.find('#wizard-form [name="buttonHoverFrameEnabled"]').checked,true);
 s.goTo('background');s.set('#wizard-form [name="surroundGradientMode"]','linear');assert.equal(s.find('#wizard-form [data-gradient-panel="surround"]').hidden,false);
 s.click('#wizard-form [data-gradient-panel="surround"] [data-action="gradient-preset"][data-preset="ocean"]');s.finishSetup();
 const settings=s.stored().settings;assert.equal(settings.surroundGradientMode,'linear');assert.equal(settings.surroundGradientStart,'#21688a');
 const files=websiteFiles(s.stored(),siteCSS,'');assert.ok(Object.entries(files).some(([name,content])=>/\.(css|html)$/.test(name)&&String(content).includes('linear-gradient(90deg,#21688a,#76d6c4)')),'the gradient reaches the export');assert.deepEqual(s.errors,[]);
});

test('the outer page picture can be removed and every color popup offers a reset',async t=>{
 const s=await studio(t,{prepare:p=>{p.settings.surroundImage='data:image/png;base64,iVBORw0KGgo=';p.settings.pageLayout='boxed';}}),settings=()=>s.stored().settings;
 s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.click('[data-theme-group="background"] > summary');
 s.click('[data-action="theme-remove"][data-key="surroundImage"]');assert.equal(settings().surroundImage,'');assert.equal(s.doc.querySelector('[data-action="theme-remove"][data-key="surroundImage"]'),null);
 const background='[data-theme-group="background"] [data-color-field="background"]';s.set(`${background} [data-color-value]`,'#123456');assert.equal(settings().background,'#123456');
 s.click(`${background} [data-color-toggle]`);s.click(`${background} [data-color-reset]`);assert.equal(settings().background,normalizeProject(newProject()).settings.background,'back to the palette color');assert.equal(normalizeProject(s.stored()).settings.swatchBackground,'','the field follows its palette color again');
 s.click('[data-theme-group="colors"] > summary');const swatch='.theme-palette [data-color-field="swatchText"]';s.set(`${swatch} [data-color-value]`,'#aa0000');assert.equal(settings().text,'#aa0000');
 s.click(`${swatch} [data-color-toggle]`);s.click(`${swatch} [data-color-reset]`);assert.equal(settings().text,normalizeProject(newProject()).settings.text,'the palette entry takes its standard color');
 const hover='[data-theme-group="buttons"] [data-color-field="buttonHoverColor"]';s.click('[data-theme-group="buttons"] > summary');s.set(`${hover} [data-color-value]`,'#00aa00');assert.equal(settings().buttonHoverColor,'#00aa00');
 s.click(`${hover} [data-color-toggle]`);s.click(`${hover} [data-color-reset]`);assert.equal(settings().buttonHoverColor,'','automatic colors reset to automatic');
 s.click('[data-action="undo"]');assert.equal(settings().buttonHoverColor,'#00aa00');assert.deepEqual(s.errors,[]);
});

test('SEO texts with any AI are offered in the page dialog and the wizard without a provider or key',async t=>{
 const s=await studio(t);s.click('.rail [data-tab="settings"]');s.click('[data-action="page-seo"]');const form=s.find('#page-edit-form');
 assert.ok(form.querySelector('[data-seo-ai] [data-seo-ai-copy]'));assert.equal(form.querySelector('[data-seo-ai-key-input]'),null);assert.ok(!/openai/i.test(form.querySelector('[data-seo-ai]').textContent));
 form.querySelector('[data-seo-ai-answer]').value='{"title":"Startseite · Test","description":"Willkommen auf unserer Website."}';form.querySelector('[data-seo-ai-apply]').click();assert.equal(form.querySelector('[name="seo.title"]').value,'Startseite · Test');
 s.click('[data-action="close-modal"]');s.click('[data-action="setup"]');s.goTo('seo');const wizard=s.find('#wizard-form');assert.equal(wizard.querySelector('[data-seo-ai]').open,false);assert.equal(wizard.querySelector('.wizard-expert').open,false);assert.ok(wizard.querySelector('.wizard-expert [name="keywords"]'));assert.ok(!wizard.querySelector('[name="siteUrl"]').closest('details'));assert.ok(wizard.querySelector('[data-seo-meter="title"]').dataset.state);assert.match(wizard.querySelector('[data-seo-ai]').textContent,/Texten deiner Seiten/);
 wizard.querySelector('[data-seo-ai-answer]').value='Titel: Meine Website\nBeschreibung: Alles über uns.\nSchlagworte: Design, Beratung';wizard.querySelector('[data-seo-ai-apply]').click();
 assert.equal(s.find('#wizard-form [name="title"]').value,'Meine Website');assert.equal(s.find('#wizard-form [name="keywords"]').value,'Design, Beratung');s.finishSetup();assert.equal(s.stored().settings.title,'Meine Website');assert.deepEqual(s.errors,[]);
});

test('switching on the hover frame keeps the hover border color and leaves one place to change it',async t=>{
 const s=await studio(t);s.click('[data-action="setup"]');s.goTo('buttons');s.set('#wizard-form [name="buttonHoverBorder"]','#22232b');
 const box=s.find('#wizard-form [name="buttonHoverFrameEnabled"]');box.click();box.dispatchEvent(new s.window.Event('change',{bubbles:true}));
 assert.equal(s.find('#wizard-form [name="buttonHoverFrameColor"]').value,'#22232b','not the neutral grey');assert.equal(s.doc.querySelector('#wizard-form [name="buttonHoverBorder"]'),null);assert.match(s.find('#wizard-form').textContent,/oben unter „Hover-Rahmen“ ein/);
 assert.ok(s.find('.wizard-design-art .theme-preview').getAttribute('style').includes('--button-hover-frame-top:1px solid #22232b'));s.finishSetup();assert.equal(s.stored().settings.buttonHoverFrameColor,'#22232b');
 s.click('[data-tab="design"]');s.click('[data-action="design-tools"]');s.click('[data-theme-group="buttons"] > summary');s.click('[data-theme-group="buttons"] [data-field="settings.buttonFrameEnabled"]');
 assert.equal(s.stored().settings.buttonFrameColor,s.stored().settings.buttonColor||normalizeProject(s.stored()).settings.primary,'the normal frame starts with the button color');assert.deepEqual(s.errors,[]);
});

test('a picture added to a column fills the column by default and buttons align center and right',async t=>{
 const s=await studio(t),last=()=>s.stored().pages[0].sections[0].elements.at(-1);s.click('[data-tab="elements"]');s.click('[data-action="add-element"][data-type="flex-container"]');s.click('[data-action="add-element"][data-type="image"]');
 assert.equal(last().type,'image');assert.ok(last().parentId,'inside the column');assert.equal(last().mediaFrame,'container');
 s.click('[data-action="add-element"][data-type="button"]');s.click('[data-inspector-tab="style"]');s.click('#inspector .quick-chip[title="Mitte"]');const doc=await mountCanvas(s);
 assert.ok(doc.querySelector(`[data-element="${last().id}"]`).classList.contains('align-center'));assert.match(siteCSS,/\.align-center>\.site-button\{align-self:center\}/);assert.match(siteCSS,/\.align-right>\.site-button\{align-self:flex-end\}/);assert.deepEqual(s.errors,[]);
});

test('layers anchor to nine places with undo, rows override a dragged height and pictures show whole',async t=>{
 const s=await studio(t),find=id=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id);s.click('[data-action="add-element"][data-type="stack-container"]');const ownerID=s.stored().pages[0].sections[0].elements.at(-1).id;
 const tabs=['content','style','motion'],heightTab=tabs.find(tab=>{s.click(`[data-inspector-tab="${tab}"]`);return s.doc.querySelector('[data-field="element.elementHeight"]');});
 assert.ok(heightTab,'the stack offers a height');s.set('[data-field="element.elementHeight"]',420);assert.ok(find(ownerID).elementHeight>0);
 const rowsTab=tabs.find(tab=>{s.click(`[data-inspector-tab="${tab}"]`);return s.doc.querySelector('[data-field="element.rows"]');});assert.ok(rowsTab);s.set('[data-field="element.rows"]',20);
 assert.equal(find(ownerID).elementHeight,0,'rows take over again');assert.equal(find(ownerID).rows,20);
 s.click('[data-inspector-tab="content"]');s.click('[data-action="stack-add"][data-type="text"]');const textID=s.stored().pages[0].sections[0].elements.at(-1).id;s.click('[data-inspector-tab="style"]');
 s.click('[data-action="stack-anchor"][data-anchor="bottom-center"]');assert.equal(find(textID).stackAnchor,'bottom-center');assert.equal(s.doc.querySelector('[data-field="element.stackX"]'),null);assert.equal(s.find('[data-action="stack-anchor"][data-anchor="bottom-center"]').getAttribute('aria-pressed'),'true');
 s.click('[data-device="mobile"]');s.click('[data-action="stack-anchor"][data-anchor="top-left"]');assert.equal(find(textID).stackAnchor,'bottom-center');assert.equal(find(textID).responsive.mobile.stackAnchor,'top-left');s.click('[data-device="desktop"]');
 s.click('[data-action="stack-place"][data-place="fill"]');assert.deepEqual([find(textID).stackAnchor,find(textID).stackWidth,find(textID).stackHeight],['free',100,100]);s.click('[data-action="undo"]');assert.equal(find(textID).stackAnchor,'bottom-center');
 assert.match(siteCSS,/\.stack-stage>\.layer-element\.element-image>img\{[^}]*object-fit:var\(--media-fit, ?contain\)/);assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('additional menu picker shows real names and keeps the selected menu in header and footer',async t=>{
 const menus=[{id:'legal',name:'Fußzeilen-Menü',items:[]},{id:'help',name:'Hilfe & <Tipps>',items:[]}];
 const s=await studio(t,{prepare:p=>{p.menus=menus;}});
 s.click('.rail [data-tab="settings"]');
 for(const kind of ['header','footer']){
  const open=()=>s.click(`[data-action="chrome-${kind}"]`);
  const saved=()=>s.stored().settings[kind+'Builder'].rows[0].zones.center.find(b=>b.type==='extra-menu');
  const menuField='[data-chrome-field="block.menuId"]';
  open();
  assert.match(s.find('.chrome-palette [data-chrome-menu="legal"]').textContent,/Fußzeilen-Menü/);
  s.click('[data-chrome-action="target"][data-zone="center"]');
  assert.doesNotMatch(s.find('.chrome-element-grid').textContent,/undefined/);
  const choice=s.find('.chrome-element-grid [data-chrome-menu="help"]');
  assert.ok(choice.textContent.includes(menus[1].name));
  assert.ok(choice.querySelector('[aria-hidden]').textContent);
  choice.click();
  assert.equal(saved().menuId,'help');
  assert.equal(s.find(menuField).value,'help');
  assert.equal(s.find(menuField).selectedOptions[0].textContent,menus[1].name);
  assert.ok(s.find('.chrome-chip.is-selected').textContent.includes(menus[1].name));
  s.set(menuField,'legal');
  assert.equal(saved().menuId,'legal');
  assert.equal(s.find('[data-chrome-controls] h3').textContent,'Fußzeilen-Menü');
  s.click('[data-chrome-action="done"]');
  open();
  assert.match(s.find('[data-chrome-drop-zone="center"]').textContent,/Fußzeilen-Menü/);
  s.click('[data-chrome-action="done"]');
 }
 assert.deepEqual(s.errors,[]);
});

test('additional menu placeholder works before a menu exists and palette dragging keeps its id',async t=>{
 const s=await studio(t);
 s.click('.rail [data-tab="settings"]');
 s.click('[data-action="chrome-header"]');
 s.click('[data-chrome-action="target"][data-zone="center"]');
 const empty=s.find('.chrome-element-grid [data-chrome-type="extra-menu"]');
 assert.doesNotMatch(empty.textContent,/undefined/);
 assert.match(empty.textContent,/Weiteres Menü/);
 empty.click();
 assert.ok(s.find('[data-chrome-action="navigation"]'));
 s.click('[data-chrome-action="done"]');
 s.click('[data-tab="pages"]');s.click('[data-action="manage-structure"]');
 s.click('[data-structure-action="menu-add"]');
 s.click('[data-structure-action="menu-add"]');
 const [first,second]=s.stored().menus;
 s.click('.modal-close');
 s.click('.rail [data-tab="settings"]');s.click('[data-action="chrome-header"]');
 assert.ok(s.find('[data-chrome-drop-zone="center"]').textContent.includes(first.name));
 s.find(`.chrome-palette [data-chrome-menu="${second.id}"]`).dispatchEvent(new s.window.Event('dragstart',{bubbles:true}));
 s.find('[data-chrome-drop-zone="left"]').dispatchEvent(new s.window.Event('drop',{bubbles:true,cancelable:true}));
 assert.equal(s.stored().settings.headerBuilder.rows[0].zones.left.at(-1).menuId,second.id);
 assert.deepEqual(s.errors,[]);
});

test('own menus are created, filled, renamed and removed in the planner and shown by the footer element “Weiteres Menü”',async t=>{
 const s=await studio(t,{prepare:p=>{p.pages.push({id:'datenschutz-seite',name:'Datenschutz',slug:'datenschutz',sections:[]},{id:'impressum-seite',name:'Impressum',slug:'impressum',sections:[]});}}),tick=()=>new Promise(resolve=>setImmediate(resolve)),stored=()=>s.stored();
 s.click('[data-tab="pages"]');s.click('[data-action="manage-structure"]');await tick();const mainBefore=JSON.stringify(stored().navigation);
 assert.deepEqual([...s.doc.querySelectorAll('[data-structure-action="menu-select"]')].map(tab=>tab.textContent),['Hauptmenü']);
 s.click('[data-structure-action="menu-add"]');let menu=stored().menus[0];assert.equal(menu.name,'Fußzeilen-Menü');assert.deepEqual(menu.items.map(item=>item.pageId),['datenschutz-seite','impressum-seite'],'legal pages go in right away');
 assert.equal(s.find('[data-structure-action="menu-select"][aria-pressed="true"]').textContent,'Fußzeilen-Menü');assert.ok(s.find('.structure-view-tabs').hidden,'no main-menu preview for own menus');
 const startseite=stored().pages[0].id;s.click(`[data-structure-source="page"][data-id="${startseite}"] input[type="checkbox"]`);await tick();
 menu=stored().menus[0];assert.equal(menu.items.length,3);assert.equal(menu.items.at(-1).pageId,startseite);assert.equal(JSON.stringify(stored().navigation),mainBefore,'the main menu stays as it was');
 s.set('[data-structure-menu-name]','Rechtliches');assert.equal(stored().menus[0].name,'Rechtliches');
 s.click('[data-structure-action="menu-select"][data-menu=""]');assert.equal(s.find('[data-structure-action="menu-select"][data-menu=""]').getAttribute('aria-pressed'),'true');
 s.click(`[data-structure-action="menu-select"][data-menu="${menu.id}"]`);s.click('[data-structure-action="menu-remove"]');assert.equal((stored().menus||[]).length,0);s.click('[data-structure-action="undo"]');assert.equal(stored().menus[0].name,'Rechtliches');
 const p=stored(),footer=p.settings.footerBuilder||newChromeLayout('footer');footer.rows[0].zones.right.push({id:'footer-legal',type:'extra-menu',menuId:menu.id});
 const files=websiteFiles(normalizeProject({...p,settings:{...p.settings,footerBuilder:footer,siteFooterEnabled:true}}),siteCSS,'');
 assert.match(files['index.html'],/<nav class="chrome-link-list chrome-extra-menu" aria-label="Rechtliches">[^]*datenschutz\.html[^]*impressum\.html[^]*index\.html/);assert.deepEqual(normalizeProject(stored()),stored());assert.deepEqual(s.errors,[]);
});

test('the layer overview opens as a window by default, docks and the section grip sets the section height',async t=>{
 const stack=makeElement('stack-container',{rows:8}),title=makeElement('heading',{parentId:stack.id,stackX:10,stackY:10,stackWidth:80,stackZ:1}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('layer-Abschnitt',{elements:[stack,title]})]}),doc=await mountCanvas(s),saved=()=>s.stored().pages[0].sections[0];
 const win=()=>s.doc.querySelector('#layers-window');s.click('[data-tab="layers"]');assert.ok(win(),'layers open detached by default');assert.ok(win().querySelector(`.layer-element[data-id="${title.id}"]`).style.getPropertyValue('--layer-depth')==='1','nested layers are indented');
 s.click('[data-tab="elements"]');assert.ok(win(),'the window stays open in other tabs');
 win().querySelector(`[data-action="select-element"][data-id="${title.id}"]`).click();assert.ok(doc.querySelector(`[data-element="${title.id}"]`).classList.contains('is-selected'));assert.ok(win().querySelector(`.layer-element.active[data-id="${title.id}"]`));
 win().querySelector('[data-action="select-section"]').click();const handle=()=>doc.querySelector(`[data-resize-section="${saved().id}"]`);assert.ok(handle());
 const pointer=(target,type,y)=>target.dispatchEvent(new doc.defaultView.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientY:y}));
 pointer(handle(),'pointerdown',100);pointer(doc.body,'pointermove',100+26*4);assert.equal(doc.querySelector(`[data-grid="${saved().id}"]`).style.getPropertyValue('--rows'),'12');pointer(doc.body,'pointerup',100+26*4);assert.equal(saved().minRows,12);
 s.click('[data-action="undo"]');assert.equal(saved().minRows,undefined);s.click('[data-action="redo"]');assert.equal(saved().minRows,12);
 handle().dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));assert.equal(saved().minRows,13);
 s.set('[data-field="section.minRows"]',0);assert.equal(saved().minRows,0);
 win().querySelector('[data-action="layers-dock"]').click();assert.equal(win(),null);assert.ok(s.doc.querySelector('#left-panel [data-action="layers-float"]'),'docked back into the Ebenen tab');s.click('[data-tab="elements"]');s.click('[data-tab="layers"]');assert.equal(win(),null,'docked layers stay in the sidebar');assert.ok(s.doc.querySelector(`#left-panel .layer-element[data-id="${title.id}"]`));assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('layers are moved by drag and drop in the overview with one undo step',async t=>{
 const stack=makeElement('stack-container',{rows:8}),title=makeElement('heading',{parentId:stack.id,stackX:10,stackY:10,stackWidth:80,stackZ:1}),text=makeElement('text',{row:1,rows:3}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('layer-Abschnitt',{elements:[stack,title]}),makeSection('Zweiter',{elements:[text]})]}),doc=await mountCanvas(s),sections=()=>s.stored().pages[0].sections,find=id=>sections().flatMap(sec=>sec.elements).find(e=>e.id===id);
 s.click('[data-tab="layers"]');const win=s.doc.defaultView,drag=(type,target)=>{const event=new win.Event(type,{bubbles:true,cancelable:true});event.clientY=0;event.dataTransfer={setData(){},effectAllowed:'',dropEffect:''};target.dispatchEvent(event);return event;};
 const row=id=>s.doc.querySelector(`#layers-window [data-layer-drag="${id}"]`),sectionRow=index=>s.doc.querySelectorAll('#layers-window [data-layer-section]')[index];
 drag('dragstart',row(title.id));const over=drag('dragover',sectionRow(1));assert.ok(over.defaultPrevented,'a section title accepts the layer');assert.ok(sectionRow(1).classList.contains('layer-drop-into'));drag('drop',sectionRow(1));
 assert.equal(find(title.id).parentId,'');assert.ok(sections()[1].elements.some(e=>e.id===title.id));assert.equal(find(title.id).stackX,undefined);assert.ok(doc.querySelector(`[data-element="${title.id}"]`));
 s.click('[data-action="undo"]');assert.equal(find(title.id).parentId,stack.id);assert.ok(sections()[0].elements.some(e=>e.id===title.id));
 drag('dragstart',row(text.id));drag('dragover',row(stack.id));drag('drop',row(stack.id));assert.equal(find(text.id).parentId,stack.id,'a container row takes the layer in its middle');assert.ok(sections()[0].elements.some(e=>e.id===text.id));
 drag('dragstart',row(stack.id));assert.equal(drag('dragover',row(text.id)).defaultPrevented,false,'a container never goes into itself');drag('dragend',row(stack.id));
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('columns of flex containers appear in the overview, select the column and take dropped layers',async t=>{
 const flex=makeElement('flex-container',{containerColumns:3}),title=makeElement('heading',{parentId:flex.id,slot:0}),text=makeElement('text',{row:12,rows:3}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Erster',{elements:[flex,title,text]})]}),doc=await mountCanvas(s),find=id=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id);
 s.click('[data-tab="layers"]');const cells=()=>[...s.doc.querySelectorAll(`#layers-window [data-layer-cell^="${flex.id}:"]`)];assert.equal(cells().length,3,'empty columns are listed too');
 assert.equal(s.doc.querySelector(`#layers-window [data-layer-drag="${title.id}"]`).style.getPropertyValue('--layer-depth'),'2','elements sit below their column');
 cells()[2].click();assert.ok(cells()[2].classList.contains('active'));assert.ok(!s.doc.querySelector(`#layers-window [data-layer-drag="${flex.id}"]`).classList.contains('active'));
 const win=s.doc.defaultView,drag=(type,target)=>{const event=new win.Event(type,{bubbles:true,cancelable:true});event.clientY=0;event.dataTransfer={setData(){}};target.dispatchEvent(event);return event;};
 drag('dragstart',s.doc.querySelector(`#layers-window [data-layer-drag="${text.id}"]`));assert.ok(drag('dragover',cells()[1]).defaultPrevented);drag('drop',cells()[1]);
 assert.equal(find(text.id).parentId,flex.id);assert.equal(find(text.id).slot,1,'dropped into the column it was dragged on');assert.ok(doc.querySelector(`[data-element="${flex.id}"] [data-element="${text.id}"]`));assert.deepEqual(s.errors,[]);
});

test('columns are reordered by drag and drop in the overview and stay selected',async t=>{
 const flex=makeElement('flex-container',{containerColumns:3}),title=makeElement('heading',{parentId:flex.id,slot:0}),photo=makeElement('image',{parentId:flex.id,slot:2}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Erster',{elements:[flex,title,photo]})]}),doc=await mountCanvas(s),find=id=>s.stored().pages[0].sections[0].elements.find(e=>e.id===id);
 s.click('[data-tab="layers"]');const cell=slot=>s.doc.querySelector(`#layers-window [data-layer-cell="${flex.id}:${slot}"]`),win=s.doc.defaultView,drag=(type,target)=>{const event=new win.Event(type,{bubbles:true,cancelable:true});event.clientY=0;event.dataTransfer={setData(){}};target.dispatchEvent(event);return event;};
 assert.equal(cell(2).getAttribute('draggable'),'true');
 drag('dragstart',cell(2));assert.ok(drag('dragover',cell(0)).defaultPrevented);assert.equal(drag('dragover',s.doc.querySelector('#layers-window [data-layer-section]')).defaultPrevented,false,'columns stay inside their container');drag('drop',cell(0));
 // Without a measured row the drop counts as the lower half: after Spalte 1.
 assert.equal(find(photo.id).slot,1);assert.equal(find(title.id).slot,0);assert.ok(cell(1).classList.contains('active'),'the moved column stays selected');
 const columns=[...doc.querySelectorAll(`[data-element="${flex.id}"] [data-container-cell]`)];assert.ok(columns[1].querySelector(`[data-element="${photo.id}"]`),'the canvas shows the new order');
 s.click('[data-action="undo"]');assert.equal(find(photo.id).slot,2);assert.deepEqual(s.errors,[]);
});

test('quick rounding chips round the button itself',async t=>{
 const button=makeElement('button'),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Knopf',{elements:[button]})]}),doc=await mountCanvas(s),saved=()=>s.stored().pages[0].sections[0].elements[0];
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${button.id}"]`);s.click('[data-inspector-tab="style"]');
 s.doc.querySelector(`#inspector [data-quick='{"radiusMode":"all","radius":24}']`).click();
 assert.equal(saved().radius,24);assert.equal(saved().customRadius,true,'the chip marks the rounding as the button\'s own, like the rounding field');
 assert.match(doc.querySelector(`[data-element="${button.id}"]`).getAttribute('style'),/--button-radius:24px/);assert.deepEqual(s.errors,[]);
});

test('quick chips style the selected element in one click, per device and with undo',async t=>{
 const heading=makeElement('heading'),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Schnell',{elements:[heading]})]}),doc=await mountCanvas(s),saved=()=>s.stored().pages[0].sections[0].elements[0];
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${heading.id}"]`);s.click('[data-inspector-tab="style"]');
 const chip=label=>[...s.doc.querySelectorAll('#inspector .quick-chip')].find(b=>b.textContent===label||b.title===label);
 assert.ok(s.doc.querySelector('#inspector .inspector-quick'));assert.ok(s.doc.querySelector('#inspector details.inspector-fold[data-group="Rahmen"]:not([open])'),'details start folded');
 chip('XL').click();assert.equal(saved().fontSize,44);assert.equal(saved().fontSizeUnit,'px');assert.equal(chip('XL').getAttribute('aria-pressed'),'true');assert.ok(s.doc.querySelector('#inspector-panel-style:not([hidden]) .inspector-quick'),'the style tab stays open');
 chip('Mitte').click();assert.equal(saved().align,'center');
 assert.equal(s.doc.querySelector('#inspector-panel-style details.inspector-fold [data-field="element.align"]'),null,'no duplicate alignment below');
 const more=s.doc.querySelector('#inspector .quick-row [data-quick-more]'),slot=more.closest('.quick-row').querySelector('.quick-custom');assert.equal(slot.hidden,true);more.click();assert.equal(slot.hidden,false);
 s.set('#inspector .quick-custom [data-field="element.fontSize"]',37);assert.equal(saved().fontSize,37);
 s.click('[data-action="undo"]');assert.equal(saved().fontSize,44);s.click('[data-action="undo"]');assert.notEqual(saved().align,'center');
 s.click('[data-device="mobile"]');s.click(`[data-action="select-element"][data-id="${heading.id}"]`);s.click('[data-inspector-tab="style"]');chip('M').click();assert.equal(saved().fontSize,44);assert.equal(saved().responsive.mobile.fontSize,18);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('"Schnell einrichten" sets columns, gaps and alignment of a flex container through the inspector',async t=>{
 const flex=makeElement('flex-container'),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Layout',{elements:[flex]})]}),doc=await mountCanvas(s),saved=()=>s.stored().pages[0].sections[0].elements[0];
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${flex.id}"]`);
 const chip=label=>[...s.doc.querySelectorAll('#inspector .layout-quick [data-proxy]')].find(b=>b.textContent===label);
 assert.ok(s.doc.querySelector('#inspector .layout-quick'));assert.ok(s.doc.querySelector('#inspector details.inspector-fold[data-group="Weitere Layout-Einstellungen"]'));
 chip('3').click();assert.equal(saved().containerColumns,3);assert.equal(doc.querySelectorAll(`[data-element="${flex.id}"] [data-container-cell]`).length,3,'the canvas shows three columns');
 chip('L').click();assert.equal(saved().containerGap,32);assert.equal(saved().containerRowGap,32);
 s.click('#inspector [data-action="cells-align"][data-axis="vertical"][data-value="center"]');assert.equal(saved().containerAlign,'stretch','columns stay equal height');assert.deepEqual(saved().containerCells.map(c=>c.cellJustify),['center','center','center']);
 assert.equal(s.doc.querySelectorAll('#inspector .layout-quick .quick-label').length,[...s.doc.querySelectorAll('#inspector .layout-quick .quick-label')].filter(l=>l.textContent!=='Ausrichtung').length,'no second vertical alignment row');
 s.click('[data-action="undo"]');assert.notDeepEqual(s.stored().pages[0].sections[0].elements[0].containerCells?.map(c=>c.cellJustify),['center','center','center']);assert.deepEqual(s.errors,[]);
});

test('sections and columns get quick styling, and containers place the content of all columns at once',async t=>{
 const flex=makeElement('flex-container',{containerColumns:2}),title=makeElement('heading',{parentId:flex.id,slot:0}),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Schnell',{elements:[flex,title]})]}),doc=await mountCanvas(s),sec=()=>s.stored().pages[0].sections[0],get=()=>sec().elements[0];
 const chip=(text,scope='#inspector')=>[...s.doc.querySelectorAll(`${scope} .quick-chip`)].find(b=>b.textContent===text||b.title===text);
 s.click('[data-tab="layers"]');s.click('[data-action="select-section"]');s.click('[data-inspector-tab="style"]');
 assert.ok(s.doc.querySelector('#inspector .inspector-quick'));chip('96 px rundum').click();assert.equal(sec().padding,96);chip('Volle Breite').click();assert.equal(sec().kind,'full-width');
 assert.ok([...s.doc.querySelectorAll('#inspector details.inspector-fold')].every(d=>!d.open),'feintuning starts folded');
 s.click(`[data-layer-cell="${flex.id}:1"]`);assert.ok(s.doc.querySelector('#inspector .cell-quick'));chip('Unten','#inspector .cell-quick').click();assert.equal(get().containerCells.find(c=>c.slot===1).cellJustify,'flex-end');
 s.click('[data-inspector-tab="style"]');chip('16 px rundum').click();assert.equal(get().containerCells.find(c=>c.slot===1).padding,16);assert.equal(get().padding??0,0,'the container itself is untouched');
 s.click(`[data-action="select-element"][data-id="${flex.id}"]`);s.click('#inspector [data-action="cells-align"][data-axis="vertical"][data-value="center"]');
 assert.deepEqual(get().containerCells.map(c=>c.cellJustify),['center','center']);s.click('#inspector [data-action="cells-align"][data-axis="horizontal"][data-value="center"]');assert.deepEqual(get().containerCells.map(c=>c.cellAlign),['center','center']);assert.deepEqual(get().containerCells.map(c=>c.align),['center','center'],'text is centered along with the elements');
 s.click('[data-action="undo"]');assert.notDeepEqual(s.stored().pages[0].sections[0].elements[0].containerCells.map(c=>c.cellAlign),['center','center']);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('accordion, tabs and modal are added from texts and edited like the free slider',async t=>{
 const s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Panels',{elements:[]})]}),doc=await mountCanvas(s),elements=()=>s.stored().pages[0].sections[0].elements;
 s.click('[data-palette-group="text"] [data-action="add-element"][data-type="accordion"]');const acc=elements().at(-1);assert.equal(acc.panelMode,'accordion');assert.ok(doc.querySelector(`[data-element="${acc.id}"] .site-accordion`));
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${acc.id}"]`);
 assert.match(s.doc.querySelector('#inspector').textContent,/Eintrag hinzufügen/);s.click('#inspector [data-action="content-slide-add"]');assert.equal(elements().find(e=>e.id===acc.id).containerCells.at(-1).name,'Eintrag 4');
 s.click(`[data-action="select-element"][data-id="${acc.id}"]`);s.click('#inspector [data-field="element.accordionSingle"]');assert.equal(elements().find(e=>e.id===acc.id).accordionSingle,true);
 s.click('[data-action="select-section"]');s.click('[data-tab="elements"]');s.click('[data-palette-group="text"] [data-action="add-element"][data-type="modal"]');const modal=elements().at(-1);s.click('[data-tab="layers"]');assert.equal(modal.panelMode,'modal');
 s.click(`[data-action="select-element"][data-id="${modal.id}"]`);s.set('#inspector [data-field="element.modalLabel"]','Jetzt ansehen');assert.equal(elements().find(e=>e.id===modal.id).modalLabel,'Jetzt ansehen');assert.equal(doc.querySelector(`[data-element="${modal.id}"] [data-modal-open]`).textContent,'Jetzt ansehen');
 assert.equal(s.doc.querySelector('#inspector [data-action="content-slide-add"]'),null,'a modal has one window');
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('accordion headers and content are styled with quick chips and exact colors',async t=>{
 const acc=makeElement('accordion'),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Akk',{elements:[acc]})]}),doc=await mountCanvas(s),get=()=>s.stored().pages[0].sections[0].elements[0];
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${acc.id}"]`);s.click('[data-inspector-tab="style"]');
 const row=label=>[...s.doc.querySelectorAll('#inspector .quick-row')].find(r=>r.querySelector('.quick-label').textContent===label);
 assert.ok(row('Kopfzeile')&&row('Inhalt · Text'));row('Kopfzeile').querySelectorAll('.quick-swatch')[1].click();assert.ok(get().panelHeaderBackground,'a palette color for the header');
 row('Inhalt').querySelector('[data-quick-more]').click();s.set('#inspector [data-quick-custom="element.panelContentBackground"] input.theme-hex','#fff7ee');assert.equal(get().panelContentBackground,'#fff7ee');
 assert.match(doc.querySelector(`[data-element="${acc.id}"] .accordion-panel`).getAttribute('style'),/background:#fff7ee/);
 [...row('Ecken').querySelectorAll('.quick-chip')].find(b=>b.title==='12 px').click();assert.equal(get().panelRadius,12);
 assert.ok(s.doc.querySelector('#inspector details.inspector-fold[data-group="Einträge"]'));assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('a fine-tuning group stays open when its options are used and columns get four corners',async t=>{
 const flex=makeElement('flex-container'),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('F',{elements:[flex]})]}),doc=await mountCanvas(s),get=()=>s.stored().pages[0].sections[0].elements[0];
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${flex.id}"]`);s.click('[data-inspector-tab="style"]');
 const fold=name=>s.doc.querySelector(`#inspector details.inspector-fold[data-group="${name}"]`);fold('Rahmen').open=true;fold('Rahmen').dispatchEvent(new s.window.Event('toggle'));
 s.click('#inspector [data-field="element.frameEnabled"]');assert.equal(get().frameEnabled,true);assert.equal(fold('Rahmen').open,true,'the group stays open after the change');
 assert.match(fold('Schatten').textContent,/Containerschatten/);
 s.click(`[data-layer-cell="${flex.id}:0"]`);s.click('[data-inspector-tab="style"]');assert.equal(fold('Rahmen').open,false,'a new target starts folded');
 assert.ok(fold('Rundungen').querySelector('[data-field="element.radiusMode"]'));s.set('#inspector [data-field="element.radiusMode"]','individual');s.set('#inspector [data-field="element.radiusTopLeft"]',24);
 assert.equal(get().containerCells[0].radiusTopLeft,24);assert.match(doc.querySelector(`.layout-cell-${flex.id}-0`).getAttribute('style'),/border-radius:24px 0px 0px 0px/);assert.match(fold('Schatten').textContent,/Spaltenschatten/);
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('changed fine-tuning groups show a dot and reset to the standard in one undoable step',async t=>{
 const heading=makeElement('heading'),s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('D',{elements:[heading]})]}),doc=await mountCanvas(s),get=()=>s.stored().pages[0].sections[0].elements[0];
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${heading.id}"]`);s.click('[data-inspector-tab="style"]');
 const fold=name=>s.doc.querySelector(`#inspector details.inspector-fold[data-group="${name}"]`);assert.equal(s.doc.querySelectorAll('#inspector .fold-active').length,0,'a fresh element has no dots');
 [...s.doc.querySelectorAll('#inspector .quick-chip')].find(b=>b.title==='16 px rundum').click();assert.equal(get().padding,16);assert.ok(fold('Abstände').querySelector('.fold-active'));
 s.click('#inspector details[data-group="Abstände"] .fold-reset');assert.equal(get().padding,0);assert.equal(fold('Abstände').querySelector('.fold-active'),null);
 s.click('[data-action="undo"]');assert.equal(s.stored().pages[0].sections[0].elements[0].padding,16);assert.deepEqual(s.errors,[]);
});

test('opening hours are added from the toolbox and edited in the inspector with undo',async t=>{
 const s=await studio(t,{prepare:p=>p.pages[0].sections=[makeSection('Zeiten',{elements:[]})]}),doc=await mountCanvas(s),get=()=>s.stored().pages[0].sections[0].elements.at(-1);
 const add=s.doc.querySelector('[data-action="add-element"][data-type="hours"]');add.closest('details').open=true;add.click();assert.equal(get().type,'hours');
 s.click('[data-tab="layers"]');s.click(`[data-action="select-element"][data-id="${get().id}"]`);
 s.set('#inspector [data-hours="state"]','BY');assert.equal(get().hoursState,'BY');assert.match(doc.querySelector(`[data-element="${get().id}"] .opening-hours-note`).textContent,/Bayern/);
 s.set('#inspector [data-hours="week.0.ranges.0.from"]','08:00');s.click('#inspector [data-hours-action="copy-weekdays"][data-hours-target="week"]');assert.equal(get().hoursWeek[4].ranges[0].from,'08:00');
 s.click('#inspector [data-hours="summerEnabled"]');assert.equal(get().hoursSummerEnabled,true);assert.ok(doc.querySelector(`[data-element="${get().id}"] [data-hours-table="summer"]`));
 s.click('#inspector [data-hours-action="add-special"]');s.set('#inspector [data-hours="special.0.label"]','Betriebsferien');assert.equal(get().hoursSpecial[0].label,'Betriebsferien');
 assert.ok(doc.querySelector(`[data-element="${get().id}"] [data-hours-status]`),'the live status line is there');
 s.click('[data-action="undo"]');assert.equal(s.stored().pages[0].sections[0].elements.at(-1).hoursSpecial[0].label,'');
 assert.deepEqual(normalizeProject(s.stored()),s.stored());assert.deepEqual(s.errors,[]);
});

test('export links select individual missing alt texts and a linked empty page',async t=>{
 const s=await studio(t,{prepare:p=>{
  const image=()=>makeElement('image',{src:'data:image/png;base64,YQ==',alt:' '});
  p.pages[0].sections=[makeSection('Fotos',{elements:[image(),image()]})];
  p.pages.push({...p.pages[0],id:'empty-page',slug:'menues',name:'Menüs',sections:[makeSection('Leer')]});
  p.navigation.mode='auto';
 }});
 await mountCanvas(s);
 const targets=()=>[...s.doc.querySelectorAll('[data-warning-index]')];
 const images=()=>targets().filter(b=>b.textContent.includes('Alternativtext'));
 const open=()=>s.click('[data-action="export"]');
 open();
 assert.equal(images().length,2);
 assert.notEqual(images()[0].textContent,images()[1].textContent);
 images()[1].click();
 await new Promise(resolve=>setTimeout(resolve,80));
 assert.equal(s.doc.activeElement,s.find('[data-field="element.alt"]'));
 s.set('[data-field="element.alt"]','Wald');
 assert.equal(s.stored().pages[0].sections[0].elements[1].alt,'Wald');
 open();
 assert.equal(images().length,1);
 images()[0].click();
 s.click('[data-field="element.imageDecorative"]');
 assert.equal(normalizeProject(s.stored()).pages[0].sections[0].elements[0].imageDecorative,true);
 open();
 assert.equal(images().length,0);
 targets().find(b=>b.textContent.includes('Menüs')).click();
 assert.equal(s.find('#page-select').value,'empty-page');
 assert.deepEqual(s.errors,[]);
});

test('video layer names, keyboard focus and the media picker follow the selected film',async t=>{
 const film=makeElement('html-video',{name:'Video',title:'Erklärfilm: Fortschritt',mediaSrc:'https://example.org/movie.mp4'});
 const custom=makeElement('html-video',{name:'Mein Film',title:'Erklärfilm: Titel'});
 const s=await studio(t,{prepare:p=>{p.pages[0].sections=[makeSection('Filme',{elements:[custom,film]})]}});
 await mountCanvas(s);
 s.click('[data-tab="layers"]');
 const row=id=>s.find('[data-action="select-element"][data-id="'+id+'"]');
 assert.match(row(film.id).textContent,/Video · Fortschritt/);
 assert.doesNotMatch(row(custom.id).textContent,/Titel/);
 row(film.id).focus();
 row(film.id).click();
 assert.equal(s.doc.activeElement,row(film.id));
 assert.equal(s.find('.media-address').open,true);
 assert.equal(s.doc.querySelector('.content-hint'),null);
 const picker=s.find('[data-file-media="video"]');
 let opened=0;
 picker.click=()=>{opened++};
 s.click('[data-action="choose-file-media"]');
 assert.equal(opened,1);
 assert.equal(picker.dataset.targetId,film.id);
 assert.deepEqual(s.errors,[]);
});

test('a menu item added while a post layout is open links to the post',async t=>{
 const s=await studio(t,{prepare:p=>{p.news={title:'Aktuelles',posts:[{id:'owl',slug:'owl',title:'Waldpost',status:'published',body:'',sections:[makeSection('Beitrag',{elements:[makeElement('text',{text:'Hallo'})]})]}]};}});
 s.click('[data-tab="news"]');s.click('[data-action="news-design"][data-id="owl"]');
 assert.equal(s.find('#page-select').value,'post:owl');
 s.click('[data-tab="navigation"]');s.click('[data-action="nav-item-add"]');
 const item=s.stored().navigation.items.at(-1);
 assert.equal(item.type,'post');assert.equal(item.postId,'owl');assert.equal(item.pageId,'');
 assert.deepEqual(s.errors,[]);
});
