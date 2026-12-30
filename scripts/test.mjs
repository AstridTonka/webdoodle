import {readdir,readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {availableParallelism,freemem} from 'node:os';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),files=(await readdir(new URL('../tests/',import.meta.url))).filter(file=>file.endsWith('.test.mjs'));
const resume=process.argv.find(arg=>arg.startsWith('--dom-from=')),first=resume?Number(resume.split('=')[1]):1;
if(!Number.isInteger(first)||first<1)throw Error('--dom-from benötigt eine positive Gruppennummer.');
function run(label,args){
 const started=Date.now();return new Promise(resolve=>{
  const child=spawn(process.execPath,['--test','--test-reporter=tap',...args],{cwd:root,windowsHide:true});let out='',err='';
  child.stdout.setEncoding('utf8').on('data',text=>out+=text);child.stderr.setEncoding('utf8').on('data',text=>err+=text);
  child.on('error',error=>{err+=error;resolve(false);});
  child.on('close',code=>{
   if(code!==0)process.stderr.write(`${label}: fehlgeschlagen\n${out}\n${err}`);
   else process.stdout.write(`${label}: ${out.match(/^# pass (\d+)$/m)?.[1]||'?'} Tests erfolgreich (${Math.round((Date.now()-started)/1000)} s).\n`);
   resolve(code===0);
  });
 });
}
const domFile='settings-dom.test.mjs',core=['Datenmodell, Export und Laufzeit',files.filter(file=>file!==domFile).map(file=>`tests/${file}`)];
// --quick skips the slow DOM groups (used by the pre-commit hook).
if(process.argv.includes('--quick'))process.exit(await run(...core)?0:1);
// Each app import owns a DOM and stylesheet cache. Isolate small groups so the full run stays bounded in memory.
const source=await readFile(new URL(`../tests/${domFile}`,import.meta.url),'utf8'),names=[...source.matchAll(/^test\('([^'\r\n]+)'/gm)].map(match=>match[1]),total=[...source.matchAll(/^test\(/gm)].length;
if(names.length!==total)throw Error('Ein DOM-Testname konnte nicht gelesen werden. Einfache Testnamen in einfachen Anführungszeichen verwenden.');
const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),size=3;
if(first>Math.ceil(names.length/size))throw Error('Die angegebene DOM-Gruppe existiert nicht.');
// The groups are independent processes: run a few side by side, limited by processor cores and free memory.
const groups=[];
for(let i=(first-1)*size;i<names.length;i+=size)groups.push([`Bedienung ${Math.floor(i/size)+1}/${Math.ceil(names.length/size)}`,[`--test-name-pattern=^(?:${names.slice(i,i+size).map(escape).join('|')})$`,`tests/${domFile}`]]);
const lanes=Math.max(1,Math.min(12,Math.floor(availableParallelism()*0.6),Math.floor(freemem()/1.5e9)));let failed=0;
// The simulated browser is slowest with flexible columns: start those groups first, so none is left over at the end.
const heavy=([,args])=>(args[0].match(/flex|column|wizard/g)||[]).length;groups.sort((a,b)=>heavy(b)-heavy(a));
if(!resume)groups.unshift(core);
await Promise.all(Array.from({length:lanes},async()=>{while(groups.length)if(!await run(...groups.shift()))failed++;}));
if(failed){process.stderr.write(`${failed} Gruppe(n) fehlgeschlagen.\n`);process.exit(1);}
