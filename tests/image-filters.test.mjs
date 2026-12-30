import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,makeSection,normalizeProject,renderPage,websiteFiles} from '../builder/core.mjs';
import {imageFilterDefaults,imageFilterPresets,imageFilterValue,imageFilterStyle,normalizeImageFilters} from '../builder/image-filters.mjs';
import {responsiveCSS,responsiveSection,setResponsive} from '../builder/responsive.mjs';
import {bindImageLightboxes} from '../builder/image-lightbox.mjs';
import {bindGalleries} from '../builder/gallery-runtime.mjs';

const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),source='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="orange"/></svg>');
function projectWith(element){const p=newProject();p.settings.cookieNoticeEnabled=false;p.pages[0].sections=[makeSection('Bilder',{elements:[element]})];return p;}

test('image filters compose independently, retain original assets and normalize numeric inputs safely',()=>{
 assert.equal(imageFilterValue(imageFilterDefaults),'');assert.equal(imageFilterStyle(makeElement('image')),'--image-filter:none;--image-filter-active:brightness(1);');assert.equal(imageFilterStyle(makeElement('text')),'');
 const image=makeElement('image',{src:source,imageSaturation:140,imageGrayscale:60,imageBrightness:120,imageContrast:115,imageSepia:20,imageBlur:1.25,imageHueRotate:90,imageInvert:15,imageOpacity:85}),p=projectWith(image);
 assert.equal(imageFilterValue(image),'saturate(140%) grayscale(60%) brightness(120%) contrast(115%) sepia(20%) blur(1.25px) hue-rotate(90deg) invert(15%) opacity(85%)');assert.deepEqual(normalizeProject(p),p);
 const bad=normalizeImageFilters({imageSaturation:'0;display:none',imageGrayscale:1000,imageBrightness:-10,imageContrast:Infinity,imageBlur:-9,imageOpacity:NaN});assert.equal(bad.imageSaturation,100);assert.equal(bad.imageGrayscale,100);assert.equal(bad.imageBrightness,0);assert.equal(bad.imageContrast,100);assert.equal(bad.imageBlur,0);assert.equal(bad.imageOpacity,100);
 const files=websiteFiles(p,css,'');assert.equal(image.src,source);assert.equal(Object.keys(files).filter(name=>name.startsWith('assets/images/')).length,1);assert.ok(files['css/site.css'].includes('saturate(140%)'));assert.ok(!files['js/site.js']?.includes('normalizeImageFilters'));
});

test('filter presets and fractional blur project independently per device and export explicit neutral resets',()=>{
 const image=makeElement('image',{src:source,...imageFilterPresets.grayscale}),p=projectWith(image);
 for(const [key,value]of Object.entries(imageFilterPresets.original))setResponsive(image,'mobile',key,value);
 setResponsive(image,'tablet','imageBlur',.75);const section=p.pages[0].sections[0];assert.equal(responsiveSection(section,'tablet').elements[0].imageGrayscale,100);assert.equal(responsiveSection(section,'tablet').elements[0].imageBlur,.75);assert.equal(responsiveSection(section,'mobile').elements[0].imageGrayscale,0);
 assert.deepEqual(normalizeProject(p),p);assert.ok(responsiveCSS(p).includes('blur(0.75px)'));assert.ok(responsiveCSS(p).includes('--image-filter:none!important;'));
 assert.equal(imageFilterPresets.sepia.imageSepia,85);assert.equal(imageFilterPresets.vivid.imageSaturation,140);
});

test('single-image lightboxes retain the displayed filter after moving out of the image container',t=>{
 const p=projectWith(makeElement('image',{src:source,imageLightbox:true,imageGrayscale:100,imageCaptionEnabled:true,imageCaption:'Eine Bildunterschrift'})),dom=new JSDOM(renderPage(p,p.pages[0]),{pretendToBeVisual:true}),doc=dom.window.document,controller=bindImageLightboxes(doc);t.after(()=>{controller.destroy();dom.window.close();});
 const image=doc.querySelector('.element-image > figure > img');image.style.filter='grayscale(100%) contrast(120%)';doc.querySelector('[data-image-lightbox-open]').click();
 const large=doc.querySelector('[data-image-lightbox-large]');assert.equal(large.style.filter,'grayscale(100%) contrast(120%)');assert.equal(doc.querySelector('dialog').parentElement,doc.querySelector('.site-root'));assert.equal(doc.querySelector('figcaption').style.filter,'');assert.equal(doc.querySelector('[data-image-lightbox-close]').style.filter,'');
});

test('gallery lightboxes preserve the current image filter through navigation and combine grayscale hover styles',t=>{
 const p=projectWith(makeElement('slider',{slides:[source,source],galleryLayout:'grid',galleryLightbox:true,imageSepia:40,galleryHover:'grayscale'})),dom=new JSDOM(renderPage(p,p.pages[0]),{pretendToBeVisual:true}),doc=dom.window.document,controller=bindGalleries(doc);t.after(()=>{controller.destroy();dom.window.close();});
 doc.querySelector('[data-gallery-item="0"] img').style.filter='sepia(40%)';doc.querySelector('[data-gallery-item="1"] img').style.filter='saturate(150%)';doc.querySelector('[data-gallery-open="0"]').click();assert.equal(doc.querySelector('[data-gallery-large]').style.filter,'sepia(40%)');doc.querySelector('[data-gallery-lightbox-next]').click();assert.equal(doc.querySelector('[data-gallery-large]').style.filter,'saturate(150%)');
 assert.match(css,/var\(--image-filter-active,\s*brightness\(1\)\) grayscale\(1\)/);assert.match(css,/filter:var\(--image-filter,\s*none\)/);
});
