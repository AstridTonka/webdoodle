import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {normalizeFormArea,isReservedFormName,renderFormArea,normalizeDelivery,deliveryReady} from '../builder/form-area.mjs';
import {bindFormAreas} from '../builder/form-area-runtime.mjs';
import {newProject,makeElement,normalizeProject,websiteFiles} from '../builder/core.mjs';

const tick=()=>new Promise(resolve=>setImmediate(resolve));
const delivery={formSiteURL:'https://example.org',formDeliveryMode:'endpoint',formEndpoint:'https://formspree.io/f/abcdefgh'},captchaSettings={...delivery,formCaptcha:'turnstile',formCaptchaSiteKey:'public-turnstile-site-key'};
function contact(t,{captcha=false,count=1}={}){
 const settings={...newProject('blank').settings,...(captcha?captchaSettings:delivery)},dom=new JSDOM(Array.from({length:count},()=>renderFormArea(makeElement('form'),settings)).join(''),{url:'https://example.org'}),doc=dom.window.document;
 t.after(()=>dom.window.close());const forms=[...doc.querySelectorAll('form')];forms.forEach(form=>{form.reportValidity=()=>true;});
 const calls=[];let response={ok:true,json:async()=>({ok:true})};dom.window.fetch=async(url,options)=>{calls.push({url,...options});return response;};
 bindFormAreas(doc);return {dom,doc,forms,calls,reply:value=>response=value,submit:async(index=0)=>{forms[index].dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await tick();}};
}

test('form field names cannot shadow methods required for validation and delivery',()=>{
 const names=['querySelectorAll','addEventListener','dataset','getAttribute','reset','constructor','__proto__'],fields=names.map((name,index)=>({id:'input-'+index,name,type:'text',label:name}));
 for(const name of names)assert.equal(isReservedFormName(name),true);assert.equal(isReservedFormName('name'),false);assert.equal(isReservedFormName('contact_topic'),false);
 const normalized=normalizeFormArea({type:'form',formFields:fields});assert.ok(normalized.formFields.every(field=>!isReservedFormName(field.name)));assert.equal(new Set(normalized.formFields.map(field=>field.name)).size,names.length);
 const dom=new JSDOM(renderFormArea(makeElement('form',{formFields:fields}),newProject().settings)),doc=dom.window.document,form=doc.querySelector('form');
 assert.doesNotThrow(()=>bindFormAreas(doc));assert.equal(typeof form.querySelectorAll,'function');assert.equal(typeof form.addEventListener,'function');assert.ok(!doc.querySelector('[name="querySelectorAll"]'));form.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));assert.match(doc.querySelector('.form-status').textContent,/noch nicht eingerichtet/);dom.window.close();
});

test('standalone HTML controls cannot clobber methods on legacy form sections before or after normalization',()=>{
 const p=newProject('blank');p.pages[0].sections[0].kind='form';
 p.pages[0].sections[0].elements=['input-text','input-hidden','html-textarea','html-select','html-datalist','html-fieldset'].map((type,index)=>makeElement(type,{fieldName:['addEventListener','querySelector','hasAttribute','reset','dataset','constructor'][index]}));
 const normalized=normalizeProject(p);assert.ok(normalized.pages[0].sections[0].elements.every(element=>!isReservedFormName(element.fieldName)));
 for(const project of [p,normalized]){
  const dom=new JSDOM(websiteFiles(project,'','')['index.html']);for(const field of dom.window.document.querySelectorAll('[name]'))assert.equal(isReservedFormName(field.name),false);dom.window.close();
 }
});

