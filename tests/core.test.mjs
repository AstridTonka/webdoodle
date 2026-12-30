import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {newProject,normalizeProject,makeHTML,renderPage,makeElement,makeSection,templateSections,projectWarnings,safeUrl,zipFiles,clamp,fontCSS} from '../builder/core.mjs';

const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
const runtime=await readFile(new URL('../builder/runtime.js',import.meta.url),'utf8');
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jY1kAAAAASUVORK5CYII=';

test('projects round-trip without changing content or identity',()=>{
 const p=newProject();assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(p))),p);
});
test('all templates produce valid independent 12-column layouts',()=>{
 for(const type of ['studio','business','portfolio','blank']){
  const p=newProject();p.pages[0].sections=templateSections(type);
  assert.deepEqual(normalizeProject(p),p);
  for(const s of p.pages[0].sections) for(const e of s.elements){assert.ok(e.col+e.span<=13);assert.ok(e.row>=1);assert.ok(e.rows>=1);}
  assert.ok(!projectWarnings(p).some(w=>w.includes('überlappen')));
 }
});
test('zero spacing and square corners survive serialization',()=>{
 const p=newProject();p.settings.radius=0;const s=p.pages[0].sections[0];s.padding=0;s.gap=0;s.elements[0].radius=0;
 const normalized=normalizeProject(p);assert.equal(normalized.settings.radius,0);assert.equal(normalized.pages[0].sections[0].padding,0);assert.equal(normalized.pages[0].sections[0].gap,0);assert.equal(normalized.pages[0].sections[0].elements[0].radius,0);
});
test('imports clamp invalid coordinates and reject untrusted style values',()=>{
 const p=newProject(),e=p.pages[0].sections[0].elements[0];p.pages[0].sections[0].elements=[e];Object.assign(e,{col:12,span:12,row:-20,rows:500,padding:500,background:'red;background:url(https://invalid.test)',align:'left;display:none',fontSize:NaN});
 const result=normalizeProject(p).pages[0].sections[0].elements[0];assert.equal(result.span,1);assert.equal(result.row,1);assert.equal(result.rows,30);assert.equal(result.padding,80);assert.equal(result.align,'left');assert.equal(result.background,'#ffffff');
 assert.equal(clamp(2.6,1,12),3);
});
test('malformed imports fail clearly',()=>{
 for(const value of [null,{}, {version:99,pages:[]},{version:1,pages:[]},{version:1,pages:[{sections:null}]}]) assert.throws(()=>normalizeProject(value));
});
test('imports deduplicate IDs, slugs, and strip unsafe page names from filenames',()=>{
 const p=newProject();p.pages.push(structuredClone(p.pages[0]));p.pages[1].slug='../../index';
 const result=normalizeProject(p),ids=[];
 for(const page of result.pages){ids.push(page.id);for(const s of page.sections){ids.push(s.id,...s.elements.map(e=>e.id));}}
 assert.equal(ids.length,new Set(ids).size);assert.equal(result.pages[1].slug,'index-2');
});
test('links only permit expected web, contact, local-page and anchor destinations',()=>{
 for(const unsafe of ['javascript:alert(1)','data:text/html,<script>alert(1)</script>','//evil.test','file:///C:/test','../secret.html'])assert.equal(safeUrl(unsafe),'#kontakt');
 for(const safe of ['https://example.de','mailto:a@example.de','tel:+491234','#kontakt','portfolio.html#arbeit'])assert.equal(safeUrl(safe),safe);
 assert.equal(safeUrl('data:image/svg+xml;base64,PHN2Zz4=',true),'');assert.equal(safeUrl(png,true),png);
});
test('text and metadata cannot inject markup into the export',()=>{
 const p=newProject();p.settings.title='</title><script>alert(1)</script>';p.settings.brand='" onclick="alert(1)';p.settings.description='"><img src=x onerror=alert(1)>';
 p.pages[0].sections[0].elements[0].title='<img src=x onerror=alert(1)>';
 const html=makeHTML(p,p.pages[0],css,runtime);
 assert.ok(html.includes('&lt;/title&gt;'));assert.ok(!html.includes('<script>alert(1)</script>'));assert.ok(!html.includes('<img src=x'));assert.ok(html.includes('&lt;img src=x'));
});
test('export contains all head metadata and actual root design tokens',()=>{
 const p=newProject();Object.assign(p.settings,{author:'Astrid',primary:'#123456',description:'Beschreibung',keywords:'Fotografie'});const html=makeHTML(p,p.pages[0],css,runtime);
 for(const name of ['description','keywords','author','viewport','theme-color'])assert.ok(html.includes(`name="${name}"`));
 Object.assign(p.settings,{author:'',description:'',keywords:''});const empty=makeHTML(p,p.pages[0],css,runtime);for(const name of ['description','keywords','author'])assert.ok(!empty.includes(`name="${name}"`),name);assert.doesNotMatch(empty,/content=""/);
 assert.ok(html.includes(':root{--primary:#123456'));assert.ok(html.includes('lang="de"'));assert.ok(html.includes('Astrid'));
});
test('export is standalone and contains no editor controls',()=>{
 const p=newProject();const image=makeElement('image',{src:png,alt:'Testbild',row:12});p.pages[0].sections[0].elements.push(image);p.settings.logo=png;
 const html=makeHTML(p,p.pages[0],css,runtime);
 assert.ok(html.includes(png));assert.ok(!html.includes('data-element='));assert.ok(!html.includes('element-handle'));assert.ok(!html.includes('data-section='));assert.ok(!html.includes('builder/'));assert.ok(!/<(?:script|link)[^>]+(?:src|href)=/.test(html));
 const script=html.match(/<script>([\s\S]*?)<\/script>/);assert.ok(script);assert.doesNotThrow(()=>new Function(script[1]));assert.ok(html.endsWith('</script></body></html>'));
});
test('static pages do not ship JavaScript',()=>{
 const p=newProject();p.navigation.tabletDisplay=p.navigation.mobileDisplay='links';p.pages[0].sections=[makeSection('Text',{elements:[makeElement('heading')]})];const html=makeHTML(p,p.pages[0],css,runtime);assert.ok(!html.includes('<script>'));
 p.pages[0].sections[0].elements[0].animation='rise';assert.ok(makeHTML(p,p.pages[0],css,runtime).includes('<script>'));
});
test('all supported block types render without depending on the editor',()=>{
 const p=newProject();p.pages[0].sections=[makeSection('Alle Bausteine',{elements:['hero','heading','text','image','button','card','slider','form','scene','spacer'].map((type,i)=>makeElement(type,{row:i*12+1,slides:type==='slider'?[png,png]:[],src:png}))})];
 const html=makeHTML(p,p.pages[0],css,runtime);assert.ok(html.includes('data-slider'));assert.ok(html.includes('data-contact'));assert.ok(html.includes('data-scene'));assert.ok(html.includes('data-next'));assert.ok(html.includes('required'));
});
test('custom fonts are embedded and unsafe fonts are removed on import',()=>{
 const p=newProject();p.settings.font='custom';p.settings.fontData='data:font/woff2;base64,d09GMg==';assert.ok(fontCSS(normalizeProject(p).settings).includes('@font-face'));
 p.settings.fontData='x");}</style><script>alert(1)</script>';assert.equal(fontCSS(normalizeProject(p).settings),'');
});
test('multipage export uses distinct titles and relative navigation links',()=>{
 const p=newProject();p.pages.push({id:'about',name:'Über uns',slug:'ueber-uns',sections:templateSections('blank')});assert.ok(makeHTML(p,p.pages[1],css,runtime).includes('<title>Über uns</title>'));p.settings.brand='Testfirma';const html=makeHTML(p,p.pages[1],css,runtime);
 assert.ok(html.includes('<title>Über uns · Testfirma</title>'));assert.ok(html.includes('href="index.html"'));assert.ok(html.includes('aria-current="page" href="ueber-uns.html"'));
 assert.ok(html.includes('href="index.html#kontakt"'));
});
test('an explicit main heading takes precedence over an automatic hero heading',()=>{
 const p=newProject();
 p.pages[0].sections=[makeSection('Intro',{elements:[makeElement('heading',{headingLevel:'h1',title:'Intro'}),makeElement('hero')]})];
 const html=makeHTML(p,p.pages[0],css,runtime);
 assert.equal((html.match(/<h1\b/g)||[]).length,1);
 assert.ok(html.includes('<h2 class="hero-title">'));
});

