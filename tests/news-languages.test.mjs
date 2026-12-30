import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject, normalizeProject, makeElement, makeSection, websiteFiles} from '../builder/core.mjs';
import {normalizeNews, newsPages, newsBase} from '../builder/news.mjs';
import {prepareProjectTranslation, buildProjectTranslation} from '../builder/project-translation.mjs';

const post = (id, extra = {}) => ({id, title: 'Beitrag ' + id, slug: id, date: '2026-10-23', category: '', author: '', excerpt: '', body: 'Inhalt ' + id, image: '', imageAlt: '', status: 'published', pinned: false, ...extra});
function bilingual(posts) {
  const p = newProject('blank');
  p.pages[0].sections = [makeSection('Neues', {elements: [makeElement('news', {newsHeading: 'Die Waldpost'})]})];
  // A page of its own called "news" moves the generated overview to news-2.
  p.pages.push({id: 'manual', name: 'News', slug: 'news', sections: []});
  p.news = normalizeNews({title: 'Alle Beiträge', posts});
  const project = normalizeProject(p),
    prepared = prepareProjectTranslation(project, 'en'),
    rows = prepared.entries.map(({id, text}) => ({id, text: text === 'Die Waldpost' ? 'The forest post' : text})),
    result = buildProjectTranslation(project, prepared, rows);
  return normalizeProject({...project, pages: [...project.pages, ...result.pages], localizations: result.localizations});
}

test('posts belong to one language, each with its own overview', () => {
  const project = bilingual([post('eule'), post('owl', {title: 'Owl news', lang: 'en'})]);
  assert.equal(project.news.posts[1].lang, 'en', 'the language survives saving');
  assert.equal(newsBase(project), 'news-2');
  assert.deepEqual(newsPages(project).map(page => [page.slug, page.name]), [
    ['news-2', 'Alle Beiträge'],
    ['en-news-2', 'The forest post'],
    ['en-news-2-owl', 'Owl news'],
    ['news-2-eule', 'Beitrag eule']
  ]);
  const files = websiteFiles(project, '', '');
  assert.match(files['index.html'], /Beitrag eule/);
  assert.doesNotMatch(files['index.html'], /Owl news/);
  assert.match(files['en-index.html'], /The forest post/);
  assert.match(files['en-index.html'], /href="en-news-2-owl\.html"/);
  assert.match(files['en-index.html'], /href="en-news-2\.html"/);
  assert.doesNotMatch(files['en-index.html'], /Beitrag eule/);
  assert.match(files['en-news-2-owl.html'], /<html lang="en"/);
  assert.match(files['en-news-2-owl.html'], /Back to overview/);
  assert.match(files['en-news-2.html'], /Owl news/);
  assert.doesNotMatch(files['en-news-2.html'], /Beitrag eule/);
  assert.match(files['news-2.html'], /hreflang="en"/, 'the overviews link to each other');
  assert.doesNotMatch(files['news-2-eule.html'], /rel="alternate"/, 'different posts are not translations of each other');
});

test('without translated posts the other languages keep showing the posts, with working links', () => {
  const files = websiteFiles(bilingual([post('eule')]), '', '');
  assert.match(files['en-index.html'], /href="news-2-eule\.html"/);
  assert.match(files['en-index.html'], /href="news-2\.html"/, 'the overview link points to an existing file');
  assert.ok(files['news-2.html'] && !files['en-news-2.html']);
});

test('one language: nothing changes', () => {
  const p = newProject('blank');
  p.news = normalizeNews({posts: [post('eule', {lang: 'x"><script>'})]});
  assert.ok(!('lang' in p.news.posts[0]), 'invalid languages are dropped');
  assert.deepEqual(newsPages(p).map(page => page.slug), ['news', 'news-eule']);
  assert.ok(newsPages(p).every(page => !page.seo));
});

test('accordion questions, tab names and additional menus are translated and lead to translated pages', () => {
  const p = newProject('blank');
  p.settings.siteHeaderEnabled = true;
  const accordion = makeElement('accordion');
  accordion.containerCells[0].name = 'Was kostet das?';
  p.pages[0].sections = [makeSection('Fragen', {elements: [accordion]})];
  p.pages.push({id: 'imprint', name: 'Impressum', slug: 'impressum', sections: [makeSection('Angaben')]});
  p.menus = [{id: 'menu-legal', name: 'Rechtliches', items: [{id: 'item-1', type: 'page', pageId: 'imprint', label: 'Anbieter'}]}];
  p.settings.footerBuilder = {rows: [{id: 'main', zones: {left: [{id: 'legal', type: 'extra-menu', menuId: 'menu-legal'}], center: [], right: []}}]};
  p.settings.siteFooterEnabled = true;
  const project = normalizeProject(p),
    prepared = prepareProjectTranslation(project, 'en'),
    english = {'Was kostet das?': 'What does it cost?', Anbieter: 'Provider', Impressum: 'Legal notice'},
    result = buildProjectTranslation(project, prepared, prepared.entries.map(({id, text}) => ({id, text: english[text] || text}))),
    files = websiteFiles(normalizeProject({...project, pages: [...project.pages, ...result.pages], localizations: result.localizations}), '', '');
  assert.match(files['en-index.html'], /What does it cost\?/);
  assert.doesNotMatch(files['en-index.html'], /Was kostet das/);
  assert.match(files['en-index.html'], /href="en-impressum\.html"[^>]*>(?:<span[^>]*>)?Provider/);
  assert.match(files['index.html'], /href="impressum\.html"[^>]*>(?:<span[^>]*>)?Anbieter/);
});
