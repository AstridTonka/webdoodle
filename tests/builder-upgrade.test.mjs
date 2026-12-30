import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,makeSection,normalizeProject,renderPage,renderContent,websiteFiles,exportWebsiteFiles,makeHTML} from '../builder/core.mjs';
import {paletteMarkup} from '../builder/palette.mjs';
import {catalog} from '../builder/core.mjs';
import {bindSidebarResize} from '../builder/sidebar-resize.mjs';
import {contentUploadType} from '../builder/content-actions.mjs';
import {createAssetStore} from '../builder/asset-store.mjs';
import {resolveProjectAssets} from '../builder/file-media.mjs';
import {materialIcons,awesomeIcons} from '../builder/icon-catalog.mjs';
import {iconPicker,updateIconPicker,usedIconFonts} from '../builder/icons.mjs';
import {renderCookieNotice,gateExternalContent} from '../builder/consent.mjs';
import {bindConsent} from '../builder/consent-runtime.mjs';
import {scopeCustomCSS} from '../builder/custom-css.mjs';
import {pruneExportCSS} from '../builder/export-css.mjs';
import {bindFormAreas} from '../builder/form-area-runtime.mjs';
import {deliveryReady} from '../builder/form-area.mjs';
import {bindMotionEffects} from '../builder/motion-runtime.mjs';
import {motionSource} from '../builder/motion-source.mjs';

const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),tick=()=>new Promise(resolve=>setImmediate(resolve));
const projectWith=(...elements)=>{const project=newProject();project.pages[0].sections=[makeSection('Inhalte',{elements})];for(const key of ['desktopDisplay','tabletDisplay','mobileDisplay'])project.navigation[key]='links';return project;};
const localFetch=async url=>{const data=await readFile(url);return {ok:true,text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)};};

test('catalog offers one list, one table, one form and only the requested media elements',()=>{
 const dom=new JSDOM(paletteMarkup(catalog)),doc=dom.window.document;for(const type of ['list','table']){assert.equal(doc.querySelectorAll(`[data-type="${type}"]`).length,1);assert.ok(doc.querySelector(`[data-palette-group="text"] [data-type="${type}"]`));}assert.equal(doc.querySelector('[data-palette-group="data"]'),null);assert.equal(doc.querySelectorAll('[data-palette-group="form"] [data-type]').length,1);
 for(const type of ['html-canvas','html-svg','html-source','html-track','html-iframe','html-ul','html-table','input-email','html-select'])assert.equal(doc.querySelector(`[data-type="${type}"]`),null);
 for(const type of ['pdf','embed','icon','html-video','html-audio'])assert.ok(doc.querySelector(`[data-palette-group="media"] [data-type="${type}"]`));dom.window.close();
});

test('sidebars resize by keyboard and pointer, clamp widths and remember editor preferences',()=>{
 const dom=new JSDOM('<div class="studio-workspace"><aside id="left-panel"></aside><aside id="inspector"></aside></div>',{url:'https://studio.example'}),doc=dom.window.document;let refreshes=0;bindSidebarResize(doc,{onResize:()=>refreshes++});const handle=doc.querySelector('[data-sidebar-resize="left"]');
 handle.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));assert.equal(handle.getAttribute('aria-valuenow'),'252');handle.dispatchEvent(new dom.window.MouseEvent('pointerdown',{button:0,clientX:250}));handle.dispatchEvent(new dom.window.MouseEvent('pointermove',{clientX:280}));handle.dispatchEvent(new dom.window.MouseEvent('pointerup'));assert.equal(handle.getAttribute('aria-valuenow'),'282');assert.equal(JSON.parse(dom.window.localStorage.getItem('webdoodle-sidebar-widths')).left,282);handle.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'End',bubbles:true}));assert.ok(Number(handle.getAttribute('aria-valuenow'))<=540);assert.ok(refreshes>3);dom.window.close();
});