test('only the first hero is the page heading',()=>{
 const p=newProject(),html=makeHTML(p,p.pages[0],css,runtime);assert.equal((html.match(/<h1\b/g)||[]).length,1);assert.ok(html.includes('<h2 class="hero-title">'));
});
test('forms export native validation, POST endpoint and configured HTTPS delivery',()=>{
 const p=newProject(),form=p.pages[0].sections[2].elements[1];form.endpoint='https://example.de/contact';form.recipient='hallo@example.de';
 let html=makeHTML(p,p.pages[0],css,runtime);assert.ok(html.includes('action="https://example.de/contact" method="post"'));assert.ok(html.includes('type="email"'));assert.ok(html.includes('name="consent" required'));
 form.endpoint='';Object.assign(p.settings,{formSiteURL:'https://example.de',formDeliveryMode:'endpoint',formEndpoint:'https://formspree.io/f/abcdefgh'});html=makeHTML(p,p.pages[0],css,runtime);assert.ok(html.includes('action="https://formspree.io/f/abcdefgh"'));assert.ok(!projectWarnings(p).some(w=>w.includes('Formular')));
});
test('export warns about unconnected forms, missing images, and intersecting rectangles',()=>{
 const p=newProject(),s=p.pages[0].sections[0];s.elements=[makeElement('image',{col:1,span:6,row:3,rows:6}),makeElement('text',{col:4,span:6,row:1,rows:4}),makeElement('slider',{row:12})];
 const warnings=projectWarnings(p);assert.ok(warnings.some(w=>w.includes('überlappen')));assert.ok(warnings.some(w=>w.includes('Platzhalter')));assert.ok(warnings.some(w=>w.includes('Slider')));assert.ok(warnings.some(w=>w.includes('Formular')));
});
test('ZIP entries have valid CRC32, correct offsets, and UTF-8 content',async()=>{
 const files={'index.html':'<!doctype html><p>Grüße aus Köln ✦</p>','kontakt.html':'Hallo','LIESMICH.txt':'Alle Dateien hochladen.'},blob=zipFiles(files),bytes=new Uint8Array(await blob.arrayBuffer()),view=new DataView(bytes.buffer),decoder=new TextDecoder();
 const independentCRC=data=>{let crc=0xffffffff;for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return(crc^0xffffffff)>>>0;};
 let offset=0;
 for(const [name,content]of Object.entries(files)){
  assert.equal(view.getUint32(offset,true),0x04034b50);assert.equal(view.getUint16(offset+6,true),0x800);assert.equal(view.getUint16(offset+8,true),0);
  const length=view.getUint32(offset+18,true),nameLength=view.getUint16(offset+26,true),dataOffset=offset+30+nameLength,data=bytes.slice(dataOffset,dataOffset+length);
  assert.equal(decoder.decode(bytes.slice(offset+30,dataOffset)),name);assert.equal(decoder.decode(data),content);assert.equal(independentCRC(data),view.getUint32(offset+14,true));offset=dataOffset+length;
 }
 const end=bytes.length-22;assert.equal(view.getUint32(end,true),0x06054b50);assert.equal(view.getUint16(end+10,true),3);assert.equal(view.getUint32(end+16,true),offset);
 for(const name of Object.keys(files)){assert.equal(view.getUint32(offset,true),0x02014b50);const size=view.getUint16(offset+28,true);assert.equal(decoder.decode(bytes.slice(offset+46,offset+46+size)),name);offset+=46+size;}
 assert.equal(offset,end);
});
test('editor rendering exposes selection only in editing mode',()=>{
 const p=newProject(),id=p.pages[0].sections[0].elements[0].id,editor=renderPage(p,p.pages[0],true,id),exported=renderPage(p,p.pages[0]);
 assert.ok(editor.includes(`data-element="${id}"`));assert.ok(editor.includes('is-selected'));assert.ok(!exported.includes('draggable'));assert.ok(!exported.includes('is-selected'));
});