test('captcha settings normalize safely and require a public site key without storing secrets',()=>{
 assert.equal(deliveryReady(delivery),true);assert.equal(deliveryReady({...delivery,formCaptcha:'turnstile'}),false);
 assert.equal(deliveryReady(captchaSettings),true);assert.equal(normalizeDelivery({...captchaSettings,formCaptchaSiteKey:'<script>bad()</script>'}).formCaptchaSiteKey,'');
 assert.equal(normalizeDelivery({...captchaSettings,formCaptcha:'unknown'}).formCaptcha,'none');assert.equal(normalizeDelivery({...captchaSettings,formCaptchaSecretKey:'PRIVATE'}).formCaptchaSecretKey,undefined);
 const p=newProject('blank');Object.assign(p.settings,captchaSettings);assert.deepEqual(normalizeProject(p),p);
 const fields=normalizeFormArea({type:'form',formFields:[{name:'cf-turnstile-response',id:'captcha',type:'text',label:'Token'}]}).formFields;assert.notEqual(fields[0].name,'cf-turnstile-response');
});

test('both honeypots block spam without fetching and remain in legitimate server submissions',async t=>{
 const s=contact(t),form=s.forms[0];assert.equal(s.doc.querySelectorAll('.form-honeypot input').length,2);
 for(const input of s.doc.querySelectorAll('.form-honeypot input')){assert.equal(input.tabIndex,-1);assert.equal(input.autocomplete,'off');assert.equal(input.required,false);input.value='https://spam.example';await s.submit();assert.equal(s.calls.length,0);assert.match(form.querySelector('.form-status').textContent,/nicht versendet/);input.value='';}
 form.querySelector('[name="_gotcha"]').value=' ';await s.submit();assert.equal(s.calls.length,0);form.querySelector('[name="_gotcha"]').value='';
 await s.submit();assert.equal(s.calls.length,1);assert.equal(s.calls[0].body.get('_gotcha'),'');assert.equal(s.calls[0].body.get('company_website'),'');assert.equal(s.doc.querySelector('script[src]'),null);
});

test('captcha blocks missing, expired and failed checks, sends its token and resets it after every delivery attempt',async t=>{
 const s=contact(t,{captcha:true}),form=s.forms[0],load=form.querySelector('[data-captcha-load]'),resets=[];let callbacks;
 s.dom.window.turnstile={render:(node,options)=>{callbacks=options;assert.equal(options.sitekey,captchaSettings.formCaptchaSiteKey);assert.equal(options['response-field'],false);return 'widget-1';},reset:id=>resets.push(id)};
 await s.submit();assert.equal(s.calls.length,0);assert.match(form.querySelector('.form-status').textContent,/Spam-Schutz/);
 load.click();await tick();callbacks.callback('expired-token');callbacks['expired-callback']();await s.submit();assert.equal(s.calls.length,0);
 callbacks.callback('error-token');callbacks['error-callback']();await s.submit();assert.equal(s.calls.length,0);assert.equal(load.hidden,false);
 load.click();await tick();assert.deepEqual(resets,['widget-1']);
 form.querySelector('[name="name"]').value='Echte Anfrage';callbacks.callback('fresh-token');s.reply({ok:false,json:async()=>({error:'failed',message:'Bitte erneut versuchen.'})});await s.submit();
 assert.equal(s.calls.length,1);assert.equal(s.calls[0].body.get('cf-turnstile-response'),'fresh-token');assert.equal(form.querySelector('[name="name"]').value,'Echte Anfrage');assert.equal(form.querySelector('[type=submit]').disabled,false);
 await s.submit();assert.equal(s.calls.length,1);callbacks.callback('new-token');s.reply({ok:true,json:async()=>({success:true})});await s.submit();
 assert.equal(s.calls.length,2);assert.equal(s.calls[1].body.get('cf-turnstile-response'),'new-token');assert.equal(form.querySelector('[name="name"]').value,'');assert.match(form.querySelector('.form-status').textContent,/Danke/);assert.deepEqual(resets,['widget-1','widget-1','widget-1']);
 await s.submit();assert.equal(s.calls.length,2);
});