test('PDF and download uploads validate, hydrate local references and export files with responsive viewers',async()=>{
 const pdf=Object.assign(new Blob(['%PDF-1.7\nexample'],{type:'application/pdf'}),{name:'Handbuch.pdf'});assert.equal(await contentUploadType(pdf,'document'),'application/pdf');await assert.rejects(()=>contentUploadType(Object.assign(new Blob(['wrong']),{name:'wrong.pdf'}),'document'),/gültiges PDF/);await assert.rejects(()=>contentUploadType(Object.assign(new Blob(['x']),{name:'run.exe'}),'download'));
 const readData=async blob=>`data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`,store=createAssetStore({indexedDB:null,Blob,readData,URL:{createObjectURL:()=> 'blob:pdf-preview',revokeObjectURL(){}}}),ref=await store.put(pdf,'application/pdf');const p=projectWith(makeElement('embed',{embedMode:'pdf',documentSrc:ref,documentFileName:'Handbuch.pdf'}),makeElement('download',{downloadSrc:ref,downloadFileName:'Handbuch.pdf',label:'Handbuch herunterladen'}));
 assert.deepEqual(normalizeProject(p),p);const dom=new JSDOM(renderPage(p,p.pages[0],true));await store.hydrate(dom.window.document);assert.equal(dom.window.document.querySelector('.content-pdf iframe').src,'blob:pdf-preview');assert.equal(dom.window.document.querySelector('a[download]').href,'blob:pdf-preview');dom.window.close();
 const snapshot=await resolveProjectAssets(p,ref=>store.data(ref)),files=websiteFiles(snapshot,css,''),html=files['index.html'];assert.ok(files['Downloads/Handbuch.pdf']);assert.ok(html.includes('Downloads/Handbuch.pdf'));assert.ok(!html.includes('asset:'));assert.ok(!html.includes('data-replace-media'));assert.match(files['css/site.css'],/\.content-pdf/);store.destroy();
});

test('YouTube and Maps iframe codes ignore fixed provider widths and export responsive aspect ratios',()=>{
 for(const url of ['https://www.youtube-nocookie.com/embed/abc','https://www.google.com/maps/embed?pb=example']){const e=makeElement('embed',{embedRatio:'16/9',htmlContent:`<iframe width="900" height="800" src="${url}"></iframe>`}),dom=new JSDOM(renderContent(e,newProject().settings)),frame=dom.window.document.querySelector('iframe');assert.equal(frame.src,url);assert.equal(frame.hasAttribute('width'),false);assert.equal(frame.parentElement.style.aspectRatio,'16/9');assert.ok(frame.hasAttribute('allowfullscreen'));dom.window.close();}
});

test('icon catalogs use supplied fonts, searchable previews and export only used font variants',async()=>{
 assert.ok(materialIcons.length>4000);assert.ok(awesomeIcons.length>2000);const icon=makeElement('icon',{iconLibrary:'awesome',iconVariant:'brands',iconName:'github',color:'#123456',background:'#eeeeee'}),dom=new JSDOM(iconPicker(icon)),root=dom.window.document.querySelector('[data-icon-picker]');updateIconPicker(root);assert.equal(root.querySelectorAll('[data-icon-choose]').length,12);root.querySelector('[data-icon-search]').value='github';updateIconPicker(root);assert.ok(root.querySelector('[data-icon-choose="github"]'));dom.window.close();
 const p=projectWith(icon);assert.equal(usedIconFonts(p).length,1);const files=await exportWebsiteFiles(p,css,'',{fetcher:localFetch});assert.ok(files['assets/fonts/icons/awesome-brands.woff2']);assert.equal(files['assets/fonts/icons/material-outlined.ttf'],undefined);assert.ok(files['assets/fonts/icons/awesome-LICENSE.txt']);assert.ok(files['css/site.css'].includes('../assets/fonts/icons/awesome-brands.woff2'));
});

test('cookie wall blocks scrolling and external embeds until consent, supports refusal and withdrawal',()=>{
 const s={...newProject().settings,cookieNoticeEnabled:true},html=gateExternalContent('<div class="site-root"><main><iframe src="https://www.google.com/maps/embed"></iframe><iframe src="data:application/pdf;base64,YQ=="></iframe></main>'+renderCookieNotice(s)+'</div>',s),dom=new JSDOM(html,{url:'https://example.org'}),doc=dom.window.document;doc.body.style.overflow='clip';bindConsent(doc);
 assert.equal(doc.body.style.overflow,'hidden');assert.equal(doc.querySelector('main').inert,true);assert.equal(doc.querySelector('iframe').hasAttribute('src'),false);assert.ok(doc.querySelectorAll('iframe')[1].src.startsWith('data:'));
 doc.querySelector('[data-consent-choice="necessary"]').click();assert.equal(doc.body.style.overflow,'clip');assert.equal(doc.querySelector('iframe').hasAttribute('src'),false);assert.equal(doc.querySelector('[data-consent-wall]').hidden,true);
 doc.querySelector('[data-consent-settings]').click();assert.equal(doc.body.style.overflow,'hidden');doc.querySelector('[data-consent-choice="all"]').click();assert.ok(doc.querySelector('iframe').src.includes('google.com'));assert.equal(doc.querySelector('[data-consent-placeholder]').hidden,true);
 doc.querySelector('[data-consent-settings]').click();doc.querySelector('[data-consent-choice="necessary"]').click();assert.equal(doc.querySelector('iframe').hasAttribute('src'),false);assert.equal(doc.body.style.overflow,'clip');dom.window.close();
});

