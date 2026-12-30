import {pageCopy} from './page-seo.mjs';
import {t} from './i18n.mjs';
import {distanceCSS, distanceNumber, isDistanceKey, copyDistanceUnits, addDistanceRules} from './distance-units.mjs';
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
const text = (value, max) => String(value ?? '').slice(0, max);
const number = (value, min, max, fallback) =>
  Number.isFinite(value) ? Math.round(Math.max(min, Math.min(max, value))) : fallback;
export const newsDefaults = {
  newsHeading: t('Aktuelles'),
  newsCategory: '',
  newsLimit: 6,
  newsLayout: 'cards',
  newsColumns: 3,
  newsGap: 24,
  newsImageHeight: 200,
  newsCardRadius: 12,
  newsCardPadding: 22,
  newsCardBackground: '',
  newsShowDate: true,
  newsShowCategory: true,
  newsShowImage: true,
  newsShowAll: true
};
export const newsStyleFields = {
  newsLayout: ['cards', 'list'],
  newsColumns: [1, 4],
  newsGap: [0, 80],
  newsImageHeight: [80, 500],
  newsCardRadius: [0, 80],
  newsCardPadding: [0, 80],
  newsCardBackground: 'color'
};
addDistanceRules(newsStyleFields);
export function normalizeNewsElement(input) {
  const out = {...newsDefaults};
  for (const key of ['newsHeading', 'newsCategory']) out[key] = text(input[key] ?? out[key], 160);
  out.newsLimit = number(input.newsLimit, 1, 100, 6);
  for (const key of ['newsShowDate', 'newsShowCategory', 'newsShowImage', 'newsShowAll'])
    if (typeof input[key] === 'boolean') out[key] = input[key];
  for (const [key, rule] of Object.entries(newsStyleFields))
    if (rule === 'color') {
      out[key] = /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(input[key] || '') ? input[key] : '';
    } else if (typeof rule[0] === 'number')
      out[key] = isDistanceKey(key)
        ? distanceNumber(input, key, ...rule, out[key])
        : number(input[key], ...rule, out[key]);
    else if (rule.includes(input[key])) out[key] = input[key];
  return copyDistanceUnits(out, input);
}
export const newsSlug = value =>
  String(value || '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z\d]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
export function normalizeNews(
  input,
  {
    sections = value => value,
    image = value => (/^data:image\/(?:png|jpeg|webp|avif|gif);base64,[a-z\d+/=]+$/i.test(value || '') ? value : '')
  } = {}
) {
  const usedIDs = new Set(),
    usedSlugs = new Set(),
    posts = [];
  for (const [index, raw] of (Array.isArray(input?.posts) ? input.posts : []).slice(0, 200).entries()) {
    if (!raw || typeof raw !== 'object') continue;
    let id = /^[\w-]{1,80}$/.test(raw.id || '') ? raw.id : `post-${index + 1}`;
    const idStem = id.slice(0, 72);
    let idCount = 2;
    while (usedIDs.has(id)) id = idStem + '-' + idCount++;
    usedIDs.add(id);
    const title = text(raw.title, 160).trim() || t('Neuer Beitrag');
    let slug = newsSlug(raw.slug) || newsSlug(title) || `beitrag-${index + 1}`;
    const slugStem = slug.slice(0, 56);
    let slugCount = 2;
    while (usedSlugs.has(slug)) slug = slugStem + '-' + slugCount++;
    usedSlugs.add(slug);
    const date =
      /^\d{4}-\d{2}-\d{2}$/.test(raw.date || '') &&
      Number.isFinite(Date.parse(raw.date)) &&
      new Date(raw.date).toISOString().slice(0, 10) === raw.date
        ? raw.date
        : '';
    posts.push({
      id,
      title,
      slug,
      date,
      category: text(raw.category, 80).trim(),
      author: text(raw.author, 100).trim(),
      excerpt: text(raw.excerpt, 1200).trim(),
      body: text(raw.body, 60000),
      image: image(raw.image || ''),
      imageAlt: text(raw.imageAlt, 500),
      status: raw.status === 'published' ? 'published' : 'draft',
      ...(/^[a-z]{2}$/.test(raw.lang || '') ? {lang: raw.lang} : {}),
      ...(Array.isArray(raw.sections) ? {sections: sections(raw.sections)} : {}),
      pinned: raw.pinned === true
    });
  }
  return {
    title: text(input?.title, 160).trim() || t('Aktuelles'),
    posts,
    ...(Array.isArray(input?.template?.sections) ? {template: {
      title: text(input.template.title, 160), sections: sections(input.template.sections)
    }} : {}),
    ...(input?.order === 'manual' ? {order: 'manual'} : {})
  };
}
// Websites in several languages: a post may belong to one of them (post.lang), otherwise to the main one.
// Pages in a language without any posts of its own keep showing the posts of the main language.
const short = lang => String(lang || 'de').toLowerCase().split('-')[0];
const rootOf = project => project._translationRoot || project;
const mainLang = project => short(rootOf(project).settings?.lang);
const postLang = (project, post) => post.lang || mainLang(project);
const pageLang = (project, page) => short(page.seo?.lang || rootOf(project).settings?.lang);
function feedLang(project, includeDrafts) {
  const lang = short(project.settings?.lang);
  return (project.news?.posts || []).some(post => (includeDrafts || post.status === 'published') && postLang(project, post) === lang)
    ? lang
    : mainLang(project);
}
export function newsPosts(project, {includeDrafts = false, category = '', lang = ''} = {}) {
  const posts = (project.news?.posts || []).filter(
    post =>
      (includeDrafts || post.status === 'published') &&
      (!category || post.category === category) &&
      (!lang || postLang(project, post) === lang)
  );
  return project.news?.order === 'manual'
    ? posts
    : posts.reverse().sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.date || '').localeCompare(a.date || ''));
}
// The file names must not depend on the page being rendered, so all languages are checked together.
export function newsBase(project, lang = '') {
  const root = rootOf(project),
    slugs = new Set(root.pages.map(page => page.slug)),
    posts = root.news?.posts || [],
    prefix = code => (code && code !== mainLang(root) ? code + '-' : '');
  let base = 'news',
    index = 1;
  while (
    ['', ...posts.map(post => post.lang)].some(code => slugs.has(prefix(code) + base)) ||
    posts.some(post => post.status === 'published' && slugs.has(`${prefix(post.lang)}${base}-${post.slug}`))
  )
    base = 'news-' + ++index;
  return prefix(lang) + base;
}
// A draft may clash with a manual page. Only its private preview needs a different address.
function postSlug(project, post) {
  project = rootOf(project);
  const base = newsBase(project, post.lang),
    slug = `${base}-${post.slug}`;
  if (post.status !== 'draft' || !project.pages.some(p => p.slug === slug)) return slug;
  const reserved = new Set([...project.pages.map(p => p.slug), ...project.news.posts.map(p => base + '-' + p.slug)]);
  let preview = 'draft-' + slug;
  while (reserved.has(preview)) preview = 'draft-' + preview;
  return preview;
}
export const newsPostURL = (project, post) => postSlug(project, post) + '.html';
export function newsPages(project, {includeDrafts = false} = {}) {
  const posts = newsPosts(project, {includeDrafts}),
    used = project.pages.some(page =>
      page.sections.some(section => section.elements.some(element => element.type === 'news'))
    );
  if (!posts.length && !used) return [];
  const base = newsBase(project),
    main = mainLang(project),
    seo = lang => (lang && lang !== main ? {seo: {lang}} : {});
  return [
    ...[main, ...new Set(posts.map(post => post.lang).filter(lang => lang && lang !== main))].map(lang => ({
      id: `generated-${newsBase(project, lang)}`,
      slug: newsBase(project, lang),
      name: newsTitle(project, lang),
      ...seo(lang),
      sections: [],
      newsPage: {kind: 'index', preview: includeDrafts}
    })),
    ...posts.map(post => ({
      id: `generated-${base}-${post.id}`,
      slug: postSlug(project, post),
      name: post.title,
      ...seo(post.lang),
      sections: post.sections || [],
      newsPage: {kind: 'post', postID: post.id, preview: includeDrafts}
    }))
  ];
}
// Fixed texts of post lists and post pages, in the language of the website.
const newsWords = {
  de: {
    locale: 'de-DE',
    draft: 'Entwurf',
    draftNote: 'Entwurf · nur in der Baukasten-Vorschau sichtbar',
    more: 'Weiterlesen',
    news: 'Neuigkeiten',
    empty: 'Hier gibt es bald Neuigkeiten.',
    all: 'Alle Neuigkeiten ansehen',
    missing: 'Beitrag nicht verfügbar',
    overview: 'Zurück zur Übersicht',
    back: 'Alle Neuigkeiten'
  },
  en: {
    locale: 'en-GB',
    draft: 'Draft',
    draftNote: 'Draft · only visible in the builder preview',
    more: 'Read more',
    news: 'News',
    empty: 'News coming soon.',
    all: 'See all news',
    missing: 'Post not available',
    overview: 'Back to overview',
    back: 'All news'
  }
};
const wordsOf = project => (/^de(?:-|$)/i.test(String(project?.settings?.lang || 'de')) ? newsWords.de : newsWords.en);
const firstFeed = pages =>
  pages.flatMap(page => page.sections.flatMap(section => section.elements)).find(element => element.type === 'news');
