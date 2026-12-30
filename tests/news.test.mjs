import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,normalizeProject,makeElement,makeSection,websiteFiles,makeHTML,renderPage} from '../builder/core.mjs';
import {normalizeNews,newsPosts,newsPages,newsBase,newsPostURL} from '../builder/news.mjs';
import {newsContentControls} from '../builder/news-ui.mjs';
import {optimizeProjectImages} from '../builder/image-optimization.mjs';
const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
const post=(id,extra={})=>({id,title:'Beitrag '+id,slug:'beitrag-'+id,date:'2026-10-23',category:'Studio',author:'Astrid',excerpt:'Das ist neu.',body:'Erster Absatz.\n\nZweiter Absatz.',image:'',imageAlt:'',status:'published',pinned:false,...extra});
test('news normalize legacy projects, unique slugs and valid dates without executable content',()=>{
 const p=newProject();assert.deepEqual(normalizeProject(p),p);delete p.news;assert.deepEqual(normalizeProject(p).news,{title:'Aktuelles',posts:[]});const data=normalizeNews({posts:[post('a',{slug:'Äpfel & Grüße',date:'2026-02-31',image:'javascript:alert(1)'}),post('a',{slug:'aepfel-gruesse',status:'arbitrary'}),null]});assert.deepEqual(data.posts.map(post=>post.slug),['aepfel-gruesse','aepfel-gruesse-2']);assert.equal(data.posts[0].date,'');assert.equal(data.posts[0].image,'');assert.equal(data.posts[1].status,'draft');assert.notEqual(data.posts[0].id,data.posts[1].id);
});
test('news order is pinned first then newest and category filtering keeps drafts private',()=>{
 const p=newProject();p.news=normalizeNews({posts:[post('a',{date:'2026-10-20'}),post('b',{date:'2026-10-10',pinned:true}),post('c',{status:'draft'}),post('d',{category:'Events'})]});assert.deepEqual(newsPosts(p).map(post=>post.id),['b','d','a']);assert.deepEqual(newsPosts(p,{category:'Studio'}).map(post=>post.id),['b','a']);assert.equal(newsPosts(p,{includeDrafts:true}).length,4);
});
test('export generates overview and static articles with correct links, metadata and no draft data or images',()=>{
 const p=newProject();p.news=normalizeNews({title:'Neuigkeiten',posts:[post('a',{title:'Hallo <script>alert(1)</script>',image:'data:image/png;base64,YWJj',imageAlt:'Beschreibung'}),post('secret',{status:'draft',body:'GEHEIMER ENTWURF',image:'data:image/png;base64,ZGVm'})]});p.pages[0].sections=[makeSection('News',{elements:[makeElement('news')]})];assert.deepEqual(normalizeProject(p),p);const files=websiteFiles(p,css,'');assert.ok(files['news.html']);assert.ok(files['news-beitrag-a.html']);assert.ok(!files['news-beitrag-secret.html']);assert.equal(Object.keys(files).filter(name=>name.startsWith('assets/images/')).length,1);const all=Object.values(files).filter(value=>typeof value==='string').join('');assert.ok(!all.includes('GEHEIMER ENTWURF'));assert.ok(!all.includes('ZGVm'));assert.ok(files['news-beitrag-a.html'].includes('Zweiter Absatz.'));const dom=new JSDOM(files['news-beitrag-a.html']);assert.equal(dom.window.document.querySelector('meta[name=description]').content,'Das ist neu.');assert.equal(dom.window.document.querySelector('.news-article h1').textContent,'Hallo <script>alert(1)</script>');assert.equal(dom.window.document.querySelectorAll('script:not([src])').length,0);assert.equal(dom.window.document.querySelector('.news-cover').alt,'Beschreibung');assert.equal(dom.window.document.querySelector('.news-back').getAttribute('href'),'news.html');assert.ok(files['css/site.css'].includes('.news-card'));dom.window.close();
 const draftPage=newsPages(p,{includeDrafts:true}).find(page=>page.newsPage.postID==='secret');assert.ok(makeHTML(p,draftPage,css,'').includes('GEHEIMER ENTWURF'));
});
test('generated news URLs avoid user page filenames and preview links resolve to generated pages',()=>{
 const p=newProject();p.news=normalizeNews({posts:[post('a')]});p.pages.push({id:'other',name:'Manuelle Seite',slug:'news-beitrag-a',sections:[]});assert.equal(newsBase(p),'news-2');assert.equal(newsPostURL(p,p.news.posts[0]),'news-2-beitrag-a.html');const files=websiteFiles(p,css,'');assert.ok(files['news-beitrag-a.html']);assert.ok(files['news-2-beitrag-a.html']);assert.ok(files['news-2.html']);
});
test('news element style and category names survive import and escaped inspector controls',()=>{
 const p=newProject(),category='A" onmouseover="alert(1)';p.news=normalizeNews({posts:[post('a',{category})]});const e=makeElement('news',{newsLayout:'list',newsColumns:1,newsCardBackground:'#12345680',newsCategory:category});p.pages[0].sections=[makeSection('News',{elements:[e]})];assert.deepEqual(normalizeProject(p),p);assert.ok(renderPage(p,p.pages[0]).includes('news-list'));const dom=new JSDOM(newsContentControls(e,p,{field:()=>'',select:()=>''}));const option=dom.window.document.querySelector('option[selected]');assert.equal(option.value,category);assert.equal(option.hasAttribute('onmouseover'),false);dom.window.close();
});
test('news images join final optimization while the original project is preserved',async()=>{
 const p=newProject();p.news=normalizeNews({posts:[post('a',{image:'data:image/png;base64,YWJj'})]});const result=await optimizeProjectImages(p,{fetcher:async()=>({ok:true,blob:async()=>new Blob([new Uint8Array(100)],{type:'image/png'})}),prepare:async()=>({data:'data:image/webp;base64,ZGVm',after:20})});assert.equal(result.stats.optimized,1);assert.equal(result.project.news.posts[0].image,'data:image/webp;base64,ZGVm');assert.equal(p.news.posts[0].image,'data:image/png;base64,YWJj');
});
