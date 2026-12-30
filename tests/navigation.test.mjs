import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,normalizeProject,clone,makeSection,renderPage,websiteFiles,makeHTML,projectWarnings} from '../builder/core.mjs';
import {normalizeNavigation,newNavigation,navigationItems,resolveNavItem,sectionAnchor,setNavigationValue,navigationView,navigationCSS,backgroundCSS} from '../builder/navigation.mjs';
import {bindNavigation,navigationRuntime} from '../builder/navigation-runtime.mjs';
import {anchorFromName,automaticSectionAnchor,fillAutomaticSectionAnchors,renameSection} from '../builder/section-anchors.mjs';
const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),runtime=await readFile(new URL('../builder/runtime.js',import.meta.url),'utf8');
const png='data:image/png;base64,'+btoa('navigation-image');
const item=(extra={})=>({id:'test-link',type:'page',pageId:'',sectionId:'',label:'',href:'',appearance:'link',newTab:false,...extra});

test('section names produce unique readable anchors while manual and legacy anchors stay stable',()=>{
 const p=newProject(),page=p.pages[0],manual=makeSection('Bestehend',{anchor:'ueber-uns'}),a=makeSection('Über uns'),b=makeSection('Über uns');page.sections=[manual,a,b];fillAutomaticSectionAnchors(page);
 assert.equal(a.anchor,'ueber-uns-2');assert.equal(b.anchor,'ueber-uns-3');assert.equal(anchorFromName('Größe, Öl & schöne Grüße!'),'groesse-oel-schoene-gruesse');assert.equal(anchorFromName('✨'),'abschnitt');
 renameSection(page,a,'Team & Café');assert.equal(a.anchor,'team-cafe');renameSection(page,manual,'Anderer Name');assert.equal(manual.anchor,'ueber-uns');assert.equal(automaticSectionAnchor(page,b),'ueber-uns-2');
 p.navigation.mode='custom';p.navigation.items=[item({type:'section',pageId:page.id,sectionId:a.id,buttonIcon:'',buttonIconPosition:'after'})];assert.equal(resolveNavItem(p,page,p.navigation.items[0]).href,'#team-cafe');const files=websiteFiles(p,css,runtime),doc=new JSDOM(files['index.html']).window.document;assert.ok(doc.getElementById('team-cafe'));assert.ok(doc.querySelector('a[href="#team-cafe"]'));assert.deepEqual(normalizeProject(p),p);
 const legacy=clone(p);delete legacy.pages[0].sections[0].anchorMode;const normalized=normalizeProject(legacy).pages[0].sections[0];assert.equal(normalized.anchorMode,'manual');assert.equal(normalized.anchor,'ueber-uns');
});

test('old projects migrate to editable navigation without changing content and round-trip',()=>{
 const p=newProject();assert.deepEqual(normalizeProject(p),p);delete p.navigation;const normalized=normalizeProject(p);assert.deepEqual(normalized.pages,p.pages);assert.deepEqual(normalized.navigation,newNavigation());assert.ok(navigationItems(normalized).some(i=>i.type==='section'));
});

