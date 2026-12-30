import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,normalizeProject,renderPage,websiteFiles} from '../builder/core.mjs';
import {newChromeLayout,newChromeBlock} from '../builder/site-chrome.mjs';
import {distanceCSS,distanceNumber} from '../builder/distance-units.mjs';
import {responsiveCSS} from '../builder/responsive.mjs';
import {navigationTokens,normalizeNavigation,setNavigationValue} from '../builder/navigation.mjs';
import {gapPixels} from '../builder/distance-geometry.mjs';
import {readFileSync as readSiteCSS} from 'node:fs';
// Real base styles: the export drops custom properties that no rule reads.
const siteCSS=readSiteCSS(new URL('../builder/site.css',import.meta.url),'utf8');

test('all component spacing units survive project round trips and export as CSS lengths',()=>{
 const raw=newProject('blank'),section=raw.pages[0].sections[0];section.gap=1.5;section.gapUnit='rem';section.responsive.mobile={gap:2.25,gapUnit:'vw'};
 section.elements=[
  makeElement('flex-container',{id:'columns',containerGap:1.25,containerGapUnit:'rem',containerRowGap:2.5,containerRowGapUnit:'vw',containerCells:[{slot:0,cellGap:3.5,cellGapUnit:'%',responsive:{mobile:{cellGap:.5,cellGapUnit:'em'}}}]}),
  makeElement('button',{id:'button',buttonPaddingX:1.5,buttonPaddingXUnit:'em',buttonPaddingY:.75,buttonPaddingYUnit:'rem'}),
  makeElement('list',{id:'list',listItemGap:.5,listItemGapUnit:'em',listIndent:2.5,listIndentUnit:'vw'}),
  makeElement('table',{id:'table',tableCellPadding:.75,tableCellPaddingUnit:'rem'}),
  makeElement('form',{id:'form',formGap:2.5,formGapUnit:'vw',formFieldPadding:1.25,formFieldPaddingUnit:'em'}),
  makeElement('news',{id:'news',newsGap:1.5,newsGapUnit:'rem',newsCardPadding:2.25,newsCardPaddingUnit:'%'}),
  makeElement('html-video',{id:'video',mediaControlPadding:.75,mediaControlPaddingUnit:'em'}),
  makeElement('html-hr',{id:'line',lineSpaceBefore:1.25,lineSpaceBeforeUnit:'rem',lineSpaceAfter:2.5,lineSpaceAfterUnit:'vw'}),
  makeElement('slider',{id:'gallery',galleryEnabled:true,galleryGap:1.5,galleryGapUnit:'em',sliderDotGap:.5,sliderDotGapUnit:'rem',sliderCaptionInset:2.25,sliderCaptionInsetUnit:'vw',sliderCaptionPadding:3.5,sliderCaptionPaddingUnit:'%',responsive:{mobile:{galleryGap:2.5,galleryGapUnit:'vw',sliderCaptionPadding:1.25,sliderCaptionPaddingUnit:'rem'}}})
 ];
 const p=normalizeProject(raw);assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(p))),p);
 const dom=new JSDOM(renderPage(p,p.pages[0])),doc=dom.window.document;
 const style=id=>doc.querySelector('.raster-element-'+id).style;
 assert.equal(doc.querySelector('.site-grid').style.getPropertyValue('--gap'),'1.5rem');assert.equal(doc.querySelector('[data-chrome-item]'),null);
 assert.equal(doc.querySelector('.layout-container').style.getPropertyValue('--container-gap'),'1.25rem');assert.equal(doc.querySelector('.layout-cell').style.gap,'3.5%');
 assert.equal(style('button').getPropertyValue('--button-x'),'1.5em');assert.equal(style('list').getPropertyValue('--list-gap'),'0.5em');assert.equal(style('table').getPropertyValue('--table-padding'),'0.75rem');assert.equal(style('form').getPropertyValue('--form-gap'),'2.5vw');assert.equal(style('news').getPropertyValue('--news-padding'),'2.25%');assert.equal(style('video').getPropertyValue('--player-padding'),'0.75em');assert.equal(doc.querySelector('.raster-element-line hr').style.marginBlock,'1.25rem 2.5vw');assert.equal(doc.querySelector('.site-gallery').style.getPropertyValue('--gallery-gap'),'1.5em');dom.window.close();
 const css=responsiveCSS(p);assert.match(css,/--gap:2.25vw/);assert.match(css,/--gallery-gap:2.5vw!important/);assert.match(css,/--slider-caption-padding:1.25rem!important/);assert.match(css,/gap:0.5em/);
 const files=websiteFiles(p,siteCSS,'');for(const value of ['1.25rem','2.25vw','3.5%','0.75em'])assert.ok(files['css/site.css'].includes(value),value);
});

