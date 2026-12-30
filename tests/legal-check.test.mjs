import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,normalizeProject,makeElement,projectWarnings,renderPage} from '../builder/core.mjs';
import {legalKind,legalPages,legalWarnings} from '../builder/legal-check.mjs';

const page=(project,name,slug,extra={})=>({...newProject('blank').pages[0],id:'page-'+slug,name,slug,...extra});
const legal=project=>legalWarnings(project,renderPage);
const withHeader=()=>{const p=newProject('blank');p.settings.siteHeaderEnabled=true;return p;};
function withPages(...pages){const p=withHeader();p.pages.push(...pages.map(([name,slug,extra])=>page(p,name,slug,extra)));return normalizeProject(p);}

test('legal pages are recognized by name or file name in several languages',()=>{
 assert.equal(legalKind({name:'Impressum',slug:'impressum'}),'imprint');
 assert.equal(legalKind({name:'Rechtliches',slug:'anbieterkennzeichnung'}),'imprint');
 assert.equal(legalKind({name:'Legal Notice',slug:'en-legal-notice'}),'imprint');
 assert.equal(legalKind({name:'Datenschutzerklärung',slug:'datenschutzerklaerung'}),'privacy');
 assert.equal(legalKind({name:'Privacy Policy',slug:'en-privacy'}),'privacy');
 assert.equal(legalKind({name:'Über uns',slug:'ueber-uns'}),'');
});

test('without header or footer nothing is reachable, even if legal pages exist',()=>{
 const p=newProject('blank');p.pages.push(page(p,'Impressum','impressum'),page(p,'Datenschutz','datenschutz'));
 const warnings=legal(normalizeProject(p));assert.equal(warnings.length,2);assert.match(warnings[0],/nicht von jeder Seite aus verlinkt/);
});

test('a project without imprint and privacy policy gets one clear warning for each',()=>{
 const warnings=legal(newProject('blank'));
 assert.equal(warnings.length,2);assert.match(warnings[0],/Keine Seite „Impressum“/);assert.match(warnings[1],/Keine Seite „Datenschutzerklärung“/);
 assert.ok(projectWarnings(newProject('blank')).some(w=>w.includes('Impressum')));
});

test('legal pages linked in the navigation satisfy the check on every page',()=>{
 const p=withPages(['Leistungen','leistungen'],['Impressum','impressum'],['Datenschutz','datenschutz']);
 assert.deepEqual(legalPages(p).imprint.map(item=>item.slug),['impressum']);
 assert.deepEqual(legal(p),[]);
});

test('pages without a link to an existing legal page are named',()=>{
 const p=withPages(['Leistungen','leistungen'],['Impressum','impressum'],['Datenschutz','datenschutz']);
 p.navigation.mode='custom';p.navigation.items=[{id:'n1',type:'page',pageId:p.pages[0].id,label:'Start',children:[]},{id:'n2',type:'page',pageId:'page-datenschutz',label:'Datenschutz',children:[]}];
 const warnings=legal(normalizeProject(p));
 assert.equal(warnings.length,1);assert.match(warnings[0],/Impressum ist nicht von jeder Seite aus verlinkt/);assert.match(warnings[0],/„Startseite“|„Leistungen“/);assert.doesNotMatch(warnings[0],/„Impressum“/);
});

test('an external legal text linked from every page counts as well',()=>{
 const p=withHeader();p.navigation.mode='custom';
 p.navigation.items=[{id:'x1',type:'external',href:'https://rechtstexte.example/impressum',label:'Impressum',children:[]},{id:'x2',type:'external',href:'https://rechtstexte.example/datenschutz',label:'Datenschutz',children:[]}];
 assert.deepEqual(legal(normalizeProject(p)),[]);
});

test('forms are reminded to link their consent checkbox to the privacy page',()=>{
 const p=withPages(['Impressum','impressum'],['Datenschutz','datenschutz']);p.pages[0].sections[0].elements.push(makeElement('form'));
 assert.match(legal(p).join(),/Einwilligung im Kontaktformular/);assert.match(legal(p).join(),/datenschutz\.html/);
 p.settings.formPrivacyURL='datenschutz.html';assert.deepEqual(legal(p),[]);
});
