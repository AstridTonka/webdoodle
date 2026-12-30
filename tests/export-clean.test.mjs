// Clean export: no inline styles, readable class names, structured CSS, no unnecessary JavaScript.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {newProject,normalizeProject,makeElement,websiteFiles} from '../builder/core.mjs';
import {readableClassNames} from '../builder/export-names.mjs';
import {pruneExportCSS,pruneUnusedCustomProperties} from '../builder/export-css.mjs';

const siteCSS=readFileSync(new URL('../builder/site.css',import.meta.url),'utf8');
// The browser export prunes unused rules with DOMParser; emulate it so the tests see the real output.
function exportLikeBrowser(project){
 const previous=globalThis.DOMParser;globalThis.DOMParser=new JSDOM('').window.DOMParser;
 try{return websiteFiles(normalizeProject(project),siteCSS,'');}finally{globalThis.DOMParser=previous;}
}

test('exported HTML has no inline styles and no generated raster- names',()=>{
 for(const template of ['studio','portfolio','business']){
  const files=exportLikeBrowser(newProject(template)),html=files['index.html'],css=files['css/site.css'];
  assert.doesNotMatch(html,/\sstyle="/,template);assert.doesNotMatch(html,/raster-/,template);assert.doesNotMatch(css,/raster-/,template);
  assert.match(html,/class="[^"]*\bel-[a-z-]+-1\b/,template);assert.match(html,/class="[^"]*\bsec-[a-z0-9-]+/,template);
 }
});

test('the outer background of a boxed page reaches the exported CSS',()=>{
 const p=newProject('studio');Object.assign(p.settings,{pageLayout:'boxed',pageWidth:900,surroundColor:'#ff00aa'});
 const files=exportLikeBrowser(p),dom=new JSDOM(files['index.html']),surround=dom.window.document.querySelector('.site-surround');
 const rule=[...files['css/site.css'].replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{([^}]*)\}/g)].find(([,selector,body])=>body.includes('#ff00aa')&&!selector.includes('#website-root'));
 assert.ok(rule,'surround rule missing');assert.ok(surround.matches(rule[1].trim()),rule[1]);dom.window.close();
});

test('runtime state selectors survive pruning so form messages keep their colors',()=>{
 const p=newProject('blank');p.pages[0].sections[0].elements.push(makeElement('form'));p.settings.formRecipient='postfach@example.org';
 const css=exportLikeBrowser(p)['css/site.css'];
 for(const state of ['sending','error','success'])assert.match(css,new RegExp(`form-status\\[data-state="?${state}"?\\]`),state);
 assert.match(css,/var\(--success\)/);assert.match(css,/--success:/);
});

test('pages without interactive content ship no JavaScript and no empty meta tags',()=>{
 const p=newProject('blank');p.pages[0].sections[0].elements.push(makeElement('text'));
 const files=exportLikeBrowser(p);
 assert.equal(files['js/site.js'],undefined);assert.doesNotMatch(files['index.html'],/<script/);
 assert.doesNotMatch(files['index.html'],/content=""/);assert.match(files['index.html'],/<title>Startseite<\/title>/);
});

