import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeSection,normalizeProject,normalizeSettings,renderPage,websiteFiles} from '../builder/core.mjs';
import {contentWidthUnits} from '../builder/section-width.mjs';
import {themeControls,syncThemeColors} from '../builder/theme-ui.mjs';

test('content widths survive normalization and export with independent section overrides',async()=>{
 const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
 for(const unit of contentWidthUnits){
  const p=newProject();Object.assign(p.settings,{contentWidth:80.125,contentWidthUnit:unit});
  p.pages[0].sections=[makeSection('Standard'),makeSection('Voll',{kind:'full-width'}),makeSection('Eigen',{kind:'custom',contentWidth:72.375,contentWidthUnit:unit}),makeSection('Formular',{kind:'form'})];
  assert.deepEqual(normalizeProject(p),p);
  const dom=new JSDOM(renderPage(p,p.pages[0],true));const doc=dom.window.document,grids=doc.querySelectorAll('.site-grid');
  assert.equal(doc.querySelector('#website-root').style.getPropertyValue('--content-width'),`80.125${unit}`);
  assert.equal(grids[0].style.getPropertyValue('--section-content-width'),'');
  assert.equal(grids[1].style.getPropertyValue('--section-content-width'),'100%');
  assert.equal(grids[2].style.getPropertyValue('--section-content-width'),`72.375${unit}`);
  assert.equal(grids[3].parentElement.tagName,'FORM');
  const files=websiteFiles(p,css,'');
  assert.match(files['css/site.css'],new RegExp(`--content-width:\\s*80\\.125${unit}`));
  assert.match(files['css/site.css'],/--section-content-width:\s*100%/);
  assert.match(files['css/site.css'],/max-width:\s*var\(--section-content-width,\s*var\(--content-width,\s*1240px\)\)/);
  dom.window.close();
 }
});

test('legacy projects retain the old width and invalid dimensions cannot produce CSS',()=>{
 const p=newProject();delete p.settings.contentWidth;delete p.settings.contentWidthUnit;
 const s=makeSection();delete s.contentWidth;delete s.contentWidthUnit;p.pages[0].sections=[s];
 const normalized=normalizeProject(p);assert.equal(normalized.settings.contentWidth,1240);assert.equal(normalized.settings.contentWidthUnit,'px');
 for(const value of [0,-30,NaN,Infinity])assert.equal(normalizeSettings({contentWidth:value}).contentWidth,1240);
 s.kind='custom';s.contentWidth=-10;s.contentWidthUnit='px;color:red';
 assert.equal(normalizeProject(p).pages[0].sections[0].contentWidth,1240);
 assert.equal(normalizeProject(p).pages[0].sections[0].contentWidthUnit,'px');
});

test('design settings and setup expose the content width and its units',()=>{
 for(const wizard of [false,true]){
  const dom=new JSDOM(themeControls(newProject().settings,wizard));const attr=wizard?'name':'data-field',prefix=wizard?'':'settings.';
  assert.equal(dom.window.document.querySelector(`[${attr}="${prefix}contentWidth"]`).value,'1240');
  assert.deepEqual([...dom.window.document.querySelector(`[${attr}="${prefix}contentWidthUnit"]`).options].map(option=>option.value),contentWidthUnits);
  dom.window.close();
 }
});

test('page width controls follow the layout in Design and setup without a separate preview width',()=>{
 for(const wizard of [false,true]){
  const settings=normalizeSettings({pageLayout:'fluid',pageWidth:1600,desktopViewport:1900});
  const dom=new JSDOM(themeControls(settings,wizard,{section:'background'})),root=dom.window.document.querySelector('.theme-controls');
  const attr=wizard?'name':'data-field',prefix=wizard?'':'settings.',width=root.querySelector(`[${attr}="${prefix}pageWidth"]`);
  assert.equal(root.querySelector(`[${attr}="${prefix}desktopViewport"]`),null);
  assert.equal(width.closest('[data-page-width]').hidden,true);
  settings.pageLayout='boxed';syncThemeColors(root,settings);
  assert.equal(width.closest('[data-page-width]').hidden,false);assert.equal(width.value,'1600');
  settings.pageLayout='fluid';syncThemeColors(root,settings);
  assert.equal(width.closest('[data-page-width]').hidden,true);assert.equal(width.value,'1600');
  dom.window.close();
 }
});