test('header and footer row, element and spacer units remain independent across devices',()=>{
 const p=newProject('blank');p.settings.siteHeaderEnabled=p.settings.siteFooterEnabled=true;p.settings.headerBuilder=newChromeLayout();p.settings.footerBuilder=newChromeLayout('footer');
 const row=p.settings.headerBuilder.rows[0];Object.assign(row,{gap:1.25,gapUnit:'rem',paddingX:2.5,paddingXUnit:'vw',paddingY:.75,paddingYUnit:'em'});row.responsive.mobile={gap:3.5,gapUnit:'%',paddingX:1.25,paddingXUnit:'rem'};
 row.zones.center.push({...newChromeBlock('button','header-button'),style:{paddingX:1.5,paddingXUnit:'rem',paddingY:.75,paddingYUnit:'em',gap:2.5,gapUnit:'vw'},responsive:{mobile:{paddingX:2.5,paddingXUnit:'%'}}});
 p.settings.footerBuilder.rows[0].zones.center.push({...newChromeBlock('spacer','footer-spacer'),width:2.5,widthUnit:'rem',height:3.25,heightUnit:'vh'});
 const clean=normalizeProject(p);assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(clean))),clean);
 const dom=new JSDOM(renderPage(clean,clean.pages[0]));const doc=dom.window.document;
 assert.equal(doc.querySelector('.chrome-row').style.getPropertyValue('--chrome-gap-desktop'),'1.25rem');assert.equal(doc.querySelector('.chrome-row').style.getPropertyValue('--chrome-gap-mobile'),'3.5%');assert.equal(doc.querySelector('[data-chrome-item="header-button"]').style.getPropertyValue('--chrome-block-paddingX-mobile'),'2.5%');assert.equal(doc.querySelector('.chrome-spacer').style.width,'2.5rem');assert.equal(doc.querySelector('.chrome-spacer').style.height,'3.25vh');dom.window.close();
});

test('menu gaps and flyout spacing accept fractions and sanitize unsupported units',()=>{
 const p=newProject();for(const [key,unit]of [['gap','rem'],['menuGap','em'],['submenuPadding','vw'],['submenuMegaPadding','%'],['submenuItemPaddingY','rem'],['submenuGap','em']]){setNavigationValue(p.navigation,'desktop',key,1.25);setNavigationValue(p.navigation,'desktop',key+'Unit',unit);}
 setNavigationValue(p.navigation,'mobile','submenuGap',2.75);setNavigationValue(p.navigation,'mobile','submenuGapUnit','vw');
 const nav=normalizeNavigation(p.navigation,p.pages);assert.equal(nav.submenuItemPaddingY,1.25);assert.equal(nav.responsive.mobile.submenuGapUnit,'vw');assert.match(navigationTokens(nav),/--nav-gap:1.25rem/);assert.match(navigationTokens(nav),/--nav-submenu-padding:1.25vw/);assert.match(navigationTokens(nav),/--nav-submenu-item-y:1.25rem/);
 assert.equal(distanceCSS({galleryGap:2,galleryGapUnit:'rem;display:none'},'galleryGap'),'2px');assert.equal(distanceNumber({galleryGap:1.375,galleryGapUnit:'rem'},'galleryGap',0,80),1.375);
 const dirty=normalizeProject({...p,pages:[{...p.pages[0],sections:[{...p.pages[0].sections[0],gapUnit:'url(evil)'}]}]});assert.equal(dirty.pages[0].sections[0].gapUnit,'px');
});

test('layout tools resolve relative gaps against their own font, viewport and content box',()=>{
 const dom=new JSDOM('<html style="font-size:20px"><body><div style="font-size:24px;padding:10px;column-gap:5%;row-gap:2em"></div></body></html>'),node=dom.window.document.querySelector('div');node.getBoundingClientRect=()=>({width:420,height:220});
 assert.equal(gapPixels(node,'column'),20);assert.equal(gapPixels(node,'row'),48);node.style.columnGap='1.5rem';assert.equal(gapPixels(node,'column'),30);node.style.columnGap='2vw';assert.equal(gapPixels(node,'column'),dom.window.innerWidth*.02);dom.window.close();
});
