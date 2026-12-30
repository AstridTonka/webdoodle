import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,normalizeProject,renderPage,websiteFiles} from '../builder/core.mjs';
import {normalizeNavigation,navigationTokens,setNavigationValue,navigationView,backgroundCSS} from '../builder/navigation.mjs';
import {normalizeNavItemAppearance,navItemAppearanceCSS} from '../builder/navigation-appearance.mjs';
import {structureNavigationDesign,navigationPreviewDocument} from '../builder/navigation-design-ui.mjs';
import {navigationControls} from '../builder/navigation-ui.mjs';
import {navigationFontOptions} from '../builder/navigation-fonts.mjs';

test('old menus inherit their existing flyout paint and font size',()=>{
 const p=newProject(),raw={...p.navigation,fontSize:21,menuRadius:23,menuBackground:{...p.navigation.menuBackground,color:'#12345680'}};
 delete raw.submenuBackground;delete raw.submenuFontSize;delete raw.submenuRadius;
 const nav=normalizeNavigation(raw,p.pages);assert.equal(nav.submenuBackground.type,'inherit');assert.equal(nav.submenuFontSize,0);assert.equal(backgroundCSS(nav.submenuBackground),'var(--nav-menu-background)');
 assert.match(navigationTokens(nav),/--nav-submenu-radius:23px/);assert.match(navigationTokens(nav),/--nav-submenu-font-size:21px/);assert.deepEqual(normalizeNavigation(nav,p.pages),nav);
});
test('menu paint, icon opacity, flyout sizes and per-item overrides round-trip and export',async()=>{
 const p=newProject();p.navigation.mode='custom';p.pages.push({id:'team',name:'Team',slug:'team',sections:[]});
 p.navigation.items=[{id:'home',type:'page',pageId:p.pages[0].id,sectionId:'',href:'',label:'',appearance:'link',newTab:false,buttonIcon:'',buttonIconPosition:'after',icon:'home',iconColor:'#ff000080',iconHoverColor:'#00ff0040',fontSize:22,iconSize:30},{id:'team-link',type:'page',pageId:'team',sectionId:'',href:'',label:'',appearance:'link',newTab:false,buttonIcon:'',buttonIconPosition:'after',parentId:'home'}];
 Object.assign(p.navigation,{iconColor:'#12345680',iconHoverColor:'#abcdef40',iconSize:28,submenuTextColor:'#ffffffcc',submenuFontSize:19,submenuWidth:360,submenuPadding:24,submenuRadius:12,submenuBorderWidth:2,submenuBorderColor:'#76543280',submenuHoverBackground:'#ff000040'});
 Object.assign(p.navigation.background,{type:'gradient',gradientMode:'linear',stops:[{id:'a',color:'#ff000080',position:0},{id:'b',color:'#0000ff00',position:100}]});
 Object.assign(p.navigation.submenuBackground,{type:'gradient',gradientMode:'radial',stops:[{id:'a',color:'#12345680',position:0},{id:'b',color:'#abcdef40',position:37.5},{id:'c',color:'#ffffff00',position:100}]});
 setNavigationValue(p.navigation,'mobile','submenuBackground.type','transparent');setNavigationValue(p.navigation,'mobile','submenuFontSize',25);setNavigationValue(p.navigation,'tablet','iconColor','#aabbcc80');
 assert.deepEqual(normalizeProject(p),p);assert.equal(navigationView(p.navigation,'mobile').submenuBackground.type,'transparent');assert.equal(p.navigation.submenuBackground.type,'gradient');
 const doc=new JSDOM(renderPage(p,p.pages[0])).window.document,header=doc.querySelector('[data-navigation]');
 assert.equal(header.style.getPropertyValue('--nav-submenu-width'),'360px');assert.match(header.style.getPropertyValue('--nav-submenu-background'),/^radial-gradient/);assert.match(header.style.getPropertyValue('--nav-submenu-background'),/#abcdef40 37.5%/);
 assert.equal(doc.querySelector('.nav-link').style.getPropertyValue('--nav-item-icon'),'#ff000080');
 const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),files=websiteFiles(p,css,'');
 assert.match(files['css/site.css'],/--nav-item-font-size:\s*22px/);assert.match(files['css/site.css'],/--nav-icon-color:\s*#12345680/);assert.match(files['css/site.css'],/--nav-submenu-background:\s*transparent/);assert.match(files['css/site.css'],/radial-gradient\(circle at center,\s*#12345680/);assert.ok(!files['index.html'].includes('data-structure-'));
});
test('appearance controls reject unsafe paints and clamp dimensions',()=>{
 const p=newProject(),nav=normalizeNavigation({iconColor:'red;display:none',submenuWidth:20000,submenuBorderColor:'url(https://bad.invalid)',submenuBackground:{type:'gradient',color:'javascript:bad',stops:[{color:'bad',position:0}]},submenuShadow:'url(bad)'},p.pages);
 assert.equal(nav.iconColor,'');assert.equal(nav.submenuWidth,800);assert.equal(nav.submenuBorderColor,'');assert.equal(nav.submenuShadow,'soft');assert.equal(nav.submenuBackground.color,'#ffffff');assert.deepEqual(nav.submenuBackground.stops,[]);
 assert.deepEqual(normalizeNavItemAppearance({iconColor:'expression(bad)',fontSize:999,iconSize:-5}),{fontSize:96});assert.equal(navItemAppearanceCSS({iconColor:'#12345680',iconSize:30}),'--nav-item-icon:#12345680;--nav-item-icon-size:30px');
});
test('the unified design surface exposes opacity and gradient stops for each paint area',()=>{
 const p=newProject();for(const key of ['background','menuBackground','submenuBackground'])p.navigation[key]={...p.navigation[key],type:'gradient'};
 const dom=new JSDOM(structureNavigationDesign(p,'desktop',{openGroups:['submenu']})),doc=dom.window.document;
 for(const key of ['background','menuBackground','submenuBackground']){assert.ok(doc.querySelector(`[data-structure-background="${key}"] [data-gradient-add]`));assert.ok(doc.querySelector(`[data-structure-background="${key}"] [data-color-alpha]`));}
 for(const key of ['fontFamily','fontSize','iconColor','submenuFontSize','submenuIconColor','submenuWidth','menuFontSize','toggleColor'])assert.ok(doc.querySelector(`[data-structure-nav-field="${key}"]`));
 assert.equal(doc.querySelector('[data-structure-style-group="submenu"]').open,true);dom.window.close();
});

test('menu font choices use selected design fonts and safely display custom font names',()=>{
 const p=newProject();Object.assign(p.settings,{font:'google-roboto',headingFont:'google-oswald',buttonFont:'inherit',h3Font:'custom-brand',customFonts:[{id:'brand',name:'Brand <b>Sans</b>',data:'data:font/woff2;base64,d09GMg=='}]});
 const options=navigationFontOptions(p.settings);
 assert.deepEqual(options,[['body','Roboto · Fließtext'],['h1','Oswald · H1'],['h3','Brand <b>Sans</b> · H3']]);
 assert.equal(navigationFontOptions(p.settings,'h2').find(([,name])=>name.startsWith('Oswald'))[0],'h2');
 for(const [html,attr]of [[navigationControls(p,p.pages[0],'desktop','header'),'data-nav-field'],[structureNavigationDesign(p,'desktop'),'data-structure-nav-field']]){
  const dom=new JSDOM(html),select=dom.window.document.querySelector(`[${attr}="fontFamily"]`);
  assert.deepEqual([...select.options].map(option=>[option.value,option.textContent]),options);assert.equal(select.querySelector('b'),null);dom.window.close();
 }
 const preview=new JSDOM(navigationPreviewDocument(p,p.pages[0],'desktop'));assert.match(preview.window.document.querySelector('link[rel="stylesheet"]').href,/family=Oswald/);assert.match(preview.window.document.querySelector('link[rel="stylesheet"]').href,/family=Roboto/);preview.window.close();
});

test('menu font references survive responsive edits and export with the selected font assets',async()=>{
 const p=newProject();p.settings.customFonts=[{id:'brand',name:'Brand Sans',data:'data:font/woff2;base64,d09GMg=='}];p.settings.h1Font='custom-brand';p.settings.h1Weight='400';
 setNavigationValue(p.navigation,'desktop','fontFamily','h1');setNavigationValue(p.navigation,'mobile','fontFamily','body');
 assert.deepEqual(normalizeProject(p),p);assert.equal(navigationView(p.navigation,'mobile').fontFamily,'body');
 const dom=new JSDOM(renderPage(p,p.pages[0]));assert.equal(dom.window.document.querySelector('[data-navigation]').style.getPropertyValue('--nav-font-family'),'var(--h1-font)');assert.match(dom.window.document.querySelector('#website-root').style.getPropertyValue('--h1-font'),/RasterFont_brand/);dom.window.close();
 const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),files=websiteFiles(p,css,'');
 assert.match(files['css/site.css'],/--nav-font-family:\s*var\(--h1-font\)/);assert.match(files['css/site.css'],/--nav-font-family:\s*var\(--font-body\)/);assert.match(files['css/site.css'],/font-family:\s*var\(--nav-font-family/);assert.match(files['css/site.css'],/font-family:\s*"RasterFont_brand"/);
 p.settings.h1Font='clean';const changed=new JSDOM(renderPage(p,p.pages[0]));assert.match(changed.window.document.querySelector('#website-root').style.getPropertyValue('--h1-font'),/Arial/);assert.equal(p.navigation.fontFamily,'h1');changed.window.close();
 const unsafe=normalizeNavigation({...p.navigation,fontFamily:'Arial;display:none',responsive:{mobile:{fontFamily:'url(https://bad.invalid)'}}},p.pages);assert.equal(unsafe.fontFamily,'body');assert.equal(unsafe.responsive.mobile.fontFamily,'body');
});
test('preview renders the selected device and real menu against a transparency sample',()=>{
 const p=newProject(),dom=new JSDOM(navigationPreviewDocument(p,p.pages[0],'mobile','.sample{}'));
 assert.equal(dom.window.document.querySelector('[data-navigation]').dataset.navDevice,'mobile');assert.ok(dom.window.document.querySelector('.navigation-preview-context'));assert.ok(dom.window.document.querySelector('#website-root'));assert.equal(dom.window.document.querySelector('[data-edit-navigation]'),null);assert.equal(dom.window.document.querySelector('script'),null);dom.window.close();
});
