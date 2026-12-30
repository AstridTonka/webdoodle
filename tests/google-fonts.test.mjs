import test from 'node:test';
import assert from 'node:assert/strict';
import {loadGoogleFont,normalizeGoogleFonts,parseGoogleFontCSS,googleFontCSS,googleFontURL,googleFontCatalog,googleFontSpec,searchGoogleFonts,fontAssets,availableFontWeights} from '../builder/google-fonts.mjs';
import {newProject,normalizeProject,rootStyle,fontCSS,websiteFiles,exportWebsiteFiles,makeHTML,clone} from '../builder/core.mjs';
import {readFileSync as readSiteCSS} from 'node:fs';
// Real base styles: the export drops custom properties that no rule reads.
const siteCSS=readSiteCSS(new URL('../builder/site.css',import.meta.url),'utf8');

const data='data:font/woff2;base64,'+btoa('wOF2testfont1234');
const license='Copyright Example\nSIL OPEN FONT LICENSE Version 1.1';
const font={id:'inter',family:'Inter',license,faces:[{data,weight:'400',style:'normal',unicodeRange:'U+0000-00FF'}]};
const css=`/* cyrillic */ @font-face { font-weight:400;font-style:normal;src:url(https://fonts.gstatic.com/s/inter/cyrillic.woff2);unicode-range:U+0400-045F;}
/* latin-ext */ @font-face { font-weight:400;font-style:normal;src:url(https://fonts.gstatic.com/s/inter/latin.woff2);unicode-range:U+0100-02FF;}
/* latin */ @font-face { font-weight:700;font-style:normal;src:url(https://fonts.gstatic.com/s/inter/latin.woff2);unicode-range:U+0000-00FF;}`;

test('complete catalog includes unique families, supported variants, categories and export licenses',()=>{
 assert.ok(googleFontCatalog.length>=1900);assert.equal(new Set(googleFontCatalog.map(font=>font.id)).size,googleFontCatalog.length);
 for(const font of googleFontCatalog){assert.ok(font.family);assert.ok(font.variants.length);assert.ok(Array.isArray(font.subsets));assert.ok(googleFontSpec(font));}
 assert.equal(searchGoogleFonts('abeeZee')[0].family,'ABeeZee');assert.ok(searchGoogleFonts('noto sans jp').some(font=>font.family==='Noto Sans JP'));assert.deepEqual(searchGoogleFonts('no-matching-font-12345'),[]);
 const byName=name=>googleFontCatalog.find(font=>font.family===name);
 assert.ok(googleFontSpec(byName('Buda')).endsWith(':wght@300'));assert.ok(googleFontSpec(byName('Molle')).endsWith(':ital,wght@1,400'));assert.ok(googleFontSpec(byName('UnifrakturCook')).endsWith(':wght@700'));assert.ok(googleFontSpec(byName('ABeeZee')).endsWith(':wght@400'));
});
test('Apache, Ubuntu and bundled Google license texts are preserved with the right filenames',async()=>{
 for(const [id,body,filename]of [['aclonica','Apache License Version 2.0','LICENSE.txt'],['ubuntusans','UBUNTU FONT LICENCE Version 1.0','LICENCE.txt'],['edunswactcursive',null,'OFL.txt']]){
  const urls=[],font=await loadGoogleFont(id,{fetcher:async url=>{urls.push(url);return {ok:true,text:async()=>url.includes('raw.githubusercontent.com')?body:css,arrayBuffer:async()=>Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0)).buffer};}});
  const p=newProject();p.settings.font=`google-${id}`;p.settings.googleFonts=[font];const files=websiteFiles(p,'','');assert.ok(files[`assets/fonts/${id}-${filename}`]);
  if(body){assert.equal(font.license,body);assert.ok(urls.some(url=>url.endsWith(filename)));}else{assert.ok(font.license.includes('SIL OPEN FONT LICENSE'));assert.ok(!urls.some(url=>url.includes('raw.githubusercontent.com')));}
 }
});

test('selected body and heading weights are requested in previews and local font exports',async()=>{
 assert.deepEqual(availableFontWeights('google-buda'),[300]);assert.deepEqual(availableFontWeights('google-abeezee'),[400]);assert.deepEqual(availableFontWeights('google-molle'),[400]);
 const p=newProject();Object.assign(p.settings,{font:'google-inter',bodyWeight:'200',h1Weight:'900',h1WeightCustom:true,h6Weight:'800',h6WeightCustom:true});const saved=normalizeProject(p),requests=[];
 assert.ok(googleFontURL(saved.settings).includes('wght@200;400;500;600;700;800;900'));
 const files=await exportWebsiteFiles(saved,siteCSS,'',{fetcher:async url=>{requests.push(url);return {ok:true,text:async()=>url.includes('OFL.txt')?license:css.replace('font-weight:700','font-weight:900'),arrayBuffer:async()=>Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0)).buffer};}});
 assert.ok(requests.some(url=>url.includes('wght@200;400;500;600;700;800;900')));assert.ok(files['css/site.css'].includes('font-weight: 900'));assert.ok(files['css/site.css'].includes('--h6-weight: 800'));assert.deepEqual(saved,normalizeProject(saved));
});

