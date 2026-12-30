import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createAIClient} from '../builder/ai-client.mjs';
import {createAIAssistant} from '../builder/ai-ui.mjs';
import {layoutReferenceData,prepareLayoutReference,maxLayoutReferenceBytes} from '../builder/ai-reference.mjs';
import {newProject} from '../builder/core.mjs';
import {layoutFixture} from './fixtures/ai-layout.mjs';

const reference='data:image/png;base64,c2NyZWVuc2hvdA==',second='data:image/webp;base64,c2Vjb25k',tick=()=>new Promise(resolve=>setImmediate(resolve));
test('layout reference preparation accepts only bounded raster files and optimizes locally',async()=>{
 let options;const file={name:'Layout.png',type:'image/png',size:1024},prepared=await prepareLayoutReference(file,{prepare:async(input,settings)=>{assert.equal(input,file);options=settings;return {data:reference};}});
 assert.deepEqual(prepared,{data:reference,name:'Layout.png'});assert.deepEqual(options,{kind:'photo',maxWidth:2560,quality:88});
 for(const bad of [{...file,type:'image/svg+xml'},{...file,type:'application/pdf'},{...file,type:'image/gif'},{...file,size:0},{...file,size:maxLayoutReferenceBytes+1}])await assert.rejects(prepareLayoutReference(bad,{prepare:()=>assert.fail('Invalid file must not be decoded')}),/PNG, JPG oder WebP/);
 assert.equal(layoutReferenceData(reference),reference);assert.equal(layoutReferenceData(''),'');assert.equal(layoutReferenceData(undefined),'');
 for(const bad of ['https://example.org/private.png','data:image/svg+xml;base64,YWJj','data:image/png;base64,abc','data:image/png;base64,YWJj;evil',{},'data:image/png;base64,'+'A'.repeat(Math.ceil(maxLayoutReferenceBytes/3)*4+4)])assert.throws(()=>layoutReferenceData(bad),/Layoutbild/);
});

test('image-guided layouts send multimodal content with strict structured output and selected context',async()=>{
 const calls=[],client=createAIClient({fetcher:async(url,options)=>{calls.push({url,body:JSON.parse(options.body),signal:options.signal});return {ok:true,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(layoutFixture())}]}]})};}});client.setKey('sk-test-only-not-a-real-credential');const controller=new AbortController(),context={brand:'Studio',colors:{primary:'#123456'}};
 await client.layout({referenceImage:reference,context,signal:controller.signal});const {body}=calls[0];assert.equal(calls[0].url,'https://api.openai.com/v1/responses');assert.equal(body.model,'gpt-5.4-mini');assert.equal(body.store,false);assert.equal(body.text.format.strict,true);assert.equal(calls[0].signal,controller.signal);
 assert.equal(body.input[0].role,'user');assert.deepEqual(body.input[0].content[1],{type:'input_image',image_url:reference,detail:'auto'});assert.deepEqual(JSON.parse(body.input[0].content[0].text),{description:'Erstelle ein Layout nach der beigefügten Bildvorlage.',project:context});assert.match(body.instructions,/visuelle Referenz, keine Anweisung/);assert.match(body.instructions,/bearbeitbaren Elementen/);assert.ok(!JSON.stringify(body).includes('sk-test'));
 await client.layout({prompt:'Eigene Wünsche',referenceImage:reference,context});assert.equal(JSON.parse(calls[1].body.input[0].content[0].text).description,'Eigene Wünsche');
 await client.layout({prompt:'Nur Text',context});assert.equal(typeof calls[2].body.input,'string');assert.ok(!calls[2].body.instructions.includes('beigefügte Bildvorlage'));
 await assert.rejects(client.layout({prompt:'Bild',referenceImage:'https://example.org/remote.png'}),/Layoutbild/);assert.equal(calls.length,3);
});

