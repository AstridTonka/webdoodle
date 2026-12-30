import {makeSection, makeElement, uid, clone} from './core.mjs';
import {copyElementTrees} from './element-actions.mjs';
import {t} from './i18n.mjs';

export function copyPostLayout(sections) {
  return sections.map(({elements, ...section}) => ({
    ...clone(section),
    id: uid(),
    elements: copyElementTrees({elements}, elements.map(e => e.id)).copies
  }));
}

export function postByline(post) {
  const date = post.date && Number.isFinite(Date.parse(post.date))
    ? new Date(post.date).toLocaleDateString('de-DE', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'})
    : '';
  return [post.category, date, post.author].filter(Boolean).join(' · ');
}

// Convert only when the author opens the page editor. Imported plain posts retain their original rendering.
export function createPostLayout(post) {
  const elements = [];
  const add = (type, options) => elements.push(makeElement(type, {span: 12, rows: 1, ...options}));
  const byline = postByline(post);
  if (byline) add('text', {text: byline, name: t('Beitragsdaten'), fontSize: 14, newsRole: 'byline'});
  add('heading', {headingLevel: 'h1', title: post.title, name: t('Beitragstitel'), newsRole: 'title'});
  if (post.excerpt) add('text', {text: post.excerpt, name: t('Kurztext'), fontSize: 20, newsRole: 'excerpt'});
  if (post.image) add('image', {src: post.image, alt: post.imageAlt, name: t('Beitragsbild'), rows: 6,
    objectFit: 'contain', mediaFrame: 'auto', newsRole: 'image'});
  // A legacy body can be 60,000 characters, while an individual text element accepts 12,000.
  let body = post.body || '';
  if (!body.trim()) add('text', {name: t('Beitragstext'), text: t('Hier beginnt dein Beitrag.')});
  while (body) {
    let end = Math.min(12000, body.length);
    if (end < body.length) {
      const breakAt = body.lastIndexOf('\n', end - 1);
      if (breakAt >= 6000) end = breakAt + 1;
      if (/[\uD800-\uDBFF]/.test(body[end - 1])) end--;
    }
    add('text', {name: t('Beitragstext'), text: body.slice(0, end)});
    body = body.slice(end);
  }
  return [makeSection(t('Beitrag'), {layout: 'flow', kind: 'custom', contentWidth: 920, gap: 20, elements})];
}

// Keep linked fields in sync until a user customizes the corresponding element on the canvas.
export function updatePostFields(before, after, fromTemplate = false) {
  for (const section of after.sections || []) {
    for (const e of section.elements) {
      const role = e.newsRole;
      if (!role) continue;
      if (role === 'image') {
        if ((fromTemplate || e.src === before.image) && after.image) {
          e.src = after.image;
          if (fromTemplate || e.alt === before.imageAlt) e.alt = after.imageAlt;
        }
        continue;
      }
      const key = role === 'title' ? 'title' : 'text';
      const value = post => role === 'byline' ? postByline(post) : post[role];
      // New articles use their own title and byline. Keep the template's example intro unless replaced.
      if (fromTemplate && (role !== 'excerpt' || after.excerpt)) {
        const replacement = value(after);
        if (e.richText?.[key]?.length) {
          e.richText[key] = [{...e.richText[key][0], text: replacement}];
        }
        e[key] = replacement;
      } else if (e[key] === value(before) && value(after) !== value(before) && !e.richText?.[key]?.length)
        e[key] = value(after);
    }
  }
}
