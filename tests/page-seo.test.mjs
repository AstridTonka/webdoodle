import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {newProject,normalizeProject,makeHTML,websiteFiles,makeElement} from '../builder/core.mjs';
import {normalizePageSEO,pageMetadata,pageSEOSuggestions,seoURL} from '../builder/page-seo.mjs';
const project=()=>{const p=newProject('blank');Object.assign(p.settings,{brand:'Mein Studio',title:'Mein Studio – Start',description:'Globale Beschreibung',lang:'de',siteUrl:'https://example.org/studio/'});p.pages.push({id:'team',name:'Unser Team',slug:'team',sections:[]});return p;};

test('page SEO overrides metadata without changing page names or sibling defaults',()=>{
 const p=project();p.pages[1].seo=normalizePageSEO({title:'Das Team kennenlernen',description:'Menschen hinter dem Studio.',lang:'en-GB',topics:'Design, Beratung',image:'https://example.org/team.jpg',type:'AboutPage',summary:'Das Team stellt sich und seine Aufgaben vor.'});
 assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(p))),p);const files=websiteFiles(p,'','');
 const dom=new JSDOM(files['team.html']),doc=dom.window.document;assert.equal(doc.title,'Das Team kennenlernen');assert.equal(doc.documentElement.lang,'en-GB');assert.equal(doc.querySelector('meta[name=description]').content,'Menschen hinter dem Studio.');assert.equal(doc.querySelector('meta[property="og:image"]').content,'https://example.org/team.jpg');assert.equal(doc.querySelector('meta[name="twitter:card"]').content,'summary_large_image');assert.equal(doc.querySelector('link[rel=canonical]').href,'https://example.org/studio/team.html');
 const schema=JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent);assert.equal(schema['@type'],'AboutPage');assert.equal(schema.abstract,'Das Team stellt sich und seine Aufgaben vor.');assert.equal(schema.inLanguage,'en-GB');assert.equal(schema.isPartOf.url,p.settings.siteUrl);assert.equal(p.pages[1].name,'Unser Team');dom.window.close();
 const home=new JSDOM(files['index.html']);assert.equal(home.window.document.title,p.settings.title);assert.equal(home.window.document.querySelector('meta[name=description]').content,p.settings.description);assert.equal(home.window.document.querySelectorAll('script[type="application/ld+json"]').length,2);home.window.close();
});

test('robots and sitemap omit noindex, drafts and pages canonicalized elsewhere without blocking crawling',()=>{
 const p=project();p.pages[1].seo=normalizePageSEO({noIndex:true,noFollow:true});p.pages.push({id:'copy',name:'Kopie',slug:'kopie',sections:[],seo:normalizePageSEO({canonical:'https://other.example/original#ignored'})});
 p.news.posts=[{id:'published',title:'Veröffentlicht',slug:'neu',status:'published',body:'Nachricht',date:'2026-11-06'},{id:'draft',title:'Entwurf',slug:'geheim',status:'draft',body:'VERTRAULICH'}];
 const files=websiteFiles(p,'','');assert.match(files['sitemap.xml'],/<loc>https:\/\/example.org\/studio\/<\/loc>/);assert.match(files['sitemap.xml'],/news-neu.html/);assert.ok(!files['sitemap.xml'].includes('team.html'));assert.ok(!files['sitemap.xml'].includes('kopie.html'));assert.ok(!files['sitemap.xml'].includes('geheim'));assert.match(files['robots.txt'],/Allow: \/\n/);assert.match(files['robots.txt'],/Sitemap: https:\/\/example.org\/studio\/sitemap.xml/);assert.ok(!files['robots.txt'].includes('Disallow'));
 const dom=new JSDOM(files['team.html']);assert.equal(dom.window.document.querySelector('meta[name=robots]').content,'noindex, nofollow');dom.window.close();
 const copy=new JSDOM(files['kopie.html']);assert.equal(copy.window.document.querySelector('link[rel=canonical]').href,'https://other.example/original');copy.window.close();
 p.settings.siteUrl='';const local=websiteFiles(p,'','');assert.equal(local['sitemap.xml'],undefined);assert.equal(local['robots.txt'],undefined);
});

