import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {makeElement, makeSection, newProject, normalizeProject, renderPage, websiteFiles} from '../builder/core.mjs';
import {
  toggleDeviceVisibility,
  hiddenDevices,
  deviceVisibilityControls,
  deviceVisibilityCSS,
  deviceVisibilityEditorCSS
} from '../builder/device-visibility.mjs';
import {responsiveCSS} from '../builder/responsive.mjs';

function project() {
  const p = newProject(),
    text = makeElement('text', {name: 'Nur Desktop'}),
    image = makeElement('image', {name: 'Bild', row: 4}),
    hero = makeSection('Titel', {elements: [text]}),
    mobile = makeSection('Nur Handy', {elements: [image]});
  p.pages[0].sections = [hero, mobile];
  return {p, text, image, hero, mobile};
}

test('elements and sections can be hidden per device and shown again', () => {
  const {p, text, mobile} = project();
  toggleDeviceVisibility(text, 'mobile');
  toggleDeviceVisibility(text, 'tablet');
  assert.deepEqual(text.hideOn, ['tablet', 'mobile']);
  toggleDeviceVisibility(text, 'tablet');
  assert.deepEqual(text.hideOn, ['mobile']);
  toggleDeviceVisibility(text, 'mobile');
  assert.equal(Object.hasOwn(text, 'hideOn'), false, 'shown everywhere again leaves no trace');
  toggleDeviceVisibility(mobile, 'desktop');
  toggleDeviceVisibility(mobile, 'tablet');
  text.hideOn = ['mobile', 'quer', 'mobile'];
  const saved = normalizeProject(p).pages[0];
  assert.deepEqual(saved.sections[0].elements[0].hideOn, ['mobile'], 'only known devices, once each');
  assert.deepEqual(saved.sections[1].hideOn, ['desktop', 'tablet']);
  const older = {...makeElement('html-span'), hidden: true};
  assert.deepEqual(hiddenDevices(older), ['desktop', 'tablet', 'mobile'], 'the older "hidden" counts as hidden everywhere');
  toggleDeviceVisibility(older, 'mobile');
  assert.equal(older.hidden, false);assert.deepEqual(older.hideOn, ['desktop', 'tablet'], 'showing it on one device keeps the others hidden');
});

test('the website hides them per device with CSS, the editor keeps them selectable and names the device', () => {
  const {p, text, mobile} = project();
  text.hideOn = ['mobile'];
  mobile.hideOn = ['desktop', 'tablet'];
  const saved = normalizeProject(p),
    css = deviceVisibilityCSS(saved);
  assert.match(css, new RegExp(`@media \\(max-width:760px\\)\\{#website-root \\.raster-element-${text.id}\\{display:none!important\\}\\}`));
  assert.match(css, new RegExp(`@media \\(min-width:1025px\\)\\{#website-root \\.raster-section-${mobile.id}\\{display:none!important\\}\\}`));
  assert.match(css, new RegExp(`@media \\(min-width:761px\\) and \\(max-width:1024px\\)\\{#website-root \\.raster-section-${mobile.id}`));
  assert.ok(responsiveCSS(saved).includes(css), 'part of the responsive CSS of preview and export');
  const site = websiteFiles(saved, '', '');
  assert.match(site['css/site.css'] + site['index.html'], /max-width:\s*760px\)\s*\{[^}]*\{\s*display:\s*none\s*!important/, 'the export keeps the rule');
  const editor = new JSDOM(renderPage(saved, saved.pages[0], true, '', 'mobile')).window.document;
  assert.equal(editor.querySelector('#website-root').dataset.editorDevice, 'mobile');
  assert.equal(editor.querySelector(`[data-element="${text.id}"]`).dataset.hideOn, 'mobile', 'the element stays in the editor, marked');
  assert.equal(editor.querySelector(`[data-section="${mobile.id}"]`).dataset.hideOn, 'desktop tablet');
  assert.match(deviceVisibilityEditorCSS, /\[data-editor-device="mobile"\] :is\(\.editable-element,\.editable-section\)\[data-hide-on~="mobile"\]\{opacity:\.45/);
  assert.match(deviceVisibilityEditorCSS, /content:'Ausgeblendet auf dem Handy'/);
  const live = new JSDOM(renderPage(saved, saved.pages[0])).window.document;
  assert.equal(live.querySelector('[data-hide-on]'), null, 'no editor marks on the website');
});

test('the inspector offers "Sichtbar auf" for elements and sections', () => {
  const {text} = project();
  let doc = new JSDOM(deviceVisibilityControls(text)).window.document;
  assert.deepEqual([...doc.querySelectorAll('[data-action="device-visibility"]')].map(b => [b.textContent, b.getAttribute('aria-pressed')]), [['Desktop', 'true'], ['Tablet', 'true'], ['Mobil', 'true']]);
  assert.match(doc.body.textContent, /Auf allen Geräten sichtbar/);
  text.hideOn = ['tablet', 'mobile'];
  doc = new JSDOM(deviceVisibilityControls(text, 'section')).window.document;
  assert.equal(doc.querySelector('[data-visibility-device="mobile"]').getAttribute('aria-pressed'), 'false');
  assert.equal(doc.querySelector('[data-visibility-device="mobile"]').dataset.scope, 'section');
  assert.match(doc.body.textContent, /Nur auf dem Desktop sichtbar/);
});
