import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {makeElement, makeSection, newProject, normalizeProject, websiteFiles, makeHTML, projectWarningDetails, projectWarnings} from '../builder/core.mjs';
import {articlePage, newsPages, normalizeNews} from '../builder/news.mjs';
import {createPostLayout, copyPostLayout, updatePostFields} from '../builder/news-layout.mjs';
import {searchIndex} from '../builder/site-search.mjs';
import {projectAssetEntries} from '../builder/file-media.mjs';
import {assertProjectBudget, importLimits} from '../builder/project-import.mjs';
import {formAreaRuntime} from '../builder/form-area-runtime.mjs';

test('a colliding draft keeps published URLs stable and isolates its form runtime', () => {
  const project = fixture();
  project.pages.push({id: 'manual', slug: 'news-fox', name: 'Manual', sections: []});
  project.news.posts[1].sections[0].elements.push(makeElement('form'));
  const preview = articlePage(project, 'post:fox');
  assert.notEqual(preview.slug, 'news-fox');
  assert.equal(newsPages(project, {includeDrafts: true}).find(p => p.newsPage.postID === 'fox').slug, preview.slug);
  assert.ok(makeHTML(project, preview, '', '').includes(formAreaRuntime()));
  const exported = websiteFiles(project, '', '');
  assert.ok(exported['news-owl.html'] && exported['news-fox.html']);
  assert.ok(!exported[preview.slug + '.html']);
  assert.ok(!exported['js/site.js']?.includes(formAreaRuntime()));
});

test('empty download warning identifies the element until a URL has been set', () => {
  const project = fixture(), download = makeElement('download');
  project.pages[0].sections[0].elements.push(download);
  const missing = () => projectWarningDetails(project).find(w => w.elementId === download.id);
  assert.match(missing().message, /Download/);
  download.downloadSrc = 'https://example.org/download.zip';
  assert.equal(missing(), undefined);
});

const css = await readFile(new URL('../builder/site.css', import.meta.url), 'utf8');
function fixture() {
  const project = newProject();
  project.pages[0].sections = [makeSection('News', {elements: [makeElement('news')]})];
  project.news = normalizeNews({posts: [
    {id: 'owl', slug: 'owl', title: 'Waldpost', status: 'published', body: 'Hallo Wald!', date: '2026-10-12'},
    {id: 'fox', slug: 'fox', title: 'Entwurf', status: 'draft', body: 'PRIVATE-FUCHS'}
  ]});
  for (const post of project.news.posts) {
    post.sections = createPostLayout(post);
    post.body = '';
  }
  return project;
}

test('article sections round-trip with styling, search, preview and export, without draft or template data', () => {
  const p = fixture();
  const current = articlePage(p, 'post:owl');
  current.sections = [...current.sections, makeSection('Extra', {elements: [
    makeElement('heading', {headingLevel: 'h2', title: 'Eulenflug', color: '#1b234a'}),
    makeElement('button', {label: 'Zum Start', href: 'index.html'}),
    makeElement('image', {src: 'data:image/png;base64,YWJj', imageLightbox: true})
  ]})];
  p.news.template = {title: 'Vorlage', sections: [makeSection('Vorlage', {elements: [
    makeElement('text', {text: 'PRIVATE-VORLAGE'}),
    makeElement('image', {src: 'data:image/png;base64,dGVzdA=='})
  ]})]};
  const restored = normalizeProject(JSON.parse(JSON.stringify(p)));
  assert.equal(restored.pages.length, 1);
  assert.equal(restored.news.posts[0].sections.length, 2);
  assert.equal(restored.news.template.sections[0].elements[0].text, 'PRIVATE-VORLAGE');
  assert.match(JSON.stringify(searchIndex(restored)), /Eulenflug/);
  assert.doesNotMatch(JSON.stringify(searchIndex(restored)), /PRIVATE-/);
  const draft = newsPages(restored, {includeDrafts: true}).find(page => page.newsPage.postID === 'fox');
  assert.match(makeHTML(restored, draft, css, ''), /PRIVATE-FUCHS/);
  const files = websiteFiles(restored, css, '');
  const article = new JSDOM(files['news-owl.html']).window.document;
  assert.equal(article.querySelector('h1').textContent, 'Waldpost');
  assert.equal(article.querySelector('h2').textContent, 'Eulenflug');
  assert.match(article.body.textContent, /Hallo Wald!/);
  assert.match(article.body.textContent, /Zum Start/);
  assert.ok(article.querySelector('[data-image-lightbox-open]'));
  assert.ok(files['js/site.js']);
  assert.equal(Object.keys(files).filter(name => name.startsWith('assets/images/')).length, 1);
  assert.ok(!files['news-fox.html']);
  assert.doesNotMatch(Object.values(files).join(''), /PRIVATE-/);
  assert.match(files['css/site.css'], /1b234a/i);
});