test('list and table styling, markers, cell structure and custom CSS stay scoped through import/export',()=>{
 const list=makeElement('list',{text:'Eins\nZwei',listStyle:'icon',listMarkerColor:'#ff0000',listIconName:'favorite',listColumns:2}),table=makeElement('table',{text:'A\tB\n1\t2',tableHeaderBackground:'#123456',tableCellPadding:20}),p=projectWith(list,table);list.customCSS='&:is(:hover,:focus) { opacity: .7; } @media(max-width: 600px) { & li { font-size: 14px; } }';assert.deepEqual(normalizeProject(p),p);
 const files=websiteFiles(p,css,''),dom=new JSDOM(files['index.html']);assert.equal(dom.window.document.querySelectorAll('li>.wd-icon').length,2);assert.equal(dom.window.document.querySelectorAll('table th').length,2);assert.equal(dom.window.document.querySelectorAll('table td').length,2);assert.ok(!files['index.html'].includes('data-table-action'));assert.match(files['css/site.css'],/\.el-list-1:is\(:hover,:focus\)/);assert.ok(!files['css/site.css'].includes('raster-'));assert.ok(files['css/site.css'].includes('--list-marker: #ff0000'));dom.window.close();
 assert.throws(()=>scopeCustomCSS('@import "https://example.org/x.css";','.element'));assert.throws(()=>scopeCustomCSS('& { color: red;','.element'));assert.equal(scopeCustomCSS('color: red;','.element'),'.element{color: red;}');
});

test('form export with an external service uses public HTTPS delivery and exports no server credentials or PHP',()=>{
 const e=makeElement('form'),p=projectWith(e);Object.assign(p.settings,{formSiteURL:'https://example.org',formDeliveryMode:'endpoint',formEndpoint:'https://formspree.io/f/abcdefgh'});assert.ok(deliveryReady(p.settings));assert.deepEqual(normalizeProject(p),p);
 const files=websiteFiles(p,css,'');assert.ok(!Object.keys(files).some(name=>name.endsWith('.php')));assert.ok(files['FORMULARVERSAND.txt'].includes('Empfänger-E-Mail'));assert.ok(files['index.html'].includes('action="https://formspree.io/f/abcdefgh"'));assert.ok(files['index.html'].includes('name="subject"'));assert.ok(!files['index.html'].includes('mailto:'));assert.ok(files['js/site.js'].includes('bindFormAreas'));assert.equal(files['styles.css'],undefined);assert.equal(files['script.js'],undefined);
 p.settings.formEndpoint='http://example.org/send';assert.equal(deliveryReady(p.settings),false);p.settings.formEndpoint='https://private:password@example.org/send';assert.equal(deliveryReady(p.settings),false);p.settings.formEndpoint='https://forms.example.org/send';assert.ok(deliveryReady(p.settings));
 // Projects saved with the former default but without a service fall back to PHP delivery.
 assert.equal(normalizeProject({...p,settings:{...p.settings,formDeliveryMode:'formspree',formEndpoint:''}}).settings.formDeliveryMode,'php');
});

test('form runtime sends HTTPS FormData, rejects unconfirmed success and reports real errors',async()=>{
 const e=makeElement('form'),p=projectWith(e);Object.assign(p.settings,{formDeliveryMode:'endpoint',formEndpoint:'https://formspree.io/f/abcdefgh'});const dom=new JSDOM(renderContent(e,p.settings),{url:'https://example.org'}),doc=dom.window.document,form=doc.querySelector('form');form.reportValidity=()=>true;let result={success:false,message:'Versand fehlgeschlagen'},ok=false;const calls=[];
 dom.window.fetch=async(url,options)=>{calls.push({url,options});return {ok,json:async()=>result};};bindFormAreas(doc);const submit=async()=>{form.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await tick();};await submit();assert.equal(doc.querySelector('.form-status').textContent,'Versand fehlgeschlagen');assert.equal(doc.querySelector('[type=submit]').disabled,false);
 ok=true;result={};await submit();assert.ok(!doc.querySelector('.form-status').textContent.includes('Danke'));result={ok:true};await submit();assert.ok(doc.querySelector('.form-status').textContent.includes('Danke'));assert.equal(calls.length,3);assert.equal(calls[0].url,p.settings.formEndpoint);assert.equal(calls[0].options.credentials,'omit');assert.equal(calls[0].options.body.get('_token'),null);assert.equal(calls[0].options.body.get('_gotcha'),'');assert.equal(calls[0].options.headers.Accept,'application/json');dom.window.close();
});

