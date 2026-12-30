const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
const text = (value, max) =>
  String(value ?? '')
    .trim()
    .slice(0, max);
export const pageSchemaTypes = [
  ['WebPage', 'Allgemeine Seite'],
  ['AboutPage', 'Über uns / Über mich'],
  ['ContactPage', 'Kontaktseite'],
  ['CollectionPage', 'Übersicht / Sammlung'],
  ['ItemPage', 'Detailseite']
];
export function seoURL(value) {
  const raw = text(value, 2000);
  if (!raw || /[\s<>"'\\\x00-\x1f]/.test(raw)) return '';
  try {
    const url = new URL(raw);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}
export function normalizePageSEO(input) {
  const value = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const canonical = seoURL(value.canonical);
  return {
    title: text(value.title, 200),
    description: text(value.description, 500),
    canonical: canonical ? canonical.split('#')[0] : '',
    image: seoURL(value.image),
    lang:
      typeof value.lang === 'string' && value.lang.length <= 35 && /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(value.lang)
        ? value.lang
        : '',
    noIndex: value.noIndex === true,
    noFollow: value.noFollow === true,
    structuredData: value.structuredData !== false,
    type: pageSchemaTypes.some(([id]) => id === value.type) ? value.type : 'WebPage',
    summary: text(value.summary, 1500),
    topics: text(value.topics, 500)
  };
}
export function pageURL(settings, page) {
  const base = seoURL(settings.siteUrl);
  return base
    ? new URL(page.slug === 'index' ? './' : `${page.slug}.html`, base.endsWith('/') ? base : base + '/').href
    : '';
}
export function pageMetadata(settings, page, {description = ''} = {}) {
  const seo = normalizePageSEO(page.seo),
    url = pageURL(settings, page);
  return {
    ...seo,
    title:
      seo.title ||
      (page.slug === 'index'
        ? settings.title || settings.brand || page.name
        : settings.brand
          ? `${page.name} · ${settings.brand}`
          : page.name) ||
      '',
    description: seo.description || description || settings.description || '',
    lang: seo.lang || settings.lang || 'de',
    topics: seo.topics || settings.keywords || '',
    canonical: seo.canonical || url,
    url,
    noIndex: seo.noIndex || page.newsPage?.preview === true
  };
}
const jsonScript = value =>
  `<script type="application/ld+json">${JSON.stringify(value).replace(/</g, '\\u003c')}</script>`;
export function pageSEOHead(settings, page, options = {}) {
  const m = pageMetadata(settings, page, options),
    meta = (name, value, property = false) =>
      value ? `<meta ${property ? 'property' : 'name'}="${name}" content="${esc(value)}">` : '';
  let head =
    (m.canonical ? `<link rel="canonical" href="${esc(m.canonical)}">` : '') +
    meta('robots', `${m.noIndex ? 'noindex' : 'index'}, ${m.noFollow ? 'nofollow' : 'follow'}`);
  head +=
    meta('og:type', 'website', true) +
    meta('og:title', m.title, true) +
    meta('og:description', m.description, true) +
    (settings.brand ? meta('og:site_name', settings.brand, true) : '') +
    (m.canonical ? meta('og:url', m.canonical, true) : '') +
    (m.image ? meta('og:image', m.image, true) : '');
  head +=
    meta('twitter:card', m.image ? 'summary_large_image' : 'summary') +
    meta('twitter:title', m.title) +
    meta('twitter:description', m.description) +
    (m.image ? meta('twitter:image', m.image) : '');
  if (m.structuredData && (settings.siteUrl || page.seo)) {
    const logo =
      settings.logoUrl ||
      (options.assets && settings.logo && options.logoFilename && settings.siteUrl
        ? new URL(options.logoFilename, settings.siteUrl).href
        : '');
    if (page.slug === 'index' && settings.siteUrl)
      head += jsonScript({
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: settings.brand,
        url: settings.siteUrl,
        ...(logo ? {logo} : {})
      });
    head += jsonScript({
      '@context': 'https://schema.org',
      '@type': m.type,
      name: m.title,
      description: m.description,
      inLanguage: m.lang,
      ...(m.canonical ? {url: m.canonical, '@id': m.canonical + '#webpage'} : {}),
      ...(m.summary ? {abstract: m.summary} : {}),
      ...(m.topics ? {keywords: m.topics} : {}),
      ...(m.image ? {image: m.image} : {}),
      ...(settings.siteUrl ? {isPartOf: {'@type': 'WebSite', name: settings.brand, url: settings.siteUrl}} : {})
    });
  }
  return head;
}
// The public address as people type it: “www.example.org” counts as https. Empty when it is not a web address.
export function publicAddress(value) {
  const raw = text(value, 2000),
    url = seoURL(raw && !/^[a-z][a-z\d+.-]*:/i.test(raw) ? 'https://' + raw : raw);
  return url && new URL(url).hostname.includes('.') ? url : '';
}
export function seoDiscoveryFiles(settings, pages) {
  const base = seoURL(settings.siteUrl);
  if (!base) return {};
  const urls = [
    ...new Set(
      pages
        .filter(page => !pageMetadata(settings, page).noIndex)
        .map(page => pageMetadata(settings, page))
        .filter(m => m.url && m.canonical === m.url)
        .map(m => m.url)
    )
  ];
  return {
    'sitemap.xml':
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls.map(url => `  <url><loc>${esc(url)}</loc></url>`).join('\n') +
      '\n</urlset>\n',
    'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${new URL('sitemap.xml', base.endsWith('/') ? base : base + '/').href}\n`
  };
}
// The visible text of a page (headings and copy), for suggestions and the SEO assistant.
export function pageCopy(page) {
  const elements = (page.sections || []).flatMap(section => {
    const entries = section.elements || [],
      byID = new Map(entries.map(e => [e.id, e]));
    return entries.filter(e => {
      const visited = new Set();
      let current = e;
      while (current) {
        if (current.hidden || visited.has(current.id)) return false;
        visited.add(current.id);
        if (!current.parentId) break;
        current = byID.get(current.parentId);
        if (!current) return false;
      }
      return (
        ['hero', 'heading', 'text', 'card', 'html-p', 'html-address', 'html-blockquote'].includes(e.type) &&
        e.textMode !== 'html'
      );
    });
  });
  return elements
    .flatMap(e => (e.type === 'heading' ? [e.title] : ['hero', 'card'].includes(e.type) ? [e.title, e.text] : [e.text]))
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}
export function pageSEOSuggestions(page, settings) {
  const copy = pageCopy(page);
  return {
    title:
      page.slug === 'index'
        ? settings.title || [page.name, settings.brand].filter(Boolean).join(' · ')
        : [page.name, settings.brand].filter(Boolean).join(' · '),
    description: copy.slice(0, 160),
    summary: copy.slice(0, 600)
  };
}