test('snapshot copies independently remap nested elements, and a template starts with the new headline', () => {
  const p = fixture(), post = p.news.posts[0];
  const box = makeElement('flex-container');
  post.sections.push(makeSection('Spalten', {elements: [box, makeElement('text', {parentId: box.id, text: 'Original'})]}));
  const template = {title: post.title, sections: copyPostLayout(post.sections)};
  const next = {title: 'Neue Nachricht', sections: copyPostLayout(template.sections)};
  updatePostFields(template, next, true);
  assert.equal(next.sections[0].elements.find(e => e.newsRole === 'title').title, next.title);
  const [parent, child] = next.sections[1].elements;
  assert.notEqual(parent.id, box.id);
  assert.equal(child.parentId, parent.id);
  child.text = 'Neue Fassung';
  assert.equal(template.sections[1].elements[1].text, 'Original');
  assert.equal(post.sections[1].elements[1].text, 'Original');
});

test('article and template files and import limits include drafts, website assets do not', () => {
  const p = fixture();
  const draft = p.news.posts[1];
  draft.sections.push(makeSection('Film', {elements: [makeElement('html-video', {mediaSrc: 'data:video/webm;base64,YWJj'})]}));
  p.news.template = {title: 'Film', sections: copyPostLayout(draft.sections)};
  const videos = all => projectAssetEntries(p, all).filter(({owner, key}) => owner[key]?.startsWith('data:video/'));
  assert.equal(videos(true).length, 2);
  assert.equal(videos(false).length, 0);
  assert.throws(() => assertProjectBudget(p, {...importLimits, sections: 4}), /Abschnitte/);
  p.news.template.sections[0].elements.push(makeElement('button', {href: 'javascript:alert(1)'}));
  assert.doesNotMatch(normalizeProject(p).news.template.sections[0].elements.at(-1).href, /javascript/);
});

test('long article text survives conversion and project reload without splitting surrogate pairs', () => {
  const p = fixture(), post = p.news.posts[0];
  const body = 'a'.repeat(11999) + '🦉' + 'b'.repeat(47999);
  post.sections = createPostLayout({...post, body});
  const restored = normalizeProject(p).news.posts[0].sections[0].elements.filter(e => e.type === 'text' && !e.newsRole);
  assert.equal(restored.map(e => e.text).join(''), body);
  assert.ok(restored.every(e => e.text.length <= 12000 && e.text.isWellFormed()));
});

test('export warnings and the legal check include published post layouts but not drafts', () => {
  const p = fixture();
  for (const post of p.news.posts)
    post.sections[0].elements.push(makeElement('image', {src: 'data:image/png;base64,YQ==', alt: ''}));
  const targets = projectWarningDetails(p).filter(item => item.elementId);
  assert.equal(targets.length, 1);
  assert.equal(targets[0].pageId, 'post:owl');
  assert.match(targets[0].message, /Waldpost/);
  p.pages.push({...p.pages[0], id: 'privacy', slug: 'datenschutz', name: 'Datenschutz', sections: []});
  const consent = /Einwilligung im Kontaktformular/;
  assert.doesNotMatch(projectWarnings(p).join('\n'), consent);
  p.news.posts[0].sections[0].elements.push(makeElement('form'));
  assert.match(projectWarnings(p).join('\n'), consent);
});
