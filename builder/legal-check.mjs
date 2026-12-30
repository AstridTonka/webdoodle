import {t} from './i18n.mjs';
// Checks before export whether a legal notice (Impressum) and a privacy policy exist and are linked from every page.
// For business websites in Germany both are usually mandatory (§ 5 DDG, Art. 13 GDPR).
import {normalizeDelivery, projectHasForms} from './form-area.mjs';

const fold = value =>
  String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss');
export const legalKinds = {
  imprint: {
    label: t('Impressum'),
    pattern:
      /impressum|imprint|legal[\s_-]?notice|anbieterkennzeichnung|mentions[\s_-]?legales|aviso[\s_-]?legal|note[\s_-]?legali|colofon|nota[\s_-]?prawna/
  },
  privacy: {
    label: t('Datenschutzerklärung'),
    pattern:
      /datenschutz|privacy|dsgvo|gdpr|confidentialite|privacidad|privacidade|riservatezza|privacybeleid|prywatnosc/
  }
};

export const legalKind = page =>
  Object.keys(legalKinds).find(
    kind => legalKinds[kind].pattern.test(fold(page.name)) || legalKinds[kind].pattern.test(fold(page.slug))
  ) || '';

// Per kind, the project pages that are a legal notice or privacy policy by name or file name.
export function legalPages(project) {
  const result = {imprint: [], privacy: []};
  for (const page of project.pages) {
    const kind = legalKind(page);
    if (kind) result[kind].push(page);
  }
  return result;
}

const linksIn = html =>
  [...String(html).matchAll(/<a\b[^>]*\bhref="([^"]*)"/gi)].map(match => match[1].replace(/&amp;/g, '&'));

function linksTo(kind, href, slugs) {
  const file = href.match(/^([a-z\d][a-z\d_-]*)\.html(?:#.*)?$/i)?.[1]?.toLowerCase();
  if (file) return slugs.has(file);
  // External legal texts (e.g. from a generator) count as well if the address is unambiguous.
  return /^https?:\/\//i.test(href) && legalKinds[kind].pattern.test(fold(href));
}

export function legalWarnings(project, renderPage) {
  const pages = legalPages(project),
    warnings = [];
  const rendered = project.pages.map(page => ({page, links: linksIn(renderPage(project, page))}));
  for (const [kind, {label}] of Object.entries(legalKinds)) {
    const slugs = new Set(pages[kind].map(page => page.slug.toLowerCase()));
    const missing = rendered.filter(
      ({page, links}) => !slugs.has(page.slug.toLowerCase()) && !links.some(href => linksTo(kind, href, slugs))
    );
    if (!pages[kind].length && missing.length === rendered.length) {
      warnings.push(
        t('Rechtliches: Keine Seite „{label}“ gefunden. Für geschäftsmäßige Websites ist sie in der Regel Pflicht – lege eine Seite „{label}“ an und verlinke sie in Navigation oder Fußzeile.', {label})
      );
      continue;
    }
    if (missing.length) {
      const names =
        missing
          .slice(0, 3)
          .map(({page}) => `„${page.name}“`)
          .join(', ') + (missing.length > 3 ? ' ' + t('und {count} weitere', {count: missing.length - 3}) : '');
      warnings.push(
        t('Rechtliches: {label} ist nicht von jeder Seite aus verlinkt (fehlt auf {names}). Am einfachsten verlinkst du sie in der Fußzeile.', {label, names})
      );
    }
  }
  const hasForms = projectHasForms(project);
  if (hasForms && !normalizeDelivery(project.settings).formPrivacyURL && pages.privacy.length)
    warnings.push(
      t('Rechtliches: Die Einwilligung im Kontaktformular verlinkt noch nicht auf deine Datenschutzerklärung. Unter „Versand & Spam-Schutz einrichten“ beim Datenschutz-Link „{file}“ eintragen.', {file: pages.privacy[0].slug + '.html'})
    );
  return warnings;
}