// The overview in another language takes its title from the translated post list on the website.
function newsTitle(project, lang = short(project.settings?.lang)) {
  if (lang === mainLang(project)) return project.news?.title || 'Aktuelles';
  const feed = firstFeed(rootOf(project).pages.filter(page => pageLang(project, page) === lang));
  return feed?.newsHeading || wordsOf({settings: {lang}}).news;
}
const dateLabel = (date, locale = 'de-DE') =>
  date
    ? new Intl.DateTimeFormat(locale, {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(
        new Date(date)
      )
    : '';
const paragraphs = body =>
  String(body || '')
    .trim()
    .split(/\r?\n\s*\r?\n/)
    .filter(Boolean)
    .map(part => `<p>${esc(part).replace(/\r?\n/g, '<br>')}</p>`)
    .join('');
// An editor page writes through to the post, including replacement of the sections array.
export function articlePage(project, id) {
  if (typeof id !== 'string' || !id.startsWith('post:')) return;
  const post = project.news?.posts.find(p => p.id === id.slice(5));
  if (!post?.sections) return;
  return {
    id, name: post.title, slug: postSlug(project, post),
    ...(post.lang ? {seo: {lang: post.lang}} : {}),
    newsPage: {kind: 'post', postID: post.id, preview: true},
    get sections() { return post.sections; },
    set sections(value) { post.sections = value; }
  };
}

export function newsStyle(element) {
  if (element.type !== 'news') return '';
  const n = normalizeNewsElement(element);
  return `--news-columns:${n.newsColumns};--news-compact-columns:${Math.min(2, n.newsColumns)};--news-gap:${distanceCSS(n, 'newsGap')};--news-image-height:${distanceCSS(n, 'newsImageHeight')};--news-radius:${distanceCSS(n, 'newsCardRadius')};--news-padding:${distanceCSS(n, 'newsCardPadding')};--news-card:${n.newsCardBackground || 'var(--surface)'};`;
}
function newsCards(project, posts, n) {
  const w = wordsOf(project);
  return `<div class="news-feed news-${n.newsLayout}">${posts.map(post => `<article class="news-card">${n.newsShowImage && post.image ? `<a href="${esc(newsPostURL(project, post))}" class="news-image"><img src="${esc(post.image)}" alt="${esc(post.imageAlt)}" loading="lazy"></a>` : ''}<div class="news-card-content"><div class="news-meta">${post.status === 'draft' ? `<span>${w.draft}</span>` : ''}${n.newsShowCategory && post.category ? `<span>${esc(post.category)}</span>` : ''}${n.newsShowDate && post.date ? `<time datetime="${esc(post.date)}">${esc(dateLabel(post.date, w.locale))}</time>` : ''}</div><h3><a href="${esc(newsPostURL(project, post))}">${esc(post.title)}</a></h3>${post.excerpt ? `<p>${esc(post.excerpt)}</p>` : ''}<a class="news-more" href="${esc(newsPostURL(project, post))}">${w.more}<span class="news-sr-only">: ${esc(post.title)}</span> →</a></div></article>`).join('')}</div>`;
}
export function renderNewsFeed(element, project, {editing = false, includeDrafts = false} = {}) {
  project = project || {pages: [], news: {posts: []}};
  const n = normalizeNewsElement(element),
    w = wordsOf(project),
    lang = feedLang(project, includeDrafts),
    posts = newsPosts(project, {includeDrafts, category: n.newsCategory, lang}).slice(0, n.newsLimit);
  return `<section class="news-block" aria-label="${esc(n.newsHeading || w.news)}">${n.newsHeading ? `<h2 class="news-heading">${esc(n.newsHeading)}</h2>` : ''}${posts.length ? newsCards(project, posts, n) : `<p class="news-empty">${editing ? t('Noch keine veröffentlichten Beiträge für diese Auswahl. Beiträge unter „Seiteneinstellungen → Beiträge“ anlegen.') : w.empty}</p>`}${n.newsShowAll && posts.length ? `<a class="news-all" href="${newsBase(project, lang)}.html">${w.all} →</a>` : ''}</section>`;
}
export function renderNewsPage(project, page, content = '', editing = false) {
  const w = wordsOf(project);
  const posts = newsPosts(project, {includeDrafts: page.newsPage.preview, lang: pageLang(project, page)}),
    base = newsBase(project, pageLang(project, page)),
    feed = firstFeed(project.pages) || firstFeed(rootOf(project).pages);
  if (page.newsPage.kind === 'index')
    return `<section class="news-index site-element ${feed ? `raster-element-${esc(feed.id)}` : ''}" style="${newsStyle({type: 'news', ...feed})}"><h1>${esc(newsTitle(project))}</h1>${posts.length ? newsCards(project, posts, normalizeNewsElement(feed || {})) : `<p>${w.empty}</p>`}</section>`;
  const post = posts.find(post => post.id === page.newsPage.postID);
  if (!post) return `<section class="news-index"><h1>${w.missing}</h1></section>`;
  if (post.sections) {
    if (editing) return content;
    const draft = post.status === 'draft' ? `<p class="news-draft-note">${w.draftNote}</p>` : '';
    return `${draft}${content}<div class="news-article site-element"><a href="${base}.html" class="news-back">← ${w.overview}</a></div>`;
  }
  return `<article class="news-article site-element"><a href="${base}.html" class="news-back">← ${w.back}</a>${post.status === 'draft' ? `<p class="news-draft-note">${w.draftNote}</p>` : ''}<div class="news-meta">${post.category ? `<span>${esc(post.category)}</span>` : ''}${post.date ? `<time datetime="${esc(post.date)}">${esc(dateLabel(post.date, w.locale))}</time>` : ''}${post.author ? `<span>${esc(post.author)}</span>` : ''}</div><h1>${esc(post.title)}</h1>${post.excerpt ? `<p class="news-intro">${esc(post.excerpt)}</p>` : ''}${post.image ? `<img class="news-cover" src="${esc(post.image)}" alt="${esc(post.imageAlt)}">` : ''}<div class="news-body">${paragraphs(post.body)}</div><a href="${base}.html" class="news-back">← ${w.overview}</a></article>`;
}
export function newsDescription(project, page) {
  if (!page.newsPage) return '';
  const post = project.news?.posts.find(post => post.id === page.newsPage.postID);
  return post ? (post.excerpt || (post.sections ? pageCopy(post) : post.body)).replace(/\s+/g, ' ').slice(0, 300) : '';
}