test('navigation image scales and both menu axes survive normalization and responsive export',()=>{
 const p=newProject(),nav=p.navigation;
 Object.assign(nav,{desktopDisplay:'toggle',logoScale:150,toggleStyle:'image',toggleImage:png,toggleImageScale:200,menuAlign:'right',menuVerticalAlign:'bottom'});
 setNavigationValue(nav,'tablet','logoScale',75);setNavigationValue(nav,'tablet','toggleImageScale',125);setNavigationValue(nav,'tablet','menuAlign','center');setNavigationValue(nav,'tablet','menuVerticalAlign','top');
 assert.deepEqual(normalizeProject(p),p);
 const desktop=new JSDOM(renderPage(p,p.pages[0])).window.document.querySelector('[data-navigation]').style;
 assert.equal(desktop.getPropertyValue('--nav-logo-height'),'60px');assert.equal(desktop.getPropertyValue('--nav-logo-width'),'270px');assert.equal(desktop.getPropertyValue('--nav-toggle-image-size'),'56px');
 assert.equal(desktop.getPropertyValue('--nav-menu-align'),'flex-end');assert.equal(desktop.getPropertyValue('--nav-menu-text-align'),'right');assert.equal(desktop.getPropertyValue('--nav-menu-margin-top'),'auto');assert.equal(desktop.getPropertyValue('--nav-menu-margin-bottom'),'0');
 const tablet=new JSDOM(renderPage(p,p.pages[0],true,'','tablet')).window.document.querySelector('[data-navigation]').style;
 assert.equal(tablet.getPropertyValue('--nav-logo-height'),'30px');assert.equal(tablet.getPropertyValue('--nav-toggle-image-size'),'35px');assert.equal(tablet.getPropertyValue('--nav-menu-align'),'center');assert.equal(tablet.getPropertyValue('--nav-menu-margin-top'),'0');assert.equal(tablet.getPropertyValue('--nav-menu-margin-bottom'),'auto');
 const files=websiteFiles(p,css,runtime);assert.match(files['css/site.css'],/--nav-toggle-image-size:\s*56px/);assert.match(files['css/site.css'],/--nav-logo-height:\s*30px/);assert.match(files['css/site.css'],/--nav-menu-margin-top:\s*0/);
 const invalid=normalizeNavigation({logoScale:999,toggleImageScale:0,menuVerticalAlign:'invalid'},p.pages);assert.equal(invalid.logoScale,300);assert.equal(invalid.toggleImageScale,25);assert.equal(invalid.menuVerticalAlign,'center');
 const legacy=normalizeNavigation({logoHeight:72,logoWidth:260,toggleSize:60},p.pages);p.navigation=legacy;
 const oldStyle=new JSDOM(renderPage(p,p.pages[0])).window.document.querySelector('[data-navigation]').style;assert.equal(oldStyle.getPropertyValue('--nav-logo-height'),'72px');assert.equal(oldStyle.getPropertyValue('--nav-toggle-image-size'),'44px');assert.equal(oldStyle.getPropertyValue('--nav-menu-margin-top'),'auto');assert.equal(oldStyle.getPropertyValue('--nav-menu-margin-bottom'),'auto');
});

test('navigation preserves custom toggle corners and positioned gradient stops across devices and export',()=>{
 const p=newProject(),nav=p.navigation;
 Object.assign(nav,{toggleRadiusMode:'individual',toggleRadiusTopLeft:32,toggleRadiusTopRight:12,toggleRadiusBottomRight:0,toggleRadiusBottomLeft:8,toggleFrameEnabled:true,toggleFrameWidth:3});
 Object.assign(nav.menuBackground,{type:'gradient',angle:90,stops:[{id:'a',color:'#ff000080',position:0},{id:'b',color:'#00ff00',position:35},{id:'c',color:'#0000ff',position:100}]});
 setNavigationValue(nav,'mobile','toggleRadiusMode','round');setNavigationValue(nav,'mobile','menuBackground.gradientMode','radial');setNavigationValue(nav,'mobile','menuBackground.stops',[{id:'a',color:'#123456',position:0},{id:'b',color:'#abcdef',position:60},{id:'c',color:'#ffffff00',position:100}]);
 assert.deepEqual(normalizeProject(p),p);
 const desktop=new JSDOM(renderPage(p,p.pages[0])).window.document.querySelector('[data-navigation]').style;
 assert.equal(desktop.getPropertyValue('--nav-toggle-radius'),'32px 12px 0px 8px');assert.equal(desktop.getPropertyValue('--nav-toggle-frame-top'),'3px solid #dedce5');
 assert.equal(backgroundCSS(nav.menuBackground),'linear-gradient(90deg,#ff000080 0%,#00ff00 35%,#0000ff 100%)');
 assert.equal(backgroundCSS(navigationView(nav,'mobile').menuBackground),'radial-gradient(circle at center,#123456 0%,#abcdef 60%,#ffffff00 100%)');
 const mobile=new JSDOM(renderPage(p,p.pages[0],true,'','mobile')).window.document.querySelector('[data-navigation]').style;assert.equal(mobile.getPropertyValue('--nav-toggle-radius'),'999px');
 const files=websiteFiles(p,css,runtime);assert.match(files['css/site.css'],/--nav-toggle-radius:\s*32px 12px 0px 8px/);assert.match(files['css/site.css'],/--nav-toggle-radius:\s*999px/);assert.ok(files['css/site.css'].includes('#00ff00 35%'));assert.ok(files['css/site.css'].includes('radial-gradient(circle at center'));
 const invalid=normalizeNavigation({toggleRadiusMode:'bad',toggleRadiusTopLeft:-10,toggleRadiusBottomRight:999,menuBackground:{gradientMode:'bad',stops:[{color:'red;display:none',position:50}] }},p.pages);assert.equal(invalid.toggleRadiusMode,'all');assert.equal(invalid.toggleRadiusTopLeft,0);assert.equal(invalid.toggleRadiusBottomRight,300);assert.equal(invalid.menuBackground.gradientMode,'linear');assert.deepEqual(invalid.menuBackground.stops,[]);
 const old=normalizeNavigation({toggleRadius:24,menuBackground:{type:'gradient',color:'#123456',color2:'#abcdef',angle:45}},p.pages);assert.equal(old.toggleRadiusMode,'all');assert.equal(old.toggleRadius,24);assert.equal(backgroundCSS(old.menuBackground),'linear-gradient(45deg,#123456,#abcdef)');
});