test('captcha script loads only after a click, is shared across forms and keeps their tokens separate',async t=>{
 const s=contact(t,{captcha:true,count:2}),options=[];assert.equal(s.doc.querySelector('script[src]'),null);
 for(const form of s.forms)form.querySelector('[data-captcha-load]').click();
 const scripts=s.doc.querySelectorAll('script[src]');assert.equal(scripts.length,1);assert.equal(new URL(scripts[0].src).origin,'https://challenges.cloudflare.com');
 s.dom.window.turnstile={render:(node,config)=>{options.push(config);return options.length;},reset:()=>{}};
 s.dom.window[new URL(scripts[0].src).searchParams.get('onload')]();await tick();assert.equal(options.length,2);
 options[0].callback('first-form-token');await s.submit(1);assert.equal(s.calls.length,0);await s.submit(0);assert.equal(s.calls[0].body.get('cf-turnstile-response'),'first-form-token');
});

test('captcha loading errors allow retry and never send an unverified message',async t=>{
 const s=contact(t,{captcha:true}),load=s.forms[0].querySelector('[data-captcha-load]');load.click();
 s.doc.querySelector('script[src]').dispatchEvent(new s.dom.window.Event('error'));await tick();assert.equal(load.disabled,false);assert.equal(load.hidden,false);assert.match(s.doc.querySelector('[data-captcha-status]').textContent,/nicht geladen/);await s.submit();assert.equal(s.calls.length,0);
 load.click();const script=s.doc.querySelector('script[src]');assert.ok(script);let callbacks;
 s.dom.window.turnstile={render:(node,config)=>{callbacks=config;config['error-callback']();return 'retry-widget';},reset:()=>{}};
 s.dom.window[new URL(script.src).searchParams.get('onload')]();await tick();assert.ok(callbacks);assert.equal(load.hidden,false);assert.match(s.doc.querySelector('[data-captcha-status]').textContent,/nicht verfügbar/);await s.submit();assert.equal(s.calls.length,0);
});

test('website export carries captcha settings and server setup instructions without loading external scripts upfront',t=>{
 const p=newProject('blank');Object.assign(p.settings,captchaSettings);p.pages[0].sections[0].elements.push(makeElement('form'));
 const files=websiteFiles(p,'',''),dom=new JSDOM(files['index.html'],{runScripts:'outside-only'});t.after(()=>dom.window.close());
 assert.equal(dom.window.document.querySelector('[data-form-captcha]').dataset.sitekey,captchaSettings.formCaptchaSiteKey);assert.equal(dom.window.document.querySelector('script[src*="cloudflare"]'),null);
 dom.window.eval(files['js/site.js']);assert.equal(dom.window.document.querySelector('script[src*="cloudflare"]'),null);
 assert.match(files['FORMULARVERSAND.txt'],/company_website und _gotcha/);assert.match(files['FORMULARVERSAND.txt'],/Secret Key beim Dienst hinterlegen/);assert.match(files['FORMULARVERSAND.txt'],/serverseitig prüfen/);assert.ok(!Object.keys(files).some(name=>name.endsWith('.php')));
 assert.equal(new JSDOM(renderFormArea(makeElement('form'),p.settings,{editing:true})).window.document.querySelector('[data-captcha-load]').disabled,true);
});

const phpSettingsFor=extra=>({...newProject('blank').settings,formRecipient:'postfach@example.org',...extra});

