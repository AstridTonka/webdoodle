import {t} from './i18n.mjs';
import {deviceIcon} from './device-icons.mjs';
import {esc} from './core.mjs';
import {brandLogo} from './theme-mode.mjs';
import {seoAIMarkup} from './seo-ai-ui.mjs';
import {identityControls, themeControls, themePreview, siteAddressControl, publicAssetControls, searchPreview} from './theme-ui.mjs';
import {seoMeterMarkup} from './seo-meter.mjs';

export const wizardStages = [
  {
    id: 'identity',
    label: t('Marke'),
    eyebrow: t('DEINE WEBSITE'),
    title: `${t('Deine Website.<br>Deine Regeln')}<span>.</span>`,
    intro: t('Gib deiner Website einen Namen. Logo und Browser-Symbol kannst du jetzt hinzufügen oder später ergänzen.')
  },
  {
    id: 'colors',
    label: t('Farbpalette'),
    eyebrow: t('DEINE FARBEN'),
    title: `${t('Farbe bekennen')}<span>.</span>`,
    intro: t('Stell deine Farbpalette zusammen. Rechts siehst du deine Farben auf Flächen, Texten, Links und Buttons.')
  },
  {
    id: 'fonts',
    label: t('Schriften'),
    eyebrow: t('DEINE SCHRIFTEN'),
    title: `${t('Worte mit Charakter')}<span>.</span>`,
    intro: t('Wähle die Schriften für Fließtext und Überschriften. Rechts siehst du, wie sie zusammenpassen.')
  },
  {
    id: 'buttons',
    label: t('Buttons'),
    eyebrow: t('DEINE BUTTONS'),
    title: `${t('Mach Lust aufs Klicken')}<span>.</span>`,
    intro: t('Form, Schrift, Farben und Abstände: Gestalte deine Buttons und probiere rechts auch den Hover-Effekt aus.')
  },
  {
    id: 'background',
    label: t('Hintergrund'),
    eyebrow: t('DEIN HINTERGRUND'),
    title: `${t('Die Bühne für deine Ideen')}<span>.</span>`,
    intro:
      t('Wähl eine Farbe, einen Verlauf oder ein Hintergrundbild – auch in Kombination. Rechts kannst du die Lesbarkeit direkt beurteilen.')
  },
  {
    id: 'images',
    label: t('Bilder'),
    eyebrow: t('DEINE BILDER'),
    title: `${t('Große Wirkung.<br>Kleine Dateien')}<span>.</span>`,
    intro:
      t('Leg Größe und Qualität für künftige Foto-Uploads fest. Rechts siehst du ein Beispielmotiv und deine gewählten Werte.')
  },
  {
    id: 'seo',
    label: t('SEO für die Website'),
    eyebrow: t('GUT GEFUNDEN WERDEN'),
    title: `${t('Ein guter Eindruck.<br>Schon in der Suche')}<span>.</span>`,
    intro:
      t('Rechts siehst du die Startseite mit den Angaben aus dem Export. Eigene Texte der Seite haben Vorrang.')
  }
];
export const wizardSteps = wizardStages.length;
export const wizardStepIndex = id => wizardStages.findIndex(stage => stage.id === id);
const field = (label, key, value, type = 'text', extra = '') =>
  `<label class="field"><span>${label}</span><input name="${key}" type="${type}" value="${esc(value)}" ${extra}></label>`;