test('toggle hover changes background and frame color while preserving symbol color and side styles',()=>{
 const p=newProject(),nav=p.navigation;Object.assign(nav,{toggleColor:'#123456',toggleHoverColor:'#ffffff',toggleHoverBackground:'#abcdef80',toggleHoverBorderColor:'#ff000080',toggleFrameEnabled:true,toggleFrameMode:'sides',toggleFrameTopColor:'#111111',toggleFrameRightColor:'#222222',toggleFrameBottomColor:'#333333',toggleFrameLeftColor:'#444444',toggleFrameTopWidth:5,toggleFrameRightStyle:'dashed'});
 const style=()=>new JSDOM(renderPage(p,p.pages[0])).window.document.querySelector('[data-navigation]').style;
 assert.equal(style().getPropertyValue('--nav-toggle-hover-color'),'#123456');assert.equal(style().getPropertyValue('--nav-toggle-hover-border-color'),'#ff000080');assert.equal(style().getPropertyValue('--nav-toggle-hover-background'),'#abcdef80');assert.equal(style().getPropertyValue('--nav-toggle-frame-top'),'5px solid #111111');assert.equal(style().getPropertyValue('--nav-toggle-frame-right'),'1px dashed #222222');
 nav.toggleHoverBorderColor='';assert.equal(style().getPropertyValue('--nav-toggle-hover-border-color'),'#111111 #222222 #333333 #444444');assert.deepEqual(normalizeProject(p),p);
 assert.match(css,/\.nav-toggle:hover[^}]*border-color:var\(--nav-toggle-hover-border-color\)/);
});

test('close button styling is independent and old toggle styles migrate once including device overrides',()=>{
 const p=newProject(),nav=p.navigation;Object.assign(nav,{toggleColor:'#111111',toggleRadiusMode:'round',toggleFrameEnabled:true,toggleFrameColor:'#222222',closeColor:'#abcdef80',closeBackground:'#123456',closeRadiusMode:'individual',closeRadiusTopLeft:4,closeRadiusTopRight:12,closeRadiusBottomRight:20,closeRadiusBottomLeft:28,closeFrameEnabled:true,closeFrameColor:'#ff0000',closeFrameWidth:4,closeSize:64,closeFontSize:36,closeHoverBackground:'#654321',closeHoverBorderColor:'#00ff00'});
 setNavigationValue(nav,'mobile','closeRadiusMode','round');setNavigationValue(nav,'mobile','closeSize',52);assert.deepEqual(normalizeProject(p),p);
 const style=new JSDOM(renderPage(p,p.pages[0])).window.document.querySelector('[data-navigation]').style;
 assert.equal(style.getPropertyValue('--nav-toggle-radius'),'999px');assert.equal(style.getPropertyValue('--nav-close-radius'),'4px 12px 20px 28px');assert.equal(style.getPropertyValue('--nav-close-color'),'#abcdef80');assert.equal(style.getPropertyValue('--nav-close-frame-top'),'4px solid #ff0000');assert.equal(style.getPropertyValue('--nav-close-size'),'64px');assert.equal(style.getPropertyValue('--nav-close-hover-border-color'),'#00ff00');
 const exported=websiteFiles(p,css,runtime);assert.match(exported['css/site.css'],/--nav-close-radius:\s*4px 12px 20px 28px/);assert.match(exported['css/site.css'],/--nav-close-radius:\s*999px/);assert.match(exported['css/site.css'],/--nav-close-size:\s*52px/);
 const old=clone(nav);for(const key of Object.keys(old))if(key.startsWith('close'))delete old[key];old.responsive={mobile:{toggleColor:'#334455',toggleRadius:36,toggleRadiusMode:'all',toggleFrameWidth:7}};
 const migrated=normalizeNavigation(old,p.pages);assert.equal(migrated.closeColor,'#111111');assert.equal(migrated.closeRadiusMode,'round');assert.equal(migrated.closeFrameColor,'#222222');assert.equal(migrated.responsive.mobile.closeColor,'#334455');assert.equal(migrated.responsive.mobile.closeRadius,36);assert.equal(migrated.responsive.mobile.closeFrameWidth,7);assert.deepEqual(normalizeNavigation(migrated,p.pages),migrated);
 setNavigationValue(migrated,'mobile','toggleColor','#556677');assert.equal(navigationView(migrated,'mobile').closeColor,'#334455');
 assert.match(css,/\.nav-close\{[^}]*border-radius:var\(--nav-close-radius\)/);assert.match(css,/\.nav-close:hover\{[^}]*border-color:var\(--nav-close-hover-border-color\)/);
});