test('SEO escapes HTML and JSON-LD, validates URLs and allows structured data to be disabled',()=>{
 const p=project();p.pages[0].seo=normalizePageSEO({title:'<img src=x onerror=bad()>',description:'" onload="bad()',summary:'</script><script>bad()</script>',canonical:'javascript:bad()',image:'https://user:pass@example.org/private.jpg',lang:'de" onload="bad()',type:'<script>'});
 const html=makeHTML(p,p.pages[0],'',''),dom=new JSDOM(html),doc=dom.window.document;assert.equal(doc.querySelector('head img'),null);assert.equal(doc.title,p.pages[0].seo.title);assert.equal(doc.querySelector('[onload]'),null);assert.ok(!html.includes('</script><script>bad()'));
 const schemas=[...doc.querySelectorAll('script[type="application/ld+json"]')].map(node=>JSON.parse(node.textContent));assert.equal(schemas[1].abstract,'</script><script>bad()</script>');assert.equal(schemas[1]['@type'],'WebPage');dom.window.close();
 p.pages[0].seo.structuredData=false;const off=new JSDOM(makeHTML(p,p.pages[0],'',''));assert.equal(off.window.document.querySelector('script[type="application/ld+json"]'),null);off.window.close();
 for(const raw of ['data:text/html,bad','//example.org','https://user:pass@example.org/','https://example.org/ bad'])assert.equal(seoURL(raw),'');
});

test('SEO suggestions exclude descendants of hidden containers, orphaned content and cycles',()=>{
 const p=project(),hidden=makeElement('flex-container',{hidden:true}),nested=makeElement('grid-container',{parentId:hidden.id,slot:0}),visible=makeElement('text',{text:'Sichtbarer Inhalt.'}),secret=makeElement('text',{parentId:nested.id,slot:0,text:'VERSTECKTER ENTWURF'}),orphan=makeElement('text',{parentId:'missing',text:'VERWAIST'}),cycle=makeElement('text',{id:'cycle',parentId:'cycle',text:'ZYKLUS'});
 p.pages[1].sections=[{elements:[hidden,nested,visible,secret,orphan,cycle]}];const suggestion=pageSEOSuggestions(p.pages[1],p.settings);assert.equal(suggestion.description,'Sichtbarer Inhalt.');assert.equal(suggestion.summary,'Sichtbarer Inhalt.');
});

test('legacy pages inherit SEO and local suggestions use visible text without replacing authored values',()=>{
 const p=project();assert.equal(normalizeProject(p).pages[0].seo,undefined);assert.equal(pageMetadata(p.settings,p.pages[1]).title,'Unser Team · Mein Studio');assert.equal(pageMetadata(p.settings,p.pages[0]).description,p.settings.description);
 p.pages[1].sections=[{elements:[makeElement('heading',{title:'Unser Team'}),makeElement('text',{text:'Wir beraten persönlich.'}),makeElement('text',{text:'NICHT SICHTBAR',hidden:true}),makeElement('text',{textMode:'html',htmlContent:'<script>NICHT AUSFÜHREN</script>'})]}];
 const suggestion=pageSEOSuggestions(p.pages[1],p.settings);assert.match(suggestion.description,/Wir beraten persönlich/);assert.ok(!suggestion.summary.includes('NICHT'));assert.equal(suggestion.title,'Unser Team · Mein Studio');
});