function searchControls(s) {
  const brand = String(s.brand || '').trim();
  return `<div class="wizard-fields wizard-search-fields">${siteAddressControl(s, true)}${field(t('Standardtitel der Startseite'), 'title', s.title, 'text', `required maxlength="120" placeholder="${t('Dein Firmenname – deine Website')}"`)}${seoMeterMarkup('title')}<p class="small-note">${brand ? t('Unterseiten erscheinen automatisch als „Seitenname · {brand}“.', {brand: esc(brand)}) : t('Unterseiten erscheinen automatisch mit ihrem Seitennamen.')}</p><label class="field"><span>${t('Text unter dem Titel')}</span><textarea name="description" rows="3" maxlength="400" placeholder="${t('Beschreibe kurz, was dein Unternehmen anbietet.')}">${esc(s.description)}</textarea></label>${seoMeterMarkup('description')}<p class="small-note">${t('Gilt für alle Seiten ohne eigenen Text. Eigene Texte legst du unter „Seiteneinstellungen → SEO für diese Seite“ fest.')}</p>${seoAIMarkup({scope: 'site'})}<details class="wizard-expert"><summary>${t('Für Profis')} <small>${t('Alles optional')}</small></summary>${field(t('Schlagworte (durch Komma getrennt)'), 'keywords', s.keywords, 'text', `placeholder="${t('z. B. Design, Beratung, Handwerk')}"`)}<p class="small-note">${t('Google nutzt Schlagworte nicht für die Reihenfolge der Suchergebnisse. Sie schaden aber nicht.')}</p><div class="field-row">${field(t('Autor / Unternehmen'), 'author', s.author, 'text', `placeholder="${t('Dein Name oder Firmenname')}"`)}${field(t('Sprache der Website'), 'lang', s.lang, 'text', `pattern="[a-z]{2}(-[A-Z]{2})?" title="${t('Sprachcode, z. B. de oder de-DE')}"`)}</div>${publicAssetControls(s, true)}</details></div>`;
}
function startupMarkup(w) {
  const stage = wizardStages[0],
    s = w.settings;
  return `<div class="wizard-layout wizard-expanded" data-wizard-workspace><form id="wizard-form" class="wizard-form" data-wizard-step="0" data-wizard-stage="identity" data-startup-form><span class="modal-eyebrow">${t('DEINE WEBSITE')}</span><h2>${stage.title}</h2><p>${stage.intro}</p><p class="wizard-save-error" data-wizard-save-state role="status" hidden></p><div class="startup-project-load"><button type="button" class="btn btn-outline" data-action="projects">${t('Letzte Projekte')}</button><button type="button" class="btn btn-quiet" data-action="import-project">${t('Projektdatei öffnen …')}</button></div><div class="wizard-fields">${identityControls(s, true)}</div><div class="wizard-actions startup-actions"><button type="submit" class="btn btn-primary">${t('Weiter')} <span aria-hidden="true">→</span></button><button type="button" class="btn btn-quiet" data-action="startup-skip">${t('Später einrichten')}</button></div></form><aside class="wizard-art wizard-design-art" aria-label="${t('Vorschau: Name, Logo und Browser-Tab')}" style="--wizard-primary:${s.primary};--wizard-accent:${s.accent}"><div class="wizard-art-brand">${brandLogo()}</div><div class="wizard-stage-preview" data-wizard-preview="identity">${themePreview(s, {mode: 'identity'})}</div></aside></div>`;
}
export function wizardNavigation(w) {
  const groups = [
    [t('Seiteneinstellungen'), ['identity', 'seo']],
    [t('Designeinstellungen'), ['colors', 'fonts', 'buttons', 'background', 'images']]
  ];
  return `<nav class="wizard-navigation" aria-label="${t('Einrichtung')}">${groups
    .map(
      ([label, ids]) =>
        `<div><strong>${label}</strong>${ids
          .map(id => {
            const stage = wizardStages.find(item => item.id === id);
            return `<button type="button" data-action="wizard-stage" data-stage="${id}" ${!w.panel && wizardStages[w.step]?.id === id ? 'aria-current="step"' : ''}>${stage.label}</button>`;
          })
          .join('')}</div>`
    )
    .join('')}</nav>`;
}
const projectActions = () =>
  `<div class="wizard-project-actions" role="group" aria-label="${t('Projektdatei')}"><button type="button" class="btn btn-primary" data-action="save-project">${t('Projekt speichern')}</button><button type="button" class="btn btn-outline" data-action="projects">${t('Projekt laden')}</button></div>`;

