import {t} from './i18n.mjs';
import {esc} from './core.mjs';
import {wizardStages} from './wizard.mjs';

export const studioAreas = [
  ['settings', t('Seiteneinstellungen')],
  ['design', t('Designeinstellungen')],
  ['elements', t('Layout')],
  ['layers', t('Ebenen')],
  ['templates', t('Vorlagen')],
  ['ai', t('Mit KI erstellen')]
];
export const siteTabs = ['settings', 'pages', 'news', 'navigation'];
const stages = {settings: ['identity'], design: ['colors', 'fonts', 'buttons', 'background', 'images']};

export function settingsLinks(area) {
  return `<div class="settings-links">${stages[area]
    .map(id => {
      const stage = wizardStages.find(item => item.id === id);
      return `<button type="button" class="settings-link" data-action="setup-stage" data-stage="${id}"><span>${esc(stage.label)}</span><span aria-hidden="true">↗</span></button>`;
    })
    .join('')}</div>`;
}

export function siteSettingsNavigation(active, pageName) {
  return `<nav class="settings-links" aria-label="${t('Seiteneinstellungen')}">${[
    ['pages', t('Seiten')],
    ['news', t('Beiträge')],
    ['navigation', t('Navigation')]
  ]
    .map(
      ([id, label]) =>
        `<button type="button" class="settings-link ${active === id ? 'active' : ''}" data-tab="${id}" ${active === id ? 'aria-current="page"' : ''}><span>${label}</span><span aria-hidden="true">→</span></button>`
    )
    .join(
      ''
    )}<div class="panel-section-label">${t('Suchmaschinen')}</div><button type="button" class="settings-link" data-action="setup-stage" data-stage="seo"><span>${t('SEO für die Website')}</span><span aria-hidden="true">↗</span></button><button type="button" class="settings-link" data-action="page-seo"><span>${t('SEO für diese Seite')} · ${esc(pageName)}</span><span aria-hidden="true">↗</span></button></nav>`;
}
