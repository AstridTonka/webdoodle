import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {linkTargets, matchLinkTargets, bindLinkSuggestions} from '../builder/link-suggest.mjs';

const project = {
  pages: [
    {id: 'home', name: 'Startseite', slug: 'index', sections: [{id: 's1', name: 'Willkommen', anchor: 'willkommen'}, {id: 's2', name: 'Fragen & Antworten', anchor: 'faq'}]},
    {id: 'privacy', name: 'Datenschutz', slug: 'datenschutz', sections: [{id: 's3', name: 'Cookies', anchor: 'cookies'}]},
    {id: 'shop', name: 'Über uns', slug: 'ueber-uns', sections: []}
  ]
};

test('link targets list pages and sections relative to the edited page', () => {
  const targets = linkTargets(project, project.pages[0]);
  assert.deepEqual(
    targets.map(target => target.href),
    ['#', '#willkommen', '#faq', 'datenschutz.html', 'datenschutz.html#cookies', 'ueber-uns.html']
  );
});

test('typing filters by name or address, ignores case and accents, and ranks pages first', () => {
  const targets = linkTargets(project, project.pages[0]);
  assert.deepEqual(matchLinkTargets(targets, '').map(target => target.href), ['#', 'datenschutz.html', 'ueber-uns.html']);
  assert.deepEqual(matchLinkTargets(targets, 'DATEN').map(target => target.href), ['datenschutz.html', 'datenschutz.html#cookies']);
  assert.deepEqual(matchLinkTargets(targets, 'uber').map(target => target.href), ['ueber-uns.html']);
  assert.deepEqual(matchLinkTargets(targets, 'fragen').map(target => target.href), ['#faq']);
  assert.deepEqual(matchLinkTargets(targets, 'cookies').map(target => target.href), ['datenschutz.html#cookies']);
  assert.deepEqual(matchLinkTargets(targets, 'gibtsnicht'), []);
});

test('suggestions open on focus, filter while typing and fill the field on a tap', () => {
  const {window} = new JSDOM('<label><span>Link</span><input data-link-suggest></label>'),
    doc = window.document,
    input = doc.querySelector('input'),
    saved = [];
  input.addEventListener('change', () => saved.push(input.value));
  const suggestions = bindLinkSuggestions(doc, {getProject: () => project, getPage: () => project.pages[0]});
  input.focus();
  input.dispatchEvent(new window.FocusEvent('focusin', {bubbles: true}));
  assert.equal(doc.querySelectorAll('.link-suggestion').length, 3);
  input.value = 'cook';
  input.dispatchEvent(new window.Event('input', {bubbles: true}));
  const options = doc.querySelectorAll('.link-suggestion');
  assert.equal(options.length, 1);
  // Names are set as text, so project names cannot inject markup.
  assert.equal(options[0].querySelector('strong').textContent, '↳ Cookies');
  options[0].dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
  assert.equal(input.value, 'datenschutz.html#cookies');
  assert.deepEqual(saved, ['datenschutz.html#cookies']);
  assert.equal(doc.querySelector('.link-suggestions'), null);
  suggestions.destroy();
});
