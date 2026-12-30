// Optional integration check: real external API preview, then a local ZIP export.
import assert from 'node:assert/strict';
import {newProject,makeHTML,exportWebsiteFiles,zipFiles} from '../builder/core.mjs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {loadGoogleFont,fontAssets,googleFontCatalog} from '../builder/google-fonts.mjs';

const requests=[];
const fetcher=(url,options={})=>{
 requests.push(url);
 return fetch(url,{...options,headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'}});
};
const project=newProject();project.settings.font='google-inter';project.settings.headingFont='google-playfairdisplay';
const preview=makeHTML(project,project.pages[0],'','');
assert.ok(preview.includes('fonts.googleapis.com'));assert.equal(requests.length,0);assert.deepEqual(project.settings.googleFonts,[]);
const [css,runtime]=await Promise.all(['site.css','runtime.js'].map(file=>readFile(new URL('../builder/'+file,import.meta.url),'utf8')));
const files=await exportWebsiteFiles(project,css,runtime,{fetcher});
assert.equal(requests.filter(url=>url.includes('fonts.googleapis.com')).length,2);
assert.ok(files['assets/fonts/inter-OFL.txt']);assert.ok(files['assets/fonts/playfairdisplay-OFL.txt']);
assert.ok(!files['index.html'].includes('fonts.googleapis.com'));assert.ok(!files['styles.css'].includes('fonts.gstatic.com'));assert.deepEqual(project.settings.googleFonts,[]);
for(const [path,content]of Object.entries(files)){const target=new URL('../.tmp/export-check/'+path,import.meta.url);await mkdir(new URL('.',target),{recursive:true});await writeFile(target,content);}
await writeFile(new URL('../.tmp/export-check/website.zip',import.meta.url),new Uint8Array(await zipFiles(files).arrayBuffer()));
console.log('External preview, deferred font download and local export: OK');
console.log(JSON.stringify(Object.fromEntries(Object.entries(files).map(([path,content])=>[path,typeof content==='string'?Buffer.byteLength(content):content.byteLength]))));
const ids=process.argv.slice(2);
for(const id of ids.length?ids:['abeezee','buda','molle','aclonica','ubuntusans','edunswactcursive','notosansjp','playwritenzbasicguides']){
 const font=await loadGoogleFont(id,{fetcher});
 console.log(JSON.stringify({family:font.family,faces:font.faces.length,files:fontAssets(font).length,bytes:fontAssets(font).reduce((sum,file)=>sum+Math.floor(file.data.split(',')[1].length*.75),0),license:font.licenseFilename||'OFL.txt'}));
}
console.log(`Complete catalog: ${googleFontCatalog.length} families.`);
