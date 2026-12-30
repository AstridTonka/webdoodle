import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,makeSection,normalizeProject,normalizeSettings,renderContent,renderPage,websiteFiles} from '../builder/core.mjs';
import {responsiveCSS,responsiveSection,setResponsive} from '../builder/responsive.mjs';
import {normalizeTextEffects,textEffectStyle,textImageURL} from '../builder/text-effects.mjs';
import {typographyForDevice,responsiveTypographyStyle} from '../builder/responsive-typography.mjs';
import {isTypographyUnitKey,changeTypographyUnit} from '../builder/typography.mjs';
import {applyHeadingDefaults,headingCustomKeyFor,releaseHeadingLevels} from '../builder/heading-defaults.mjs';

const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),photo='data:image/png;base64,aGVsbG8=';
function projectWith(element){const project=newProject();project.settings.cookieNoticeEnabled=false;project.pages[0].sections=[makeSection('Typografie',{elements:[element]})];return project;}

test('global typography offers independent device sizes, desktop inheritance and safe normalization',()=>{
 const s=normalizeSettings({fontSizeTablet:18.5,fontSizeMobile:14.25,heroSizeMobile:24,headingSizeTablet:48,buttonSizeMobile:17,h3SizeMobile:-4,h4SizeTablet:Infinity,h5SizeMobile:900});
 assert.equal(s.fontSizeTablet,18.5);assert.equal(s.h3SizeMobile,0);assert.equal(s.h4SizeTablet,0);assert.equal(s.h5SizeMobile,300);
 assert.equal(typographyForDevice(s,'desktop').fontSize,16);assert.equal(typographyForDevice(s,'tablet').fontSize,18.5);assert.equal(typographyForDevice(s,'mobile').fontSize,14.25);assert.equal(typographyForDevice(s,'mobile').headingSize,40);assert.equal(typographyForDevice(s,'mobile').heroSize,24);
 assert.equal(responsiveTypographyStyle(s,'desktop'),'');assert.ok(responsiveTypographyStyle(s,'mobile').includes('--h1-device-size:24px!important'));
});

test('tablet and mobile font sizes keep their own unit and convert on unit change',()=>{
 const s=normalizeSettings({fontSizeTablet:18,headingSizeMobile:32,headingSizeMobileUnit:'bogus'});
 assert.equal(s.fontSizeTabletUnit,'px');assert.equal(s.headingSizeMobileUnit,'px');
 assert.ok(isTypographyUnitKey('fontSizeTabletUnit'));assert.ok(!isTypographyUnitKey('fooTabletUnit'));
 assert.equal(changeTypographyUnit(s,'fontSizeTablet','rem'),true);assert.equal(s.fontSizeTablet,1.125);assert.equal(s.fontSizeTabletUnit,'rem');
 assert.equal(normalizeSettings(s).fontSizeTabletUnit,'rem');
 assert.ok(responsiveTypographyStyle(s,'tablet').includes('--body-size:1.125rem!important'));
 changeTypographyUnit(s,'headingSizeMobile','em');assert.equal(s.headingSizeMobile,2);assert.ok(responsiveTypographyStyle(s,'mobile').includes('--h2-size:2em!important'));
 changeTypographyUnit(s,'h3SizeTablet','rem');assert.equal(s.h3SizeTablet,0);assert.equal(s.h3SizeTabletUnit,'rem');assert.ok(!responsiveTypographyStyle(s,'tablet').includes('--h3-size'));
});

test('shared heading weight, letter spacing and line height reach every level that does not deviate',()=>{
 const s=normalizeSettings({headingWeight:'700',headingLetterSpacing:0.01,headingLetterSpacingUnit:'px',headingLineHeight:1.3,h3LineHeightCustom:true,h3LineHeight:1.5});
 for(const level of [1,2,4,5,6]){assert.equal(s[`h${level}Weight`],'700');assert.equal(s[`h${level}LetterSpacing`],0.01);assert.equal(s[`h${level}LineHeight`],1.3);}
 assert.equal(s.h3LineHeight,1.5);assert.equal(s.h3Weight,'700');
 s.headingLineHeight=1.4;applyHeadingDefaults(s);assert.equal(s.h1LineHeight,1.4);assert.equal(s.h3LineHeight,1.5);
 s.h3LineHeightCustom=false;applyHeadingDefaults(s);assert.equal(s.h3LineHeight,1.4);
 assert.equal(headingCustomKeyFor('h4LetterSpacing'),'h4LetterSpacingCustom');assert.equal(headingCustomKeyFor('fontSize'),'');
 assert.deepEqual(normalizeSettings(s),s);
});

