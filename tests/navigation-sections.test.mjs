import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,makeSection,normalizeProject} from '../builder/core.mjs';
import {structureItems,placeStructureSource,removeStructureSource} from '../builder/structure-editor.mjs';
import {resolveNavItem} from '../builder/navigation.mjs';

test('sections can be put into a fixed menu, taken out and put back',()=>{
 const p=newProject('blank'),home=p.pages[0];home.sections=[makeSection('Start',{anchor:'start'}),makeSection('Angebot',{anchor:'angebot'})];
 const angebot=home.id+'|'+home.sections[1].id;assert.ok(structureItems(p).some(i=>i.type==='section'&&i.sectionId===home.sections[1].id),'automatic menu');
 removeStructureSource(p,'section',angebot);assert.equal(p.navigation.mode,'custom');assert.ok(!structureItems(p).some(i=>i.sectionId===home.sections[1].id));
 home.sections.push(makeSection('Neu',{anchor:'neu'}));assert.ok(!structureItems(p).some(i=>i.sectionId===home.sections[2].id),'a fixed list does not grow by itself');
 const neu=home.id+'|'+home.sections[2].id;assert.ok(placeStructureSource(p,'section',neu));assert.ok(placeStructureSource(p,'section',angebot));assert.equal(placeStructureSource(p,'section',neu),structureItems(p).find(i=>i.sectionId===home.sections[2].id).id,'no duplicate');
 assert.deepEqual(structureItems(p).filter(i=>i.type==='section').map(i=>resolveNavItem(p,home,i).href),['#angebot','#neu']);
 assert.equal(placeStructureSource(p,'section',home.id+'|weg'),'');const clean=normalizeProject(p);assert.deepEqual(normalizeProject(clean),clean);assert.equal(structureItems(clean).filter(i=>i.type==='section').length,2);
});