test('editor navigation honors the selected device even at a 960px desktop viewport',t=>{
 // JSDOM does not evaluate media queries. Apply the rules for the reported width
 // explicitly so the regression exercises the actual CSS cascade as well as DOM state.
 const sheetDOM=new JSDOM(`<style>${css}</style>`);t.after(()=>sheetDOM.window.close());
 const atWidth=width=>[...sheetDOM.window.document.styleSheets[0].cssRules].flatMap(rule=>{
  if(rule.type!==4)return [rule.cssText];const query=rule.conditionText;
  if(!/width/.test(query))return [];
  const min=Number(query.match(/min-width:\s*([\d.]+)px/)?.[1]||0),max=Number(query.match(/max-width:\s*([\d.]+)px/)?.[1]||Infinity);
  return width>=min&&width<=max?[...rule.cssRules].map(rule=>rule.cssText):[];
 }).join('\n');
 for(const [device,width,layout]of [['desktop',960,'links'],['desktop',960,'toggle'],['tablet',1120,'links'],['mobile',960,'toggle'],['',960,'toggle']]){
  const p=newProject();if(device)p.navigation[`${device}Display`]=layout;
  const dom=new JSDOM(`<style>${atWidth(width)}</style>${renderPage(p,p.pages[0],Boolean(device),'',device||'desktop')}`,{pretendToBeVisual:true});t.after(()=>dom.window.close());const win=dom.window,doc=win.document;
  Object.defineProperty(win,'innerWidth',{value:width});const bound=bindNavigation(doc,{editing:Boolean(device)});
  assert.equal(doc.querySelector('[data-navigation]').getAttribute('data-nav-device'),device||null);
  assert.equal(win.getComputedStyle(doc.querySelector('[data-nav-toggle]')).display,layout==='toggle'?'inline-flex':'none',`${device||'export'} at ${width}px`);
  assert.equal(doc.querySelector('.nav-panel').hidden,layout==='toggle');
  if(device){assert.equal(win.getComputedStyle(doc.querySelector(`.nav-icon-${device}`)).display,'inline-flex');for(const other of ['desktop','tablet','mobile'].filter(other=>other!==device))assert.equal(win.getComputedStyle(doc.querySelector(`.nav-icon-${other}`)).display,'none');}
  bound.destroy();
 }
});

