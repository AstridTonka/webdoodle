import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM,VirtualConsole} from 'jsdom';
import {scopeCustomCSS,inlineStyleText,projectCustomCSS} from '../builder/custom-css.mjs';
import {newProject,makeElement,normalizeProject,makeHTML,websiteFiles} from '../builder/core.mjs';

test('custom CSS cannot create executable HTML on import, reload, preview or export',t=>{
 const attacks=[
  '& { --audit: "</sty/**/le><script>parent.__auditMarker=731</script><style>"; }',
  '& { --audit: "</StYlE ><img src=x onerror=\"parent.__auditMarker=731\"><style>"; }',
  '& { --audit: "</style\t><script>parent.__auditMarker=731</script><style>"; }',
  '& { --audit: "\\3c /style><script>parent.__auditMarker=731</script>"; }'
 ];
 for(const customCSS of attacks){
  const project=newProject('blank');project.pages[0].sections[0].elements=[makeElement('text',{customCSS})];
  for(const p of [project,normalizeProject(project),normalizeProject(JSON.parse(JSON.stringify(normalizeProject(project))))]){
   const html=makeHTML(p,p.pages[0],'',''),dom=new JSDOM(html,{runScripts:'dangerously',virtualConsole:new VirtualConsole()});t.after(()=>dom.window.close());
   assert.equal(dom.window.__auditMarker,undefined);assert.ok([...dom.window.document.querySelectorAll('script')].every(node=>!node.textContent.includes('__auditMarker')));assert.equal(dom.window.document.querySelectorAll('img[onerror]').length,0);assert.equal(dom.window.document.querySelectorAll('style').length,1);
   const exported=new JSDOM(websiteFiles(p,'','')['index.html'],{runScripts:'dangerously',virtualConsole:new VirtualConsole()});t.after(()=>exported.window.close());assert.equal(exported.window.__auditMarker,undefined);assert.ok([...exported.window.document.querySelectorAll('script')].every(node=>!node.textContent.includes('__auditMarker')));assert.equal(exported.window.document.querySelectorAll('img[onerror],style').length,0);
   // The first canvas render embeds styles; subsequent renders use textContent.
   const canvas=new JSDOM(`<style>${inlineStyleText(projectCustomCSS(p))}</style>`,{runScripts:'dangerously',virtualConsole:new VirtualConsole()});t.after(()=>canvas.window.close());canvas.window.document.querySelector('style').textContent=projectCustomCSS(p);assert.equal(canvas.window.__auditMarker,undefined);assert.equal(canvas.window.document.querySelectorAll('script,img').length,0);
  }
 }
});

test('HTML style serialization protects all stylesheet sources and preserves CSS strings',()=>{
 const project=newProject('blank'),css='.x{content:"</style><script>parent.__auditMarker=731</script><style>"}';
 const dom=new JSDOM(makeHTML(project,project.pages[0],css,''),{runScripts:'dangerously',virtualConsole:new VirtualConsole()});assert.equal(dom.window.__auditMarker,undefined);assert.ok([...dom.window.document.querySelectorAll('script')].every(node=>!node.textContent.includes('__auditMarker')));assert.equal(dom.window.document.querySelectorAll('style').length,1);dom.window.close();
 assert.equal(scopeCustomCSS('& { content: "/* literal */"; }','.target'),'.target{ content: "/* literal */"; }');
});

test('CSS normalization and selector validation prevent global definitions and scope escapes',()=>{
 for(const source of ['@im/**/port "https://evil.invalid/a.css";',String.raw`@\69mport "https://evil.invalid/a.css";`,':is(&, body){color:red}','& + body{color:red}','& ~ *{color:red}','&{color:red; body{display:none}}','&{color:red; @media(all){body{display:none}}}'])assert.throws(()=>scopeCustomCSS(source,'.target'),undefined,source);
 const scoped=scopeCustomCSS('&:is(:hover,:focus) { opacity:.7 } @media(max-width:600px){ & li {color:red} } body{color:blue}', '.target');assert.ok(scoped.includes('.target:is(:hover,:focus)'));assert.ok(scoped.includes('.target li'));assert.ok(scoped.includes('.target body'));
 const p=newProject('blank');p.pages[0].sections[0].elements=[makeElement('text',{customCSS:':is(&, body){display:none}'})];assert.equal(normalizeProject(p).pages[0].sections[0].elements[0].customCSS,'');
});

