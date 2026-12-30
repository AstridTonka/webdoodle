import {fileURLToPath} from 'node:url';
import {createBackupStore} from './backups.mjs';
import {normalizeProject} from '../builder/core.mjs';
import {readProjectImport} from '../builder/project-import.mjs';
import {projectAssetEntries,localAssetPattern} from '../builder/file-media.mjs';
const store=createBackupStore(fileURLToPath(new URL('../',import.meta.url))),entries=await store.list();let failures=0;
for(const entry of entries)try{const {bytes}=await store.load(entry.file),project=await readProjectImport({size:bytes.length,text:async()=>bytes.toString('utf8')},normalizeProject);if(projectAssetEntries(project).some(({owner,key})=>localAssetPattern.test(owner[key]||'')))throw Error('Lokale Browser-Medien fehlen in der Sicherung.');}catch(error){failures++;process.stderr.write(entry.file+': '+error.message+'\n');}
process.stdout.write(entries.length?`${entries.length-failures}/${entries.length} portable Sicherungen: Prüfsumme, Projektformat und eingebettete Dateien geprüft.\n`:'Noch keine Festplatten-Sicherungen. Ein Projekt im Studio über „Projekt speichern“ sichern.\n');if(failures)process.exitCode=1;