test('Motion ships locally only when used, honors triggers and reduced movement',()=>{
 const p=projectWith(makeElement('text',{animation:'spring',motionTrigger:'click',motionDuration:1200,motionBounce:40})),files=websiteFiles(p,css,'');assert.ok(files['js/site.js'].includes('WebdoodleMotion'));assert.ok(files['js/MOTION-LICENSE.txt']);assert.ok(!files['index.html'].includes('anim-spring'));const dom=new JSDOM(files['index.html'],{runScripts:'outside-only'});dom.window.eval(motionSource);assert.equal(typeof dom.window.WebdoodleMotion.animate,'function');const calls=[];dom.window.WebdoodleMotion={animate:(...args)=>{calls.push(args);return {stop(){}};},spring:()=>{}};let reduced=false;dom.window.matchMedia=()=>({matches:reduced});const binding=bindMotionEffects(dom.window.document),node=dom.window.document.querySelector('[data-motion]');node.click();assert.equal(calls.length,1);assert.equal(calls[0][2].duration,1.2);assert.equal(calls[0][2].bounce,.4);reduced=true;node.click();assert.equal(calls.length,1);binding.destroy();dom.window.close();
 const plain=websiteFiles(projectWith(makeElement('text')),css,'');assert.ok(!plain['js/site.js']?.includes('WebdoodleMotion'));
});

test('CSS pruning removes unrelated library components but preserves dynamic player states and custom selectors',()=>{
 const dom=new JSDOM(''),source='.unused{color:red}.media-player.is-playing .media-icon-pause{display:block}.media-player input[type=range]::-webkit-slider-thumb{background:red}@media(max-width:700px){.unused{color:blue}.media-player{width:100%}}.raster-element-a:hover{opacity:.7}',html='<div class="media-player"><span class="media-icon-pause"></span><input type="range"></div>';
 const result=pruneExportCSS(source,html,{DOMParser:dom.window.DOMParser});assert.ok(!result.includes('.unused'));assert.ok(result.includes('.is-playing'));assert.ok(result.includes('::-webkit-slider-thumb'));assert.ok(result.includes('.raster-element-a:hover'));
 const p=projectWith(makeElement('text')),markup=renderPage(p,p.pages[0]),pruned=pruneExportCSS(css,markup,{DOMParser:dom.window.DOMParser});assert.ok(pruned.length<css.length*.75,`${pruned.length} / ${css.length}`);dom.window.close();
});

test('table can turn its last row into a footer and set its own text color',()=>{
 const table=makeElement('table',{text:'Posten\tBetrag\nKaffee\t3\nKuchen\t4\nSumme\t7',tableFooter:true,tableTextColor:'#224466',tableStripeTextColor:'#ffffff'}),p=projectWith(table);
 assert.deepEqual(normalizeProject(p),p);
 const doc=new JSDOM(renderPage(p,p.pages[0])).window.document,html=doc.querySelector('.content-author-table');
 assert.deepEqual([...html.querySelectorAll('thead th')].map(cell=>cell.textContent),['Posten','Betrag']);
 assert.deepEqual([...html.querySelectorAll('tbody tr')].map(row=>row.cells[0].textContent),['Kaffee','Kuchen']);
 assert.deepEqual([...html.querySelectorAll('tfoot td')].map(cell=>cell.textContent),['Summe','7']);
 assert.match(doc.body.innerHTML+[...doc.querySelectorAll('style')].map(style=>style.textContent).join(''),/--table-color:#224466/);
 assert.match(doc.body.innerHTML+[...doc.querySelectorAll('style')].map(style=>style.textContent).join(''),/--table-stripe-color:#ffffff/);
 // Without a body row left, nothing is moved into the footer.
 const single=projectWith(makeElement('table',{text:'Nur Kopf',tableFooter:true})),only=new JSDOM(renderPage(single,single.pages[0])).window.document;
 assert.equal(only.querySelector('tfoot'),null);
 assert.equal(only.querySelector('thead th').textContent,'Nur Kopf');
});
