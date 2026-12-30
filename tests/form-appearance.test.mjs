import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {makeElement,makeSection,newProject,normalizeProject,renderContent,websiteFiles} from '../builder/core.mjs';
import {normalizeFormArea} from '../builder/form-area.mjs';

const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8');
const projectWith=form=>{const project=newProject('blank');project.pages[0].sections=[makeSection('Kontakt',{elements:[form]})];return project;};
test('field labels default to visible for new and saved forms',()=>{
 assert.equal(makeElement('form').formShowLabels,true);
 for(const value of [undefined,null,'false',0])assert.equal(normalizeFormArea({type:'form',formShowLabels:value}).formShowLabels,true);
 assert.ok(!renderContent(makeElement('form'),newProject().settings).includes('form-label-hidden'));
});
test('individual hidden labels coexist with visible fields and the global switch without hiding checkbox texts',()=>{
 const form=makeElement('form',{formFields:[
  {id:'name',name:'name',type:'text',label:'Dein Name',placeholder:'Name eingeben',hideLabel:true,required:true},
  {id:'email',name:'email',type:'email',label:'E-Mail',hideLabel:'true'},
  {id:'choice',name:'choice',type:'radio',label:'Kontaktart',hideLabel:true,options:['Telefon','E-Mail']},
  {id:'attachment',name:'attachment',type:'file',label:'Anhang',hideLabel:true},
  {id:'consent',name:'consent',type:'checkbox',label:'Einverstanden',hideLabel:true}
 ]}),p=projectWith(form);
 assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(p))),p);
 assert.equal(form.formFields[1].hideLabel,false);assert.equal(form.formFields[4].hideLabel,false);
 const markup=()=>renderContent(form,p.settings,{editing:true}),dom=new JSDOM(markup()),doc=dom.window.document;
 assert.equal(doc.querySelector('[name="name"]').labels[0].querySelector('span').className,'form-label-hidden');
 assert.equal(doc.querySelector('[name="email"]').labels[0].querySelector('span').className,'');
 assert.equal(doc.querySelector('legend').className,'form-label-hidden');assert.equal(doc.querySelectorAll('.form-label-hidden').length,3);
 assert.equal(doc.querySelectorAll('.form-label-hidden[tabindex],.form-label-hidden[data-inline-field]').length,0);
 assert.match(doc.querySelector('[name="name"]').labels[0].textContent,/Dein Name/);assert.equal(doc.querySelector('[name="name"]').required,true);assert.equal(doc.querySelector('[name="name"]').placeholder,'Name eingeben');
 dom.window.close();form.formShowLabels=false;const hidden=new JSDOM(markup());assert.equal(hidden.window.document.querySelectorAll('.form-label-hidden').length,4);hidden.window.close();
 form.formShowLabels=true;const files=websiteFiles(p,css,''),exported=new JSDOM(files['index.html']);assert.equal(exported.window.document.querySelectorAll('.form-label-hidden').length,3);assert.equal(exported.window.document.querySelector('.builder-form-check span').className,'');exported.window.close();
});
test('hidden field labels survive saving and export while retaining accessible names and visible choices',()=>{
 const form=makeElement('form',{formShowLabels:false,formFields:[
  {id:'name',name:'name',type:'text',label:'Dein Name',placeholder:'Name eingeben',required:true},
  {id:'message',name:'message',type:'textarea',label:'Nachricht'},
  {id:'topic',name:'topic',type:'select',label:'Thema',placeholder:'Thema wählen',options:['Anfrage']},
  {id:'choice',name:'choice',type:'radio',label:'Kontaktart',options:['Telefon','E-Mail']},
  {id:'attachment',name:'attachment',type:'file',label:'Anhang'},
  {id:'consent',name:'consent',type:'checkbox',label:'Ich stimme zu',required:true}
 ]}),project=projectWith(form);
 assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(project))),project);
 const files=websiteFiles(project,css,''),dom=new JSDOM(files['index.html']),doc=dom.window.document,style=doc.createElement('style');style.textContent=files['css/site.css'];doc.head.append(style);
 assert.equal(doc.querySelectorAll('.form-label-hidden').length,5);
 for(const label of doc.querySelectorAll('.form-label-hidden')){
  const computed=dom.window.getComputedStyle(label);assert.equal(computed.position,'absolute');assert.equal(computed.width,'1px');assert.equal(computed.padding,'0px');assert.notEqual(computed.display,'none');assert.notEqual(computed.visibility,'hidden');assert.equal(label.hasAttribute('aria-hidden'),false);
 }
 assert.match(doc.querySelector('[name="name"]').labels[0].textContent,/Dein Name/);
 assert.equal(doc.querySelector('[name="name"]').placeholder,'Name eingeben');assert.equal(doc.querySelector('[name="name"]').required,true);
 assert.match(doc.querySelector('[type="file"]').labels[0].textContent,/Anhang/);
 assert.equal(doc.querySelector('.builder-form-check span').className,'');
 assert.equal(doc.querySelectorAll('.builder-form-radio>label.form-label-hidden').length,0);
 assert.equal(doc.querySelector('h3').classList.contains('form-label-hidden'),false);
 const editor=new JSDOM(renderContent(form,project.settings,{editing:true}));assert.equal(editor.window.document.querySelector('.form-label-hidden[tabindex]'),null);assert.equal(editor.window.document.querySelector('.form-label-hidden[data-inline-field]'),null);editor.window.close();dom.window.close();
});
test('new contact forms are ready to place with a meaningful title, card spacing and a compact desktop layout',()=>{
 const form=makeElement('form');assert.equal(form.title,'Schreib uns.');assert.equal(form.padding,32);assert.equal(form.radius,16);assert.equal(form.customRadius,true);assert.equal(form.formColumns,2);assert.equal(form.formGap,22);assert.equal(form.formFieldPadding,14);assert.equal(form.formFieldRadius,10);assert.equal(form.responsive.mobile.padding,24);assert.equal(form.responsive.mobile.paddingUnit,'px');
 const p=projectWith(form);assert.deepEqual(normalizeProject(p),p);const doc=new JSDOM(renderContent(form,p.settings)).window.document;assert.equal(doc.querySelector('h3').textContent,'Schreib uns.');assert.equal(doc.querySelectorAll('[required]').length,4);assert.equal(doc.querySelector('input[name="name"]').value,'');assert.equal(doc.querySelector('input[type="checkbox"]').closest('label').querySelector('span').textContent.includes('Verarbeitung'),true);doc.defaultView.close();
});
test('saved and explicitly styled forms preserve their content, dimensions, field schema and chosen colors',()=>{
 const form=makeElement('form',{title:'Meine Anfrage',padding:0,radius:0,customRadius:false,formColumns:1,formGap:7,formFieldPadding:5,formFieldRadius:2,formFieldBackground:'#203747',formFieldColor:'#ffffff',formFieldBorder:'#335566',formLabelColor:'#112233',formButtonBackground:'#334455',formButtonColor:'#fefefe',formFields:[{id:'topic',name:'topic',type:'text',label:'Mein Thema',placeholder:'Thema eingeben',required:true},{id:'consent',name:'consent',type:'checkbox',label:'Einverstanden',required:true}]});
 const project=projectWith(form);assert.deepEqual(normalizeProject(project),project);const html=websiteFiles(project,css,'')['index.html'];assert.ok(html.includes('Meine Anfrage'));assert.equal(form.responsive.mobile,undefined);
 const legacy=JSON.parse(JSON.stringify(project));delete legacy.pages[0].sections[0].elements[0].formColumns;assert.equal(normalizeProject(legacy).pages[0].sections[0].elements[0].formColumns,1);
});
test('checkboxes and radio choices stay in rows despite legacy form label rules, with readable input typography',()=>{
 const form=makeElement('form',{formFields:[{id:'choice',name:'choice',type:'radio',label:'Auswahl',options:['Erste Wahl','Zweite Wahl']},{id:'name',name:'name',type:'text',label:'Dein Name',required:true},{id:'consent',name:'consent',type:'checkbox',label:'Ein langer Einverständnistext, der sich über mehrere Zeilen verteilen darf.',required:true}]}),p=projectWith(form),files=websiteFiles(p,css,''),dom=new JSDOM(files['index.html']),doc=dom.window.document,style=doc.createElement('style');style.textContent=files['css/site.css'];doc.head.append(style);
 const view=dom.window,check=doc.querySelector('.builder-form-check'),radio=doc.querySelector('.builder-form-radio>label');assert.equal(view.getComputedStyle(check).flexDirection,'row');assert.equal(view.getComputedStyle(radio).flexDirection,'row');assert.equal(view.getComputedStyle(check).fontWeight,'400');assert.equal(view.getComputedStyle(doc.querySelector('.builder-form-field input')).fontWeight,'400');assert.equal(view.getComputedStyle(check.querySelector('input')).width,'18px');assert.equal(view.getComputedStyle(doc.querySelector('.builder-form')).backgroundColor,'rgba(0, 0, 0, 0)');
 assert.equal(view.getComputedStyle(doc.querySelector('.form-status')).display,'none');dom.window.close();
});
test('forms export the same polished markup for preview and production and inherit project button colors',()=>{
 const form=makeElement('form'),project=projectWith(form);Object.assign(project.settings,{primary:'#345678',buttonText:'#ffffff',buttonShape:'pill'});const files=websiteFiles(project,css,''),dom=new JSDOM(files['index.html']),doc=dom.window.document;
 assert.equal(doc.querySelectorAll('form').length,1);assert.equal(doc.querySelector('[type="submit"]').textContent,'Nachricht senden');assert.equal(doc.querySelectorAll('.builder-form-check input[type="checkbox"]').length,1);assert.match(files['css/site.css'],/--form-button-bg:\s*var\(--button-fill\)/);assert.match(files['css/site.css'],/max\(240px/);assert.ok(!files['index.html'].includes('data-inline-field'));assert.ok(!files['index.html'].includes('editable-element'));dom.window.close();
});
