import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,normalizeProject,renderPage,makeHTML} from '../builder/core.mjs';
import {wizardMarkup,wizardStages} from '../builder/wizard.mjs';

test('short startup contains website identity, continue and skip actions and a name, logo and tab preview',()=>{
 const project=newProject('blank'),html=wizardMarkup({step:0,settings:project.settings,startup:true});
 assert.match(html,/Name deiner Website/);assert.match(html,/Logo · optional/);assert.match(html,/Browser-Symbol \(Favicon\) · optional/);
 assert.match(html,/>Weiter <span/);assert.match(html,/Später einrichten/);assert.doesNotMatch(html,/Dein Projekt wird lokal in diesem Browser gespeichert/);
 assert.doesNotMatch(html,/wizard-navigation|wizard-progress|Weiter geht’s|Dein Startpunkt|Einstellungen übernehmen|theme-preview-button|Nicht von der Stange/);
 assert.equal(wizardStages.some(stage=>stage.id==='finish'),false);
});

test('only explicitly unfinished new projects retain the short startup marker on round trips',()=>{
 const project=newProject('blank');assert.equal(normalizeProject(project).setupPending,undefined);
 assert.equal(normalizeProject({...project,setupPending:true}).setupPending,true);
 assert.equal(normalizeProject({...project,setupPending:'true'}).setupPending,undefined);
});

test('blank projects stay empty through normalization and export while older projects keep their header and footer',()=>{
 const blank=newProject('blank');
 assert.equal(blank.pages.length,1);
 assert.equal(blank.pages[0].sections.length,1);
 assert.equal(blank.pages[0].sections[0].elements.length,0);
 assert.deepEqual(normalizeProject(blank),blank);
 const html=makeHTML(blank,blank.pages[0],'','');
 assert.doesNotMatch(html,/class="site-header|class="site-footer|class="nav-toggle/);
 assert.doesNotMatch(renderPage(blank,blank.pages[0]),/Navigation gestalten|Mit guten Ideen beginnt alles/);
 const legacy=newProject();delete legacy.settings.siteHeaderEnabled;delete legacy.settings.siteFooterEnabled;
 const restored=normalizeProject(legacy);
 assert.equal(restored.settings.siteHeaderEnabled,true);assert.equal(restored.settings.siteFooterEnabled,true);
 assert.deepEqual(restored.pages,legacy.pages);
 assert.match(renderPage(restored,restored.pages[0]),/class="site-header/);
 assert.match(renderPage(restored,restored.pages[0]),/class="site-footer/);
});

test('cookie notices still render and gate external content when a blank project has no footer',()=>{
 const project=newProject('blank');project.settings.cookieNoticeEnabled=true;
 const html=renderPage(project,project.pages[0]);
 assert.match(html,/data-consent-wall/);
 assert.doesNotMatch(html,/class="site-footer/);
 assert.doesNotMatch(renderPage(project,project.pages[0],true),/data-consent-wall/);
});
