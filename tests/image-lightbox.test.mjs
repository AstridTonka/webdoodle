import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,makeElement,makeSection,normalizeProject,renderContent,makeHTML,websiteFiles} from '../builder/core.mjs';
import {bindImageLightboxes} from '../builder/image-lightbox.mjs';

const photo='data:image/png;base64,aGVsbG8=',css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
function projectWithImage(extra={}){
 const project=newProject();project.settings.cookieNoticeEnabled=false;
 project.pages[0].sections=[makeSection('Foto',{elements:[makeElement('image',{src:photo,alt:'Meer <sicher>',imageLightbox:true,imageCaptionEnabled:true,imageCaption:'Unser Bild am Meer',...extra})]})];
 return project;
}
function mount(t){
 const project=projectWithImage(),html=makeHTML(project,project.pages[0],css,''),dom=new JSDOM(html,{pretendToBeVisual:true}),doc=dom.window.document,controller=bindImageLightboxes(doc);
 t.after(()=>{controller.destroy();dom.window.close();});
 return {dom,doc,controller,trigger:doc.querySelector('[data-image-lightbox-open]'),dialog:doc.querySelector('[data-image-lightbox-dialog]')};
}

test('image lightboxes are optional, preserved on import and absent from the editing canvas and placeholders',()=>{
 const project=projectWithImage(),image=project.pages[0].sections[0].elements[0];assert.deepEqual(normalizeProject(project),project);
 assert.equal(makeElement('image').imageLightbox,false);image.imageLightbox='true';assert.equal(normalizeProject(project).pages[0].sections[0].elements[0].imageLightbox,false);image.imageLightbox=true;
 for(const options of [{editing:true},{src:''},{src:'javascript:alert(1)'},{imageLightbox:false}]){
  const {editing=false,...extra}=options,html=renderContent({...image,...extra},project.settings,editing);assert.ok(!html.includes('data-image-lightbox-open'));assert.ok(!html.includes('<dialog'));
 }
 const html=renderContent(image,project.settings,true);assert.ok(html.includes('data-inline-media'));assert.ok(html.includes('<figcaption'));
});

test('single-image lightboxes enlarge the original image, retain captions and restore focus and scroll',t=>{
 const s=mount(t),root=s.trigger.closest('.element-image'),parent=s.dialog.parentElement;s.doc.body.style.overflow='auto';s.trigger.focus();s.trigger.click();
 assert.equal(s.dialog.open,true);assert.equal(s.dialog.parentElement,s.doc.querySelector('.site-root'));assert.equal(s.doc.body.style.overflow,'hidden');assert.equal(s.dialog.querySelector('img').src,photo);assert.equal(s.dialog.querySelector('img').alt,'Meer <sicher>');assert.equal(s.dialog.querySelector('[data-image-lightbox-caption]').textContent,'Unser Bild am Meer');
 const close=s.dialog.querySelector('[data-image-lightbox-close]');assert.equal(s.doc.activeElement,close);
 for(const shiftKey of [false,true]){const event=new s.dom.window.KeyboardEvent('keydown',{key:'Tab',shiftKey,bubbles:true,cancelable:true});close.dispatchEvent(event);assert.equal(event.defaultPrevented,true);assert.equal(s.doc.activeElement,shiftKey?close:s.dialog.querySelector(".gallery-lightbox-zoom"));}
 s.dialog.dispatchEvent(new s.dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(s.dialog.open,false);assert.equal(s.dialog.parentElement,parent);assert.equal(s.doc.body.style.overflow,'auto');assert.equal(s.doc.activeElement,s.trigger);assert.ok(root.querySelector('figcaption'));
});

test('zoom can be toggled by button or image and resets when the viewer closes',t=>{
 const s=mount(t),button=s.dialog.querySelector('.gallery-lightbox-zoom'),image=s.dialog.querySelector('img');
 s.trigger.click();
 button.click();
 assert.equal(button.getAttribute('aria-pressed'),'true');
 assert.ok(image.parentElement.classList.contains('is-zoomed'));
 image.click();
 assert.equal(button.getAttribute('aria-pressed'),'false');
 button.click();
 s.dialog.querySelector('[data-image-lightbox-close]').click();
 s.trigger.click();
 assert.equal(button.getAttribute('aria-pressed'),'false');
 assert.equal(image.style.width,'');
});

test('image lightboxes close on backdrop, close button and cancellation, and clean up while open',t=>{
 const s=mount(t),close=s.dialog.querySelector('[data-image-lightbox-close]');
 for(const dismiss of [()=>s.dialog.click(),()=>s.dialog.querySelector('.gallery-lightbox-stage').click(),()=>close.click(),()=>s.dialog.dispatchEvent(new s.dom.window.Event('cancel',{cancelable:true}))]){
  s.trigger.focus();s.trigger.click();s.dialog.querySelector('img').click();assert.equal(s.dialog.open,true);dismiss();assert.equal(s.dialog.open,false);assert.equal(s.doc.body.style.overflow,'');assert.equal(s.doc.activeElement,s.trigger);
 }
 s.trigger.click();s.controller.destroy();assert.equal(s.dialog.open,false);assert.equal(s.doc.body.style.overflow,'');s.trigger.click();assert.equal(s.dialog.open,false);
});

test('image-only exports and inline previews include a working lightbox without gallery blocks',()=>{
 const project=projectWithImage();
 const files=websiteFiles(project,css,''),preview=makeHTML(project,project.pages[0],css,'');
 for(const [html,runtime] of [[files['index.html'],files['js/site.js']],[preview,null]]){
  const dom=new JSDOM(html,{pretendToBeVisual:true,runScripts:'outside-only'}),doc=dom.window.document;
  try{
   dom.window.eval(runtime??doc.querySelector('script').textContent);const trigger=doc.querySelector('[data-image-lightbox-open]');trigger.click();assert.equal(doc.querySelector('dialog').open,true);assert.equal(doc.querySelector('[data-image-lightbox-large]').src,trigger.closest('.element-image').querySelector('img').src);
   doc.querySelector('[data-image-lightbox-close]').click();assert.equal(doc.querySelector('dialog').open,false);
   assert.ok((runtime??preview).includes('bindImageLightboxes'));assert.ok(!html.includes('data-inline-media'));
  }finally{dom.window.close();}
 }
 assert.ok(files['css/site.css'].includes('.image-lightbox-trigger'));assert.ok(files['css/site.css'].includes('.gallery-lightbox-stage'));
});