test('projects from before the shared heading values keep their look and mark deviating levels',()=>{
 const legacy=normalizeSettings({headingSize:40,h1LineHeight:1.07,h2LineHeight:1.12,h3LineHeight:1.12,h1LetterSpacing:-1.8,h1LetterSpacingUnit:'px',h2LetterSpacing:-0.0375,h2LetterSpacingUnit:'em',h3LetterSpacing:-1.5,h3LetterSpacingUnit:'px',h1Weight:'600',h2Weight:'600',h3Weight:'600'});
 assert.equal(legacy.headingLineHeight,1.12);assert.equal(legacy.headingLetterSpacing,-1.5);assert.equal(legacy.headingLetterSpacingUnit,'px');
 assert.equal(legacy.h1LineHeight,1.07);assert.equal(legacy.h1LineHeightCustom,true);assert.equal(legacy.h1LetterSpacing,-1.8);assert.equal(legacy.h1LetterSpacingCustom,true);
 assert.equal(legacy.h3LineHeightCustom,false);assert.equal(legacy.h3LetterSpacingCustom,false);assert.equal(legacy.h1WeightCustom,false);
 assert.deepEqual(normalizeSettings(legacy),legacy);
});

test('a changed shared heading value reaches every level, also those that deviated before',()=>{
 const s=normalizeSettings({headingLetterSpacing:1,h3LetterSpacing:4,h3LetterSpacingCustom:true,h5LineHeight:1.6,h5LineHeightCustom:true});
 s.headingLetterSpacing=2;releaseHeadingLevels(s,'headingLetterSpacing');applyHeadingDefaults(s);
 for(const level of [1,2,3,4,5,6]){assert.equal(s[`h${level}LetterSpacing`],2);assert.equal(s[`h${level}LetterSpacingCustom`],false);}
 assert.equal(s.h5LineHeight,1.6);assert.equal(s.h5LineHeightCustom,true);
 releaseHeadingLevels(s,'h5LineHeight');assert.equal(s.h5LineHeightCustom,true);
});

test('device typography reaches the canvas and standalone CSS while local font sizes retain precedence',()=>{
 const heading=makeElement('heading',{fontSize:42}),project=projectWith(heading);Object.assign(project.settings,{fontSizeTablet:18,fontSizeMobile:14,heroSizeMobile:24});assert.deepEqual(normalizeProject(project),project);
 for(const [device,size]of [['tablet','18px'],['mobile','14px']]){
  const dom=new JSDOM(renderPage(project,project.pages[0],true,'',device));try{assert.equal(dom.window.document.querySelector('#website-root').style.getPropertyValue('--body-size'),size);assert.equal(dom.window.document.querySelector('h2').style.fontSize,'42px');}finally{dom.window.close();}
 }
 const files=websiteFiles(project,css,'');assert.match(files['css/site.css'],/min-width:\s*761px/);assert.match(files['css/site.css'],/--body-size:\s*14px\s*!important/);assert.ok(files['css/site.css'].includes('--h1-device-size'));assert.match(files['css/site.css'],/font-size:\s*42px/);
});