test('sticky navigation supports optional direction based hiding, focus reveal and menu interaction',t=>{
 const p=newProject();Object.assign(p.navigation,{sticky:true,hideOnScroll:true,desktopDisplay:'toggle'});assert.deepEqual(normalizeProject(p),p);
 const dom=new JSDOM(renderPage(p,p.pages[0]),{pretendToBeVisual:true});t.after(()=>dom.window.close());const win=dom.window,doc=win.document,header=doc.querySelector('[data-navigation]');header.getBoundingClientRect=()=>({height:80});
 Object.defineProperty(win,'scrollY',{value:0,writable:true});const controller=bindNavigation(doc,{device:'desktop'}),scroll=y=>{win.scrollY=y;win.dispatchEvent(new win.Event('scroll'));},hidden=()=>header.classList.contains('is-scroll-hidden');
 scroll(60);assert.equal(hidden(),false);scroll(160);assert.equal(hidden(),true);scroll(157);assert.equal(hidden(),true,'Tiny direction changes should not flicker');scroll(150);assert.equal(hidden(),false);
 scroll(300);assert.equal(hidden(),true);doc.querySelector('[data-nav-toggle]').focus();assert.equal(hidden(),false);doc.activeElement.blur();scroll(450);assert.equal(hidden(),true);
 controller.controllers[0].open(false);assert.equal(hidden(),false);scroll(600);assert.equal(hidden(),false,'The open menu must stay accessible');controller.controllers[0].close(false);scroll(0);assert.equal(hidden(),false);
 assert.equal(doc.querySelector('#website-root').style.getPropertyValue('--nav-anchor-offset'),'96px');controller.destroy();scroll(500);assert.equal(hidden(),false);
 const legacy=normalizeNavigation({sticky:true},p.pages);assert.equal(legacy.sticky,true);assert.equal(legacy.hideOnScroll,false);assert.equal(normalizeNavigation({sticky:false,hideOnScroll:true},p.pages).hideOnScroll,false);
 for(const nav of [newNavigation(),legacy]){p.navigation=nav;const instance=new JSDOM(renderPage(p,p.pages[0]),{pretendToBeVisual:true});t.after(()=>instance.window.close());Object.defineProperty(instance.window,'scrollY',{value:500,writable:true});bindNavigation(instance.window.document);instance.window.dispatchEvent(new instance.window.Event('scroll'));assert.equal(instance.window.document.querySelector('.site-navigation').classList.contains('is-scroll-hidden'),false);}
});

