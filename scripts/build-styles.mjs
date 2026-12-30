import {compile} from 'sass';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const entry=fileURLToPath(new URL('../assets/scss/site.scss',import.meta.url));
const result=compile(entry,{style:'compressed',charset:false});
await writeFile(new URL('../builder/site.css',import.meta.url),`/* Generated from assets/scss/site.scss. Run npm run styles:build. */\n${result.css}\n`);
const editor=compile(fileURLToPath(new URL('../assets/scss/studio-theme.scss',import.meta.url)),{style:'compressed',charset:false});
await writeFile(new URL('../builder/editor-theme.css',import.meta.url),`/* Shared SASS button styles for the live editor example. */\n${editor.css}\n`);
const studio=compile(fileURLToPath(new URL('../assets/scss/studio.scss',import.meta.url)),{style:'compressed',charset:false});
await writeFile(new URL('../builder/studio.css',import.meta.url),`/* Generated from assets/scss/studio.scss. Run npm run styles:build. */
${studio.css}
`);
console.log(`Website-SASS kompiliert: ${Buffer.byteLength(result.css)} Bytes CSS.`);