test('automatic device headings use the design of the rendered level and its local heading color',()=>{
 const p=newProject('blank'),section=p.pages[0].sections[0];
 Object.assign(p.settings,{headingSizeTablet:32,headingColor:'#203c2b',text:'#293c30'});
 for(let level=1;level<=6;level++){
  const heading=makeElement('heading',{headingLevel:'h'+level,fontSize:44,color:'#79345e',row:level*4});
  heading.responsive={tablet:{fontSize:0,color:''},mobile:{fontSize:0,color:''}};
  section.elements.push(heading);
 }
 const project=normalizeProject(p),rules=responsiveCSS(project);
 assert.doesNotMatch(rules,/font-size:var\(--heading-size\)/);
 for(const e of section.elements){
  const overrides=rules.split('\n').filter(line=>line.includes('raster-element-'+e.id));
  assert.equal(overrides.filter(line=>line.includes('font-size:var(--design-heading-size)')).length,2);
  assert.equal(overrides.filter(line=>line.includes('color:var(--heading,var(--ink))')).length,2);
 }
 const output=websiteFiles(project,css,'')['css/site.css'].replace(/\s+/g,'');
 for(let level=1;level<=6;level++)assert.ok(output.includes(`--design-heading-size:var(--h${level}-size)`));
 assert.ok(output.includes('--design-heading-size:var(--h2-device-size,min(var(--h2-size,40px),36px))'));
 assert.ok(output.includes('--h2-device-size:32px!important'));
 assert.ok(output.includes('font-size:var(--design-heading-size)'));
 assert.ok(output.includes('color:var(--heading,var(--ink))'));
 assert.equal(project.pages[0].sections[0].elements[0].fontSize,44);
});

test('outline and gradient text preserve rich editable content and sanitize styles and image URLs',()=>{
 const heading=makeElement('heading',{title:'Hallo <Welt>',textOutline:true,textOutlineWidth:2.5,textPaint:'gradient',textGradientStart:'#ff0000',textGradientEnd:'#00ff00',richText:{title:[{text:'Hallo ',bold:true},{text:'<Welt>',italic:true}]}}),project=projectWith(heading),doc=new JSDOM(renderContent(heading,project.settings,true)).window.document;
 assert.equal(doc.querySelector('[data-inline-field="title"] .text-effect-text').textContent,'Hallo <Welt>');assert.ok(doc.querySelector('.text-effect-text strong'));assert.ok(doc.querySelector('.text-effect-text em'));assert.equal(doc.querySelector('.text-effect-text img'),null);doc.defaultView.close();assert.deepEqual(normalizeProject(project),project);
 const bad=normalizeTextEffects({textPaint:'evil',textOutlineWidth:-3,textGradientStart:'red;display:none',textImage:'javascript:alert(1)',textImageX:1000});assert.equal(bad.textPaint,'color');assert.equal(bad.textOutlineWidth,.1);assert.equal(bad.textImage,'');assert.equal(bad.textImageX,100);assert.ok(!JSON.stringify(bad).includes('display:none'));
 for(const url of ['javascript:alert(1)','https://example.org/a") ;color:red','data:text/html;base64,eA==','//example.org/image.png'])assert.equal(textImageURL(url),'');
});

test('solid outlines trace the composed word without stroking overlapping glyph paths',()=>{
 const heading=makeElement('heading',{title:'Waldpost',textOutline:true,textOutlineWidth:1.5,textOutlineColor:'#554f9c'});
 const project=projectWith(heading);
 setResponsive(heading,'mobile','textOutlineWidth',2);
 const dom=new JSDOM(renderPage(project,project.pages[0]));
 try{
  const doc=dom.window.document,style=doc.querySelector('.site-element').style;
  assert.equal(doc.querySelector('.text-effect-text').textContent,'Waldpost');
  assert.equal(style.getPropertyValue('--text-paint-stroke'),'0 transparent');
  assert.equal(style.getPropertyValue('--text-paint-fill'),'#554f9c');
  const filters=[...doc.querySelectorAll('filter')];
  assert.deepEqual(filters.map(f=>f.querySelector('feMorphology').getAttribute('radius')),['1.5','2']);
  assert.ok(filters.every(f=>f.querySelector('feMorphology[in="SourceAlpha"][operator="erode"]')&&f.querySelector('feComposite[operator="out"]')));
  assert.ok(style.getPropertyValue('--text-paint-filter').includes(filters[0].id));
  assert.ok(responsiveCSS(project).includes(filters[1].id));
  const files=websiteFiles(project,css,'');
  for(const filter of filters){
   assert.ok(files['index.html'].includes(filter.id));
   assert.ok(files['css/site.css'].includes('#'+filter.id));
  }
 }finally{dom.window.close();}
 const translucent=textEffectStyle({...heading,textOutlineColor:'#554f9c80'});
 assert.ok(translucent.includes('--text-paint-fill:#554f9c;'));
 assert.ok(translucent.includes(`opacity(${128/255})`));
 assert.ok(textEffectStyle({...heading,textOutlineColor:''}).includes('--text-paint-fill:currentColor;'));
});

