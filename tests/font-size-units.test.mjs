import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {makeElement,makeSection,newProject,normalizeProject,normalizeSettings,rootStyle,renderPage,websiteFiles} from '../builder/core.mjs';
import {elementFontCSS,responsiveCSS} from '../builder/responsive.mjs';
import {elementBoxStyle} from '../builder/element-style.mjs';
import {changeTypographyUnit} from '../builder/typography.mjs';

test('fractional font sizes retain their units in saved projects, previews and exported CSS',()=>{
 const project=newProject(),elements=['px','em','rem','vw'].map(unit=>makeElement('heading',{fontSize:unit==='px'?22.5:1.375,fontSizeUnit:unit}));
 project.pages[0].sections=[makeSection('Schriftgrößen',{elements})];
 assert.deepEqual(normalizeProject(project),project);
 const doc=new JSDOM(renderPage(project,project.pages[0],true)).window.document,css=websiteFiles(project,'','')['css/site.css'];
 for(const element of elements){
  // vw relates to the visible page: at most the width of a boxed page (see layout-polish tests).
  const length=element.fontSizeUnit==='vw'?`calc(var(--site-vw-base, 100vw) * ${element.fontSize/100})`:`${element.fontSize}${element.fontSizeUnit}`,node=doc.querySelector(`[data-element="${element.id}"]`);
  if(element.fontSizeUnit==='vw'){assert.ok(node.getAttribute('style').includes(`font-size:${length}`));assert.ok(css.includes(`font-size: ${length}`)||css.includes(`font-size:${length}`));assert.ok(node.querySelector('h2').getAttribute('style').includes(length));continue;}
  assert.equal(node.style.fontSize,length);assert.match(css,new RegExp(`font-size:\\s*${length.replace('.','\\.')}`));
  assert.equal(node.querySelector('h2').style.fontSize,['em','%'].includes(element.fontSizeUnit)?'inherit':length);
 }
});

test('relative font sizes apply once to text, buttons and form controls',()=>{
 for(const unit of ['em','%']){
  const value=unit==='em'?1.5:150;
  for(const type of ['heading','text','button','input-text']){
   const element=makeElement(type,{fontSize:value,fontSizeUnit:unit}),style=elementBoxStyle(element);
   assert.ok(style.includes(`font-size:${value}${unit};`));assert.ok(style.includes('--button-size:1em;'));
   assert.ok(elementFontCSS(element).includes('font-size:inherit'));
   if(type==='input-text')assert.ok(style.includes('--field-font-size:1em;'));
  }
 }
});

test('responsive font sizes inherit units independently and unit-only overrides reach the export',()=>{
 const element=makeElement('text',{fontSize:1.375,fontSizeUnit:'rem',responsive:{tablet:{fontSize:1.125},mobile:{fontSizeUnit:'em'}}}),project=newProject();project.pages[0].sections=[makeSection('Responsiv',{elements:[element]})];
 assert.deepEqual(normalizeProject(project),project);
 const css=responsiveCSS(project);assert.ok(css.includes('font-size:1.125rem'));assert.ok(css.includes('font-size:1.375em'));assert.ok(css.includes('font-size:inherit'));
 const invalid=makeElement('text',{fontSize:2,fontSizeUnit:'rem;display:none',responsive:{mobile:{fontSize:Infinity,fontSizeUnit:'url(evil)'}}});project.pages[0].sections[0].elements=[invalid];
 const clean=normalizeProject(project).pages[0].sections[0].elements[0];assert.equal(clean.fontSizeUnit,'px');assert.equal(clean.fontSize,10);assert.deepEqual(clean.responsive,{});
});

test('global font sizes accept viewport and percentage units and preserve decimal values',()=>{
 const settings=normalizeSettings({fontSize:112.5,fontSizeUnit:'%',headingSize:3.75,headingSizeUnit:'vw'}),tokens=rootStyle(settings);
 assert.equal(settings.fontSize,112.5);assert.equal(settings.headingSize,3.75);assert.ok(tokens.includes('--body-text-size:1em'));assert.ok(tokens.includes('--body-absolute-size:1.125rem'));assert.ok(tokens.includes('--heading-size:calc(var(--site-vw-base, 100vw) * 0.0375)'));
 const converted=normalizeSettings({desktopViewport:1200,fontSize:18,headingSize:36});changeTypographyUnit(converted,'fontSize','%');assert.equal(converted.fontSize,112.5);changeTypographyUnit(converted,'headingSize','vw');assert.equal(converted.headingSize,3);changeTypographyUnit(converted,'headingSize','em');assert.equal(converted.headingSize,2);
});

test('element sizes in percent of the surrounding text become em, also on tablet and mobile',()=>{
 const project=newProject(),element=makeElement('heading',{fontSize:137.5,fontSizeUnit:'%',responsive:{tablet:{fontSize:120},mobile:{fontSize:90,fontSizeUnit:'%'}}});
 project.pages[0].sections=[makeSection('Prozent',{elements:[element]})];
 const saved=normalizeProject(project).pages[0].sections[0].elements[0];
 assert.equal(saved.fontSize,1.375);assert.equal(saved.fontSizeUnit,'em');
 assert.deepEqual(saved.responsive.tablet,{fontSize:1.2});assert.deepEqual(saved.responsive.mobile,{fontSize:0.9,fontSizeUnit:'em'});
 const again=normalizeProject(normalizeProject(project));assert.deepEqual(again.pages[0].sections[0].elements[0],saved,'converting twice changes nothing');
});
