import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {makeElement, esc} from '../builder/core.mjs';
import {moveSlide, shuffleSlides, slideDropIndex, bindSlideDrag} from '../builder/slide-order.mjs';
import {galleryContentControls} from '../builder/gallery-content-ui.mjs';

const gallery = () =>
  makeElement('slider', {
    slides: ['a.webp', 'b.webp', 'c.webp', 'd.webp'].map(name => 'data:image/webp;base64,' + Buffer.from(name).toString('base64')),
    slideCaptions: ['A', 'B', 'C', 'D'].map(title => ({title}))
  });
const titles = e => e.slideCaptions.map(c => c.title).join('');

test('gallery pictures move with their captions to another place', () => {
  const e = gallery();
  assert.ok(moveSlide(e, 0, 2));
  assert.equal(titles(e), 'BCAD');
  assert.equal(e.slides[2], 'data:image/webp;base64,' + Buffer.from('a.webp').toString('base64'), 'picture and caption stay together');
  assert.equal(moveSlide(e, 1, 1), false);assert.equal(moveSlide(e, 0, 9), false);
  assert.deepEqual([slideDropIndex(0, 2, 0.2), slideDropIndex(0, 2, 0.8), slideDropIndex(3, 1, 0.2), slideDropIndex(3, 1, 0.8)], [1, 2, 1, 2], 'upper half before, lower half after');
});

test('"Mischen" puts all pictures into a new random order', () => {
  const e = gallery(),
    values = [0.1, 0.9, 0.4, 0.7, 0.2];
  let i = 0;
  assert.ok(shuffleSlides(e, () => values[i++ % values.length]));
  assert.notEqual(titles(e), 'ABCD');
  assert.deepEqual([...titles(e)].sort().join(''), 'ABCD', 'nothing gets lost');
  e.slideCaptions.forEach((caption, index) => assert.ok(e.slides[index].endsWith(Buffer.from(caption.title.toLowerCase() + '.webp').toString('base64'))));
  const stubborn = gallery();
  shuffleSlides(stubborn, () => 0.999999);
  assert.notEqual(titles(stubborn), 'ABCD', 'even a random source that keeps the order changes it');
  assert.equal(shuffleSlides(makeElement('slider', {slides: ['data:image/webp;base64,QQ=='], slideCaptions: [{}]})), false);
});

test('the picture list can be dragged and offers "Mischen"', () => {
  const markup = galleryContentControls(gallery(), {esc}),
    dom = new JSDOM(`<div>${markup}</div>`),
    doc = dom.window.document;
  assert.ok(doc.querySelector('[data-action="slider-shuffle"]'));
  const rows = [...doc.querySelectorAll('.slider-slide-list [data-slider-slide]')];
  assert.deepEqual(rows.map(row => row.querySelector('summary').getAttribute('draggable')), ['true', 'true', 'true', 'true']);
  const moves = [];
  bindSlideDrag(doc, {move: (from, to) => moves.push([from, to])});
  rows.forEach((row, index) => (row.querySelector('summary').getBoundingClientRect = () => ({top: index * 50, height: 50, left: 0, width: 200})));
  const fire = (type, node, clientY) => {
    const event = new dom.window.Event(type, {bubbles: true, cancelable: true});
    event.clientY = clientY;
    event.dataTransfer = {setData() {}, effectAllowed: ''};
    node.dispatchEvent(event);
    return event;
  };
  fire('dragstart', rows[0].querySelector('summary'), 10);
  assert.ok(fire('dragover', rows[2].querySelector('summary'), 140).defaultPrevented);
  assert.ok(rows[2].classList.contains('slide-drop-after'));
  fire('drop', rows[2].querySelector('summary'), 140);
  assert.deepEqual(moves, [[0, 2]]);
  assert.equal(doc.querySelectorAll('.slide-drop-after,.is-slide-dragging').length, 0);
  assert.equal(new JSDOM(galleryContentControls(makeElement('slider', {slides: ['data:image/webp;base64,QQ=='], slideCaptions: [{}]}), {esc})).window.document.querySelector('[data-action="slider-shuffle"]'), null, 'one picture needs no shuffling');
  dom.window.close();
});

test('a gallery can get a new random order on every page view, the editor keeps the saved order', async () => {
  const {newProject, makeSection, normalizeProject, renderPage} = await import('../builder/core.mjs'),
    {bindGalleries} = await import('../builder/gallery-runtime.mjs'),
    {bindSliders} = await import('../builder/slider-runtime.mjs');
  const build = extra => {
    const p = newProject(),
      e = {...gallery(), ...extra};
    p.pages[0].sections = [makeSection('Galerie', {elements: [e]})];
    return normalizeProject(p);
  };
  const mosaic = build({galleryEnabled: true, galleryLayout: 'mosaic', galleryRandom: true, galleryColumns: 3});
  assert.equal(mosaic.pages[0].sections[0].elements[0].galleryRandom, true, 'the option is saved');
  assert.equal(new JSDOM(renderPage(mosaic, mosaic.pages[0], true)).window.document.querySelector('[data-gallery-random]'), null, 'not in the editor');
  const dom = new JSDOM(renderPage(mosaic, mosaic.pages[0]), {pretendToBeVisual: true}),
    doc = dom.window.document;
  assert.ok(doc.querySelector('[data-gallery-random]'));
  const before = [...doc.querySelectorAll('[data-gallery-item]')].map(item => [item.querySelector('figcaption')?.textContent || item.querySelector('img').getAttribute('src'), Array.from({length: item.style.length}, (_, i) => item.style.item(i)).filter(n => n.startsWith('--gallery-desktop-')).map(n => item.style.getPropertyValue(n)).join(',')]);
  const random = Math.random;
  Math.random = () => 0; // always pick the first: a reliable new order
  try {
    bindGalleries(doc, {editing: false});
  } finally {
    Math.random = random;
  }
  const after = [...doc.querySelectorAll('[data-gallery-item]')];
  assert.notDeepEqual(after.map(item => item.querySelector('figcaption')?.textContent || item.querySelector('img').getAttribute('src')), before.map(entry => entry[0]), 'the pictures change places');
  assert.deepEqual(after.map(item => Array.from({length: item.style.length}, (_, i) => item.style.item(i)).filter(n => n.startsWith('--gallery-desktop-')).map(n => item.style.getPropertyValue(n)).join(',')), before.map(entry => entry[1]), 'the mosaic places stay where they are');
  assert.deepEqual(after.map(item => item.dataset.galleryItem), ['0', '1', '2', '3'], 'numbers follow the new order');
  dom.window.close();
  const classic = build({galleryRandom: true}),
    sdom = new JSDOM(renderPage(classic, classic.pages[0]), {pretendToBeVisual: true}),
    sdoc = sdom.window.document;
  Math.random = () => 0;
  try {
    bindSliders(sdoc, {editing: false});
  } finally {
    Math.random = random;
  }
  const slides = [...sdoc.querySelectorAll('.slider-viewport > .slide')];
  if (slides.length > 1) {
    assert.deepEqual(slides.map(s => s.hidden), [false, true, true, true], 'the first picture of the new order is shown');
    assert.match(slides[0].id, /-0$/);
  }
  sdom.window.close();
});