test('each heading uses its own family and only the effective fonts are exported',async()=>{
 const p=newProject();Object.assign(p.settings,{headingFont:'google-lora',h1Font:'google-inter',h1Weight:'900',h1WeightCustom:true,h2Font:'google-buda',h2Weight:'300',h2WeightCustom:true});const saved=normalizeProject(p);
 const tokens=rootStyle(saved.settings);assert.ok(tokens.includes('--h1-font:"Inter"'));assert.ok(tokens.includes('--h2-font:"Buda"'));assert.ok(tokens.includes('--h3-font:"Lora"'));assert.equal(saved.settings.h1Weight,'900');assert.equal(saved.settings.h2Weight,'300');
 const requests=[],files=await exportWebsiteFiles(saved,siteCSS,'',{fetcher:async url=>{requests.push(url);return {ok:true,text:async()=>url.includes('OFL.txt')?license:css,arrayBuffer:async()=>Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0)).buffer};}});
 for(const id of ['inter','buda','lora'])assert.ok(files[`assets/fonts/${id}-1.woff2`]);assert.ok(requests.some(url=>url.includes('Inter:wght@400;500;600;700;900')));assert.ok(requests.some(url=>url.includes('Buda:wght@300')));
 for(let level=1;level<=6;level++)saved.settings[`h${level}Font`]='editorial';assert.ok(!googleFontURL(saved.settings).includes('Lora'));
 saved.settings.h6Font='custom';saved.settings.fontData=data;assert.ok(fontCSS(saved.settings).includes('font-family:RasterCustom'));
});
test('CJK and other large subset collections are retained rather than restricted to Latin',()=>{
 const source=Array.from({length:120},(_,index)=>`/* japanese */ @font-face{font-weight:400;src:url(https://fonts.gstatic.com/s/notosansjp/${index}.woff2);unicode-range:U+${(0x4e00+index).toString(16)};}`).join('\n');
 assert.equal(parseGoogleFontCSS(source).length,120);
 const font={id:'notosansjp',license,faces:parseGoogleFontCSS(source).map(({url,...face})=>({...face,data}))};font.faces[0].unicodeRange=Array.from({length:300},(_,index)=>`U+${(0x4e00+index).toString(16)}`).join(', ');assert.ok(font.faces[0].unicodeRange.length>1500);assert.equal(normalizeGoogleFonts([font])[0].faces.length,120);
});

