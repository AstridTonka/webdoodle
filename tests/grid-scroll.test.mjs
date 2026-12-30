import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeSection,makeElement,normalizeProject,normalizeSettings,defaultSettings,renderPage,websiteFiles,rootStyle,contrastText} from '../builder/core.mjs';
import {ensureCell,normalizeCell} from '../builder/layout-containers.mjs';
import {setResponsive,responsiveSection,responsiveCSS} from '../builder/responsive.mjs';
import {wizardMarkup,wizardStepIndex} from '../builder/wizard.mjs';

const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
test('grid columns clip by default and scrolling colors are independent, sanitized and preserved on import',()=>{
 const project=newProject(),grid=makeElement('grid-container'),first=ensureCell(grid,0),second=ensureCell(grid,1);project.pages[0].sections=[makeSection('Grid',{elements:[grid]})];
 assert.equal(first.cellScroll,false);assert.equal(second.cellScroll,false);
 Object.assign(first,{cellScroll:true,cellScrollbarColor:'#aabbcc',cellScrollbarTrackColor:'#12345680'});
 assert.deepEqual(normalizeProject(project),project);
 const dom=new JSDOM(renderPage(project,project.pages[0]));try{
  const cell=slot=>dom.window.document.querySelector(`.layout-cell-${grid.id}-${slot}`);
  assert.equal(cell(0).style.getPropertyValue('--cell-overflow'),'auto');assert.equal(cell(1).style.getPropertyValue('--cell-overflow'),'hidden');
  assert.equal(cell(0).style.getPropertyValue('--cell-scrollbar-thumb'),'#aabbcc');assert.equal(cell(0).style.getPropertyValue('--cell-scrollbar-track'),'#12345680');assert.equal(cell(0).tabIndex,0);assert.equal(cell(0).getAttribute('role'),'region');
 }finally{dom.window.close();}
 const bad=normalizeCell({cellScroll:'true',cellScrollbarColor:'red;display:none',cellScrollbarTrackColor:'url(evil)'});assert.equal(bad.cellScroll,false);assert.ok(!JSON.stringify(bad).includes('display:none'));assert.ok(!JSON.stringify(bad).includes('url(evil)'));
 assert.match(css,/\.layout-grid>\.layout-cell\{overflow:var\(--cell-overflow,\s*hidden\)/);
});

test('column scrolling overrides desktop settings independently on tablet and mobile in exported CSS',()=>{
 const project=newProject(),grid=makeElement('grid-container'),cell=ensureCell(grid,0);project.pages[0].sections=[makeSection('Grid',{elements:[grid]})];
 Object.assign(cell,{cellScroll:true,cellScrollbarColor:'#ff0000'});setResponsive(cell,'tablet','cellScroll',false);setResponsive(cell,'mobile','cellScrollbarColor','#00ff00');
 assert.equal(responsiveSection(project.pages[0].sections[0],'tablet').elements[0].containerCells[0].cellScroll,false);
 assert.equal(responsiveSection(project.pages[0].sections[0],'mobile').elements[0].containerCells[0].cellScroll,true);
 const styles=responsiveCSS(project);assert.match(styles,/--cell-overflow:hidden!important/);assert.match(styles,/--cell-scrollbar-thumb:#00ff00!important/);
 const files=websiteFiles(project,css,'');assert.match(files['css/site.css'],/--cell-scrollbar-thumb:\s*#ff0000/);assert.match(files['css/site.css'],/--cell-scrollbar-thumb:\s*#00ff00\s*!important/);assert.ok(files['css/site.css'].includes('::-webkit-scrollbar-thumb'));assert.ok(files['css/site.css'].includes('scrollbar-color:'));
});

test('text selection is named in step two and exports a contrasting foreground and safe selection rules',()=>{
 const project=newProject();project.settings.selectionColor='#ffd200';project.settings.paletteColors.push('selectionColor');
 assert.equal(normalizeSettings(project.settings).selectionColor,'#ffd200');assert.equal(normalizeSettings({selectionColor:'red;display:none'}).selectionColor,defaultSettings.selectionColor);
 const variables=rootStyle(project.settings);assert.ok(variables.includes('--selection-background:#ffd200'));assert.ok(variables.includes(`--selection-text:${contrastText('#ffd200',project.settings.background)}`));
 const html=wizardMarkup({settings:project.settings,step:wizardStepIndex('colors'),initial:false});assert.ok(html.includes('Textauswahl (Markierung)'));assert.ok(html.includes('name="selectionColor"'));assert.ok(html.includes('preview-selection-example'));
 const dom=new JSDOM(),previous=globalThis.DOMParser;globalThis.DOMParser=dom.window.DOMParser;
 try{const files=websiteFiles(project,css,'');assert.ok(files['css/site.css'].includes('::selection'));assert.ok(files['css/site.css'].includes('--selection-background'));assert.ok(files['css/site.css'].includes('--selection-text'));}
 finally{globalThis.DOMParser=previous;dom.window.close();}
});
