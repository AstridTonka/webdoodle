import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {newProject,normalizeProject,normalizeSettings,defaultSettings,palette,rootStyle,contrastText,makeHTML,websiteFiles,makeElement,renderContent,safeUrl} from '../builder/core.mjs';
import {themeControls,searchPreview,seoControls} from '../builder/theme-ui.mjs';
import {wizardMarkup,wizardSteps,wizardStages} from '../builder/wizard.mjs';
import {changeTypographyUnit,sizePixels} from '../builder/typography.mjs';
import {parseColor,hexColor,formatColor,compositeColor} from '../builder/colors.mjs';
import {buttonTheme} from '../builder/core.mjs';
import {gradientPresetValues,gradientColorAt,gradientStops,maxGradientStops} from '../builder/gradients.mjs';
import {JSDOM} from 'jsdom';
import {makeSection,renderPage} from '../builder/core.mjs';
import {responsiveCSS} from '../builder/responsive.mjs';
import {backgroundOverlayColor,renderSectionBackground} from '../builder/section-background.mjs';
import {sectionBackgroundControls} from '../builder/section-background-ui.mjs';
const png='data:image/png;base64,iVBORw0KGgo=';
const svg='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#7764df" d="M0 0h100v100H0z"/></svg>');
const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
const editorCSS=await readFile(new URL('../builder/editor-theme.css',import.meta.url),'utf8');

test('button and navigation padding export their selected relative units without losing fractions',()=>{
 const p=newProject();Object.assign(p.settings,{buttonPaddingX:2.75,buttonPaddingXUnit:'%',buttonPaddingY:1.5,buttonPaddingYUnit:'vh'});Object.assign(p.navigation,{paddingX:1.25,paddingXUnit:'rem',paddingY:.75,paddingYUnit:'em',menuPadding:3.5,menuPaddingUnit:'vw'});assert.deepEqual(normalizeProject(p),p);assert.ok(rootStyle(p.settings).includes('--button-x:2.75%'));assert.ok(rootStyle(p.settings).includes('--button-y:1.5vh'));
 const files=websiteFiles(p,css,''),styles=files['css/site.css'];assert.match(styles,/--nav-padding-x:\s*1.25rem/);assert.match(styles,/--nav-padding-y:\s*0.75em/);assert.match(styles,/--nav-menu-padding:\s*3.5vw/);assert.match(styles,/--button-x:\s*2.75%/);
});

test('overlay controls reflect the effective legacy alpha without changing saved project appearance',()=>{
 const section=makeSection('Legacy',{backgroundType:'gradient',backgroundOverlay:'#a36565bd',backgroundOpacity:50}),overlay=backgroundOverlayColor(section);
 assert.equal(overlay,'#a365655f');assert.ok(renderSectionBackground(section).includes('--section-overlay:#a365655f'));assert.ok(rootStyle({...defaultSettings,backgroundOverlay:section.backgroundOverlay,backgroundOpacity:50}).includes('--page-overlay:#a365655f'));
 const dom=new JSDOM(sectionBackgroundControls(section)),root=dom.window.document.querySelector('[data-color-field="backgroundOverlay"]');assert.equal(root.querySelector('[data-color-value]').value,overlay);assert.equal(root.querySelector('[data-color-alpha]').value,'37');assert.equal(dom.window.document.querySelector('[data-field="section.backgroundOpacity"]'),null);dom.window.close();
});

test('individual corners render in order for blocks and buttons, including units and mobile overrides',()=>{
 const p=newProject();Object.assign(p.settings,{buttonShape:'individual',buttonRadiusTopLeft:0,buttonRadiusTopRight:1,buttonRadiusTopRightUnit:'rem',buttonRadiusBottomRight:2,buttonRadiusBottomRightUnit:'em',buttonRadiusBottomLeft:7});
 p.pages[0].sections=[makeSection('Ecken',{elements:[makeElement('text',{radiusMode:'individual',radiusTopLeft:0,radiusTopRight:12,radiusBottomRight:24,radiusBottomLeft:36,responsive:{mobile:{radiusBottomLeft:4}}}),makeElement('button',{radiusMode:'individual',radiusTopLeft:1,radiusTopRight:2,radiusBottomRight:3,radiusBottomLeft:4})]})];
 assert.deepEqual(normalizeProject(p),p);assert.ok(rootStyle(p.settings).includes('--button-radius:0px 1rem 2em 7px'));const html=renderPage(p,p.pages[0]);assert.ok(html.includes('border-radius:0px 12px 24px 36px'));assert.ok(html.includes('--button-radius:1px 2px 3px 4px'));assert.ok(responsiveCSS(p).includes('border-radius:0px 12px 24px 4px'));
 const files=websiteFiles(p,css,'');assert.ok(files['css/site.css'].includes('border-radius: 0px 12px 24px 36px'));assert.ok(files['css/site.css'].includes('--button-radius: 0px 1rem 2em 7px'));
 const imported=normalizeProject({...p,pages:[{...p.pages[0],sections:[{...p.pages[0].sections[0],elements:[{...p.pages[0].sections[0].elements[0],radiusTopLeft:-1,radiusTopRight:900}]}]}]});assert.equal(imported.pages[0].sections[0].elements[0].radiusTopLeft,0);assert.equal(imported.pages[0].sections[0].elements[0].radiusTopRight,80);
});