test('Google font loader downloads each file once, preserves all scripts and includes the license',async()=>{
 const requests=[];
 const loaded=await loadGoogleFont('inter',{fetcher:async(url,options)=>{
  requests.push(url);assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');
  return {ok:true,text:async()=>url.includes('OFL.txt')?license:css,arrayBuffer:async()=>Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0)).buffer};
 }});
 assert.equal(loaded.faces.length,3);assert.equal(loaded.license,license);assert.equal(fontAssets(loaded).length,1);
 assert.equal(requests.filter(url=>url.includes('fonts.gstatic.com')).length,2);assert.ok(requests[0].includes('wght@400;500;600;700'));
 assert.ok(requests.some(url=>url.includes('cyrillic.woff2')));
});
test('font downloads reject untrusted hosts, invalid files, HTTP errors and missing licenses',async()=>{
 assert.throws(()=>parseGoogleFontCSS(css.replaceAll('fonts.gstatic.com','other.example')),/Quelle/);
 await assert.rejects(loadGoogleFont('unknown'),/Liste/);
 await assert.rejects(loadGoogleFont('inter',{fetcher:async()=>({ok:false})}),/Verbindung/);
 await assert.rejects(loadGoogleFont('inter',{fetcher:async url=>({ok:true,text:async()=>url.includes('OFL.txt')?'not a license':css})}),/lizenz/i);
 await assert.rejects(loadGoogleFont('inter',{fetcher:async url=>({ok:true,text:async()=>url.includes('OFL.txt')?license:css,arrayBuffer:async()=>new Uint8Array(12).buffer})}),/ungültig/);
});
test('font normalization preserves valid local files and rejects injected CSS and remote resources',()=>{
 const p=newProject();p.settings.googleFonts=[font];p.settings.font='google-inter';p.settings.headingFont='inherit';
 const saved=normalizeProject(p);assert.equal(saved.settings.font,'google-inter');assert.deepEqual(saved.settings.googleFonts,[font]);
 assert.ok(rootStyle(saved.settings).includes('--font-heading:"Inter"'));assert.equal(fontCSS(saved.settings),'');
 for(const face of [{...font.faces[0],data:'https://fonts.gstatic.com/font.woff2'},{...font.faces[0],weight:'400; color:red'},{...font.faces[0],unicodeRange:'U+00FF;}body{color:red'}])assert.deepEqual(normalizeGoogleFonts([{...font,faces:[face]}]),[]);
 p.settings.googleFonts=[];assert.equal(normalizeProject(p).settings.font,'google-inter');assert.ok(googleFontURL(p.settings).includes('family=Inter:'));
 p.settings.googleFonts.push(font);assert.deepEqual(newProject().settings.googleFonts,[]);
});
test('ZIP export writes local fonts while previews use the external Google API',()=>{
 const p=newProject();p.settings.googleFonts=[font,{...font,id:'lora',family:'Lora'}];p.settings.font='google-inter';
 const files=websiteFiles(p,'.site-root{color:red}','');
 assert.ok(files['assets/fonts/inter-1.woff2'] instanceof Uint8Array);assert.equal(files['assets/fonts/inter-OFL.txt'],license);assert.equal(files['assets/fonts/lora-1.woff2'],undefined);
 assert.ok(files['css/site.css'].includes('url("../assets/fonts/inter-1.woff2")'));assert.ok(!files['css/site.css'].includes('data:font'));assert.ok(!files['index.html'].includes('fonts.googleapis.com'));
 const html=makeHTML(p,p.pages[0],'','');assert.ok(!html.includes(data));assert.ok(html.includes('data-google-fonts rel="stylesheet"'));assert.ok(html.includes('https://fonts.googleapis.com/css2?family=Inter:'));assert.ok(!html.includes('family=Lora'));
 assert.equal(googleFontCSS({...p.settings,font:'modern'}),'');
});
test('font references persist without binaries and only used families are localized during export',async()=>{
 const p=newProject();p.settings.font='google-inter';p.settings.headingFont='google-inter';p.settings.buttonFont='google-playfairdisplay';
 const saved=normalizeProject(p),before=clone(saved),requests=[];
 assert.deepEqual(saved.settings.googleFonts,[]);assert.equal(saved.settings.font,'google-inter');
 const preview=makeHTML(saved,saved.pages[0],'','');assert.equal(requests.length,0);assert.ok(preview.includes('family=Inter:'));assert.ok(preview.includes('family=Playfair+Display:'));assert.ok(!preview.includes('data:font'));
 assert.throws(()=>websiteFiles(saved,'',''),/heruntergeladen/);
 const files=await exportWebsiteFiles(saved,siteCSS,'',{fetcher:async url=>{requests.push(url);return {ok:true,text:async()=>url.includes('OFL.txt')?license:css,arrayBuffer:async()=>Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0)).buffer};}});
 assert.deepEqual(saved,before);assert.equal(requests.filter(url=>url.includes('fonts.googleapis.com')).length,2);assert.ok(files['assets/fonts/inter-1.woff2']);assert.ok(files['assets/fonts/playfairdisplay-1.woff2']);assert.ok(files['assets/fonts/inter-OFL.txt']);assert.ok(!files['css/site.css'].includes('https://'));assert.ok(!files['index.html'].includes('fonts.googleapis.com'));
});
test('export failure is atomic and an export uses the project snapshot from the original click',async()=>{
 const p=newProject();p.settings.font='google-inter';p.settings.brand='Meine Agentur';const before=clone(p);
 await assert.rejects(exportWebsiteFiles(p,'','',{fetcher:async()=>({ok:false})}),/Verbindung/);assert.deepEqual(p,before);
 let release;const gate=new Promise(resolve=>{release=resolve;});
 const pending=exportWebsiteFiles(p,'','',{fetcher:async url=>{await gate;return {ok:true,text:async()=>url.includes('OFL.txt')?license:css,arrayBuffer:async()=>Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0)).buffer};}});
 p.settings.font='modern';p.settings.brand='Nach dem Klick geändert';release();const files=await pending;
 assert.ok(files['assets/fonts/inter-1.woff2']);assert.ok(files['index.html'].includes(before.settings.brand));assert.ok(!files['index.html'].includes('Nach dem Klick geändert'));assert.deepEqual(p.settings.googleFonts,[]);
});
