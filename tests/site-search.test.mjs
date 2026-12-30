import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {newProject, makeSection, makeElement, websiteFiles, makeHTML, normalizeProject} from '../builder/core.mjs';
import {searchIndex, searchLabels, siteSearchEnabled} from '../builder/site-search.mjs';
import {bindSiteSearch} from '../builder/site-search-runtime.mjs';

const project = () => {
  const p = newProject('blank');
  Object.assign(p.settings, {brand: 'Atelier', siteSearch: true, siteHeaderEnabled: true});
  p.pages[0].sections = [makeSection('Start', {elements: [makeElement('heading', {title: 'Willkommen'}), makeElement('text', {text: 'Wir gestalten Logos für Unternehmen in Köln.', row: 3})]})];
  p.pages.push(
    {id: 'team', name: 'Team', slug: 'team', sections: [makeSection('Team', {elements: [makeElement('text', {text: 'Unser Team berät persönlich.'})]})]},
    {id: 'danke', name: 'Danke', slug: 'danke', seo: {noIndex: true}, sections: [makeSection('Danke', {elements: [makeElement('text', {text: 'Danke für deine Nachricht.'})]})]},
    {id: 'en', name: 'Home', slug: 'en-index', seo: {lang: 'en'}, sections: [makeSection('Home', {elements: [makeElement('text', {text: 'We design logos.'})]})]}
  );
  return p;
};

test('search is off by default and needs the header', () => {
  const p = newProject();
  assert.equal(normalizeProject(p).settings.siteSearch, false);
  assert.equal(siteSearchEnabled(p), false);
  assert.ok(!/data-site-search/.test(websiteFiles(p, '', '')['index.html']));
  p.settings.siteSearch = true;
  assert.equal(siteSearchEnabled(p), true);
  p.settings.siteHeaderEnabled = false;
  assert.equal(siteSearchEnabled(p), false);
});

test('the index lists searchable pages with section anchors and leaves hidden pages out', () => {
  const entries = searchIndex(project());
  assert.deepEqual(entries.map(entry => entry.u), ['index.html', 'team.html', 'en-index.html']);
  const home = entries[0];
  assert.equal(home.l, 'de');
  assert.equal(home.s[0].h, 'Willkommen');
  assert.match(home.s[0].x, /^Wir gestalten Logos/, 'the heading does not repeat in the text');
  assert.ok(home.s[0].a);
  assert.equal(entries[2].l, 'en');
});

test('the export writes the index file, loads the search script and labels follow the website language', () => {
  const p = project(),
    files = websiteFiles(p, '', '');
  assert.match(files['js/search-index.js'], /^window\.webdoodleSearchIndex=\[/);
  assert.ok(!files['js/search-index.js'].includes('Danke für deine Nachricht'));
  assert.match(files['js/site.js'], /bindSiteSearch/);
  const home = new JSDOM(files['index.html']).window.document,
    english = new JSDOM(files['en-index.html']).window.document;
  assert.equal(home.querySelector('[data-site-search-open]').getAttribute('aria-label'), 'Website durchsuchen');
  assert.equal(home.querySelector('[data-site-search]').dataset.siteSearchIndex, 'js/search-index.js');
  assert.equal(english.querySelector('[data-site-search-open]').getAttribute('aria-label'), 'Search this website');
  assert.match(files['LIESMICH.txt'], /search-index\.js/);
  assert.equal(searchLabels('de-AT').open, 'Website durchsuchen');
  assert.equal(searchLabels('fr').open, 'Search this website');
});

test('a specific section beats a contents list and repeated mentions on another page', async t => {
  const p = project();
  const dom = new JSDOM(makeHTML(p,p.pages[0],'',''));
  t.after(() => dom.window.close());
  const {window} = dom, doc = window.document;
  window.webdoodleSearchIndex = [
    {u:'intro.html',l:'de',s:Array.from({length:6},()=>({x:'Vor dem Export'}))},
    {u:'guide.html',l:'de',s:[{a:'topics',x:'Logo Export PDF'},{a:'export',x:'Export der Website'}]}
  ];
  bindSiteSearch(doc);
  doc.querySelector('[data-site-search-open]').click();
  const input = doc.querySelector('[data-site-search-input]');
  input.value = 'Export';
  input.dispatchEvent(new window.Event('input'));
  await new Promise(resolve => setTimeout(resolve,150));
  assert.equal(doc.querySelector('.site-search-results a').getAttribute('href'),'guide.html#export');
});

test('visitors find words regardless of umlauts, see highlighted excerpts and jump to the section', async () => {
  const p = project(),
    html = makeHTML(p, p.pages[0], '', ''),
    dom = new JSDOM(html, {runScripts: 'outside-only'}),
    {window} = dom,
    doc = window.document;
  window.eval(html.match(/window\.webdoodleSearchIndex=[^\n]*\n/)[0]);
  bindSiteSearch(doc);
  doc.querySelector('[data-site-search-open]').click();
  const dialog = doc.querySelector('[data-site-search]'),
    input = doc.querySelector('[data-site-search-input]'),
    type = async value => {
      input.value = value;
      input.dispatchEvent(new window.Event('input'));
      await new Promise(resolve => setTimeout(resolve, 150));
    };
  assert.ok(dialog.open);
  assert.equal(doc.querySelector('[data-site-search-status]').textContent, 'Mindestens zwei Buchstaben eingeben.');
  await type('logos koln');
  const links = [...doc.querySelectorAll('.site-search-results a')];
  assert.equal(links.length, 1, 'only pages in the language of the current page');
  assert.match(links[0].getAttribute('href'), /^index\.html#/);
  assert.deepEqual([...links[0].querySelectorAll('mark')].map(mark => mark.textContent), ['Logos', 'Köln']);
  await type('beraet');
  assert.equal(doc.querySelector('.site-search-results a').getAttribute('href').split('#')[0], 'team.html', 'ae finds ä');
  await type('xyz');
  assert.equal(doc.querySelector('[data-site-search-status]').textContent, 'Keine Treffer für „xyz“.');
  await type('<img src=x onerror=alert(1)> logos');
  assert.equal(doc.querySelector('.site-search-results img'), null, 'queries are never inserted as HTML');
  doc.querySelector('[data-site-search-close]').click();
  assert.equal(dialog.open, false);
  window.close();
});
