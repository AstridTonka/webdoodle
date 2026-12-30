import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,makeElement,makeSection,normalizeProject,renderPage,websiteFiles} from '../builder/core.mjs';
import {normalizeTextEffects,textEffectStyle} from '../builder/text-effects.mjs';
import {normalizeSlider,sliderStyle} from '../builder/slider.mjs';
import {newChromeLayout,normalizeChromeLayout,chromeRowView} from '../builder/site-chrome.mjs';
import {responsiveCSS,setResponsive,responsiveValue} from '../builder/responsive.mjs';
import {gradientCSS,gradientStops,setGradientStops} from '../builder/gradients.mjs';
import {readFileSync as readSiteCSS} from 'node:fs';
// Real base styles: the export drops custom properties that no rule reads.
const siteCSS=readSiteCSS(new URL('../builder/site.css',import.meta.url),'utf8');

const stops=[{id:'start',color:'#ff0000',position:0},{id:'middle',color:'#00ff0080',position:37.5},{id:'end',color:'#0000ff',position:100}];
const mobile=[{id:'a',color:'#123456',position:10},{id:'b',color:'#abcdef',position:60},{id:'c',color:'#7764df00',position:95}];

test('multi-stop text gradients survive all supported text types, responsive overrides and export',()=>{
 for(const type of ['heading','hero','card','text','html-p','html-blockquote','html-pre','html-h1','html-h6']){
  const e=makeElement(type,{textPaint:'gradient'});setGradientStops(e,'text',stops);
  const expected=gradientCSS({angle:135,stops});assert.ok(textEffectStyle(e).includes(expected));
  const p=newProject();p.pages[0].sections=[makeSection('Text',{elements:[e]})];
  assert.ok(renderPage(p,p.pages[0]).includes(expected),type);
  setResponsive(e,'mobile','textGradientStops',mobile);setResponsive(e,'mobile','textGradientType','radial');
  const clean=normalizeProject(p);assert.deepEqual(normalizeProject(clean),clean);assert.deepEqual(clean.pages[0].sections[0].elements[0].textGradientStops,stops);
  assert.ok(textEffectStyle(responsiveValue(e,'mobile')).includes(gradientCSS({mode:'radial',stops:mobile})));
  assert.ok(responsiveCSS(p).includes('#abcdef 60%'));const files=websiteFiles(p,siteCSS,'');assert.ok(files['css/site.css'].includes('#00ff0080 37.5%'));assert.ok(files['css/site.css'].includes('#7764df00 95%'));
 }
 const dirty=normalizeTextEffects({textGradientStops:[...stops,{color:'red;display:none',position:50}]});assert.deepEqual(dirty.textGradientStops,stops);assert.equal(dirty.textGradientStart,stops[0].color);assert.equal(dirty.textGradientEnd,stops.at(-1).color);
 assert.ok(textEffectStyle({textPaint:'gradient',textGradientStart:'#123456',textGradientEnd:'#abcdef'}).includes('linear-gradient(135deg,#123456,#abcdef)'));
});

test('gallery text and caption gradients keep their own stops and backwards-compatible endpoints',()=>{
 const e=makeElement('slider',{slides:['data:image/png;base64,YQ=='],slideCaptions:[{title:'Galerietitel'}],sliderTextPaint:'gradient',sliderCaptionBackground:'gradient',sliderTextColor:'#112233',sliderTextGradientEnd:'#aabbcc'});
 assert.deepEqual(gradientStops(e,'sliderText').map(stop=>stop.color),['#112233','#aabbcc']);
 setGradientStops(e,'sliderText',stops);setGradientStops(e,'sliderCaption',mobile);
 const clean=normalizeSlider(e);assert.deepEqual(clean.sliderTextGradientStops,stops);assert.deepEqual(clean.sliderCaptionGradientStops,mobile);assert.equal(clean.sliderCaptionColor,'#00000080');assert.equal(clean.sliderTextColor,'#112233');
 assert.ok(sliderStyle(e).includes('--slider-text-paint:'+gradientCSS({angle:90,stops})));assert.ok(sliderStyle(e).includes('--slider-caption-background:'+gradientCSS({angle:90,stops:mobile})));
 const p=newProject();p.pages[0].sections=[makeSection('Galerie',{elements:[e]})];assert.deepEqual(normalizeProject(p),p);const files=websiteFiles(p,siteCSS,'');assert.ok(files['css/site.css'].includes('#00ff0080 37.5%'));assert.ok(files['css/site.css'].includes('#abcdef 60%'));
});