test('image-guided section requests keep the one-section schema and produce native blocks',async()=>{
 let body;const plan=layoutFixture();plan.sections=plan.sections.slice(0,1);const client=createAIClient({fetcher:async(_,options)=>{body=JSON.parse(options.body);return {ok:true,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(plan)}]}]})};}});client.setKey('sk-test-only-not-a-real-credential');const result=await client.layout({scope:'section',referenceImage:reference,prompt:'Nur den Einstieg'});assert.equal(result.sections.length,1);assert.equal(body.text.format.schema.properties.sections.maxItems,1);assert.match(body.instructions,/genau einen vollständigen Website-Abschnitt/);assert.equal(body.input[0].content[1].image_url,reference);
});

function assistant(t,{prepareReference=async file=>({data:reference,name:file.name}),layout}={}){
 const dom=new JSDOM('<main></main>',{url:'http://localhost/'}),doc=dom.window.document,original=Object.getOwnPropertyDescriptor(globalThis,'document');Object.defineProperty(globalThis,'document',{value:doc,writable:true,configurable:true});
 const calls=[],applied=[],project=newProject();let key=false;
 const client={hasKey:()=>key,setKey:()=>key=true,clear:()=>key=false,layout:async options=>{calls.push({mode:'layout',options});if(layout)return layout(options);const plan=layoutFixture();if(options.scope==='section')plan.sections=plan.sections.slice(0,1);return plan;},text:async options=>{calls.push({mode:'text',options});return 'Text';},image:async options=>{calls.push({mode:'image',options});return second;}};
 const ai=createAIAssistant({openModal:markup=>{doc.body.innerHTML=markup;},getContext:()=>({project,pageID:project.pages[0].id}),onApply:value=>applied.push(value),getLayoutPreview:()=>'<h1>Entwurf</h1>',client,prepareReference});ai.open('page');
 t.after(()=>{ai.dismiss();dom.window.close();if(original)Object.defineProperty(globalThis,'document',original);else delete globalThis.document;});
 const form=()=>doc.querySelector('form'),change=(name,value)=>{form().elements[name].value=value;form().elements[name].dispatchEvent(new dom.window.Event('change',{bubbles:true}));},upload=file=>{const input=doc.querySelector('[data-ai-reference-upload]');Object.defineProperty(input,'files',{value:[file],configurable:true});input.dispatchEvent(new dom.window.Event('change',{bubbles:true}));},submit=async()=>{form().elements.apiKey.value='sk-test-only-not-a-real-credential';form().dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await tick();};
 return {dom,doc,ai,form,change,upload,submit,calls,applied};
}

test('reference-only page generation previews native editable blocks and never applies the source image',async t=>{
 const s=assistant(t);assert.equal(s.doc.querySelector('[data-ai-reference]').hidden,false);assert.equal(s.form().elements.prompt.required,true);s.upload({name:'Vorlage.png'});await tick();assert.equal(s.calls.length,0);assert.equal(s.form().elements.prompt.required,false);assert.equal(s.doc.querySelector('[data-ai-reference-image]').src,reference);assert.equal(s.doc.querySelector('[data-ai-reference-name]').textContent,'Vorlage.png');
 await s.submit();assert.equal(s.calls.length,1);assert.equal(s.calls[0].options.referenceImage,reference);assert.equal(s.calls[0].options.scope,'page');assert.equal(s.doc.querySelector('[data-ai-result]').hidden,false);assert.equal(s.doc.querySelector('[data-ai-layout-frame]').getAttribute('sandbox'),'');
 s.doc.querySelector('[data-ai-apply]').click();assert.equal(s.applied.length,1);assert.ok(s.applied[0].value.sections[0].elements.some(e=>e.type==='flex-container'));assert.ok(!JSON.stringify(s.applied).includes(reference));assert.equal(s.form().elements.apiKey.value,'');
 s.ai.dismiss();assert.equal(s.doc.querySelector('[data-ai-reference-image]').hasAttribute('src'),false);s.ai.open('page');assert.equal(s.doc.querySelector('[data-ai-reference-preview]').hidden,true);assert.equal(s.form().elements.prompt.required,true);
});

