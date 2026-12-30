import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {curatedIconChoices} from '../builder/icon-selection.mjs';
import {materialIcons,awesomeIcons} from '../builder/icon-catalog.mjs';
import {iconPicker,updateIconPicker,normalizeIcon,renderIcon} from '../builder/icons.mjs';
import {newProject,makeElement,makeSection,normalizeProject,websiteFiles} from '../builder/core.mjs';
import {elementBoxStyle} from '../builder/element-style.mjs';
import {readFileSync as readSiteCSS} from 'node:fs';
// Real base styles: the export drops custom properties that no rule reads.
const siteCSS=readSiteCSS(new URL('../builder/site.css',import.meta.url),'utf8');

test('curated website icons are real font glyphs, bounded in number and omit technical variants',()=>{
 for(const library of ['material','awesome']){const choices=curatedIconChoices(library,'solid');assert.ok(choices.length>60&&choices.length<90);assert.equal(new Set(choices.map(c=>c.name)).size,choices.length);for(const {name}of choices)assert.ok(library==='material'?materialIcons.includes(name):awesomeIcons.some(icon=>icon[0]===name&&icon[3]==='solid'),name);assert.ok(!choices.some(c=>/11mp|battery|10k/.test(c.name)));const markers=curatedIconChoices(library,'solid',{forList:true});assert.equal(markers.length,19);assert.ok(markers.every(c=>choices.some(icon=>icon.name===c.name)));}
});
test('pickers search German names, filter topics and show only meaningful list markers',()=>{
 const dom=new JSDOM(iconPicker({iconLibrary:'material'})),root=dom.window.document.querySelector('[data-icon-picker]');updateIconPicker(root);assert.equal(root.querySelectorAll('[data-icon-choose]').length,48);root.querySelector('[data-icon-search]').value='häkchen';updateIconPicker(root);assert.ok(root.querySelector('[data-icon-choose="check"]'));assert.ok(!root.querySelector('[data-icon-choose="11mp"]'));root.querySelector('[data-icon-search]').value='';root.querySelector('[data-icon-category]').value='kontakt';updateIconPicker(root);assert.ok(root.querySelector('[data-icon-choose="mail"]'));assert.equal(root.querySelector('[data-icon-choose="check"]'),null);dom.window.close();
 const list=new JSDOM(iconPicker({listIconLibrary:'material',listIconName:'check'},{prefix:'listIcon'})),picker=list.window.document.querySelector('[data-icon-picker]');updateIconPicker(picker);assert.equal(picker.querySelectorAll('[data-icon-choose]').length,19);assert.equal(picker.querySelector('[data-icon-category]'),null);assert.equal(picker.querySelector('[data-icon-more]').hidden,true);assert.equal(picker.querySelector('[data-icon-choose="mail"]'),null);list.window.close();
});
test('existing technical icons still render when saved projects are reopened',()=>{const icon=normalizeIcon({iconName:'11mp'});assert.equal(icon.iconName,'11mp');assert.ok(renderIcon(icon).includes('11mp'));});

test('circle and pill icon styles persist with backgrounds, frames and independent responsive geometry',()=>{
 const icon=makeElement('icon',{iconShape:'circle',iconBadgeSize:96,iconSize:48,background:'#9359dc',frameEnabled:true,frameWidth:4,frameColor:'#dd64bc',responsive:{mobile:{iconShape:'pill',iconBadgeSize:70,iconBadgeHeight:110,align:'right'}}}),project=newProject();project.pages[0].sections=[makeSection('Icons',{elements:[icon]})];assert.deepEqual(normalizeProject(project),project);const style=elementBoxStyle(icon);assert.ok(style.includes('--icon-box-ratio:1;'));assert.ok(style.includes('--icon-box-radius:50%'));assert.ok(style.includes('background:#9359dc'));assert.ok(style.includes('4px solid #dd64bc'));const files=websiteFiles(project,siteCSS,''),css=files['css/site.css'];assert.ok(css.includes('70/110'));assert.ok(css.includes('--icon-box-position: end'));assert.ok(css.includes('--icon-box-radius: 999px'));assert.equal(normalizeProject({...project,pages:project.pages.map(page=>({...page,sections:page.sections.map(section=>({...section,elements:[{...icon,iconShape:'bad',iconBadgeSize:99999}]}))}))}).pages[0].sections[0].elements[0].iconShape,'plain');
});
