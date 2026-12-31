import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newChromeLayout,newChromeBlock,normalizeChromeLayout,chromeLink} from '../builder/site-chrome.mjs';
import {newProject,normalizeProject,renderPage,websiteFiles,makeHTML,exportWebsiteFiles} from '../builder/core.mjs';
import {bindNavigation} from '../builder/navigation-runtime.mjs';
import {chromeLinkIcon} from '../builder/chrome-links.mjs';
import {googleFontURL} from '../builder/google-fonts.mjs';
const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
const project=()=>{const p=newProject('blank');Object.assign(p.settings,{brand:'Mein Studio',siteHeaderEnabled:true,siteFooterEnabled:true,headerBuilder:newChromeLayout('header'),footerBuilder:newChromeLayout('footer')});return p;};

test('social icons and language flags retain accessible link names and export their offline assets',async()=>{
 const p=project(),row=p.settings.headerBuilder.rows[0];
 row.zones.center.push({...newChromeBlock('social','social-links'),linkDisplay:'icons',links:[{text:'Instagram',href:'https://www.instagram.com/studio',icon:'auto'},{text:'E-Mail',href:'mailto:studio@example.org'},{text:'Versteckt',href:'https://facebook.com/studio',visible:false}]});
 row.zones.center.push({...newChromeBlock('languages','languages'),links:[{text:'Deutsch',href:'index.html',icon:'flag:de'},{text:'English',href:'en/index.html',icon:'flag:gb'}]});
 row.zones.center.push({...newChromeBlock('icon','contact-icon'),text:'Anrufen',href:'tel:+493012345',icon:'phone'});
 const fetcher=async url=>{const bytes=await readFile(url);return {ok:true,text:async()=>bytes.toString('utf8'),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
 const clean=normalizeProject(p),files=await exportWebsiteFiles(clean,css,'',{fetcher}),dom=new JSDOM(files['index.html']),doc=dom.window.document;
 const social=doc.querySelector('[data-chrome-item="social-links"]');assert.ok(social.querySelector('.wd-icon[aria-hidden="true"]'));assert.ok(social.querySelector('a[href^="mailto:"] svg'));assert.equal(social.querySelectorAll('a').length,2);assert.ok(social.querySelector('.chrome-link-label-hidden').textContent.includes('Instagram'));
 assert.equal(doc.querySelectorAll('.chrome-flag').length,2);assert.equal(doc.querySelector('a[href="en/index.html"]').textContent,'English');assert.equal(doc.querySelector('a[href="en/index.html"]').hasAttribute('target'),false);assert.equal(doc.querySelector('a[href^="tel:"]').textContent,'Anrufen');
 assert.ok(files['assets/fonts/icons/awesome-brands.woff2']);assert.match(files['css/site.css'],/Webdoodle-awesome-brands/);assert.match(files['css/site.css'],/chrome-link-label-hidden/);dom.window.close();
 assert.equal(chromeLinkIcon({href:'https://instagram.com.evil.example/foo'}),'external');assert.equal(chromeLinkIcon({href:'https://x.com/studio'}),'awesome:brands:twitter');assert.equal(chromeLinkIcon({href:'https://youtube.com/studio',icon:'none'}),'');
});

test('individual chrome styles survive device overrides and reject unsafe style or icon data',()=>{
 const p=project(),row=p.settings.footerBuilder.rows[0],block={...newChromeBlock('button','styled-button'),style:{color:'#abcdef',background:'#123456',fontSize:22,paddingX:18,radius:12},responsive:{mobile:{fontSize:16,paddingX:8}}};row.zones.center.push(block);
 assert.deepEqual(normalizeProject(p),p);const files=websiteFiles(p,css,''),dom=new JSDOM(files['index.html']);assert.match(files['css/site.css'],/--chrome-block-fontSize-desktop:\s*22px/);assert.match(files['css/site.css'],/--chrome-block-fontSize-mobile:\s*16px/);assert.match(files['css/site.css'],/--chrome-block-color-mobile:\s*#abcdef/);const exported=dom.window.document.querySelector('[data-chrome-item="styled-button"]');assert.ok(exported.matches('[data-chrome-style~="fontSize"][data-chrome-style~="color"]'));assert.equal(exported.hasAttribute('style'),false);assert.match(files['css/site.css'],/\[data-chrome-style~=fontSize\]/);dom.window.close();
 Object.assign(block.style,{color:'red;display:none',fontSize:999,align:'url(evil)'});block.responsive.mobile.background='expression(bad)';row.zones.right.push({...newChromeBlock('icon','unsafe-icon'),icon:'flag:de" onload="bad()'});
 const safe=normalizeChromeLayout(p.settings.footerBuilder,'footer');assert.equal(safe.rows[0].zones.center[0].style.color,undefined);assert.equal(safe.rows[0].zones.center[0].style.fontSize,96);assert.equal(safe.rows[0].zones.center[0].style.align,undefined);assert.equal(safe.rows[0].zones.right.at(-1).icon,'auto');
});

test('chrome layouts normalize safely, limit blocks, and keep old projects on their original rendering',()=>{
 const old=newProject();assert.equal(old.settings.headerBuilder,null);assert.equal(old.settings.footerBuilder,null);assert.ok(!renderPage(old,old.pages[0]).includes('data-chrome-kind'));
 const p=project();assert.deepEqual(normalizeProject(p),p);
 const dirty=newChromeLayout();dirty.rows[0].zones.left=Array.from({length:50},()=>({...newChromeBlock('button','same'),href:'javascript:alert(1)',text:'<script>bad()</script>'}));dirty.rows[0].background='red;position:fixed';dirty.rows[0].zones.left.push(newChromeBlock('menu','second-menu'));
 const clean=normalizeChromeLayout(dirty),blocks=clean.rows.flatMap(row=>Object.values(row.zones).flat());assert.ok(blocks.length<=36);assert.equal(new Set(blocks.map(block=>block.id)).size,blocks.length);assert.ok(blocks.filter(block=>block.type==='menu').length<=1);assert.equal(clean.rows[0].background,'');assert.equal(blocks[0].href,'');
 for(const value of ['javascript:alert(1)','//evil.example','https://user:password@example.org','x" onclick="bad()','data:text/html,bad'])assert.equal(chromeLink(value),'');
 for(const value of ['#kontakt','kontakt.html','/impressum.html','https://example.org/','mailto:team@example.org','tel:+493012345'])assert.ok(chromeLink(value));
 assert.equal(normalizeChromeLayout([]),null);
});

test('custom headers and footers export one area each, links, logos and responsive values on every page',t=>{
 const p=project(),top=p.settings.headerBuilder.rows[0];top.visible.desktop=true;top.background='#123456';top.zones.center.push({...newChromeBlock('text','intro'),text:'Hallo <b>Welt</b>'});
 const row=p.settings.footerBuilder.rows[0];row.responsive.mobile={layout:'stack',paddingY:30};row.zones.center.push({...newChromeBlock('social','socials'),links:[{text:'Impressum',href:'impressum.html'}]});
 p.pages.push({...structuredClone(p.pages[0]),id:'second',name:'Kontakt',slug:'kontakt'});
 const files=websiteFiles(p,css,'');
 for(const page of ['index.html','kontakt.html']){
  const dom=new JSDOM(files[page]);t.after(()=>dom.window.close());const doc=dom.window.document;
  assert.equal(doc.querySelectorAll('[data-chrome-kind]').length,2);assert.equal(doc.querySelectorAll('.chrome-row').length,2);assert.equal(doc.querySelectorAll('#site-navigation-panel').length,1);
  assert.equal(doc.querySelector('[data-chrome-item="intro"]').textContent,'Hallo <b>Welt</b>');assert.equal(doc.querySelector('[data-chrome-item="intro"] b'),null);
  assert.ok(doc.querySelector('footer a[href="impressum.html"]'));assert.ok(doc.querySelector('footer').textContent.includes(String(new Date().getFullYear())));assert.ok(!doc.querySelector('footer').textContent.includes('{brand}'));
  assert.equal(doc.querySelector('footer [data-chrome-row="main"]').dataset.layoutMobile,'stack');assert.equal(doc.querySelector('[data-edit-chrome]'),null);assert.ok(!doc.querySelector('[data-chrome-device]'));
 }
 assert.match(files['css/site.css'],/chrome-row-inner/);assert.match(files['css/site.css'],/--chrome-y-mobile: 30px/);assert.match(files['css/site.css'],/data-chrome-device/);
 const edit=new JSDOM(renderPage(p,p.pages[0],true,null,'mobile'));t.after(()=>edit.window.close());assert.equal(edit.window.document.querySelector('[data-chrome-kind="header"]').dataset.chromeDevice,'mobile');assert.equal(edit.window.document.querySelectorAll('[data-edit-chrome]').length,2);
 assert.ok(makeHTML(p,p.pages[0],css,'').includes('bindNavigation'));
});

test('custom header menus retain toggle behavior, keyboard support and safe focus when hidden on mobile',t=>{
 const p=project(),dom=new JSDOM(renderPage(p,p.pages[0],true,null,'mobile'),{pretendToBeVisual:true});t.after(()=>dom.window.close());const doc=dom.window.document,controller=bindNavigation(doc,{device:'mobile'});
 const toggle=doc.querySelector('[data-nav-toggle]');toggle.click();assert.equal(toggle.getAttribute('aria-expanded'),'true');doc.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(toggle.getAttribute('aria-expanded'),'false');controller.destroy();
 p.settings.headerBuilder.rows[0].zones.right[0].visible.mobile=false;
 doc.body.innerHTML=renderPage(p,p.pages[0],true,null,'mobile');const hidden=bindNavigation(doc,{device:'mobile',open:true});assert.equal(doc.querySelector('[data-nav-toggle]').getAttribute('aria-expanded'),'false');assert.equal(doc.body.style.overflow,'');hidden.destroy();
 p.settings.headerBuilder.rows[0].zones.right=[];p.navigation.sticky=true;p.navigation.hideOnScroll=true;doc.body.innerHTML=renderPage(p,p.pages[0],true,null,'mobile');let scroll=0;
 const without=bindNavigation(doc,{device:'mobile',getScrollPosition:()=>scroll});scroll=300;dom.window.dispatchEvent(new dom.window.Event('scroll'));assert.ok(doc.querySelector('header').classList.contains('is-scroll-hidden'));without.destroy();
});

test('older multi-row configurations merge into one area without losing blocks or device visibility',()=>{
 const layout=newChromeLayout(),main=layout.rows[0],top={...structuredClone(main),id:'top',visible:{desktop:true,tablet:false,mobile:false},zones:{left:[{...newChromeBlock('text','top-text'),text:'Kontakt'}],center:[],right:[]}};
 layout.rows=[top,main];const normalized=normalizeChromeLayout(layout);assert.equal(normalized.rows.length,1);assert.deepEqual(normalized.rows[0].zones.left.map(item=>item.id),['top-text','header-brand']);assert.equal(normalized.rows[0].zones.left[0].visible.mobile,false);assert.equal(normalized.rows[0].zones.left[1].visible.mobile,true);assert.deepEqual(normalizeChromeLayout(normalized),normalized);
 const stack=newChromeLayout();stack.rows[0].leftFlow='column';stack.rows[0].responsive.mobile={leftFlow:'row'};assert.deepEqual(normalizeChromeLayout(stack),stack);
});

test('header menu uses design or searched fonts per device, loads them and rejects unknown ones',()=>{
 const p=project(),menu=Object.values(p.settings.headerBuilder.rows[0].zones).flat().find(block=>block.type==='menu');
 Object.assign(menu,{style:{fontFamily:'h1'},responsive:{mobile:{fontFamily:'button'}}});assert.deepEqual(normalizeProject(p),p);
 const dom=new JSDOM(renderPage(p,p.pages[0])),item=dom.window.document.querySelector(`[data-chrome-item="${menu.id}"]`);
 assert.equal(item.style.getPropertyValue('--chrome-block-fontFamily-desktop'),'var(--h1-font)');assert.equal(item.style.getPropertyValue('--chrome-block-fontFamily-mobile'),'var(--font-button)');dom.window.close();
 Object.assign(menu.style,{fontFamily:'google-lora',fontWeight:700});assert.deepEqual(normalizeProject(p),p);const lora=renderPage(p,p.pages[0]);assert.match(lora,/--chrome-block-fontFamily-desktop:&quot;Lora&quot;/);
 assert.ok(googleFontURL(p.settings).includes('family=Lora:'));p.settings.siteHeaderEnabled=false;assert.ok(!googleFontURL(p.settings).includes('Lora'));p.settings.siteHeaderEnabled=true;
 menu.style.fontFamily='Arial;display:none';menu.responsive.mobile.fontFamily='google-gibtesnicht';
 const safe=Object.values(normalizeChromeLayout(p.settings.headerBuilder,'header').rows[0].zones).flat().find(block=>block.type==='menu');assert.equal(safe.style.fontFamily,undefined);assert.equal(safe.responsive.mobile?.fontFamily,undefined);
});

test('a header without a middle zone shares its width by content, a filled middle and the footer stay symmetric',t=>{
 const rule=css.match(/\.site-root ([^{}]*zone-center:empty\)\))\{grid-template-columns:auto 0 auto\}/);assert.ok(rule);
 assert.match(rule[1],/^:where\(\.site-header\) \.chrome-row-inner:where\(/);
 const zones=fill=>{const p=project();if(fill)p.settings.headerBuilder.rows[0].zones.center.push({...newChromeBlock('text','middle'),text:'Mitte'});const dom=new JSDOM(websiteFiles(p,css,'')['index.html']);t.after(()=>dom.window.close());return dom.window.document;};
 const empty=zones(false),filled=zones(true);
 assert.equal(empty.querySelector('.site-header .chrome-row-inner > .chrome-zone-center').childNodes.length,0);
 assert.ok(filled.querySelector('.site-header .chrome-row-inner > .chrome-zone-center').childNodes.length);
});
