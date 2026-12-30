import {pageCopy, pageMetadata} from './page-seo.mjs';
import {sectionAnchor} from './navigation.mjs';
import {newsPostURL, newsPosts} from './news.mjs';
// Optional website search (“Suche im Header”): a magnifier in the header opens a search window.
// Everything runs in the visitor's browser: the export writes a small index file, no service is involved.
// The texts follow the language of the website page (German or English), not the studio language.
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
export const searchIndexFile = 'js/search-index.js';
export const siteSearchEnabled = project =>
  project.settings?.siteSearch === true && project.settings?.siteHeaderEnabled !== false;

const labels = {
  de: {
    open: 'Website durchsuchen',
    title: 'Suche',
    placeholder: 'Suchbegriff eingeben …',
    close: 'Suche schließen',
    hint: 'Mindestens zwei Buchstaben eingeben.',
    empty: 'Keine Treffer für „{query}“.',
    one: '1 Treffer',
    many: '{count} Treffer',
    loading: 'Suche wird geladen …',
    failed: 'Die Suche konnte nicht geladen werden.'
  },
  en: {
    open: 'Search this website',
    title: 'Search',
    placeholder: 'Enter a search term …',
    close: 'Close search',
    hint: 'Type at least two letters.',
    empty: 'No results for “{query}”.',
    one: '1 result',
    many: '{count} results',
    loading: 'Loading search …',
    failed: 'The search could not be loaded.'
  }
};
export const searchLabels = lang => (/^de(?:-|$)/i.test(String(lang || 'de')) ? labels.de : labels.en);

const icon =
  '<svg class="site-search-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';

// The button sits in the header; the dialog follows it so both travel with the header markup.
export function renderSiteSearch(project, page, {editing = false} = {}) {
  if (!siteSearchEnabled(project)) return '';
  const lang = pageMetadata(project.settings, page).lang,
    l = searchLabels(lang);
  const messages = Object.entries({
    hint: l.hint,
    empty: l.empty,
    one: l.one,
    many: l.many,
    loading: l.loading,
    failed: l.failed
  })
    .map(([key, value]) => `data-text-${key}="${esc(value)}"`)
    .join(' ');
  return `<button type="button" class="site-search-toggle" data-site-search-open aria-haspopup="dialog" aria-label="${esc(l.open)}" title="${esc(l.open)}"${editing ? ' tabindex="-1"' : ''}>${icon}</button><dialog class="site-search" data-site-search data-site-search-index="${searchIndexFile}" data-site-search-lang="${esc(lang)}" ${messages} aria-label="${esc(l.title)}"><div class="site-search-box"><div class="site-search-head">${icon}<input type="search" data-site-search-input placeholder="${esc(l.placeholder)}" aria-label="${esc(l.title)}" autocomplete="off" spellcheck="false" enterkeyhint="search"><button type="button" class="site-search-close" data-site-search-close aria-label="${esc(l.close)}">×</button></div><p class="site-search-status" data-site-search-status role="status" aria-live="polite">${esc(l.hint)}</p><ol class="site-search-results" data-site-search-results></ol></div></dialog>`;
}

const clip = (value, max) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
const firstHeading = section =>
  (section.elements || []).find(e => !e.hidden && ['hero', 'heading'].includes(e.type) && e.title)?.title || '';

// One entry per page that search engines may list; pages hidden from search stay out of the website search too.
export function searchIndex(project, pages = project.pages) {
  const settings = project.settings || {},
    entries = [];
  for (const page of pages) {
    if (page.newsPage) continue;
    const m = pageMetadata(settings, page);
    if (m.noIndex) continue;
    const sections = (page.sections || [])
      .map(section => {
        const h = clip(firstHeading(section) || section.name, 160),
          copy = clip(pageCopy({sections: [section]}), 4000);
        // The heading is shown above the excerpt, so it does not repeat at the start of the text.
        return {a: sectionAnchor(page, section), h, x: h && copy.startsWith(h) ? copy.slice(h.length).trim() : copy};
      })
      .filter(section => section.x || section.h);
    entries.push({u: `${page.slug}.html`, l: m.lang, t: clip(m.title, 200), d: clip(m.description, 400), s: sections});
  }
  if (pages === project.pages) {
    for (const post of newsPosts(project))
      entries.push({
        u: newsPostURL(project, post),
        l: post.lang || (project._translationRoot || project).settings?.lang || 'de',
        t: clip(post.title, 200),
        d: clip(post.excerpt, 400),
        s: [{a: '', h: '', x: clip(post.sections ? pageCopy(post) : post.body, 8000)}]
      });
  }
  return entries;
}

// A script instead of JSON so the search also works when the website is opened from the disk.
export const searchIndexScript = project =>
  `window.webdoodleSearchIndex=${JSON.stringify(searchIndex(project)).replace(/</g, '\\u003c')};\n`;
