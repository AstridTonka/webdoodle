import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {makeElement, makeSection, newProject, normalizeProject, renderPage, websiteFiles} from '../builder/core.mjs';
import {responsiveSection} from '../builder/responsive.mjs';

// Tiny distinct pictures (1×1 PNG, different bytes) for desktop, tablet and mobile.
const png = shade =>
  'data:image/png;base64,' +
  Buffer.from(
    `89504e470d0a1a0a0000000d4948445200000001000000010806000000${shade}0000000d49444154789c63f8cfc0f01f0005fe02fe a7356ab70000000049454e44ae426082`.replace(/\s/g, ''),
    'hex'
  ).toString('base64');
const desktop = png('1f15c489'),
  tablet = png('2f15c489'),
  mobile = png('3f15c489');

function project(responsive) {
  const p = newProject(),
    image = makeElement('image', {src: desktop, alt: 'Eule', responsive});
  p.pages[0].sections = [makeSection('Bild', {elements: [image]})];
  return {p: normalizeProject(p), id: image.id};
}

test('an image element can show its own picture on tablet and on mobile', () => {
  const {p, id} = project({mobile: {src: mobile}, tablet: {src: tablet}});
  const saved = p.pages[0].sections[0].elements[0];
  assert.equal(saved.responsive.mobile.src, mobile, 'the phone picture is kept when saving');
  assert.equal(saved.responsive.tablet.src, tablet);
  const view = device => responsiveSection(p.pages[0].sections[0], device).elements.find(e => e.id === id).src;
  assert.deepEqual([view('desktop'), view('tablet'), view('mobile')], [desktop, tablet, mobile], 'each device view in the editor shows its picture');
  const editor = new JSDOM(renderPage(p, p.pages[0], true, '', 'mobile')).window.document;
  assert.deepEqual([...editor.querySelectorAll(`[data-element="${id}"] img`)].map(img => img.getAttribute('src')), [mobile]);
  const site = new JSDOM(renderPage(p, p.pages[0])).window.document,
    pictures = [...site.querySelectorAll('.element-image img')].map(img => [img.dataset.deviceImage, img.getAttribute('src')]);
  assert.deepEqual(pictures, [['desktop', desktop], ['tablet', tablet], ['mobile', mobile]], 'the website has one picture per device');
});

test('a device without its own picture keeps showing the desktop picture', () => {
  const {p} = project({mobile: {src: mobile}});
  const site = new JSDOM(renderPage(p, p.pages[0])).window.document;
  assert.deepEqual([...site.querySelectorAll('.element-image img')].map(img => img.dataset.deviceImage), ['desktop tablet', 'mobile']);
  const plain = project({}).p,
    single = new JSDOM(renderPage(plain, plain.pages[0])).window.document.querySelectorAll('.element-image img');
  assert.equal(single.length, 1);assert.equal(single[0].hasAttribute('data-device-image'), false, 'nothing changes without own pictures');
  const other = newProject(),
    heading = makeElement('heading', {responsive: {mobile: {src: mobile}}});
  other.pages[0].sections = [makeSection('Text', {elements: [heading]})];
  assert.equal(normalizeProject(other).pages[0].sections[0].elements[0].responsive.mobile?.src, undefined, 'only image elements keep a device picture');
  const unsafe = project({mobile: {src: 'javascript:alert(1)'}}).p;
  assert.equal(unsafe.pages[0].sections[0].elements[0].responsive.mobile?.src || '', '', 'only real picture addresses');
});

test('the export writes every device picture as a file and hides the others per device with CSS', () => {
  const {p} = project({mobile: {src: mobile}, tablet: {src: tablet}});
  const files = websiteFiles(p, readFileSync(new URL('../builder/site.css', import.meta.url), 'utf8'), ''),
    html = files['index.html'],
    sources = [...html.matchAll(/<img[^>]*data-device-image="([^"]+)"[^>]*>/g)].map(match => [match[1], /src="([^"]+)"/.exec(match[0])[1]]);
  assert.equal(sources.length, 3);
  for (const [, src] of sources) {
    assert.doesNotMatch(src, /^data:/, 'pictures are files, not embedded data');
    assert.ok(files[src], `${src} is part of the export`);
  }
  assert.equal(new Set(sources.map(([, src]) => src)).size, 3, 'three different files');
  const css = files['css/site.css'];
  assert.match(css, /img\[data-device-image\]:not\(\[data-device-image~="?desktop"?\]\)\s*\{\s*display:\s*none/);
  // The showing rules repeat the attribute: they must outweigh the :not() rule, or own pictures never appear.
  assert.match(css, /max-width:\s*760px\)\s*\{[^@]*img\[data-device-image\]\[data-device-image~="?mobile"?\]\s*\{\s*display:\s*block/);
  assert.match(css, /max-width:\s*1024px\)\s*\{[^@]*img\[data-device-image\]\[data-device-image~="?tablet"?\]\s*\{\s*display:\s*block/);
});
