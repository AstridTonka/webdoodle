import {t} from './i18n.mjs';
import {newChromeLayout} from './site-chrome.mjs';
import {renderChromeFlag} from './chrome-flags.mjs';
import {pageMetadata, pageURL} from './page-seo.mjs';
import {pageFilename} from './page-address.mjs';
import {automaticNavigation} from './navigation.mjs';
import {newsPages} from './news.mjs';

export const translationLanguages = [
  ['en', 'English', 'gb'],
  ['de', 'Deutsch', 'de'],
  ['fr', 'Français', 'fr'],
  ['es', 'Español', 'es'],
  ['it', 'Italiano', 'it'],
  ['nl', 'Nederlands', 'nl'],
  ['pl', 'Polski', 'pl'],
  ['pt', 'Português', 'pt']
];
const copy = value => JSON.parse(JSON.stringify(value));
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
const globalKeys = [
  'title',
  'description',
  'keywords',
  'cookieNoticeTitle',
  'cookieNoticeText',
  'cookieNoticeAccept',
  'cookieNoticeReject',
  'formSubject'
];
const elementKeys = [
  'title',
  'text',
  'eyebrow',
  'label',
  'alt',
  'imageCaption',
  'placeholder',
  'options',
  'formNameLabel',
  'formEmailLabel',
  'formMessageLabel',
  'formConsentLabel',
  'formSubmitLabel',
  'formSuccessMessage',
  'embedTitle',
  'downloadLabel',
  'documentTitle',
  'quoteSource',
  'newsHeading',
  'modalLabel',
  'hoursTitle'
];
const langOf = (project, page) => page?.seo?.lang || project.settings.lang || 'de';
const validID = value =>
  typeof value === 'string' &&
  /^[\w-]{1,80}$/.test(value) &&
  !['__proto__', 'constructor', 'prototype'].includes(value);