test('editor sticky navigation follows its external scrolling surface and cleans up when rebound',t=>{
 const p=newProject();Object.assign(p.navigation,{sticky:true,hideOnScroll:true});const dom=new JSDOM(`<div id="scroll-surface"></div>${renderPage(p,p.pages[0],true)}`,{pretendToBeVisual:true});t.after(()=>dom.window.close());const doc=dom.window.document,header=doc.querySelector('[data-navigation]'),surface=doc.querySelector('#scroll-surface');let position=0;
 header.getBoundingClientRect=()=>({height:80});const options={editing:true,scrollTarget:surface,getScrollPosition:()=>position},scroll=y=>{position=y;surface.dispatchEvent(new dom.window.Event('scroll'));};
 let controller=bindNavigation(doc,options);scroll(200);assert.equal(header.style.getPropertyValue('--nav-sticky-top'),'200px');assert.equal(header.classList.contains('is-scroll-hidden'),true);scroll(170);assert.equal(header.classList.contains('is-scroll-hidden'),false);
 controller.destroy();assert.equal(header.style.getPropertyValue('--nav-sticky-top'),'');scroll(250);assert.equal(header.style.getPropertyValue('--nav-sticky-top'),'');controller=bindNavigation(doc,options);assert.equal(header.style.getPropertyValue('--nav-sticky-top'),'250px');controller.destroy();
});
test('mixed links resolve page IDs, section IDs and rename-safe anchors on every page',()=>{
 const p=newProject(),home=p.pages[0],sec=makeSection('Team');p.pages.push({id:'about',name:'Über uns',slug:'ueber-uns',sections:[sec]});p.navigation.mode='custom';p.navigation.items=[item({pageId:'about'}),item({id:'team',type:'section',pageId:'about',sectionId:sec.id}),item({id:'external',type:'external',label:'Kontakt',href:'mailto:hallo@example.de',newTab:true})];
 assert.equal(resolveNavItem(p,home,p.navigation.items[0]).href,'ueber-uns.html');assert.equal(resolveNavItem(p,home,p.navigation.items[1]).href,`ueber-uns.html#section-${sec.id}`);assert.equal(resolveNavItem(p,p.pages[1],p.navigation.items[1]).href,`#section-${sec.id}`);
 p.pages[1].slug='studio';p.pages[1].name='Studio';sec.anchor='unser-team';assert.equal(resolveNavItem(p,home,p.navigation.items[1]).href,'studio.html#unser-team');assert.equal(resolveNavItem(p,home,p.navigation.items[0]).label,'Studio');
 const doc=new JSDOM(renderPage(p,p.pages[1])).window.document;assert.ok(doc.querySelector('#unser-team'));assert.ok(doc.querySelector('.nav-link[aria-current="page"]'));assert.equal(doc.querySelector('[target="_blank"]').rel,'noopener noreferrer');
});
test('deleted targets are reported and omitted rather than linking to another destination',()=>{
 const p=newProject();p.navigation.mode='custom';p.navigation.items=[item({pageId:'deleted',label:'Team'})];assert.ok(projectWarnings(p).some(w=>w.includes('Team')&&w.includes('Navigation')));assert.equal(new JSDOM(renderPage(p,p.pages[0])).window.document.querySelectorAll('.nav-link').length,0);
 const home=p.pages[0],s=home.sections[0];home.sections.push(makeSection('Duplicate',{anchor:s.anchor}));const last=home.sections.at(-1);assert.equal(sectionAnchor(home,last),`section-${last.id}`);assert.ok(new JSDOM(renderPage(p,home)).window.document.getElementById(sectionAnchor(home,last)));
});
test('navigation normalizer rejects executable targets, markup styles and unsafe media',()=>{
 const invalidUnit=normalizeNavigation({paddingX:200,paddingXUnit:'px;display:none'},newProject().pages);assert.equal(invalidUnit.paddingX,120);assert.equal(invalidUnit.paddingXUnit,'px');assert.deepEqual(normalizeNavigation(invalidUnit,newProject().pages),invalidUnit);
 const p=newProject(),raw={openStyle:'bad',paddingY:999,background:{type:'gradient',color:'red;display:none',image:'javascript:x'},toggleImage:'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9eD4=',items:[{id:'a',type:'external',href:'javascript:alert(1)',label:'<script>'},{id:'a',type:'external',href:'https://example.de/'}],responsive:{tablet:{constructor:1,paddingY:0,textColor:'#123456'}}};
 const nav=normalizeNavigation(raw,p.pages);assert.equal(nav.openStyle,'right');assert.equal(nav.paddingY,80);assert.equal(nav.background.color,'#ffffff');assert.equal(nav.toggleImage,'');assert.equal(nav.items[0].href,'');assert.notEqual(nav.items[0].id,nav.items[1].id);assert.deepEqual(nav.responsive.tablet,{textColor:'#123456',paddingY:0});
});
test('device styles and image backgrounds survive export as separate local assets',()=>{
 const p=newProject(),n=p.navigation;setNavigationValue(n,'desktop','background.type','gradient');setNavigationValue(n,'desktop','background.color','#123456');setNavigationValue(n,'desktop','background.color2','#abcdef');setNavigationValue(n,'tablet','paddingY',6);setNavigationValue(n,'tablet','openStyle','fullscreen');setNavigationValue(n,'tablet','menuBackground.type','image');setNavigationValue(n,'tablet','menuBackground.image',png);setNavigationValue(n,'mobile','toggleStyle','image');setNavigationValue(n,'mobile','toggleImage',png);
 assert.equal(n.paddingY,20);assert.equal(n.openStyle,'right');assert.equal(navigationView(n,'tablet').openStyle,'fullscreen');assert.equal(navigationView(n,'mobile').paddingY,20);assert.ok(backgroundCSS(n.background).includes('linear-gradient'));assert.ok(navigationCSS(p).includes('min-width:761px'));
 const before=clone(p),files=websiteFiles(p,css,runtime),html=files['index.html'];assert.deepEqual(p,before);assert.ok(!/style=|<style|data:image/.test(html));assert.ok(html.includes('data-open-tablet="fullscreen"'));assert.ok(files['css/site.css'].includes('--nav-padding-y: 6px'));assert.ok(files['css/site.css'].includes('assets/images/image-001.png'));assert.ok(!files['css/site.css'].includes('data:image'));assert.equal(Object.keys(files).filter(k=>k.startsWith('assets/images')).length,1);assert.ok(files['js/site.js'].includes('function bindNavigation'));assert.ok(!html.includes('data-edit-navigation'));
});
for(const style of ['fullscreen','dropdown','left','right'])test(`${style} menu supports toggle, Escape, focus return and outside close`,t=>{
 const p=newProject();p.navigation.desktopDisplay='toggle';p.navigation.openStyle=style;const dom=new JSDOM(renderPage(p,p.pages[0]),{pretendToBeVisual:true});t.after(()=>dom.window.close());const doc=dom.window.document,body=doc.body,toggle=doc.querySelector('[data-nav-toggle]'),panel=doc.querySelector('.nav-panel'),main=doc.querySelector('main');
 const controller=bindNavigation(doc,{device:'desktop'});assert.equal(panel.hidden,true);toggle.focus();toggle.click();assert.equal(toggle.getAttribute('aria-expanded'),'true');assert.equal(panel.hidden,false);assert.equal(doc.activeElement,doc.querySelector('[data-nav-close]'));
 dom.window.dispatchEvent(new dom.window.Event('resize'));assert.equal(panel.hidden,false,'Height changes on the canvas must not close the menu');assert.equal(toggle.getAttribute('aria-expanded'),'true');
 if(style!=='dropdown'){assert.equal(panel.getAttribute('role'),'dialog');assert.equal(body.style.overflow,'hidden');assert.equal(main.inert,true);const last=panel.querySelector('.nav-link:last-child');doc.activeElement.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true,cancelable:true}));assert.equal(doc.activeElement,last);}else assert.equal(panel.hasAttribute('aria-modal'),false);
 doc.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(panel.hidden,true);assert.equal(doc.activeElement,toggle);assert.equal(body.style.overflow,'');assert.notEqual(main.inert,true);
 toggle.click();main.click();assert.equal(panel.hidden,true);toggle.click();doc.querySelector('[data-nav-backdrop]').click();assert.equal(panel.hidden,true);controller.destroy();
});