test('section backgrounds export gradients, images, muted video, posters and ordered slideshow assets',()=>{
 const p=newProject(),video='data:video/webm;base64,dmlkZW8=',image2='data:image/png;base64,c2Vjb25k';p.pages[0].sections=[
  makeSection('Verlauf',{backgroundType:'gradient',backgroundGradientStops:[{id:'a',color:'#12345680',position:0},{id:'b',color:'#abcdef',position:45},{id:'c',color:'#ff0000',position:100}]}),
  makeSection('Bild',{backgroundType:'image',backgroundImage:png,backgroundOpacity:25}),
  makeSection('Video',{backgroundType:'video',backgroundVideo:video,backgroundPoster:png}),
  makeSection('Slideshow',{backgroundType:'slideshow',backgroundSlides:[png,image2],backgroundInterval:4})];
 assert.deepEqual(normalizeProject(p),p);const files=websiteFiles(p,css,''),doc=new JSDOM(files['index.html']).window.document;assert.ok(doc.querySelector('video').hasAttribute('muted'));assert.ok(doc.querySelector('video').hasAttribute('playsinline'));assert.ok(doc.querySelector('video').hasAttribute('loop'));assert.ok(doc.querySelector('video').getAttribute('poster').startsWith('assets/images/'));
 assert.equal(doc.querySelectorAll('.section-background-slide').length,2);assert.equal(doc.querySelector('[data-background-slideshow]').dataset.interval,'4000');assert.ok(files['css/site.css'].includes('#abcdef 45%'));assert.ok(files['css/site.css'].includes('--section-overlay: #00000040'));assert.ok(Object.keys(files).some(path=>path.startsWith('Medien/')&&path.endsWith('.webm')));assert.ok(!files['index.html'].includes('data:video'));assert.ok(files['js/site.js'].includes('bindSectionBackgrounds'));
 const a=makeSection(),b=makeSection();a.backgroundSlides.push(png);assert.deepEqual(b.backgroundSlides,[]);
 const bad=normalizeProject({...p,pages:[{...p.pages[0],sections:[makeSection('Unsicher',{backgroundType:'video',backgroundVideo:'javascript:bad()',backgroundImage:'data:text/html;base64,eA==',backgroundPosition:'center;display:none',backgroundInterval:-10})]}]}).pages[0].sections[0];assert.equal(bad.backgroundVideo,'');assert.equal(bad.backgroundImage,'');assert.equal(bad.backgroundPosition,'center');assert.equal(bad.backgroundInterval,2);
});

