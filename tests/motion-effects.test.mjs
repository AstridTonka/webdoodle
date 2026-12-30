import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject, makeElement, makeSection, normalizeProject, websiteFiles} from '../builder/core.mjs';
import {bindMotionEffects, motionRuntime} from '../builder/motion-runtime.mjs';
import {motionSource} from '../builder/motion-source.mjs';
import {
  bounceForPeak,
  motionAttributes,
  motionControls,
  motionCurvePoints,
  newMotionValues,
  normalizeMotion,
  normalizeMotionSettings,
  syncMotionControls
} from '../builder/motion-effects.mjs';

const css = await readFile(new URL('../builder/site.css', import.meta.url), 'utf8');
const field = (label, key, value) =>
  `<label class="field"><span>${label}</span><input data-field="${key}" value="${value}"></label>`;
const select = (label, key, value, options) =>
  `<label class="field"><span>${label}</span><select data-field="${key}">${options.map(([v]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
const controls = e => new JSDOM(motionControls(e, {field, select})).window.document;
// A page with a recording Motion stand-in; returns the calls of animate().
function page(html, {reduced = false} = {}) {
  const dom = new JSDOM(`<body>${html}</body>`, {runScripts: 'outside-only'}),
    win = dom.window,
    calls = [];
  win.eval(motionSource);
  const spring = win.WebdoodleMotion.spring;
  win.WebdoodleMotion = {
    animate: (target, keys, options) => {
      calls.push({target, keys, options});
      return {stop() {}};
    },
    spring
  };
  win.matchMedia = () => ({matches: reduced});
  return {dom, win, doc: win.document, calls};
}

test('motion settings accept scroll, spring and splits only where they fit the element', () => {
  const heading = normalizeMotion({
    type: 'heading',
    motionTrigger: 'scroll',
    motionEase: 'spring',
    motionSplit: 'letters',
    motionStagger: '45'
  });
  assert.equal(heading.motionTrigger, 'scroll');
  assert.equal(heading.motionEase, 'spring');
  assert.equal(heading.motionSplit, 'letters');
  assert.equal(heading.motionStagger, 45);
  assert.equal(normalizeMotion({type: 'image', motionSplit: 'words'}).motionSplit, 'none');
  assert.equal(normalizeMotion({type: 'heading', motionSplit: 'children'}).motionSplit, 'none');
  assert.equal(normalizeMotion({type: 'grid-container', motionSplit: 'children'}).motionSplit, 'children');
  assert.equal(normalizeMotion({type: 'text', textMode: 'html', motionSplit: 'words'}).motionSplit, 'none');
  assert.equal(normalizeMotion({motionStagger: 99999, motionBounce: '90'}).motionStagger, 2000);
  assert.equal(normalizeMotion({motionBounce: '90'}).motionBounce, 80);
  assert.equal(normalizeMotion({motionTrigger: 'hover-ish', motionEase: 'wobbly'}).motionTrigger, 'view');
  const p = newProject();
  p.pages[0].sections = [
    makeSection('Inhalte', {elements: [makeElement('image', {animation: 'parallax', motionDistance: 80})]})
  ];
  assert.equal(normalizeProject(p).pages[0].sections[0].elements[0].animation, 'parallax');
  assert.match(
    motionAttributes({type: 'heading', animation: 'rise', motionSplit: 'words', motionStagger: 60}),
    /data-motion-split="words" data-motion-stagger="60"/
  );
});

test('the inspector shows only the motion fields that matter for the chosen animation', () => {
  assert.equal(controls({type: 'text', animation: 'none'}).querySelectorAll('[data-field]').length, 1);
  let doc = controls({type: 'heading', animation: 'rise', motionEase: 'spring'});
  assert.ok(doc.querySelector('[data-field="element.motionBounce"][type="range"]'));
  assert.ok(doc.querySelector('[data-motion-curve-editor] path'));
  assert.deepEqual(
    [...doc.querySelectorAll('[data-field="element.motionSplit"] option')].map(o => o.value),
    ['none', 'words', 'letters']
  );
  assert.equal(doc.querySelector('[data-field="element.motionStagger"]'), null);
  doc = controls({type: 'heading', animation: 'rise', motionEase: 'easeOut', motionSplit: 'words'});
  assert.equal(doc.querySelector('[data-field="element.motionBounce"]'), null);
  assert.ok(doc.querySelector('[data-field="element.motionStagger"]'));
  doc = controls({type: 'flex-container', animation: 'spring'});
  assert.equal(doc.querySelector('[data-field="element.motionEase"]'), null, 'the spring preset always springs');
  assert.ok(doc.querySelector('[data-field="element.motionBounce"]'));
  assert.ok(doc.querySelector('[data-field="element.motionSplit"] option[value="children"]'));
  doc = controls({type: 'image', animation: 'parallax'});
  assert.deepEqual(
    [...doc.querySelectorAll('[data-field]')].map(input => input.dataset.field),
    ['element.animation', 'element.motionDistance']
  );
  assert.equal(doc.querySelector('[data-field="element.motionSplit"]'), null);
  doc = controls({type: 'image', animation: 'rise', motionTrigger: 'scroll'});
  for (const key of ['motionDuration', 'motionDelay', 'motionRepeat', 'motionOnce'])
    assert.equal(doc.querySelector(`[data-field="element.${key}"]`), null, key);
  doc = controls({type: 'image', animation: 'pulse', motionTrigger: 'scroll'});
  assert.equal(doc.querySelector('[data-field="element.motionTrigger"] option[value="scroll"]'), null);
  assert.equal(doc.querySelector('[data-field="element.motionTrigger"]').value, 'view');
});

test('the curve shows how far a spring overshoots and follows the bounce while dragging', () => {
  const calm = motionCurvePoints({animation: 'rise', motionEase: 'spring', motionBounce: 0}),
    lively = motionCurvePoints({animation: 'rise', motionEase: 'spring', motionBounce: 60});
  assert.ok(Math.max(...calm) < 1.01);
  assert.ok(Math.max(...lively) > 1.2);
  assert.ok(Math.abs(lively.at(-1) - 1) < 0.02);
  assert.ok(Math.max(...motionCurvePoints({animation: 'rise', motionEase: 'backOut'})) > 1.05);
  assert.ok(Math.max(...motionCurvePoints({animation: 'rise', motionEase: 'easeOut'})) <= 1.0001);
  const doc = controls({type: 'text', animation: 'rise', motionEase: 'spring', motionBounce: 30});
  assert.match(doc.querySelector('figcaption').textContent, /schwingt \d+ % über das Ziel/);
  syncMotionControls(doc, {type: 'text', animation: 'rise', motionEase: 'spring', motionBounce: 0});
  assert.equal(doc.querySelector('[data-motion-bounce-value]').textContent, '0 %');
  assert.match(doc.querySelector('figcaption').textContent, /ohne Überschwingen/);
});

test('words and letters move one after another while the text and its markup stay intact', () => {
  const {doc, calls} = page(
    '<div data-motion="rise" data-motion-trigger="load" data-motion-split="words" data-motion-stagger="100" data-motion-delay="200"><h2>Hallo <b>schöne</b> Welt</h2></div><div id="b" data-motion="fade" data-motion-trigger="load" data-motion-split="letters" data-motion-stagger="20"><p>Hi du</p></div>'
  );
  bindMotionEffects(doc);
  const words = calls.filter(call => call.keys.transform);
  assert.deepEqual(
    words.map(call => call.target.textContent),
    ['Hallo', 'schöne', 'Welt']
  );
  assert.deepEqual(
    words.map(call => Math.round(call.options.delay * 1000)),
    [200, 300, 400]
  );
  assert.equal(doc.querySelector('h2').textContent, 'Hallo schöne Welt');
  assert.equal(doc.querySelector('h2 b [data-motion-part]').textContent, 'schöne');
  assert.equal(words[0].target.style.display, 'inline-block');
  const letters = calls.filter(call => !call.keys.transform);
  assert.deepEqual(
    letters.map(call => call.target.textContent),
    ['H', 'i', 'd', 'u']
  );
  const word = doc.querySelector('#b [data-motion-part]');
  assert.equal(word.firstChild.textContent, 'Hi', 'screen readers read the whole word');
  assert.equal(word.lastChild.getAttribute('aria-hidden'), 'true');
});

test('a container lets its own elements appear one after another', () => {
  const {doc, calls} = page(
    '<div class="site-element" data-motion="rise" data-motion-trigger="load" data-motion-split="children" data-motion-stagger="150"><div class="grid"><div class="site-element" id="a"><div class="site-element" id="inner"></div></div><div class="site-element" id="b"></div></div></div>'
  );
  bindMotionEffects(doc);
  assert.deepEqual(
    calls.map(call => call.target.id),
    ['a', 'b']
  );
  assert.deepEqual(
    calls.map(call => call.options.delay),
    [0, 0.15]
  );
});

test('spring easing works for every entrance and the bounce comes from the setting', () => {
  const {doc, win, calls} = page(
    '<div data-motion="rise" data-motion-trigger="load" data-motion-ease="spring" data-motion-bounce="45" data-motion-duration="900"></div><div data-motion="pulse" data-motion-trigger="load" data-motion-ease="spring"></div><div data-motion="rise" data-motion-trigger="load" data-motion-ease="backOut"></div>'
  );
  bindMotionEffects(doc);
  assert.equal(calls[0].options.type, win.WebdoodleMotion.spring);
  assert.equal(calls[0].options.bounce, 0.45);
  assert.equal(calls[0].options.duration, 0.9);
  assert.equal(calls[0].options.ease, undefined);
  assert.equal(calls[1].options.type, undefined, 'looping animations cannot spring');
  assert.equal(calls[1].options.ease, 'easeInOut');
  assert.equal(calls[2].options.ease, 'backOut');
});

test('entrances wait hidden in their start pose until they become visible', () => {
  const {doc, win, calls} = page('<div id="a" style="opacity:.5" data-motion="rise" data-motion-distance="40"></div>');
  let observed;
  win.IntersectionObserver = class {
    constructor(callback) {
      observed = callback;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  bindMotionEffects(doc);
  const node = doc.querySelector('#a');
  assert.equal(node.style.opacity, '0');
  assert.equal(node.style.transform, 'translateY(40px)');
  observed([{isIntersecting: true, target: node}]);
  assert.equal(calls.length, 1);
  assert.equal(node.style.opacity, '0.5', 'the element keeps its own inline style afterwards');
  assert.equal(node.style.transform, '');
});

test('scroll-linked animations follow the scroll position, parallax across the whole window', () => {
  const {doc, win} = page(
    '<div id="p" data-motion="parallax" data-motion-distance="60"></div><div id="r" data-motion="rise" data-motion-trigger="scroll" data-motion-ease="spring" data-motion-bounce="30"></div>'
  );
  const created = [];
  win.HTMLElement.prototype.animate = function (keys, options) {
    const animation = {
      target: this,
      keys,
      options,
      currentTime: 0,
      paused: false,
      pause() {
        this.paused = true;
      },
      cancel() {}
    };
    created.push(animation);
    return animation;
  };
  for (const id of ['p', 'r']) {
    Object.defineProperty(doc.getElementById(id), 'offsetTop', {value: 1200});
    Object.defineProperty(doc.getElementById(id), 'offsetHeight', {value: 400});
  }
  Object.defineProperty(win, 'innerHeight', {value: 1000});
  win.requestAnimationFrame = callback => (callback(), 0);
  const binding = bindMotionEffects(doc),
    [parallax, rise] = created;
  assert.deepEqual(parallax.keys.transform, ['translateY(60px)', 'translateY(-60px)']);
  assert.equal(parallax.options.easing, 'linear');
  assert.match(rise.options.easing, /^linear\(/, 'the spring becomes the easing curve');
  assert.ok(parallax.paused && rise.paused);
  assert.equal(parallax.currentTime, 0);
  Object.defineProperty(win, 'scrollY', {value: 800, configurable: true});
  win.dispatchEvent(new win.Event('scroll'));
  assert.equal(Math.round(parallax.currentTime), 429);
  assert.equal(rise.currentTime, 1000);
  Object.defineProperty(win, 'scrollY', {value: 300, configurable: true});
  binding.update();
  assert.equal(Math.round(rise.currentTime), 222, 'scrolling back rewinds');
  binding.destroy();
});

test('reduced motion keeps text whole and skips scroll effects', () => {
  const {doc, calls} = page(
    '<div data-motion="rise" data-motion-trigger="load" data-motion-split="words"><p>Ganz ruhig</p></div><div data-motion="parallax"></div>',
    {reduced: true}
  );
  bindMotionEffects(doc);
  assert.equal(calls.length, 0);
  assert.equal(doc.querySelector('[data-motion-part]'), null);
  assert.equal(doc.querySelector('[data-motion="parallax"]').style.transform, '');
});

test('the exported runtime runs on its own and splits the text there too', () => {
  const p = newProject();
  p.pages[0].sections = [
    makeSection('Inhalte', {
      elements: [
        makeElement('heading', {animation: 'rise', motionTrigger: 'load', motionSplit: 'words', motionEase: 'spring'})
      ]
    })
  ];
  const files = websiteFiles(p, css, '');
  assert.ok(files['js/site.js'].includes('WebdoodleMotion'));
  assert.match(files['index.html'], /data-motion-split="words"/);
  const dom = new JSDOM(files['index.html'], {runScripts: 'outside-only'});
  dom.window.matchMedia = () => ({matches: false});
  dom.window.HTMLElement.prototype.animate = () => ({finished: Promise.resolve(), cancel() {}, pause() {}, play() {}});
  dom.window.eval(motionRuntime());
  assert.ok(dom.window.document.querySelectorAll('[data-motion-part]').length > 0);
  dom.window.close();
});

test('project starting values for new animations are validated and keep the calm default', () => {
  assert.deepEqual(normalizeProject(newProject()).settings.motionDefaultEase, 'easeOut');
  assert.deepEqual(normalizeMotionSettings({motionDefaultEase: 'wobbly', motionDefaultBounce: 300, motionDefaultDuration: -5}), {
    motionDefaultEase: 'easeOut',
    motionDefaultBounce: 80,
    motionDefaultDuration: 0,
    motionDefaultCurve: [0.25, 0.1, 0.25, 1]
  });
  assert.deepEqual(newMotionValues({motionDefaultEase: 'spring', motionDefaultBounce: 55, motionDefaultDuration: 1100}), {
    motionEase: 'spring',
    motionBounce: 55,
    motionDuration: 1100,
    motionCurve: [0.25, 0.1, 0.25, 1]
  });
});

test('an own curve is kept within the box and drives the website animation', () => {
  assert.deepEqual(normalizeMotion({motionEase: 'custom', motionCurve: '0.2,1.8,1.4,-2'}).motionCurve, [0.2, 1.6, 1, -0.5]);
  assert.deepEqual(normalizeMotion({motionCurve: 'kaputt'}).motionCurve, [0.25, 0.1, 0.25, 1]);
  assert.match(motionAttributes({animation: 'rise', motionEase: 'custom', motionCurve: [0.1, 0.7, 0.2, 1]}), /data-motion-curve="0.1,0.7,0.2,1"/);
  const points = motionCurvePoints({animation: 'rise', motionEase: 'custom', motionCurve: [0.2, 1.4, 0.4, 1.2]});
  assert.ok(Math.max(...points) > 1.1);
  const custom = new JSDOM(motionControls({type: 'text', animation: 'rise', motionEase: 'custom', motionCurve: [0.1, 0.7, 0.2, 1]}, {field, select})).window.document;
  assert.equal(custom.querySelector('[data-motion-curve-editor]').dataset.curve, '0.1,0.7,0.2,1');
  assert.equal(custom.querySelectorAll('[data-curve-handle]').length, 2);
  assert.equal(custom.querySelector('[data-field="element.motionCurve"]').value, '0.1,0.7,0.2,1');
  const spring = new JSDOM(motionControls({type: 'text', animation: 'rise', motionEase: 'spring', motionBounce: 40}, {field, select})).window.document;
  assert.deepEqual([...spring.querySelectorAll('[data-curve-handle]')].map(handle => handle.dataset.curveHandle), ['peak']);
  assert.equal(bounceForPeak(1), 0);
  assert.equal(bounceForPeak(9), 80);
  const peak = Math.max(...motionCurvePoints({animation: 'rise', motionEase: 'spring', motionBounce: 50}));
  assert.equal(bounceForPeak(peak), 50);
  const {doc, calls} = page('<div data-motion="rise" data-motion-trigger="load" data-motion-ease="custom" data-motion-curve="0.1,0.7,0.2,1"></div>');
  bindMotionEffects(doc);
  assert.deepEqual(calls[0].options.ease, [0.1, 0.7, 0.2, 1]);
  const scroll = page('<div data-motion="rise" data-motion-trigger="scroll" data-motion-ease="custom" data-motion-curve="0.1,0.7,0.2,1"></div>');
  let easing;
  scroll.win.HTMLElement.prototype.animate = (keys, options) => ((easing = options.easing), {pause() {}, cancel() {}, currentTime: 0});
  bindMotionEffects(scroll.doc).destroy();
  assert.equal(easing, 'cubic-bezier(0.1,0.7,0.2,1)');
});
