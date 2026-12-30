import {t} from './i18n.mjs';
import {imageFilterOptions, normalizeImageFilters, supportsImageFilters} from './image-filters.mjs';

export function imageFilterControls(element) {
  if (!supportsImageFilters(element)) return '';
  const values = normalizeImageFilters(element);
  return `<div class="image-filter-presets" role="group" aria-label="${t('Bildfilter auswählen')}">${[
    ['original', t('Original')],
    ['grayscale', t('Schwarzweiß')],
    ['sepia', t('Sepia')],
    ['vivid', t('Lebendig')]
  ]
    .map(
      ([key, label]) =>
        `<button type="button" class="btn btn-outline" data-action="image-filter-preset" data-filter-preset="${key}">${label}</button>`
    )
    .join(
      ''
    )}</div>${imageFilterOptions.map(([key, label, , min, max, step, unit]) => `<label class="image-filter-control"><span>${label}<output data-image-filter-output="${key}">${values[key]}${unit === 'deg' ? '°' : unit}</output></span><input type="range" data-field="element.${key}" min="${min}" max="${max}" step="${step}" value="${values[key]}" aria-label="${label}"></label>`).join('')}<p class="small-note">${t('Filter lassen sich kombinieren. „Original“ setzt alle Filter dieser Geräteansicht zurück. Die Bilddatei bleibt unverändert.')}</p>`;
}