test('page and button gradients preserve alpha, independent hover and exported background layers',()=>{
 const p=newProject();Object.assign(p.settings,gradientPresetValues('background','fade'),gradientPresetValues('button','ocean'),{backgroundImage:png,backgroundMode:'tile',buttonHoverGradientMode:'radial',buttonHoverGradientStart:'#ff000080',buttonHoverGradientEnd:'#0000ff00'});
 const normalized=normalizeProject(p);assert.deepEqual(normalized,p);
 const tokens=rootStyle(p.settings);
 for(const token of ['--page-gradient:linear-gradient(180deg,#7764dfcc,#7764df00)','--button-fill:linear-gradient(90deg,#21688a,#76d6c4)','--button-hover-fill:radial-gradient(circle at center,#ff000080,#0000ff00)','--page-image-repeat:repeat'])assert.ok(tokens.includes(token),token);
 const files=websiteFiles(p,css,'');assert.ok(files['css/site.css'].includes('radial-gradient(circle at center,#ff000080,#0000ff00)'));assert.ok(files['css/site.css'].includes('--page-gradient: linear-gradient(180deg,#7764dfcc,#7764df00)'));
 assert.match(css,/background-image:linear-gradient\(var\(--page-overlay[^;]*var\(--page-gradient[^;]*var\(--page-image/);
 const inherited=buttonTheme({...p.settings,buttonHoverGradientMode:'inherit'});assert.equal(inherited.hoverFill,inherited.fill);assert.equal(inherited.hoverText,inherited.normalText);
 const solid=buttonTheme({...p.settings,buttonHoverGradientMode:'none',buttonHoverColor:'#12345600'});assert.equal(solid.hoverFill,'#12345600');
 const old=normalizeSettings({backgroundImage:png,buttonBackground:'#11223380'});assert.equal(old.backgroundGradientMode,'none');assert.equal(buttonTheme(old).fill,'#11223380');
});

test('gradient settings reject injected CSS and invalid modes and clamp the angle',()=>{
 const s=normalizeSettings({backgroundGradientMode:'url(evil)',backgroundGradientStart:'red;display:none',buttonGradientAngle:999,buttonHoverGradientAngle:NaN});
 assert.equal(s.backgroundGradientMode,'none');assert.equal(s.backgroundGradientStart,'#7764df');assert.equal(s.buttonGradientAngle,360);assert.equal(s.buttonHoverGradientAngle,135);assert.ok(!rootStyle(s).includes('evil'));
});

test('multiple positioned gradient stops round-trip and export for pages, buttons and hover',()=>{
 const p=newProject(),stops=[{id:'first',color:'#ff0000',position:0},{id:'green',color:'#00ff0080',position:35},{id:'blue',color:'#0000ff',position:72.5},{id:'last',color:'#ffffff00',position:100}];
 for(const prefix of ['background','button','buttonHover'])Object.assign(p.settings,{[`${prefix}GradientMode`]:prefix==='buttonHover'?'radial':'linear',[`${prefix}GradientStops`]:stops});
 p.settings=normalizeSettings(p.settings);assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(p))),p);
 const colors='#ff0000 0%,#00ff0080 35%,#0000ff 72.5%,#ffffff00 100%',tokens=rootStyle(p.settings);assert.ok(tokens.includes(`--page-gradient:linear-gradient(135deg,${colors})`));assert.ok(tokens.includes(`--button-hover-fill:radial-gradient(circle at center,${colors})`));
 const files=websiteFiles(p,css,'');assert.ok(files['css/site.css'].includes(colors));
 assert.equal(gradientColorAt([{id:'a',color:'#ffffff',position:0},{id:'b',color:'#00000000',position:100}],50),'#ffffff80');
 const button={...p.settings,buttonGradientStops:[{id:'a',color:'#000000',position:0},{id:'b',color:'#00ff00',position:50},{id:'c',color:'#000000',position:100}]};assert.equal(buttonTheme(button).paint,'#00ff00');
});

test('gradient stop imports sanitize colors and IDs, sort positions and preserve hard transitions',()=>{
 const s=normalizeSettings({backgroundGradientStops:[{id:'same',color:'rgba(255, 0, 0, 0.5)',position:200},{id:'same',color:'#fff',position:-20},{id:'<script>',color:'#123456',position:50},{id:'middle',color:'#654321',position:50},{id:'bad',color:'red;display:none',position:80}]});
 assert.deepEqual(s.backgroundGradientStops.map(stop=>stop.position),[0,50,50,100]);assert.equal(new Set(s.backgroundGradientStops.map(stop=>stop.id)).size,4);assert.equal(s.backgroundGradientStops.at(-1).color,'#ff000080');assert.deepEqual(normalizeSettings(s),s);
 assert.equal(normalizeSettings({buttonGradientStops:Array.from({length:100},(_,i)=>({id:`s${i}`,color:'#ff0000',position:i}))}).buttonGradientStops.length,maxGradientStops);
 assert.equal(gradientStops(normalizeSettings({buttonGradientStops:[{color:'invalid',position:0}]}),'button').length,2);
 const hard=[{id:'a',color:'#ffffff',position:0},{id:'b',color:'#ffffff',position:50},{id:'c',color:'#000000',position:50},{id:'d',color:'#000000',position:100}];assert.equal(gradientColorAt(hard,50),'#000000');
});

test('website buttons start without a fixed arrow and optional SVG icons survive export and import',()=>{
 const p=newProject();
 for(const type of ['hero','button','form','html-button','html-dialog']){
  const e=makeElement(type),doc=new JSDOM(renderContent(e,p.settings)).window.document;
  for(const button of doc.querySelectorAll('.site-button')){assert.ok(!button.textContent.includes('↗'));assert.equal(button.querySelector('svg'),null);}
  e.buttonIcon='download';e.buttonIconPosition='before';p.pages[0].sections[0].elements.push(e);
  const withIcon=new JSDOM(renderContent(e,p.settings)).window.document.querySelector('.site-button');assert.equal(withIcon.firstElementChild.tagName.toLowerCase(),'svg');assert.equal(withIcon.querySelector('svg').getAttribute('aria-hidden'),'true');
 }
 const normalized=normalizeProject(p);assert.equal(normalized.pages[0].sections[0].elements.at(-1).buttonIcon,'download');
 const files=websiteFiles(normalized,css,'');assert.ok(files['index.html'].includes('class="button-icon"'));assert.ok(!files['index.html'].includes('aria-hidden="true">↗</span></a>'));
 const last=p.pages[0].sections[0].elements.at(-1);last.buttonIcon='<script>bad()</script>';last.buttonIconPosition='evil';const safe=normalizeProject(p).pages[0].sections[0].elements.at(-1);assert.equal(safe.buttonIcon,'');assert.equal(safe.buttonIconPosition,'after');
});

test('old projects acquire theme defaults while preserving their content and overrides',()=>{
 const project=newProject();project.settings={brand:'Vorhandene Website',primary:'#123456',text:'#101010',font:'editorial',radius:0};project.pages[0].sections[0].elements[0].color='#ff0000';
 const next=normalizeProject(project);assert.equal(next.settings.brand,'Vorhandene Website');assert.equal(next.settings.headingColor,'#101010');assert.equal(next.settings.link,'#123456');assert.equal(next.settings.radius,0);assert.equal(next.settings.buttonStyle,'solid');assert.equal(next.pages[0].sections[0].elements[0].color,'#ff0000');
});
test('all palette colors including text selection are represented in global tokens',()=>{
 assert.ok(palette.some(([key])=>key==='selectionColor'));const s={...defaultSettings};for(const [key]of palette)s[key]='#123456';const css=rootStyle(s);assert.ok(css.includes('--surface:#123456'));assert.ok(css.includes('--heading:#123456'));assert.ok(css.includes('--success:#123456'));assert.ok(css.includes('--danger:#123456'));
});

test('typography migrates legacy sizes, rejects invalid values and styles all semantic heading levels',()=>{
 const legacy=normalizeSettings({headingSize:50,heroSize:72});assert.equal(legacy.headingSize,50);assert.equal(legacy.heroSize,72);assert.equal(legacy.h3Size,30);
 const s=normalizeSettings({...legacy,bodyWeight:'400;display:none',bodyLetterSpacing:999,h1LineHeight:NaN,h1LineHeightCustom:true,h4Weight:'900;}',h4WeightCustom:true,h4LetterSpacing:-999,h4LetterSpacingCustom:true,h5Size:999,h6Size:'12;}' });
 assert.equal(s.bodyWeight,'400');assert.equal(s.bodyLetterSpacing,600);assert.equal(s.bodyLetterSpacingUnit,'px');assert.equal(s.h1LineHeight,1.2);assert.equal(s.h4Weight,'600');assert.equal(s.h4LetterSpacing,-120);assert.equal(s.h5Size,120);assert.equal(s.h6Size,16);
 const tokens=rootStyle(s);for(let level=1;level<=6;level++){assert.ok(tokens.includes(`--h${level}-weight:`));assert.ok(css.includes(`.site-root .site-element h${level}{`));assert.ok(css.includes(`font-size:var(--h${level}-size)`));assert.ok(css.includes(`letter-spacing:var(--h${level}-tracking`));}
});

test('typography units convert existing values and survive normalization and export',()=>{
 const p=newProject(),s=p.settings;s.fontSize=20;s.headingSize=40;s.h2LetterSpacing=.8;s.h2LetterSpacingCustom=true;
 changeTypographyUnit(s,'fontSize','rem');assert.equal(s.fontSize,1.25);assert.equal(sizePixels(s,'fontSize'),20);
 changeTypographyUnit(s,'headingSize','em');assert.equal(s.headingSize,2);assert.equal(sizePixels(s,'headingSize'),40);
 // Letter spacing is px only: other units are refused and the value stays.
 assert.equal(changeTypographyUnit(s,'h2LetterSpacing','rem'),false);assert.equal(s.h2LetterSpacing,.8);assert.equal(s.h2LetterSpacingUnit,'px');
 changeTypographyUnit(s,'buttonSize','rem');assert.equal(s.buttonSize,.875);assert.deepEqual(normalizeProject(p),p);
 const tokens=rootStyle(s);assert.ok(tokens.includes('--body-size:1.25rem'));assert.ok(tokens.includes('--h2-size:2em'));assert.ok(tokens.includes('--h2-tracking:0.8px'));assert.ok(tokens.includes('--button-size:0.875rem'));
 const files=websiteFiles(p,css,'');assert.ok(files['css/site.css'].includes('--h2-size: 2em'));assert.ok(files['css/site.css'].includes('--h2-tracking: 0.8px'));
 s.fontSize=1.5;s.fontSizeUnit='em';assert.ok(rootStyle(s).includes('--body-text-size:1em'));assert.ok(rootStyle(s).includes('--body-absolute-size:1.5rem'));
 const largeBody=normalizeSettings({fontSize:30,headingSize:20});changeTypographyUnit(largeBody,'headingSize','em');assert.equal(largeBody.headingSize,.6667);assert.equal(normalizeSettings(largeBody).headingSize,.6667);
 const invalid=normalizeSettings({...s,fontSizeUnit:'rem;display:none',h1Font:'red;}',h4SizeUnit:'vw;display:none',h6LetterSpacingUnit:'</style>',fontSize:NaN});assert.equal(invalid.fontSizeUnit,'px');assert.equal(invalid.fontSize,16);assert.equal(invalid.h1Font,'heading');assert.equal(invalid.h4SizeUnit,'px');assert.equal(invalid.h6LetterSpacingUnit,'px');
});

test('letter spacing from older projects in em, rem or percent is converted to px',()=>{
 const old=normalizeSettings({fontSize:20,headingSize:40,h2LetterSpacing:.02,h2LetterSpacingUnit:'em',h2LetterSpacingCustom:true,bodyLetterSpacing:5,bodyLetterSpacingUnit:'%',headingLetterSpacing:.05,headingLetterSpacingUnit:'rem'});
 assert.equal(old.h2LetterSpacing,.8);assert.equal(old.h2LetterSpacingUnit,'px');assert.equal(old.bodyLetterSpacing,1);assert.equal(old.bodyLetterSpacingUnit,'px');assert.equal(old.headingLetterSpacing,.8);assert.equal(old.h4LetterSpacing,.8);
 // A value without unit is from the time when em was the only unit.
 assert.equal(normalizeSettings({headingSize:40,h2LetterSpacing:-.02,h2LetterSpacingCustom:true}).h2LetterSpacing,-.8);
 assert.deepEqual(normalizeSettings(old),old);
});
test('button variants, shapes and automatic contrast survive project round-trip',()=>{
 assert.equal(contrastText('#ffffff'),'#171923');assert.equal(contrastText('#000000'),'#ffffff');
 for(const buttonStyle of ['solid','outline','soft','text'])for(const buttonShape of ['square','soft','pill','custom']){
  const project=newProject();Object.assign(project.settings,{buttonStyle,buttonShape,buttonRadius:23,buttonSize:19,buttonFont:'editorial',buttonColor:'#ffff00'});const next=normalizeProject(project);assert.deepEqual(next,project);
  const tokens=rootStyle(next.settings);assert.ok(tokens.includes('--button-size:19px'));assert.ok(tokens.includes('--button-radius:'+({square:0,soft:8,pill:999,custom:23}[buttonShape])+'px'));
  if(buttonStyle==='solid')assert.ok(tokens.includes('--button-color:#171923'));if(buttonStyle==='outline')assert.ok(tokens.includes('--button-fill:transparent'));
 }
});
test('custom hover colors apply exactly to every button variant and survive export',()=>{
 for(const buttonStyle of ['solid','outline','soft','text']){
  const project=newProject();Object.assign(project.settings,{buttonStyle,buttonHoverColor:'#fedcba',buttonHoverText:'#123456',buttonHoverBorder:'#654321'});
  assert.deepEqual(normalizeProject(project),project);const tokens=rootStyle(project.settings);
  for(const value of ['--button-hover-fill:#fedcba','--button-hover-color:#123456','--button-hover-border:#654321','--button-filter:none'])assert.ok(tokens.includes(value));
  const html=makeHTML(project,project.pages[0],css,'');assert.ok(html.includes('--button-hover-fill:#fedcba'));assert.ok(html.includes('border-color:var(--button-hover-border'));
 }
});
test('empty hover overrides retain automatic defaults and a new hover background gets matching text',()=>{
 const legacy=normalizeSettings({primary:'#000000'});assert.equal(legacy.buttonHoverColor,'');assert.equal(legacy.buttonHoverText,'');assert.equal(legacy.buttonHoverBorder,'');
 assert.ok(rootStyle(legacy).includes('--button-hover-color:#ffffff'));assert.ok(rootStyle({...legacy,buttonText:'#ffffff',buttonHoverColor:'#ffffff'}).includes('--button-hover-color:#171923'));
 const invalid=normalizeSettings({...legacy,buttonHoverColor:'red;background:url(x)',buttonHoverText:'</style>',buttonHoverBorder:'invalid'});for(const key of ['buttonHoverColor','buttonHoverText','buttonHoverBorder'])assert.match(invalid[key],/^#[\da-f]{6}$/i);
});

test('HEX alpha and RGBA colors normalize safely and transparent outline backgrounds keep text and borders',()=>{
 assert.deepEqual(parseColor('#1234'),{r:17,g:34,b:51,a:68/255});assert.equal(hexColor('rgba(223, 98, 190, 0.5)'),'#df62be80');assert.equal(formatColor('#ff000080','rgba'),'rgba(255, 0, 0, 0.502)');assert.equal(compositeColor('rgba(0, 0, 0, 0.5)'),'#808080');
 for(const value of ['rgba(256, 0, 0, 1)','rgba(1, 2, 3, 2)','#12345','red;display:none','rgba(0,0,0,0);background:url(x)'])assert.equal(parseColor(value),null);
 const p=newProject();Object.assign(p.settings,{primary:'#df62be',buttonStyle:'outline',buttonBackground:'transparent',buttonHoverColor:'rgba(223, 98, 190, 0)',backgroundOverlay:'#12345680',backgroundOpacity:50});p.settings=normalizeSettings(p.settings);
 assert.equal(p.settings.buttonBackground,'#00000000');assert.equal(p.settings.buttonHoverColor,'#df62be00');assert.deepEqual(normalizeProject(p),p);
 const tokens=rootStyle(p.settings);for(const token of ['--button-fill:#00000000','--button-color:#df62be','--button-hover-fill:#df62be00','--button-hover-color:#df62be','--button-hover-border:#df62be','--page-overlay:#12345640'])assert.ok(tokens.includes(token),token);
 const files=websiteFiles(p,css,'');assert.ok(files['css/site.css'].includes('--button-fill: #00000000'));assert.ok(files['css/site.css'].includes('--button-hover-fill: #df62be00'));
 const filledHover=rootStyle({...p.settings,buttonHoverColor:'#df62be'});assert.ok(filledHover.includes('--button-hover-color:#171923'));
 assert.match(editorCSS,/\.theme-preview-button\.is-hover-preview\{[^}]*color:var\(--button-hover-color,\s*white\)\s*!important/);assert.match(css,/\.site-root \.site-button\.is-hover-preview\{[^}]*color:var\(--button-hover-color,\s*white\)\s*!important/);
});

test('button radius, padding and border units convert and export in their selected units',()=>{
 const p=newProject(),s=p.settings;s.buttonShape='custom';s.buttonRadius=8;changeTypographyUnit(s,'buttonRadius','rem');changeTypographyUnit(s,'buttonPaddingX','rem');changeTypographyUnit(s,'buttonPaddingY','em');changeTypographyUnit(s,'buttonBorderWidth','rem');
 assert.equal(s.buttonRadius,.5);assert.equal(s.buttonPaddingX,1.5);assert.equal(s.buttonPaddingY,.8571);assert.equal(s.buttonBorderWidth,.0625);assert.deepEqual(normalizeProject(p),p);
 const tokens=rootStyle(s);for(const token of ['--button-radius:0.5rem','--button-x:1.5rem','--button-y:0.8571em','--button-border:0.0625rem'])assert.ok(tokens.includes(token),token);
 const html=makeHTML(p,p.pages[0],css,'');assert.ok(html.includes('--button-border:0.0625rem'));
});
test('theme normalization prevents styles and URLs from injecting markup',()=>{
 const result=normalizeSettings({...defaultSettings,primary:'red;position:fixed',buttonShape:'0;}',buttonRadius:500,headingFont:'x;}',fontSize:-20,lineHeight:99,backgroundImage:'javascript:alert(1)',siteUrl:'javascript:alert(1)',faviconUrl:'https://user:pass@example.de/',buttonWeight:'900;}' });
 assert.equal(result.primary,defaultSettings.primary);assert.equal(result.buttonShape,defaultSettings.buttonShape);assert.equal(result.buttonRadius,80);assert.equal(result.fontSize,12);assert.equal(result.lineHeight,2.2);assert.equal(result.backgroundImage,'');assert.equal(result.siteUrl,'');assert.equal(result.faviconUrl,'');assert.equal(result.buttonWeight,'600');
});
test('background photos and overlay settings are embedded into the export',()=>{
 const project=newProject();Object.assign(project.settings,{backgroundImage:png,backgroundOverlay:'#123456',backgroundOpacity:50,backgroundMode:'tile',backgroundPosition:'top'});
 const html=makeHTML(project,project.pages[0],css,'');assert.ok(html.includes(png));assert.ok(html.includes('--page-overlay:#1234567f')||html.includes('--page-overlay:#12345680'));assert.ok(html.includes('--page-image-repeat:repeat'));assert.ok(html.includes('--page-image-position:top'));
});
test('text blocks inherit theme typography unless explicitly overridden',()=>{
 const s=newProject().settings;assert.ok(!renderContent(makeElement('text'),s).includes('font-size:'));assert.ok(renderContent(makeElement('text',{fontSize:22}),s).includes('font-size:22px'));assert.ok(!renderContent(makeElement('heading'),s).includes('font-size:'));
});
test('website icons work inline and in the ZIP, and organization logos use crawlable URLs',()=>{
 const p=newProject();Object.assign(p.settings,{siteUrl:'https://example.de/studio/',logo:svg,favicon:png});const inline=makeHTML(p,p.pages[0],css,'');assert.ok(inline.includes(`href="${png}"`));
 const files=websiteFiles(p,css,'');assert.ok(files['assets/logo.svg'] instanceof Uint8Array);assert.ok(files['assets/site-icon.png'] instanceof Uint8Array);assert.ok(files['index.html'].includes('href="assets/site-icon.png"'));
 const schema=JSON.parse(files['index.html'].match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);assert.equal(schema.logo,'https://example.de/studio/assets/logo.svg');assert.equal(schema.url,'https://example.de/studio/');assert.equal(schema['@type'],'Organization');
 const noPublicLogo=JSON.parse(inline.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);assert.equal(noPublicLogo.logo,undefined);
});
test('suggested public logo URLs match exported file formats and omit invalid public addresses',()=>{
 for(const [mime,extension]of [['svg+xml','svg'],['png','png'],['jpeg','jpg'],['webp','webp']]){
  const p=newProject();Object.assign(p.settings,{siteUrl:'https://example.de/sub/index.html?x=1#top',logo:mime==='svg+xml'?svg:`data:image/${mime};base64,aGVsbG8=`,favicon:png});
  const dom=new JSDOM(seoControls(p.settings,true)),files=websiteFiles(p,css,''),url=dom.window.document.querySelector('[name="logoUrl"]').value;
  assert.equal(url,`https://example.de/sub/assets/logo.${extension}`);assert.ok(files[new URL(url).pathname.replace('/sub/','')]);
  assert.equal(dom.window.document.querySelector('[name="faviconUrl"]').value,'https://example.de/sub/assets/site-icon.png');dom.window.close();
  p.settings.siteUrl='javascript:alert(1)';const invalid=new JSDOM(seoControls(p.settings,true));
  assert.equal(invalid.window.document.querySelector('[name="logoUrl"]').value,'');assert.equal(invalid.window.document.querySelector('[name="faviconUrl"]').value,'');invalid.window.close();
 }
});

test('public asset URLs and canonical paths do not depend on the editor address',()=>{
 const p=newProject();Object.assign(p.settings,{siteUrl:'https://example.de/sub/index.html?q=x#test',logoUrl:'https://cdn.example.de/logo.svg',faviconUrl:'https://cdn.example.de/icon.png'});p.settings=normalizeSettings(p.settings);assert.equal(p.settings.siteUrl,'https://example.de/sub/');
 const html=makeHTML(p,p.pages[0],css,'');assert.ok(html.includes('href="https://cdn.example.de/icon.png"'));assert.ok(html.includes('https://cdn.example.de/logo.svg'));assert.ok(!html.includes('localhost'));
});
test('structured data safely escapes closing script sequences',()=>{
 const p=newProject();p.settings.siteUrl='https://example.de/';p.settings.brand='</script><img onerror=alert(1)>';const html=makeHTML(p,p.pages[0],css,'');const text=html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1];assert.ok(!text.includes('<'));assert.equal(JSON.parse(text).name,p.settings.brand);
});
test('onboarding contains focused steps with corresponding previews and settings remain editable afterwards',()=>{
 const s={...defaultSettings};assert.equal(wizardSteps,7);
 for(let step=0;step<wizardSteps;step++){const stage=wizardStages[step].id,html=wizardMarkup({step,settings:s,initial:false});assert.ok(html.includes(`${step+1} / ${wizardSteps}`));assert.ok(html.includes('id="wizard-form"'));assert.ok(html.includes(`data-wizard-stage="${stage}"`));assert.ok(html.includes(`data-wizard-preview="${stage}"`));assert.ok(!html.includes('data-theme-group='));if(['colors','fonts','buttons','background','images'].includes(stage))assert.ok(html.includes(`data-theme-step="${stage}"`));}
 const setup=themeControls(s,true),editor=themeControls(s);for(const key of ['primary','headingFont','fontSize','buttonStyle','buttonShape','buttonRadius','buttonSize','backgroundMode','imageMaxWidth']){assert.ok(setup.includes(`name="${key}"`));assert.ok(editor.includes(`data-field="settings.${key}"`));}
 s.logo=svg;s.favicon=png;s.siteUrl='https://example.de';assert.ok(searchPreview(s).includes(`src="${png}"`));assert.ok(searchPreview(s).includes('example.de'));
});
test('unsafe SVG logos are rejected during project import',()=>{
 for(const body of ['<script>alert(1)</script>','<foreignObject/>','<image href="https://example.de/x.png"/>','<g onclick="alert(1)"/>','<x:script xmlns:x="http://www.w3.org/2000/svg"/>']){
  const data='data:image/svg+xml;base64,'+btoa(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);assert.equal(safeUrl(data,true),'');
 }
 assert.equal(safeUrl(svg,true),svg);
});

test('the description of a centered or right-aligned title area follows the alignment of its title',async()=>{
 const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
 assert.match(css,/\.element-hero\.align-center \.hero-description\{margin-inline:auto\}/);
 assert.match(css,/\.element-hero\.align-right \.hero-description\{margin-left:auto\}/);
});

test('outline buttons stay outlined on hover until a hover colour is chosen',()=>{
 const outline={...newProject().settings,buttonStyle:'outline',buttonColor:'#19ca90'};
 const plain=buttonTheme(outline);assert.equal(plain.hoverFill,'transparent');assert.equal(plain.hoverText,'#19ca90');assert.equal(plain.hoverBorder,'#19ca90');
 assert.equal(buttonTheme({...outline,buttonText:'#123456'}).hoverText,'#123456');
 const filled=buttonTheme({...outline,buttonBackground:'#ffffff'});assert.equal(filled.hoverFill,'#ffffff');assert.equal(filled.hoverText,filled.normalText);
 const chosen=buttonTheme({...outline,buttonHoverColor:'#19ca90'});assert.equal(chosen.hoverFill,'#19ca90');assert.equal(chosen.hoverBorder,'#19ca90');assert.notEqual(chosen.hoverText,'#19ca90');
});

test('raising the opacity of the automatic outline hover starts from the button colour',()=>{
 const outline={...newProject().settings,buttonStyle:'outline',buttonColor:'#19ca90'};
 assert.equal(buttonTheme(outline).hoverPaint,'#19ca9000');assert.equal(buttonTheme({...outline,buttonBackground:'#00000000'}).hoverPaint,'#19ca9000');
});