test('PHP delivery is the default and only needs a valid recipient address',()=>{
 assert.equal(normalizeDelivery({}).formDeliveryMode,'php');assert.equal(deliveryReady({}),false);
 assert.equal(deliveryReady({formRecipient:'postfach@example.org'}),true);
 for(const bad of ['postfach@example.org\r\nBcc: victim@example.com','a@b','<a@b.de>','"x"@example.org','a@b.de,c@d.de'])assert.equal(normalizeDelivery({formRecipient:bad}).formRecipient,'',bad);
 assert.equal(deliveryReady({formRecipient:'postfach@example.org',formCaptcha:'turnstile',formCaptchaSiteKey:'public-turnstile-site-key'}),false);
 assert.equal(deliveryReady({formRecipient:'postfach@example.org',formCaptcha:'turnstile',formCaptchaSiteKey:'public-turnstile-site-key',formCaptchaSecret:'0x4AAAAAAA-secret-key'}),true);
 assert.equal(normalizeDelivery({formDeliveryMode:'endpoint',formEndpoint:'https://formspree.io/f/x',formCaptchaSecret:'0x4AAAAAAA-secret-key'}).formCaptchaSecret,'');
 assert.equal(normalizeDelivery({formPrivacyURL:'datenschutz.html'}).formPrivacyURL,'datenschutz.html');
 for(const bad of ['javascript:alert(1)','http://example.org/datenschutz','../datenschutz.html','data:text/html,x'])assert.equal(normalizeDelivery({formPrivacyURL:bad}).formPrivacyURL,'',bad);
});

test('PHP export ships the mailer, keeps the recipient and captcha secret out of HTML and JavaScript',()=>{
 const p=newProject('blank'),form=makeElement('form');p.pages[0].sections[0].elements.push(form);
 Object.assign(p.settings,{formRecipient:'postfach@example.org',formCaptcha:'turnstile',formCaptchaSiteKey:'public-turnstile-site-key',formCaptchaSecret:'0x4AAAAAAA-very-secret'});
 const files=websiteFiles(p,'','');
 assert.ok(files['formular/senden.php'].startsWith('<?php'));assert.match(files['formular/einstellungen.php'],/defined\('WEBDOODLE_FORMULAR'\)/);
 assert.match(files['formular/einstellungen.php'],/'empfaenger' => 'postfach@example\.org'/);assert.match(files['formular/einstellungen.php'],/'turnstile_secret' => '0x4AAAAAAA-very-secret'/);
 for(const [name,content]of Object.entries(files))if(!name.startsWith('formular/')&&typeof content==='string'){assert.ok(!content.includes('postfach@example.org'),name);assert.ok(!content.includes('very-secret'),name);}
 const dom=new JSDOM(files['index.html']),node=dom.window.document.querySelector('form[data-builder-form]');
 assert.equal(node.getAttribute('action'),'formular/senden.php');assert.equal(node.dataset.formMode,'php');assert.equal(node.method,'post');dom.window.close();
 assert.match(files['FORMULARVERSAND.txt'],/formular\/senden\.php im Browser öffnen/);
});

