import test from 'node:test';
import assert from 'node:assert/strict';
import {plainAddress} from '../builder/link-address.mjs';
import {safeUrl, newProject, makeElement, makeSection, projectWarningDetails, projectWarnings} from '../builder/core.mjs';
import {inlineLink} from '../builder/rich-text.mjs';
import {chromeLink} from '../builder/site-chrome.mjs';

test('Links auf Dateien und Unterordner bleiben erhalten, überall gleich', () => {
  for (const address of ['kontakt.html', 'kontakt.html#anfahrt', 'Downloads/preise.pdf', 'studio/index.html?lang=en', 'shop/', 'a/b/c.zip'])
    for (const check of [safeUrl, inlineLink, chromeLink]) assert.equal(check(address), address);
});
test('Domains ohne https:// werden ergänzt statt als Datei behandelt', () => {
  for (const check of [safeUrl, inlineLink, chromeLink]) {
    assert.equal(check('www.beispiel.de'), 'https://www.beispiel.de');
    assert.equal(check('beispiel.de/shop?x=1'), 'https://beispiel.de/shop?x=1');
  }
});
test('Gefährliche und unklare Adressen werden abgelehnt', () => {
  for (const address of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', '//evil.test', '../geheim.html', 'a/../../b.html', 'a/./b.html', 'file:///C:/x', 'a b.html', 'x"onclick=1.html', '\\\\server\\x', 'kontakt', ''])
    assert.equal(plainAddress(address), '', address);
});
test('Der Export meldet Links, die ins Leere führen, je Link einmal', () => {
  const project = newProject('leer');
  const page = project.pages[0];
  const section = makeSection('Links');
  section.anchor = 'links';
  page.sections = [section];
  const add = (href, label) => section.elements.push({...makeElement('button', {}), href, label, row: section.elements.length * 3 + 1});
  add('#links', 'Gut');
  add(page.slug + '.html#links', 'Auch gut');
  add('Downloads/x.pdf', 'Datei');
  assert.deepEqual(projectWarnings(project).filter(text => /ins Leere/.test(text)), []);
  add('#gibtsnicht', 'Kaputt');
  add('alt.html', 'Alte Seite');
  const found = projectWarningDetails(project).filter(item => /ins Leere/.test(item.message));
  assert.equal(found.length, 2, JSON.stringify(found));
  assert.match(found[0].message, /„Kaputt“.*#gibtsnicht/);
  assert.match(found[1].message, /„Alte Seite“.*alt\.html/);
  assert.ok(found.every(item => item.pageId === page.id));
});
