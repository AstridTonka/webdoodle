import {build} from 'esbuild';
import {readFile,writeFile,mkdtemp,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {JSDOM} from 'jsdom';
import {gridEditorCSS} from '../builder/grid-area-editor.mjs';
import {dragFeedbackCSS} from '../builder/drag-feedback.mjs';
import {canvasLayoutCSS} from '../builder/canvas-layout-ui.mjs';
await mkdir('.tmp',{recursive:true});
const result=await build({entryPoints:['tests/fixtures/grid-browser.mjs'],logOverride:{'empty-import-meta':'silent'},bundle:true,write:false,format:'iife',platform:'browser'});
const css=await readFile('builder/site.css','utf8'),file=path.resolve('.tmp/grid-browser-fixture.html');
await writeFile(file,`<!doctype html><meta charset="utf-8"><style>${css}${gridEditorCSS}${canvasLayoutCSS}${dragFeedbackCSS}.site-root{width:1200px;max-width:none}.site-grid{max-width:none}.site-section{padding:0!important}.layout-container{width:1200px!important;flex:none!important}.site-element[data-element]{grid-column:1/-1!important}</style><body><script>${result.outputFiles[0].text.replaceAll('</script','<\\/script')}</script>`);
const profile=await mkdtemp(path.resolve('.tmp/grid-render-profile-'));
const chrome=spawn(process.env.WEBDOODLE_BROWSER||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--window-size=1600,1000',`--user-data-dir=${profile}`,'--dump-dom',pathToFileURL(file).href],{windowsHide:true,stdio:['ignore','pipe','pipe']});
let output='',errors='';chrome.stdout.on('data',chunk=>output+=chunk);chrome.stderr.on('data',chunk=>errors+=chunk);
const timer=setTimeout(()=>chrome.kill(),20000);
await new Promise((resolve,reject)=>{chrome.once('error',reject);chrome.once('exit',resolve);});clearTimeout(timer);
const dom=new JSDOM(output),text=dom.window.document.querySelector('#grid-result')?.textContent;dom.window.close();
if(!text){console.error(errors.slice(-1200));throw Error('No browser results');}
await writeFile('.tmp/grid-browser-result.json',text);const data=JSON.parse(text);let checked=0;
for(const action of data){
 if(action.error)throw Error(action.error);
 if(action.accessible===false)throw Error('Drag handle is covered: '+action.kind);
 for(const phase of ['before','preview','after']){
  if(action.kind==='recovery'&&phase==='before')continue;
  for(const [i,a]of action[phase].entries())for(const b of action[phase].slice(i+1)){
   if(a.left<b.right-.5&&b.left<a.right-.5&&a.top<b.bottom-.5&&b.top<a.bottom-.5)throw Error('Visible overlap during '+action.kind+' / '+phase+': '+a.slot+' and '+b.slot);
  }
  checked++;
 }
 if(action.kind==='move'){
  const before=action.before.find(cell=>cell.slot===action.slot),after=action.after.find(cell=>cell.slot===action.slot);
  if(Math.abs(before.width-after.width)>.1)throw Error('Moving changed the visible width');
  if(Math.abs(action.dy)>100&&Math.abs(before.top-after.top)<50)throw Error('Cell did not move into the free row');
 }
 if(action.kind==='e'){
  const before=action.before.find(cell=>cell.slot===action.slot),after=action.after.find(cell=>cell.slot===action.slot);
  if(Math.abs(after.width-before.width-action.dx)>.1)throw Error('Width handle did not follow the pointer');
 }
 if(action.kind==='recovery'&&action.repairs!==1)throw Error('Existing overlap was not repaired once');
}
console.log(data.length+' Chrome scenarios / '+checked+' rendered layout checks: passed, with no overlaps or covered drag handles.');