const pathKey = path => JSON.stringify(path);
const valueAt = (object, path) => path.reduce((value, key) => value?.[key], object);
const setAt = (object, path, value) => {
  const parent = valueAt(object, path.slice(0, -1));
  if (parent) parent[path.at(-1)] = value;
};
function translationBase(project) {
  const settings = copy(project.settings),
    navigation = copy(project.navigation);
  if (navigation.mode !== 'custom') {
    navigation.mode = 'custom';
    navigation.items = automaticNavigation({...project, pages: project.pages.filter(page => !page.translationOf)});
  }
  if (!settings.footerBuilder && settings.siteFooterEnabled !== false)
    settings.footerBuilder = newChromeLayout('footer');
  return {settings, navigation, ...(project.menus?.length ? {menus: copy(project.menus)} : {})};
}
// Only explicitly selected text fields leave the editor. No images, credentials,
// scripts, URLs, form field names or layout/style values are sent to the API.
export function translationEntries(source, {globalsOnly = false} = {}) {
  const entries = [];
  const add = path => {
    const text = valueAt(source, path);
    if (typeof text === 'string' && text.trim()) entries.push({id: 't' + entries.length, path, text});
  };
  for (const key of globalKeys) add(['settings', key]);
  for (const kind of ['headerBuilder', 'footerBuilder'])
    for (const [ri, row] of (source.settings[kind]?.rows || []).entries())
      for (const [zone, blocks] of Object.entries(row.zones))
        for (const [bi, block] of blocks.entries()) {
          const path = ['settings', kind, 'rows', ri, 'zones', zone, bi];
          if (!['brand', 'html', 'languages'].includes(block.type)) add([...path, 'text']);
          if (block.type === 'social') for (const [i] of block.links.entries()) add([...path, 'links', i, 'text']);
        }
  for (const [i] of (source.navigation?.items || []).entries())
    for (const key of ['label', 'description']) add(['navigation', 'items', i, key]);
  add(['navigation', 'toggleLabel']);
  for (const [mi, menu] of (source.menus || []).entries())
    for (const [i] of (menu.items || []).entries())
      for (const key of ['label', 'description']) add(['menus', mi, 'items', i, key]);
  if (globalsOnly) return entries;
  for (const [pi, page] of source.pages.entries()) {
    const prefix = ['pages', pi];
    add([...prefix, 'name']);
    for (const key of ['title', 'description', 'summary', 'topics']) add([...prefix, 'seo', key]);
    for (const [si, section] of page.sections.entries()) {
      const path = [...prefix, 'sections', si];
      add([...path, 'name']);
      const byID = new Map(section.elements.map(element => [element.id, element]));
      const excluded = element => {
        const seen = new Set();
        while (element && !seen.has(element.id)) {
          if (element.translate === 'no') return true;
          seen.add(element.id);
          element = byID.get(element.parentId);
        }
        return false;
      };
      for (const [ei, element] of section.elements.entries()) {
        if (
          excluded(element) ||
          element.textMode === 'html' ||
          ['html-code', 'html-pre', 'html-script', 'html-style', 'embed'].includes(element.type)
        )
          continue;
        const ep = [...path, 'elements', ei];
        for (const key of elementKeys) {
          const runs = element.richText?.[key];
          if (Array.isArray(runs) && runs.length)
            for (const [ri] of runs.entries()) add([...ep, 'richText', key, ri, 'text']);
          else add([...ep, key]);
        }
        // Gallery and slider names are read out by screen readers; the names of their panels are visible as
        // accordion questions and tabs.
        if (['slider', 'content-slider'].includes(element.type)) add([...ep, 'name']);
        if (element.type === 'content-slider')
          for (const [i] of (element.containerCells || []).entries()) add([...ep, 'containerCells', i, 'name']);
        if (element.type === 'hours')
          for (const [i] of (element.hoursSpecial || []).entries()) add([...ep, 'hoursSpecial', i, 'label']);
        for (const [i] of (element.slideCaptions || []).entries())
          for (const key of ['title', 'text', 'alt']) add([...ep, 'slideCaptions', i, key]);
        for (const [i, field] of (element.formFields || []).entries()) {
          for (const key of ['label', 'placeholder']) add([...ep, 'formFields', i, key]);
          for (const [oi] of (field.options || []).entries()) add([...ep, 'formFields', i, 'options', oi]);
        }
      }
    }
  }
  return entries;
}
export function prepareProjectTranslation(project, lang) {
  if (!translationLanguages.some(([id]) => id === lang)) throw Error(t('Bitte eine unterstützte Zielsprache wählen.'));
  if (lang === (project.settings.lang || 'de').split('-')[0])
    throw Error(t('Bitte eine andere Sprache als die Projektsprache wählen.'));
  if (
    project.localizations?.some(item => item.lang === lang) &&
    project.pages.some(page => page.translationOf && langOf(project, page) === lang)
  )
    throw Error(t('Diese Sprachversion existiert bereits. Du kannst ihre Seiten direkt bearbeiten.'));
  const pages = project.pages.filter(page => !page.translationOf);
  if (project.pages.length + pages.length > 30)
    throw Error(t('Mit dieser Sprachkopie würden mehr als 30 Seiten entstehen. Bitte ein kleineres Projekt verwenden.'));
  const source = {...translationBase(project), pages: copy(pages)};
  for (const page of source.pages) {
    const m = pageMetadata(project.settings, page);
    page.seo = {...page.seo, title: m.title, description: m.description, lang, canonical: ''};
  }
  const entries = translationEntries(source);
  return {source, entries, lang, sourceLanguage: project.settings.lang || 'de'};
}
export function validateTranslationRows(rows, entries) {
  if (!Array.isArray(rows) || rows.length !== entries.length)
    throw Error(t('Die Übersetzung ist unvollständig. Bitte erneut versuchen.'));
  const values = new Map();
  for (const row of rows) {
    if (
      !row ||
      typeof row.id !== 'string' ||
      values.has(row.id) ||
      typeof row.text !== 'string' ||
      !row.text.trim() ||
      row.text.length > 24000
    )
      throw Error(t('Die Übersetzung enthält ungültige Texte.'));
    values.set(row.id, row.text);
  }
  if (entries.some(entry => !values.has(entry.id))) throw Error(t('Die Übersetzung enthält nicht alle Texte.'));
  for (const entry of entries) {
    if (entry.path?.includes('richText'))
      values.set(
        entry.id,
        (entry.text.match(/^\s*/)?.[0] || '') + values.get(entry.id).trim() + (entry.text.match(/\s*$/)?.[0] || '')
      );
    const placeholders = text => (text.match(/\{[a-z][\w-]*\}/gi) || []).sort().join('|');
    if (placeholders(entry.text) !== placeholders(values.get(entry.id)))
      throw Error(t('Die Übersetzung hat einen Textplatzhalter verändert. Bitte erneut versuchen.'));
  }
  return values;
}
function remapReferences(value, ids, slugs) {
  if (Array.isArray(value)) return value.map(item => remapReferences(item, ids, slugs));
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, remapReferences(item, ids, slugs)]));
  if (typeof value !== 'string') return value;
  if (Object.hasOwn(ids, value)) return ids[value];
  const match = value.match(/^(\.\/)?([a-z\d-]+)\.html([?#].*)?$/i);
  if (match && Object.hasOwn(slugs, match[2])) value = (match[1] || '') + slugs[match[2]] + '.html' + (match[3] || '');
  return value.replace(/#section-([\w-]+)$/, (all, id) => (ids[id] ? '#section-' + ids[id] : all));
}
export function buildProjectTranslation(
  project,
  prepared,
  rows,
  {position = 'header', uid = () => globalThis.crypto.randomUUID()} = {}
) {
  // Validate everything before touching the live project; failed/cancelled runs
  // never leave a partial language version behind.
  prepareProjectTranslation(project, prepared.lang);
  const values = validateTranslationRows(rows, prepared.entries),
    source = copy(prepared.source),
    ids = Object.create(null),
    slugs = Object.create(null);
  for (const entry of prepared.entries) setAt(source, entry.path, values.get(entry.id));
  for (const page of source.pages)
    for (const section of page.sections)
      for (const element of section.elements)
        for (const [key, runs] of Object.entries(element.richText || {}))
          if (Array.isArray(runs) && runs.length) element[key] = runs.map(run => run.text).join('');
  const occupied = [...project.pages];
  for (const page of source.pages) {
    for (const node of [page, ...page.sections.flatMap(section => [section, ...section.elements])])
      ids[node.id] = uid();
    const slug = pageFilename(prepared.lang + '-' + page.slug, occupied);
    slugs[page.slug] = slug;
    occupied.push({slug});
  }
  const texts = translationEntries(source, {globalsOnly: true}).map(entry => ({path: entry.path, text: entry.text}));
  const pages = source.pages.map(page => {
    const result = remapReferences(page, ids, slugs);
    result.slug = slugs[page.slug];
    result.translationOf = page.id;
    result.seo.lang = prepared.lang;
    return result;
  });
  const location = position === 'footer' ? 'footer' : 'header';
  return {
    pages,
    localizations: [
      ...(project.localizations || [])
        .filter(item => item.lang !== prepared.lang)
        .map(item => ({...item, position: location})),
      {lang: prepared.lang, position: location, texts, ids: {...ids}}
    ]
  };
}
export function normalizeLocalizations(input, project) {
  const allowed = new Set(
      translationEntries(translationBase(project), {globalsOnly: true}).map(entry => pathKey(entry.path))
    ),
    seen = new Set();
  return (Array.isArray(input) ? input : [])
    .slice(0, 7)
    .filter(item => {
      if (!item || !translationLanguages.some(([lang]) => lang === item.lang) || seen.has(item.lang)) return false;
      seen.add(item.lang);
      return true;
    })
    .map(item => ({
      lang: item.lang,
      position: item.position === 'footer' ? 'footer' : 'header',
      texts: (Array.isArray(item.texts) ? item.texts : [])
        .slice(0, 1000)
        .filter(
          entry =>
            entry && Array.isArray(entry.path) && allowed.has(pathKey(entry.path)) && typeof entry.text === 'string'
        )
        .map(entry => ({path: entry.path, text: entry.text.slice(0, 24000)})),
      ids: Object.fromEntries(
        Object.entries(item.ids && typeof item.ids === 'object' ? item.ids : {})
          .filter(([a, b]) => validID(a) && validID(b))
          .slice(0, 5000)
      )
    }));
}
export function localizedProject(project, page) {
  if (project._translationRoot) return project;
  if (!project.localizations?.length) return project;
  const lang = langOf(project, page),
    variant = project.localizations.find(item => item.lang === lang),
    base = variant ? translationBase(project) : {settings: {...project.settings}, navigation: copy(project.navigation)};
  // Menus point to pages by their ID: in a translation these are the translated pages.
  if (variant) {
    const allowed = new Set(translationEntries(base, {globalsOnly: true}).map(entry => pathKey(entry.path)));
    for (const entry of variant.texts) if (allowed.has(pathKey(entry.path))) setAt(base, entry.path, entry.text);
    base.settings.lang = lang;
    base.navigation = remapReferences(base.navigation, variant.ids, {});
    if (base.menus) base.menus = remapReferences(base.menus, variant.ids, {});
  }
  const pages = project.pages.filter(entry => langOf(project, entry) === lang);
  return {...project, ...base, pages, _translationRoot: project};
}
function counterparts(project, page) {
  project = project._translationRoot || project;
  // Posts are written per language: from a post, the other languages lead to their overview.
  if (page.newsPage) {
    const overviews = newsPages(project).filter(entry => entry.newsPage.kind === 'index');
    return overviews.length < 2 ? [] : overviews.map(entry => (langOf(project, entry) === langOf(project, page) ? page : entry));
  }
  const id = page.translationOf || page.id;
  return project.pages.filter(entry => entry.id === id || entry.translationOf === id);
}
export function renderLanguageSwitcher(project, page, position) {
  project = project._translationRoot || project;
  if (!project.localizations?.length || project.localizations[0].position !== position) return '';
  const pages = counterparts(project, page);
  if (pages.length < 2) return '';
  return `<nav class="site-language-switcher" aria-label="Languages / Sprachen" style="display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:12px;padding:10px 24px">${pages
    .map(entry => {
      const lang = langOf(project, entry),
        info = translationLanguages.find(([id]) => id === lang.split('-')[0]),
        label = info?.[1] || lang,
        flag = info ? renderChromeFlag(info[2]) : '';
      return `<a href="${esc(entry.slug)}.html" lang="${esc(lang)}" hreflang="${esc(lang)}" title="${esc(label)}" aria-label="${esc(label)}"${entry.id === page.id ? ' aria-current="page"' : ''} style="display:inline-flex;align-items:center;gap:5px;color:inherit;text-decoration:none">${flag}<span>${esc(lang.toUpperCase())}</span></a>`;
    })
    .join('')}</nav>`;
}
// Languages element of the header or footer: links to the same page in every language.
export function renderLanguageLinks(project, page, display = 'both') {
  project = project._translationRoot || project;
  return counterparts(project, page)
    .map(entry => {
      const lang = langOf(project, entry),
        info = translationLanguages.find(([id]) => id === lang.split('-')[0]),
        label = info?.[1] || lang,
        flag = info && display !== 'text' ? renderChromeFlag(info[2]) : '';
      return `<a class="chrome-language" href="${esc(entry.slug)}.html" lang="${esc(lang)}" hreflang="${esc(lang)}" title="${esc(label)}" aria-label="${esc(label)}"${entry.id === page.id ? ' aria-current="page"' : ''}>${flag}${display === 'icons' && flag ? '' : `<span>${esc(lang.split('-')[0].toUpperCase())}</span>`}</a>`;
    })
    .join('');
}
export function translationHead(project, page) {
  project = project._translationRoot || project;
  if (!project.localizations?.length || page.newsPage?.kind === 'post') return '';
  const pages = counterparts(project, page);
  if (pages.length < 2) return '';
  return pages
    .map(
      entry =>
        `<link rel="alternate" hreflang="${esc(langOf(project, entry))}" href="${esc(pageURL(project.settings, entry) || entry.slug + '.html')}">`
    )
    .join('');
}
export function translatePageLinks(html, project, page) {
  const root = project._translationRoot || project,
    variant = root.localizations?.find(item => item.lang === langOf(root, page));
  if (!variant) return html;
  const slugs = Object.fromEntries(
    root.pages
      .filter(entry => entry.translationOf && langOf(root, entry) === variant.lang)
      .map(entry => [root.pages.find(p => p.id === entry.translationOf)?.slug, entry.slug])
  );
  return html.replace(/\bhref="([^"]*)"/g, (all, href) => `href="${remapReferences(href, variant.ids, slugs)}"`);
}