test('exported CSS is grouped under headings and drops unused custom properties',()=>{
 const files=exportLikeBrowser(newProject('studio')),css=files['css/site.css'],markup=files['index.html']+(files['js/site.js']||'');
 assert.match(css,/^\/\* webdoodle · Website-Stile/);assert.match(css,/\/\* Grundstile und Komponenten \*\//);assert.match(css,/\/\* Seitendesign: Abschnitte und Elemente \*\//);
 assert.doesNotMatch(css,/--shadow-xl:/);assert.match(css,/--primary:/);
 const declared=[...css.matchAll(/(?:^|[{;\s])(--[\w-]+)\s*:/g)].map(m=>m[1]);
 for(const name of declared)assert.ok(css.includes(`var(${name}`)||markup.includes(name),`${name} is declared but never read`);
});

test('custom CSS keeps its scope under the readable element name',()=>{
 const p=newProject('blank'),text=makeElement('text');text.customCSS='&:hover { color: #123456; } & strong { color: #654321; }';p.pages[0].sections[0].elements.push(text);
 const css=exportLikeBrowser(p)['css/site.css'];
 assert.match(css,/\.el-text-1:hover\s*\{\s*color: #123456/);assert.match(css,/\.el-text-1 strong\s*\{\s*color: #654321/);
});

test('an element styled differently on two pages never leaks one page style onto the other',()=>{
 const id='5c8b7629-e706-46b0-b15e-7338cfbb80e3';
 const page=style=>`<!doctype html><html><body><div class="site-surround"><div id="website-root" class="site-root"><main><div class="site-element raster-element-${id} element-news ${style}"></div></main></div></div></body></html>`;
 const files={'a.html':page('raster-style-1'),'b.html':page('raster-style-2'),'styles.css':'#website-root.raster-style-1,#website-root .raster-style-1{color:red}\n#website-root.raster-style-2,#website-root .raster-style-2{color:blue}\n#website-root .raster-element-'+id+'{margin:1px}'};
 readableClassNames(files);
 const nodeA=new JSDOM(files['a.html']).window.document.querySelector('.site-element'),nodeB=new JSDOM(files['b.html']).window.document.querySelector('.site-element');
 const rules=[...files['styles.css'].matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([,selector,body])=>({selector:selector.trim(),body}));
 const applied=node=>rules.filter(rule=>node.matches(rule.selector)).map(rule=>rule.body).join(';');
 assert.match(applied(nodeA),/red/);assert.doesNotMatch(applied(nodeA),/blue/);
 assert.match(applied(nodeB),/blue/);assert.doesNotMatch(applied(nodeB),/red/);
 assert.match(applied(nodeA),/margin/);assert.match(applied(nodeB),/margin/);
});

test('unused custom properties are removed repeatedly but variables read by scripts stay',()=>{
 const css=':root{--a:1px;--b:var(--a);--c:red;--d:blue}.x{color:var(--c)}';
 assert.equal(pruneUnusedCustomProperties(css,''),':root{--c:red;}.x{color:var(--c)}');
 assert.match(pruneUnusedCustomProperties(css,'el.style.getPropertyValue("--d")'),/--d:blue/);
});

test('images in the first section load immediately, the first one with high priority', async () => {
  const c = await import('../builder/core.mjs');
  const image = (col, row) => c.makeElement('image', {col, span: 6, row, rows: 4, src: 'data:image/png;base64,iVBORw0KGgo=', alt: 'Bild'});
  const p = c.newProject('blank');
  p.pages[0].sections = [c.makeSection('Oben', {elements: [image(1, 1), image(7, 1)]}), c.makeSection('Unten', {elements: [image(1, 1)]})];
  const html = c.websiteFiles(c.normalizeProject(JSON.parse(JSON.stringify(p))), '', '')['index.html'];
  const images = [...html.matchAll(/<img\b[^>]*>/g)].map(match => match[0]);
  assert.equal(images.length, 3);
  assert.match(images[0], /fetchpriority="high"/);
  assert.doesNotMatch(images[0], /loading="lazy"/);
  assert.doesNotMatch(images[1], /loading="lazy"|fetchpriority/);
  assert.match(images[2], /loading="lazy"/);
});

test('a footer icon style never hangs on a class that content icons use as well',()=>{
 const files={
  'index.html':'<div id="website-root" class="site-root"><div class="raster-element-11111111-1111-4111-8111-111111111111 element-icon"><span class="wd-icon raster-style-1">home</span></div><footer><span class="wd-icon raster-style-2">x</span></footer></div>',
  'styles.css':'#website-root .raster-style-1{--icon-family:material}#website-root .raster-style-2{--icon-family:brands}'
 };
 readableClassNames(files);
 const doc=new JSDOM(files['index.html']).window.document,[content,footer]=doc.querySelectorAll('.wd-icon');
 const applied=node=>[...files['styles.css'].matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(m=>node.matches(m[1].trim())).map(m=>m[2]).join(';');
 assert.equal(applied(content),'--icon-family:material');
 assert.equal(applied(footer),'--icon-family:brands');
});

test('pseudo-elements in single-colon spelling survive pruning, so gallery dots stay visible',()=>{
 const css='.gallery-dot:before{width:8px}.gallery-dot[aria-current=true]:before{color:red}.unused:before{color:blue}';
 const out=pruneExportCSS(css,'<button class="gallery-dot"></button>',{DOMParser:new JSDOM('').window.DOMParser});
 assert.match(out,/\.gallery-dot:before/);assert.match(out,/\[aria-current=true\]:before/);assert.doesNotMatch(out,/unused/);
});
