import {readdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
let count=0;
for(const directory of ['builder','scripts','tests'])for(const file of await readdir(new URL(`../${directory}/`,import.meta.url))){
 if(!file.endsWith('.mjs')&&!(directory==='builder'&&file==='runtime.js'))continue;
 const result=spawnSync(process.execPath,['--check',`${directory}/${file}`],{cwd:root,encoding:'utf8'});if(result.status!==0){process.stderr.write(result.stderr||String(result.error));process.exit(result.status||1);}count++;
}
process.stdout.write(`${count} JavaScript-Dateien: Syntax geprüft.\n`);