test('PHP configuration escapes every user-controlled string',()=>{
 const p=newProject('blank'),form=makeElement('form',{title:"Bob's \\ Formular ?> <?php"});
 form.formFields=[{id:'topic',name:'topic',type:'select',label:"Thema \\' ); system('x'); //",required:true,options:["A'B","C\\D"]}];
 p.pages[0].sections[0].elements.push(form);Object.assign(p.settings,{formRecipient:'postfach@example.org',brand:"O'Neil\nZeile"});
 const config=websiteFiles(p,'','')['formular/einstellungen.php'];
 assert.ok(config.includes(String.raw`'titel' => 'Bob\'s \\ Formular ?> <?php'`),config);
 assert.ok(config.includes(String.raw`'label' => 'Thema \\\' ); system(\'x\'); //'`),config);
 assert.ok(config.includes(String.raw`'A\'B'`));assert.ok(config.includes(String.raw`'C\\D'`));
 // Every quoted value closes on its own line: no raw line breaks inside strings.
 for(const line of config.split('\n').filter(line=>/ => '/.test(line)))assert.match(line,/',?$/,line);
});

test('PHP forms without a recipient neither send requests nor export the mailer',()=>{
 const p=newProject('blank');p.pages[0].sections[0].elements.push(makeElement('form'));
 const files=websiteFiles(p,'','');assert.equal(files['formular/senden.php'],undefined);assert.match(files['FORMULARVERSAND.txt'],/noch nicht vollständig eingerichtet/);
 assert.doesNotMatch(files['FORMULARVERSAND.txt']+files['LIESMICH.txt'],/formular\/|\.php/i);
 const dom=new JSDOM(files['index.html'],{url:'https://example.org'}),doc=dom.window.document,form=doc.querySelector('form');form.reportValidity=()=>true;let calls=0;dom.window.fetch=async()=>{calls++;};
 bindFormAreas(doc);form.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(calls,0);assert.match(doc.querySelector('.form-status').textContent,/noch nicht eingerichtet/);dom.window.close();
});

test('external preview validates locally, keeps input and never posts or needs a captcha',async t=>{
 const {dom,doc,forms:[form],calls,submit}=contact(t);
 dom.window.webdoodlePreview=true;
 form.reportValidity=()=>false;
 await submit();
 assert.equal(doc.querySelector('.form-status').textContent,'');
 form.reportValidity=()=>true;
 form.elements.name.value='Test';
 await submit();
 assert.equal(calls.length,0);
 assert.equal(form.elements.name.value,'Test');
 assert.match(doc.querySelector('.form-status').textContent,/keine Nachricht verschickt/);
 const captcha=contact(t,{captcha:true});
 captcha.dom.window.webdoodlePreview=true;
 await captcha.submit();
 assert.equal(captcha.calls.length,0);
 assert.match(captcha.doc.querySelector('.form-status').textContent,/keine Nachricht verschickt/);
});

test('individual form destinations determine ZIP instructions with and without a website default',()=>{
 const p=newProject('blank'),elements=p.pages[0].sections[0].elements;
 const endpoint='https://forms.example.org/own';
 elements.push(makeElement('form',{endpoint}));
 let files=websiteFiles(p,'','');
 assert.ok(files['FORMULARVERSAND.txt'].includes(endpoint));
 assert.doesNotMatch(files['FORMULARVERSAND.txt'],/noch nicht|\.php/);
 elements.push(makeElement('form'));
 files=websiteFiles(p,'','');
 assert.match(files['FORMULARVERSAND.txt'],/noch nicht vollständig eingerichtet/);
 assert.ok(files['FORMULARVERSAND.txt'].includes(endpoint));
 assert.equal(files['formular/senden.php'],undefined);
 assert.match(files['index.html'],/action=""/);
 p.settings.formRecipient='postfach@example.org';
 files=websiteFiles(p,'','');
 assert.ok(files['formular/senden.php']);
 assert.match(files['FORMULARVERSAND.txt'],/formular\/senden\.php/);
 assert.ok(files['FORMULARVERSAND.txt'].includes(endpoint));
 assert.ok(files['index.html'].includes('action="'+endpoint+'"'));
 assert.ok(files['index.html'].includes('action="formular/senden.php"'));
 assert.doesNotMatch(files['FORMULARVERSAND.txt'],/postfach@example/);
});

test('PHP runtime posts to the bundled mailer with fill time, uses array names for multiple uploads and simulates delivery in the preview',async t=>{
 const e=makeElement('form');e.formFields=[...normalizeFormArea(e).formFields,{id:'files',name:'files',type:'file',label:'Dateien',multiple:true,maxFiles:3,options:[]}];
 const dom=new JSDOM(renderFormArea(e,phpSettingsFor()),{url:'https://example.org/kontakt.html'}),doc=dom.window.document,form=doc.querySelector('form');t.after(()=>dom.window.close());
 assert.equal(doc.querySelector('input[type=file]').name,'files[]');assert.equal(new JSDOM(renderFormArea(e,{...delivery})).window.document.querySelector('input[type=file]').name,'files');
 form.reportValidity=()=>true;const calls=[];dom.window.fetch=async(url,options)=>{calls.push({url,options});return {ok:true,status:200,json:async()=>({ok:true})};};bindFormAreas(doc);
 dom.window.webdoodlePreview=true;form.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await tick();
 assert.equal(calls.length,0);assert.match(doc.querySelector('.form-status').textContent,/Vorschau/);
 dom.window.webdoodlePreview=false;form.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await tick();
 assert.equal(calls.length,1);assert.equal(calls[0].url,'formular/senden.php');assert.match(calls[0].options.body.get('_elapsed'),/^\d+$/);assert.equal(calls[0].options.headers.Accept,'application/json');assert.match(doc.querySelector('.form-status').textContent,/Danke/);assert.equal(doc.querySelector('.form-status').dataset.state,'success');
 dom.window.fetch=async()=>({ok:false,status:404,json:async()=>{throw Error('html');}});form.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await tick();
 assert.match(doc.querySelector('.form-status').textContent,/senden\.php fehlt/);assert.equal(doc.querySelector('.form-status').dataset.state,'error');
});

test('the embedded mailer module matches its PHP source',async()=>{
 const {readFile}=await import('node:fs/promises'),{senderPHP,senderPHPEnglish}=await import('../builder/form-mailer-source.mjs'),{translateMailer}=await import('../scripts/build-form-mailer.mjs');
 const source=(await readFile(new URL('../builder/form-mailer/senden.php',import.meta.url),'utf8')).replace(/\r\n/g,'\n');
 assert.equal(senderPHP,source,'npm run mailer:build ausführen');
 assert.equal(senderPHPEnglish,translateMailer(source,JSON.parse(await readFile(new URL('../builder/form-mailer/senden.en.json',import.meta.url),'utf8'))),'npm run mailer:build ausführen');
});

test('the English mailer keeps the PHP code and leaves no German text',async()=>{
 const {senderPHP,senderPHPEnglish}=await import('../builder/form-mailer-source.mjs'),{translateMailer}=await import('../scripts/build-form-mailer.mjs');
 // Without comments and string contents both variants must be the same PHP code.
 const code=php=>php.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|\s)\/\/[^\n]*/g,'$1').replace(/'(?:\\.|[^'\\])*'/g,"''");
 assert.equal(code(senderPHPEnglish),code(senderPHP),'only comments and strings change');
 assert.doesNotMatch(senderPHPEnglish,/[äöüÄÖÜß]|\b(Bitte|nicht|Nachricht|Datei)\b/);
 assert.match(senderPHPEnglish,/<html lang="en">/);
 assert.throws(()=>translateMailer("echo 'Hallo';",{replace:[["'Hallo'","'Don't'"]]}),/PHP/);
 assert.throws(()=>translateMailer("echo 'Hallo';",{replace:[["'Tschüss'","'Bye'"]]}),/0× statt 1×/);
});