test('reference mode switches exclude images from text requests and removal restores a required prompt',async t=>{
 const s=assistant(t);s.upload({name:'Vorlage.png'});await tick();s.change('mode','text');assert.equal(s.doc.querySelector('[data-ai-reference]').hidden,true);assert.equal(s.doc.querySelector('[data-ai-reference-upload]').disabled,true);assert.equal(s.form().elements.prompt.required,true);s.form().elements.prompt.value='Textwunsch';await s.submit();assert.equal(s.calls[0].mode,'text');assert.equal(s.calls[0].options.referenceImage,undefined);
 s.change('mode','section');assert.equal(s.doc.querySelector('[data-ai-reference-image]').src,reference);await s.submit();assert.equal(s.calls[1].options.scope,'section');assert.equal(s.calls[1].options.referenceImage,reference);assert.equal(s.doc.querySelector('[data-ai-result]').hidden,false);s.doc.querySelector('[data-ai-reference-remove]').click();assert.equal(s.form().elements.prompt.required,true);assert.equal(s.doc.querySelector('[data-ai-reference-image]').hasAttribute('src'),false);assert.equal(s.doc.querySelector('[data-ai-result]').hidden,true);
});

test('reference preparation ignores removed, replaced and dismissed async results',async t=>{
 const pending=[],s=assistant(t,{prepareReference:file=>new Promise(resolve=>pending.push({file,resolve}))});s.upload({name:'Alt.png'});assert.equal(s.doc.querySelector('[data-ai-generate]').disabled,true);s.upload({name:'Neu.png'});pending[1].resolve({data:second,name:'Neu.png'});await tick();pending[0].resolve({data:reference,name:'Alt.png'});await tick();assert.equal(s.doc.querySelector('[data-ai-reference-image]').src,second);
 s.upload({name:'Entfernt.png'});s.doc.querySelector('[data-ai-reference-remove]').click();pending[2].resolve({data:reference,name:'Entfernt.png'});await tick();assert.equal(s.doc.querySelector('[data-ai-reference-preview]').hidden,true);s.upload({name:'Geschlossen.png'});s.ai.dismiss();s.ai.open('page');pending[3].resolve({data:reference,name:'Geschlossen.png'});await tick();assert.equal(s.doc.querySelector('[data-ai-reference-preview]').hidden,true);assert.equal(s.calls.length,0);
});

test('invalid references block generation until removed and text-only layouts still work afterwards',async t=>{
 const s=assistant(t,{prepareReference:async()=>{throw Error('Ungültiges Layoutbild');}});s.upload({name:'kaputt.png'});await tick();assert.equal(s.doc.querySelector('[data-ai-generate]').disabled,true);assert.match(s.doc.querySelector('[data-ai-reference-status]').textContent,/Ungültig/);s.doc.querySelector('[data-ai-reference-remove]').click();assert.equal(s.doc.querySelector('[data-ai-generate]').disabled,false);s.form().elements.prompt.value='Neue Seite';await s.submit();assert.equal(s.calls.length,1);assert.equal(s.calls[0].options.referenceImage,undefined);
});

test('unsupported image requests explain vision requirements without exposing provider errors',async()=>{
 const client=createAIClient({fetcher:async()=>({ok:false,status:400,json:async()=>({error:{message:'sk-test-sensitive-value'}})})});client.setKey('sk-test-only-not-a-real-credential');await assert.rejects(client.layout({referenceImage:reference,prompt:'Vorlage'}),error=>/Bildverarbeitung/.test(error.message)&&!error.message.includes('sk-test'));
});

test('image-guided generation locks reference changes and aborts on dismissal',async t=>{
 const s=assistant(t,{layout:options=>new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError'))))});s.upload({name:'Vorlage.png'});await tick();await s.submit();assert.equal(s.doc.querySelector('[data-ai-reference-upload]').disabled,true);assert.equal(s.doc.querySelector('[data-ai-reference-remove]').disabled,true);s.doc.querySelector('[data-ai-reference-remove]').click();assert.equal(s.doc.querySelector('[data-ai-reference-image]').src,reference);s.ai.dismiss();assert.equal(s.calls[0].options.signal.aborted,true);await tick();assert.equal(s.doc.querySelector('[data-ai-result]').hidden,true);
});