test('editor menu keeps links visible and does not take focus when rebound after a style edit',t=>{
 const p=newProject();p.navigation.desktopDisplay='toggle';const dom=new JSDOM(renderPage(p,p.pages[0]),{pretendToBeVisual:true});t.after(()=>dom.window.close());const doc=dom.window.document;
 const input=doc.createElement('input');doc.body.prepend(input);input.focus();
 const controller=bindNavigation(doc,{device:'desktop',open:true,editing:true});assert.equal(doc.activeElement,input);
 const link=doc.querySelector('.nav-link');link.addEventListener('click',event=>event.preventDefault());link.click();assert.equal(doc.querySelector('.nav-panel').hidden,false);
 controller.controllers[0].close(false);controller.controllers[0].open(false);assert.equal(doc.activeElement,input);
 controller.destroy();assert.equal(doc.body.style.overflow,'');assert.notEqual(doc.querySelector('main').inert,true);
});
test('serialized export runtime initializes the menu, closes on link and handles breakpoint changes',t=>{
 const p=newProject();const dom=new JSDOM(makeHTML(p,p.pages[0],css,runtime),{url:'https://example.de/',runScripts:'outside-only',pretendToBeVisual:true});t.after(()=>dom.window.close());const win=dom.window,doc=win.document;Object.defineProperty(win,'innerWidth',{value:390,writable:true});win.eval(navigationRuntime());
 const toggle=doc.querySelector('[data-nav-toggle]'),panel=doc.querySelector('.nav-panel');assert.equal(panel.hidden,true);toggle.click();const link=panel.querySelector('a');link.addEventListener('click',e=>e.preventDefault());link.click();assert.equal(panel.hidden,true);toggle.click();win.innerWidth=1200;win.dispatchEvent(new win.Event('resize'));assert.equal(panel.hidden,false);assert.equal(toggle.getAttribute('aria-expanded'),'false');assert.equal(doc.body.style.overflow,'');
});

test('export includes the scroll behavior and its styles even when every device uses header links',t=>{
 const p=newProject();Object.assign(p.navigation,{sticky:true,hideOnScroll:true,desktopDisplay:'links',tabletDisplay:'links',mobileDisplay:'links'});
 const files=websiteFiles(p,css,''),dom=new JSDOM(files['index.html'],{runScripts:'outside-only',pretendToBeVisual:true});t.after(()=>dom.window.close());const win=dom.window,header=win.document.querySelector('[data-navigation]');
 assert.equal(header.dataset.scrollBehavior,'smart');assert.equal(header.hasAttribute('data-nav-device'),false);assert.ok(files['css/site.css'].includes('.is-scroll-hidden'));assert.ok(files['js/site.js'].includes('function bindNavigation'));
 header.getBoundingClientRect=()=>({height:80});Object.defineProperty(win,'scrollY',{value:0,writable:true});win.eval(files['js/site.js']);
 win.scrollY=180;win.dispatchEvent(new win.Event('scroll'));assert.equal(header.classList.contains('is-scroll-hidden'),true);win.scrollY=160;win.dispatchEvent(new win.Event('scroll'));assert.equal(header.classList.contains('is-scroll-hidden'),false);
});
