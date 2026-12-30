import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM,VirtualConsole} from 'jsdom';
import {newProject,makeElement,makeSection,makeHTML,websiteFiles,clone} from '../builder/core.mjs';
import {formatCSS,formatHTML} from '../builder/export-format.mjs';
import {navigationRuntime} from '../builder/navigation-runtime.mjs';
import {sliderRuntime} from '../builder/slider-runtime.mjs';
import {formAreaRuntime} from '../builder/form-area-runtime.mjs';
const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
const runtime=await readFile(new URL('../builder/runtime.js',import.meta.url),'utf8');
const photo='data:image/webp;base64,'+btoa('x'.repeat(1024*1024));

test('website export separates readable HTML, CSS, JS and deduplicates images across pages',()=>{
 const p=newProject();p.settings.backgroundImage=photo;p.settings.logo='data:image/png;base64,'+btoa('logo');
 p.pages[0].sections[0].elements.push(makeElement('image',{src:photo}),makeElement('slider',{slides:[photo,photo]}));
 p.pages.push({...clone(p.pages[0]),id:'page-two',name:'Mehr',slug:'mehr'});
 const original=clone(p),files=websiteFiles(p,css,runtime);
 assert.deepEqual(p,original);assert.deepEqual(Object.keys(files).filter(path=>path.startsWith('assets/images/')),['assets/images/image-001.webp']);assert.equal(files['assets/images/image-001.webp'].byteLength,1024*1024);
 for(const name of ['index.html','mehr.html']){
  const html=files[name];assert.ok(!/data:(image|font)|<style\b| style=/.test(html));assert.ok(html.includes('<link rel="stylesheet" href="css/site.css">'));assert.ok(html.includes('<script src="js/site.js" defer></script>'));assert.ok(Buffer.byteLength(html)<30000);
  const doc=new JSDOM(html).window.document;
  for(const resource of doc.querySelectorAll('img[src],link[href="css/site.css"],script[src]'))assert.ok(files[resource.getAttribute('src')||resource.getAttribute('href')],`Missing resource for ${resource.outerHTML}`);
  assert.ok(html.includes('\n    <div'));assert.ok(!doc.querySelector('[data-element]'));
 }
 assert.ok(files['css/site.css'].includes('url("../assets/images/image-001.webp")'));assert.ok(!files['css/site.css'].includes('data:image'));assert.ok(files['css/site.css'].includes('\n  grid-column: '));assert.equal(files['js/site.js'],sliderRuntime()+navigationRuntime()+formAreaRuntime()+runtime.trim()+'\n');
});
test('exported styles preserve element layout, metadata and text without HTML whitespace changes',()=>{
 const p=newProject();p.settings.siteUrl='https://example.de/';p.settings.brand='Kunst & Form';
 const heading=makeElement('heading',{title:'  Hallo\nWelt & mehr!  ',col:3,span:7,padding:17,color:'#123456',radius:12});
 p.pages[0].sections=[makeSection('Inhalt',{elements:[heading]})];
 const files=websiteFiles(p,css,runtime),errors=[],console=new VirtualConsole();console.on('jsdomError',error=>errors.push(error));
 const dom=new JSDOM(files['index.html'],{virtualConsole:console}),doc=dom.window.document;
 const style=doc.createElement('style');style.textContent=files['css/site.css'];doc.head.append(style);
 assert.ok(style.sheet.cssRules.length>50);assert.deepEqual(errors,[]);
 const element=doc.querySelector('.element-heading'),computed=dom.window.getComputedStyle(element);
 assert.equal(computed.gridColumn,'3/span 7');assert.equal(computed.padding,'17px');assert.equal(computed.color,'rgb(18, 52, 86)');assert.equal(computed.borderRadius,'12px');
 const before=new JSDOM(makeHTML(p,p.pages[0],css,runtime)).window.document;assert.equal(doc.querySelector('h2').textContent,before.querySelector('h2').textContent);assert.equal(doc.querySelector('title').textContent,before.querySelector('title').textContent);
 assert.equal(JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent).name,'Kunst & Form');
 dom.window.close();
});
test('download-only pages export download behavior and ignore legacy new-tab settings',()=>{
 const p=newProject();p.navigation.tabletDisplay=p.navigation.mobileDisplay='links';p.pages[0].sections=[makeSection('Downloads',{elements:[makeElement('download',{downloadSrc:'data:application/pdf;base64,JVBERi0xLjc=',downloadFileName:'Handbuch.pdf',downloadNewTab:true})]})];
 const files=websiteFiles(p,css,runtime),doc=new JSDOM(files['index.html']).window.document,link=doc.querySelector('.content-download');
 assert.equal(link.getAttribute('href'),'Downloads/Handbuch.pdf');assert.equal(link.download,'Handbuch.pdf');assert.equal(link.hasAttribute('target'),false);assert.ok(files['js/site.js'].includes('Download wird vorbereitet'));assert.ok(files['Downloads/Handbuch.pdf']);
 const preview=new JSDOM(makeHTML(p,p.pages[0],css,runtime)).window.document;assert.equal(preview.querySelector('.content-download').hasAttribute('target'),false);assert.ok(preview.querySelector('script:not([type])').textContent.includes('Download wird vorbereitet'));
});

test('static websites omit JavaScript and custom WOFF2 files are externalized',()=>{
 const p=newProject();p.navigation.tabletDisplay=p.navigation.mobileDisplay='links';p.pages[0].sections=[makeSection('Text',{elements:[makeElement('text')]})];p.settings.font='custom';p.settings.fontData='data:font/woff2;base64,'+btoa('wOF2localfont');
 const files=websiteFiles(p,css,runtime);assert.equal(files['js/site.js'],undefined);assert.ok(!files['index.html'].includes('<script'));assert.ok(files['assets/fonts/custom.woff2']);assert.ok(files['css/site.css'].includes('url("../assets/fonts/custom.woff2")'));
});
test('logo and favicon references both resolve when their input image is identical',()=>{
 const p=newProject();p.settings.logo=p.settings.favicon='data:image/png;base64,'+btoa('same-image');
 const files=websiteFiles(p,css,runtime),doc=new JSDOM(files['index.html']).window.document;
 for(const element of doc.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"],.site-brand img'))assert.ok(files[element.getAttribute('src')||element.getAttribute('href')]);
});
test('formatters preserve selectors, quoted CSS values, nested rules and inline text',()=>{
 const source='button:hover{content:"a;b}c";background:url("image;a.svg")}@media(min-width:10px){.x/* comment */.y{--x:calc(1px + 2px);padding:0}}';
 const formatted=formatCSS(source);assert.ok(formatted.includes('button:hover {'));assert.ok(formatted.includes('.x/* comment */.y {'));assert.ok(formatted.includes('content: "a;b}c";'));assert.ok(formatted.includes('url("image;a.svg")'));
 const html='<div><p>Hallo <strong>Welt</strong>!<br>Weiter.</p><textarea> A\n B </textarea><img src="x.png" alt="Bild"></div>';
 const before=new JSDOM(html).window.document,after=new JSDOM(formatHTML(html)).window.document;
 for(const tag of ['p','textarea'])assert.equal(after.querySelector(tag).textContent,before.querySelector(tag).textContent);assert.equal(after.querySelectorAll('img').length,1);
});
