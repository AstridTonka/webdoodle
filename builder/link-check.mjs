// Finds links inside the project whose page or section does not exist (any more), for the export check.
import {newsPages} from './news.mjs';

const text = html =>
  String(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

export function deadLinks(project, renderPage) {
  const rendered = project.pages.map(page => ({page, html: renderPage(project, page)})),
    ids = new Map(rendered.map(({page, html}) => [page.slug.toLowerCase(), new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]))])),
    generated = new Set(newsPages(project).map(page => page.slug.toLowerCase())),
    found = new Map();
  for (const {page, html} of rendered)
    for (const [, before, href, after, content] of html.matchAll(/<a\b([^>]*)\bhref="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/gi)) {
      const [, file, anchor] = href.match(/^(?:([a-z\d][\w-]*)\.html)?(?:#([\w-]*))?$/i) || [];
      if (!file && !anchor) continue;
      const slug = (file || page.slug).toLowerCase(),
        targets = ids.get(slug);
      if (targets ? !anchor || targets.has(anchor) : generated.has(slug)) continue;
      const label = text(content) || (before + after).match(/aria-label="([^"]*)"/)?.[1] || href;
      // The same header or footer link appears on every page; one hint is enough.
      const key = label + '|' + href;
      if (!found.has(key)) found.set(key, {page, label: label.slice(0, 60), href});
    }
  return [...found.values()];
}