test('form delivery files follow the website language',async()=>{
 const {formDeliveryFiles}=await import('../builder/form-delivery-export.mjs'),{senderPHP,senderPHPEnglish}=await import('../builder/form-mailer-source.mjs');
 const files=lang=>{const p=newProject('blank'),form=makeElement('form');form.title='';p.pages[0].sections[0].elements.push(form);Object.assign(p.settings,{lang,formRecipient:'post@example.org',formDeliveryMode:'php'});return formDeliveryFiles(p);};
 const german=files('de'),english=files('en'),french=files('fr');
 assert.equal(german['formular/senden.php'],senderPHP);
 assert.match(german['FORMULARVERSAND.txt'],/^Formularversand über deinen Webspace/);
 assert.match(german['formular/einstellungen.php'],/Von webdoodle erzeugt[\s\S]*'Neue Nachricht über die Website'[\s\S]*'Kontaktformular'/);
 for(const other of [english,french]){
  assert.equal(other['formular/senden.php'],senderPHPEnglish);
  assert.match(other['FORMULARVERSAND.txt'],/^Form delivery through your web space/);
  assert.doesNotMatch(other['FORMULARVERSAND.txt'],/[äöüß]/);
  assert.match(other['formular/einstellungen.php'],/Generated by webdoodle[\s\S]*'New message from the website'[\s\S]*'Contact form'/);
 }
 assert.deepEqual(Object.keys(english),Object.keys(german),'same file names, so the forms keep posting to formular/senden.php');
});
