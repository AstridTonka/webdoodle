import {t} from './i18n.mjs';
import {pageMetadata, seoURL} from './page-seo.mjs';
import {seoMeterState} from './seo-meter.mjs';
// SEO check for the export dialog: plain-language hints, each with a way to the place where it is fixed.
// level: 'warn' (should be fixed) or 'tip' (worth improving). pages: pages to open; site: open “Suchdarstellung”.
export function seoChecks(project) {
  const settings = project.settings || {},
    issues = [],
    pages = (project.pages || []).map(page => ({page, m: pageMetadata(settings, page)})),
    listed = pages.filter(({m}) => !m.noIndex),
    ref = ({page}) => ({id: page.id, name: page.name});
  if (!seoURL(settings.siteUrl))
    issues.push({
      level: 'warn',
      site: true,
      text: t('Die Adresse deiner Website fehlt. Ohne sie entstehen keine Sitemap und keine festen Seitenadressen für Google.')
    });
  const home = pages.find(({page}) => page.slug === 'index');
  if (home?.m.noIndex)
    issues.push({level: 'warn', pages: [ref(home)], text: t('Die Startseite ist in Suchmaschinen ausgeblendet.')});
  const withoutText = listed.filter(({m}) => !m.description);
  if (withoutText.length > 1)
    issues.push({
      level: 'warn',
      site: true,
      text: t('{count} Seiten haben keinen Text unter dem Titel. Am schnellsten hilft ein allgemeiner Text unter „SEO für die Website“.', {
        count: withoutText.length
      })
    });
  else if (withoutText.length)
    issues.push({level: 'warn', pages: withoutText.map(ref), text: t('Für „{name}“ fehlt noch die Beschreibung für Suchmaschinen.', {name: withoutText[0].page.name})});
  const groups = new Map();
  for (const entry of listed) {
    const key = entry.m.title.trim().toLowerCase();
    if (key) groups.set(key, [...(groups.get(key) || []), entry]);
  }
  for (const group of groups.values())
    if (group.length > 1)
      issues.push({
        level: 'warn',
        pages: group.map(ref),
        text: t('Mehrere Seiten haben denselben Titel in Google. Unterschiedliche Titel helfen, sie auseinanderzuhalten.')
      });
  const shared = listed.filter(({page, m}) => m.description && !page.seo?.description?.trim());
  if (shared.length > 1)
    issues.push({
      level: 'tip',
      pages: shared.map(ref),
      text: t('Diese Seiten nutzen den allgemeinen Text unter dem Titel. Ein eigener Text je Seite hilft Google, sie zu unterscheiden.')
    });
  const longTitles = listed.filter(({m}) => seoMeterState('title', m.title.length) === 'long');
  if (longTitles.length)
    issues.push({level: 'tip', pages: longTitles.map(ref), text: t('Diese Titel werden in Google wahrscheinlich abgekürzt.')});
  const longTexts = listed.filter(({m}) => seoMeterState('description', m.description.length) === 'long');
  if (longTexts.length)
    issues.push({
      level: 'tip',
      pages: longTexts.map(ref),
      text: t('Bei diesen Seiten ist der Text unter dem Titel lang. Google zeigt wahrscheinlich nur den Anfang.')
    });
  return issues;
}

export function seoCheckMarkup(project, esc) {
  const issues = seoChecks(project);
  const hidden = project.pages.filter(page => pageMetadata(project.settings, page).noIndex);
  const visibility = hidden.length
    ? `<div class="seo-visibility">${hidden.length === 1 ? t('1 Seite ist für Suchmaschinen ausgeblendet.') : t('{count} Seiten sind für Suchmaschinen ausgeblendet.', {count: hidden.length})}
        ${hidden.map(page => `<button type="button" class="seo-check-link" data-action="edit-page" data-id="${esc(page.id)}" data-return="export">${esc(page.name)}</button>`).join('')}</div>` : '';
  if (!issues.length)
    return visibility || `<div class="export-ok seo-check-ok">${t('✓ SEO-Check: Website-Adresse, Titel und Texte für Google sind vorbereitet.')}</div>`;
  const links = issue =>
    [
      ...(issue.site
        ? [`<button type="button" class="seo-check-link" data-action="setup-stage" data-stage="seo">${t('SEO für die Website öffnen')}</button>`]
        : []),
      ...(issue.pages || []).map(
        page =>
          `<button type="button" class="seo-check-link" data-action="edit-page" data-id="${esc(page.id)}" data-return="export">${esc(page.name)}</button>`
      )
    ].join('');
  return visibility + `<div class="seo-check"><strong>${t('SEO-Check')} (${issues.length})</strong><ul>${issues
    .map(
      issue =>
        `<li class="seo-check-${issue.level}"><span class="seo-check-label">${issue.level === 'warn' ? t('Wichtig') : t('Tipp')}</span><span>${esc(issue.text)}</span>${links(issue) ? `<span class="seo-check-links">${links(issue)}</span>` : ''}</li>`
    )
    .join('')}</ul><p class="small-note">${t('Der Export funktioniert auch ohne diese Punkte. Sie helfen nur, in Suchergebnissen besser zu erscheinen.')}</p></div>`;
}