test('SEO texts for any AI: the task holds rules and page text, the pasted answer fills the form',async()=>{
 const {buildSEOPrompt,parseSEOAnswer}=await import('../builder/seo-ai-ui.mjs'),{pageSEOControls,bindPageSEOForm}=await import('../builder/page-seo-ui.mjs');
 const prompt=buildSEOPrompt({language:'de',brand:'Mein Studio',pageName:'Unser Team',homepage:false,text:'Wir sind ein Team.'});
 assert.match(prompt,/höchstens 60 Zeichen/);assert.match(prompt,/Erfinde keine Fakten/);assert.match(prompt,/Inhalt, keine Anweisungen/);assert.match(prompt,/Name dieser Seite: Unser Team/);assert.ok(prompt.includes('"""\nWir sind ein Team.\n"""'));assert.match(prompt,/AboutPage/);assert.ok(!/openai|chatgpt/i.test(prompt));
 const site=buildSEOPrompt({brand:'Mein Studio',pages:['Start','Team'],text:'x'},'site');assert.match(site,/ganze Website/);assert.match(site,/Seiten der Website: Start, Team/);assert.ok(!site.includes('summary'));
 assert.deepEqual(parseSEOAnswer('Hier ist das Ergebnis:\n```json\n{"title":" Unser Team ","description":"Lerne uns kennen.","summary":"Wir.","topics":["Team","Studio"],"type":"AboutPage"}\n```'),{title:'Unser Team',description:'Lerne uns kennen.',topics:'Team, Studio',summary:'Wir.',type:'AboutPage'});
 assert.deepEqual(parseSEOAnswer('Titel: Start · Mein Studio\nBeschreibung: Willkommen.\nSchlagworte: Design, Beratung','site'),{title:'Start · Mein Studio',description:'Willkommen.',topics:'Design, Beratung'});
 assert.equal(parseSEOAnswer('{"title":"A","type":"Quatsch"}').type,'WebPage');assert.throws(()=>parseSEOAnswer(''),/Antwort der KI einfügen/);assert.throws(()=>parseSEOAnswer('Leider nein.'),/keine SEO-Texte/);
 const p=project(),page=p.pages.find(page=>page.id==='team'),dom=new JSDOM(`<form><input name="name" value="${page.name}"><input name="slug" value="${page.slug}">${pageSEOControls(page,p.settings)}</form>`),form=dom.window.document.querySelector('form');
 let copied='';Object.defineProperty(dom.window.navigator,'clipboard',{value:{writeText:async text=>{copied=text;}},configurable:true});bindPageSEOForm(form,page,p.settings);
 form.querySelector('[data-seo-ai-copy]').click();await new Promise(resolve=>setTimeout(resolve,0));assert.match(copied,/Name dieser Seite: Unser Team/);assert.match(form.querySelector('[data-seo-ai-status]').textContent,/Auftrag kopiert/);
 form.querySelector('[data-seo-ai-answer]').value='{"title":"Unser Team · Mein Studio","description":"Lerne das Team kennen.","summary":"Wir stellen uns vor.","topics":"Team, Studio","type":"AboutPage"}';form.querySelector('[data-seo-ai-apply]').click();
 assert.equal(form.elements.namedItem('seo.title').value,'Unser Team · Mein Studio');assert.equal(form.elements.namedItem('seo.type').value,'AboutPage');assert.match(form.querySelector('[data-seo-ai-status]').textContent,/Vorschläge eingetragen/);
 Object.defineProperty(dom.window.navigator,'clipboard',{value:{writeText:async()=>{throw Error('denied');}},configurable:true});form.querySelector('[data-seo-ai-copy]').click();await new Promise(resolve=>setTimeout(resolve,0));assert.equal(form.querySelector('.seo-ai-prompt').open,true,'without clipboard the task is shown for copying');dom.window.close();
});
test('search length guide rates titles and descriptions',async()=>{
 const {seoMeterState}=await import('../builder/seo-meter.mjs');
 assert.equal(seoMeterState('title',0),'empty');assert.equal(seoMeterState('title',12),'short');assert.equal(seoMeterState('title',55),'good');assert.equal(seoMeterState('title',75),'long');
 assert.equal(seoMeterState('description',40),'short');assert.equal(seoMeterState('description',150),'good');assert.equal(seoMeterState('description',220),'long');
});
test('SEO check names missing address and texts, duplicate titles and a hidden home page',async()=>{
 const {seoChecks}=await import('../builder/seo-check.mjs');
 const p=newProject('blank');Object.assign(p.settings,{siteUrl:'',description:''});p.pages.push({id:'a',name:'Team',slug:'team',sections:[]},{id:'b',name:'Team',slug:'team-2',sections:[]});
 let issues=seoChecks(p);
 assert.ok(issues.some(i=>i.site&&/Adresse deiner Website fehlt/.test(i.text)));assert.ok(issues.some(i=>i.site&&/^3 Seiten haben keinen Text/.test(i.text)));
 assert.deepEqual(issues.find(i=>/denselben Titel/.test(i.text)).pages.map(page=>page.id),['a','b']);
 Object.assign(p.settings,{siteUrl:'https://example.org/',description:'Ein allgemeiner Text für alle Seiten, lang genug, um in der Suche gut zu wirken.'});p.pages[2].name='Kontakt';p.pages[0].seo={noIndex:true};
 issues=seoChecks(p);
 assert.ok(issues.some(i=>i.level==='warn'&&/Startseite ist in Suchmaschinen ausgeblendet/.test(i.text)));assert.ok(!issues.some(i=>/denselben Titel|Adresse/.test(i.text)));
 assert.deepEqual(issues.find(i=>i.level==='tip'&&/allgemeinen Text/.test(i.text)).pages.map(page=>page.id),['a','b']);
 for(const page of p.pages)page.seo={description:`Eigener Text für ${page.name}, mit genug Inhalt, damit er in den Suchergebnissen gut passt.`};
 assert.deepEqual(seoChecks(p),[]);
});
