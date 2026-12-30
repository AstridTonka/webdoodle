import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {searchNavigationIcons,normalizeNavigationIcon,renderNavigationIcon,navigationIconPicker,updateNavigationIconPicker} from '../builder/navigation-icons.mjs';
import {newProject,normalizeProject,websiteFiles,exportWebsiteFiles} from '../builder/core.mjs';
import {usedIconFonts} from '../builder/icons.mjs';
import {navigationPreviewDocument} from '../builder/navigation-design-ui.mjs';

test('menu icon search uses German aliases and the full local catalogs',()=>{
 assert.ok(searchNavigationIcons('Telefon').some(icon=>icon.value==='material:outlined:call'));
 assert.ok(searchNavigationIcons('HAKCHEN','awesome:solid').some(icon=>icon.value==='awesome:solid:check'));
 assert.ok(searchNavigationIcons('rocket launch','material:rounded').some(icon=>icon.value==='material:rounded:rocket_launch'));
 assert.ok(searchNavigationIcons('otter','awesome:solid').some(icon=>icon.value==='awesome:solid:otter'));
 assert.ok(searchNavigationIcons('instagram','awesome:brands').some(icon=>icon.value==='awesome:brands:instagram'));
 assert.equal(searchNavigationIcons('kein-symbol-xyz').length,0);
 const dom=new JSDOM(navigationIconPicker('home')),root=dom.window.document.querySelector('[data-nav-icon-picker]');
 updateNavigationIconPicker(root);assert.equal(root.querySelectorAll('.nav-icon-results button').length,12);
 root.querySelector('[data-nav-icon-search]').value='otter';root.querySelector('[data-nav-icon-set]').value='awesome:solid';updateNavigationIconPicker(root);
 assert.ok(root.querySelector('[data-nav-icon-choose="awesome:solid:otter"]'));assert.equal(root.querySelector('[data-nav-icon-more]').hidden,true);
 dom.window.close();
});

test('menu library icons normalize safely and preserve existing SVG icons',()=>{
 for(const icon of ['users','material:sharp:call','awesome:brands:instagram','awesome:regular:star'])assert.equal(normalizeNavigationIcon(icon),icon);
 for(const icon of ['material:fake:home','awesome:regular:otter','material:outlined:<script>','awesome:solid:otter:extra'])assert.equal(normalizeNavigationIcon(icon),'');
 assert.match(renderNavigationIcon('users'),/^<svg/);assert.match(renderNavigationIcon('material:outlined:call'),/wd-icon button-icon/);
 const p=newProject();p.navigation.mode='custom';p.navigation.items=[{id:'link',type:'page',pageId:p.pages[0].id,icon:'material:outlined:call'},{id:'button',type:'page',pageId:p.pages[0].id,icon:'awesome:solid:otter',appearance:'button'}];
 const normalized=normalizeProject(p);assert.deepEqual(normalizeProject(normalized),normalized);
 const files=websiteFiles(normalized,'',''),dom=new JSDOM(files['index.html']);assert.equal(dom.window.document.querySelectorAll('.nav-link>.wd-icon').length,2);dom.window.close();
 assert.deepEqual(usedIconFonts(normalized).map(font=>font.library+'-'+font.variant),['material-outlined','awesome-solid']);
 const preview=navigationPreviewDocument(normalized,normalized.pages[0],'desktop');assert.match(preview,/Webdoodle-material-outlined/);assert.match(preview,/Webdoodle-awesome-solid/);
});

test('menu icon fonts and licenses are included in the standalone export',async()=>{
 const p=newProject();p.navigation.mode='custom';p.navigation.items=[{id:'social',type:'page',pageId:p.pages[0].id,icon:'awesome:brands:instagram'}];
 const fetcher=async url=>{const bytes=await readFile(url);return {ok:true,text:async()=>bytes.toString('utf8'),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
 const files=await exportWebsiteFiles(normalizeProject(p),'','',{fetcher});
 assert.ok(files['assets/fonts/icons/awesome-brands.woff2'].length>1000);assert.ok(files['assets/fonts/icons/awesome-LICENSE.txt']);
 assert.match(files['css/site.css'],/\.\.\/assets\/fonts\/icons\/awesome-brands\.woff2/);
 assert.equal(files['assets/fonts/icons/material-outlined.ttf'],undefined);
});
