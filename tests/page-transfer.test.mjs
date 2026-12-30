import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject, makeSection, makeElement, normalizeProject, uid} from '../builder/core.mjs';
import {transferSection, transferElement} from '../builder/page-transfer.mjs';

const project = () => {
  const p = newProject('blank'),
    box = makeElement('flex-container', {row: 4, rows: 6}),
    child = makeElement('text', {text: 'Innen', parentId: box.id, slot: 0});
  p.pages[0].sections = [
    makeSection('Kontakt', {anchor: 'kontakt', anchorMode: 'manual', semanticTag: 'main', elements: [makeElement('heading', {title: 'Hallo', row: 1, rows: 2}), box, child]})
  ];
  p.pages.push({
    ...p.pages[0],
    id: uid(),
    name: 'Team',
    slug: 'team',
    sections: [makeSection('Kontakt', {anchor: 'kontakt', anchorMode: 'manual', semanticTag: 'main', elements: [makeElement('text', {text: 'Da', row: 1, rows: 3})]})]
  });
  return {p, box, child, home: p.pages[0], team: p.pages[1]};
};

test('a copied section gets new ids, a free anchor and no second main on the target page', () => {
  const {p, home, team} = project(),
    source = home.sections[0],
    copy = transferSection(p, {fromPageId: home.id, sectionId: source.id, toPageId: team.id});
  assert.equal(home.sections.length, 1);
  assert.equal(team.sections.at(-1), copy);
  assert.notEqual(copy.id, source.id);
  assert.equal(copy.anchor, 'kontakt-2');
  assert.equal(copy.semanticTag, 'section');
  const ids = new Set(source.elements.map(element => element.id));
  assert.ok(copy.elements.every(element => !ids.has(element.id)));
  const box = copy.elements.find(element => element.type === 'flex-container');
  assert.equal(copy.elements.find(element => element.type === 'text').parentId, box.id);
  assert.equal(transferSection(p, {fromPageId: home.id, sectionId: source.id, toPageId: home.id}), null);
  assert.ok(normalizeProject(p).pages[1].sections.length === 2);
});

test('a moved section leaves its page and menu entries follow it', () => {
  const {p, home, team} = project(),
    source = home.sections[0];
  p.navigation = {...(p.navigation || {}), mode: 'custom', items: [{id: 'nav-1', type: 'section', pageId: home.id, sectionId: source.id}]};
  p.menus = [{id: 'menu-1', name: 'Fuß', items: [{id: 'nav-2', type: 'section', pageId: home.id, sectionId: source.id}]}];
  const moved = transferSection(p, {fromPageId: home.id, sectionId: source.id, toPageId: team.id, move: true});
  assert.equal(moved, source);
  assert.equal(home.sections.length, 0);
  assert.equal(team.sections.at(-1).id, source.id);
  assert.equal(p.navigation.items[0].pageId, team.id);
  assert.equal(p.menus[0].items[0].pageId, team.id);
});

test('an element goes with its content to the end of a section on another page', () => {
  const {p, box, child, home, team} = project();
  const target = team.sections[0],
    copied = transferElement(p, {fromPageId: home.id, elementId: box.id, toPageId: team.id, toSectionId: target.id}, makeSection);
  assert.equal(copied.section, target);
  assert.notEqual(copied.element.id, box.id);
  assert.equal(copied.element.row, 4, 'placed below the existing text (rows 1–3)');
  assert.equal(target.elements.find(element => element.type === 'text' && element.parentId === copied.element.id)?.text, 'Innen');
  assert.equal(home.sections[0].elements.length, 3, 'copying keeps the original');

  const moved = transferElement(p, {fromPageId: home.id, elementId: box.id, toPageId: team.id, move: true, sectionName: 'Neu'}, makeSection);
  assert.equal(moved.element.id, box.id);
  assert.equal(moved.section.name, 'Neu');
  assert.equal(team.sections.at(-1), moved.section);
  assert.deepEqual(moved.section.elements.map(element => element.id), [box.id, child.id]);
  assert.equal(home.sections[0].elements.length, 1, 'moving takes the element and its content along');
});

test('a child element becomes a top-level element on the target page', () => {
  const {p, child, home, team} = project();
  const {element} = transferElement(p, {fromPageId: home.id, elementId: child.id, toPageId: team.id, toSectionId: team.sections[0].id, move: true}, makeSection);
  assert.equal(element.parentId, '');
  assert.equal(element.slot, 0);
  assert.ok(element.row >= 4);
  assert.ok(!home.sections[0].elements.some(item => item.id === child.id));
});