export function wizardManagementMarkup(w, {title, intro, body, device}) {
  return `${wizardNavigation(w)}${projectActions()}<div class="wizard-layout wizard-expanded" data-wizard-workspace><section id="wizard-management" class="wizard-form wizard-management" data-wizard-panel="${w.panel}" aria-label="${esc(title)}"><span class="modal-eyebrow">${t('SEITENEINSTELLUNGEN')}</span><h2 tabindex="-1">${esc(title)}</h2><p>${esc(intro)}</p><p class="wizard-save-error" data-wizard-save-state role="status" hidden></p>${body}<p class="small-note">${t('Änderungen werden automatisch gespeichert.')}</p><div class="wizard-actions"><button type="button" class="btn btn-primary" data-action="wizard-apply">${t('Einstellungen übernehmen')}</button></div></section><aside class="wizard-art wizard-design-art wizard-management-preview" aria-label="${t('Vorschau: {name}', {name: esc(title)})}"><div class="wizard-art-brand">${brandLogo()}</div><div class="wizard-device-switch" role="group" aria-label="${t('Vorschaugröße')}">${[
    ['desktop', t('Desktop')],
    ['tablet', t('Tablet')],
    ['mobile', t('Mobil')]
  ]
    .map(
      ([id, label]) =>
        `<button type="button" data-action="wizard-device" data-device-id="${id}" aria-pressed="${device === id}">${deviceIcon(id)}${label}</button>`
    )
    .join(
      ''
    )}</div><div class="wizard-site-preview"><iframe title="${t('Website-Vorschau in den Seiteneinstellungen')}" sandbox="allow-same-origin" data-wizard-site-preview></iframe></div></aside></div>`;
}
export function wizardMarkup(w) {
  if (w.startup) return startupMarkup(w);
  const s = w.settings,
    stage = wizardStages[w.step] || wizardStages[0],
    last = w.step === wizardSteps - 1;
  const intro = stage.intro;
  const controls =
    stage.id === 'identity'
      ? `<div class="wizard-fields">${identityControls(s, true)}</div>`
      : stage.id === 'seo'
        ? searchControls(s)
        : themeControls(s, true, {section: stage.id});
  const preview =
    stage.id === 'seo'
      ? searchPreview(s)
      : themePreview(s, {
          mode: stage.id,
          typography: stage.id === 'fonts',
          headingLevel: w.headingLevel || 'h2',
          statusOpen: stage.id === 'colors'
        });
  return `${wizardNavigation(w)}${projectActions()}<div class="wizard-layout wizard-expanded" data-wizard-workspace><form id="wizard-form" class="wizard-form" data-wizard-step="${w.step}" data-wizard-stage="${stage.id}"><span class="modal-eyebrow">${String(w.step + 1).padStart(2, '0')} / ${stage.eyebrow}</span><h2>${stage.title}</h2><p>${intro}</p><p class="wizard-save-error" data-wizard-save-state role="status" hidden></p>${controls}<div class="wizard-actions">${w.step ? `<button type="button" class="btn btn-quiet" data-action="wizard-back">${t('← Zurück')}</button>` : `<span class="wizard-step-label">${t('Schritt für Schritt zu deiner Website.')}</span>`}<button type="submit" class="btn btn-primary">${last ? t('Einstellungen übernehmen') : t('Weiter geht’s')} <span>→</span></button>${!last ? `<button type="button" class="btn btn-quiet" data-action="wizard-apply" title="${t('Bisherige Eingaben übernehmen und den Rest später einrichten')}">${t('Später einrichten')}</button>` : ''}</div>${last ? '' : `<p class="wizard-next-step">${t('Danach: {stage}', {stage: wizardStages[w.step + 1].label})}</p>`}</form><aside class="wizard-art wizard-design-art" aria-label="${t('Vorschau: {name}', {name: stage.label})}" style="--wizard-primary:${s.primary};--wizard-accent:${s.accent}"><div class="wizard-art-brand">${brandLogo()}</div><div class="wizard-stage-preview" data-wizard-preview="${stage.id}">${preview}</div><p class="wizard-art-note">${stage.id === 'images' ? t('Die Bildoptimierung gilt für deine nächsten Uploads.') : t('Deine Änderungen erscheinen hier direkt.')}<br>${stage.id === 'seo' ? t('Später unter Seiteneinstellungen → SEO für die Website.') : stage.id === 'identity' ? t('Später unter Seiteneinstellungen.') : t('Jederzeit unter „Designeinstellungen“ anpassbar.')}</p><div class="wizard-progress" aria-label="${t('Schritt {n} von {count}: {name}', {n: w.step + 1, count: wizardSteps, name: stage.label})}">${wizardStages.map((item, i) => `<span class="${i <= w.step ? 'active' : ''}" ${i === w.step ? 'aria-current="step"' : ''} title="${item.label}"></span>`).join('')}<small>${w.step + 1} / ${wizardSteps} · ${stage.label}</small></div></aside></div>`;
}