test('gradient outlines export independent filters and fractional per-device contour widths without scripts',()=>{
 const heading=makeElement('heading',{textPaint:'gradient',textOutline:true,textOutlineWidth:2.5}),project=projectWith(heading);setResponsive(heading,'mobile','textOutlineWidth',.75);
 const dom=new JSDOM(renderPage(project,project.pages[0]));try{const filters=[...dom.window.document.querySelectorAll('filter')];assert.equal(filters.length,2);assert.deepEqual(filters.map(filter=>filter.querySelector('feMorphology').getAttribute('radius')),['2.5','0.75']);assert.ok(filters.every(filter=>filter.querySelector('feComposite').getAttribute('operator')==='out'));assert.ok(dom.window.document.querySelector('.site-element').style.getPropertyValue('--text-paint-filter').includes(filters[0].id));}finally{dom.window.close();}
 const styles=responsiveCSS(project);assert.ok(styles.includes('text-outline-'));assert.ok(styles.includes('0p75'));assert.ok(styles.includes('!important'));assert.equal(responsiveSection(project.pages[0].sections[0],'mobile').elements[0].textOutlineWidth,.75);
 const files=websiteFiles(project,css,'');assert.ok(files['index.html'].includes('feMorphology'));assert.ok(files['index.html'].includes('feComposite'));assert.ok(files['css/site.css'].includes('.text-effect-text'));assert.ok(files['css/site.css'].includes('linear-gradient'));assert.ok(!files['js/site.js']?.includes('textOutline'));
});

test('image text filling falls back without an image and embeds and deduplicates uploads in project exports',()=>{
 const heading=makeElement('heading',{textPaint:'image',textImage:photo,textImageX:30,textImageY:70}),project=projectWith(heading);project.pages[0].sections[0].elements.push(makeElement('image',{src:photo,row:4}));
 const styles=textEffectStyle(heading);assert.ok(styles.includes('30% 70%'));assert.ok(styles.includes(photo));assert.ok(textEffectStyle({...heading,textImage:''}).includes('--text-paint-fill:currentColor;'));
 const dom=new JSDOM(renderPage(project,project.pages[0]));try{assert.ok(dom.window.document.querySelector('.site-element').style.getPropertyValue('--text-paint-image').includes(photo));}finally{dom.window.close();}
 setResponsive(heading,'mobile','textImage',photo);const responsive=responsiveCSS(project);assert.ok(responsive.includes(photo));assert.ok(!responsive.includes('image/png!important;base64'));
 const files=websiteFiles(project,css,'');assert.equal(Object.keys(files).filter(path=>path.startsWith('assets/images/')).length,1);assert.ok(files['css/site.css'].includes('../assets/images/'));assert.ok(!files['css/site.css'].includes('data:image'));assert.deepEqual(normalizeProject(project),project);
});

test('ordinary text and non-text blocks preserve their markup and acquire no text effect filters',()=>{
 for(const type of ['heading','text','button','image','flex-container']){const element=makeElement(type),project=projectWith(element),html=renderPage(project,project.pages[0]);assert.ok(!html.includes('text-effect-text'));assert.ok(!html.includes('text-effect-definitions'));}
 const heading=makeElement('html-h3',{textPaint:'gradient'}),project=projectWith(heading);assert.ok(renderContent(heading,project.settings).includes('text-effect-text'));
});

test('heading line height accepts values below 1 down to 0.5',()=>{
 const s=normalizeSettings({headingLineHeight:0.85,h3LineHeightCustom:true,h3LineHeight:0.5});
 assert.equal(s.headingLineHeight,0.85);assert.equal(s.h1LineHeight,0.85);assert.equal(s.h3LineHeight,0.5);
 assert.equal(normalizeSettings({headingLineHeight:0.1}).headingLineHeight,0.5);
});