test('switching gallery gradients to solid colors preserves both independent paints',()=>{
 const e=makeElement('slider',{sliderTextPaint:'gradient',sliderCaptionBackground:'gradient',sliderTextColor:'#112233',sliderCaptionColor:'#33445580'});
 setGradientStops(e,'sliderText',stops);setGradientStops(e,'sliderCaption',mobile);
 const solid=normalizeSlider({...e,sliderTextPaint:'color',sliderCaptionBackground:'color',sliderTextColor:'#00ff00',sliderCaptionColor:'#ff880080'});
 assert.equal(solid.sliderTextColor,'#00ff00');assert.equal(solid.sliderCaptionColor,'#ff880080');assert.deepEqual(solid.sliderTextGradientStops,stops);assert.deepEqual(solid.sliderCaptionGradientStops,mobile);
 assert.ok(sliderStyle(solid).includes('--slider-caption-background:#ff880080'));const gradient=normalizeSlider({...solid,sliderTextPaint:'gradient',sliderCaptionBackground:'gradient'});assert.ok(sliderStyle(gradient).includes('#00ff0080 37.5%'));
});

test('chrome paint modes retain gradient stops and an independent solid color on every device',()=>{
 const p=newProject(),layout=newChromeLayout('header'),row=layout.rows[0];Object.assign(row,{background:'#eeeeee',background2:'#0000ff',backgroundPaint:'color',backgroundGradientStops:stops});row.responsive.mobile={background:'#aabbcc80',backgroundPaint:'gradient',backgroundGradientStops:mobile};
 p.settings.headerBuilder=normalizeChromeLayout(layout);assert.deepEqual(p.settings.headerBuilder.rows[0].backgroundGradientStops,stops);assert.equal(p.settings.headerBuilder.rows[0].background,'#eeeeee');assert.equal(chromeRowView(p.settings.headerBuilder.rows[0],'mobile').backgroundPaint,'gradient');
 const files=websiteFiles(p,siteCSS,'');assert.match(files['css/site.css'],/--chrome-background-desktop:\s*#eeeeee/);assert.ok(files['css/site.css'].includes('#abcdef 60%'));assert.deepEqual(normalizeProject(p),p);
});

test('header and footer multi-stop backgrounds inherit per device and can switch back to a single color',()=>{
 const p=newProject();
 for(const kind of ['header','footer']){
  const layout=newChromeLayout(kind),row=layout.rows[0];Object.assign(row,{backgroundGradientStops:stops,background:stops[0].color,background2:stops.at(-1).color});
  row.responsive.mobile={backgroundGradientStops:mobile,background:mobile[0].color,background2:mobile.at(-1).color};row.responsive.tablet={background:'#eeeeee',background2:'',backgroundGradientStops:[]};
  const clean=normalizeChromeLayout(layout,kind);assert.deepEqual(chromeRowView(clean.rows[0],'desktop').backgroundGradientStops,stops);assert.deepEqual(chromeRowView(clean.rows[0],'mobile').backgroundGradientStops,mobile);assert.deepEqual(chromeRowView(clean.rows[0],'tablet').backgroundGradientStops,[]);
  p.settings[kind+'Builder']=clean;p.settings[kind==='header'?'siteHeaderEnabled':'siteFooterEnabled']=true;
 }
 assert.deepEqual(normalizeProject(p),p);const files=websiteFiles(p,siteCSS,'');assert.ok(files['css/site.css'].includes('#00ff0080 37.5%'));assert.ok(files['css/site.css'].includes('#abcdef 60%'));assert.match(files['css/site.css'],/--chrome-background-tablet:\s*#eeeeee/);
});
