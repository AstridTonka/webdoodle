import {t} from './i18n.mjs';
import {normalizeTextEffects, supportsTextEffects} from './text-effects.mjs';
import {esc} from './core.mjs';
import {gradientEditorMarkup} from './gradient-editor.mjs';

export function textEffectControls(element, {field, select, colorField}) {
  if (!supportsTextEffects(element)) return '';
  const e = normalizeTextEffects(element),
    input = (label, key, min, max, step = 1) =>
      field(label, 'element.' + key, e[key], 'number', `min="${min}" max="${max}" step="${step}"`);
  let controls = select(t('Textfüllung'), 'element.textPaint', e.textPaint, [
    ['color', t('Textfarbe')],
    ['gradient', t('Farbverlauf')],
    ['image', t('Bildfüllung')]
  ]);
  if (e.textPaint === 'gradient')
    controls +=
      select(t('Verlaufsart'), 'element.textGradientType', e.textGradientType, [
        ['linear', t('Linear')],
        ['radial', t('Radial')]
      ]) +
      gradientEditorMarkup('text', {...element, ...e}, false) +
      (e.textGradientType === 'linear' ? input(t('Verlaufsrichtung (Grad)'), 'textGradientAngle', 0, 360) : '');
  if (e.textPaint === 'image')
    controls += `<label class="upload-button">${t('Bild für Textfüllung laden')}<input type="file" data-upload="textImage" data-target-id="${esc(element.id)}" accept="image/png,image/jpeg,image/webp,image/avif,image/gif,image/svg+xml" hidden></label>${field(t('Bildadresse (optional)'), 'element.textImage', e.textImage)}${e.textImage ? `<img class="section-background-thumb" src="${esc(e.textImage)}" alt="${t('Bild für die Textfüllung')}">` : ''}<div class="field-row">${input(t('Bildposition X (%)'), 'textImageX', 0, 100)}${input(t('Bildposition Y (%)'), 'textImageY', 0, 100)}</div><p class="small-note">${t('Das Bild wird innerhalb der Buchstaben angezeigt. Ohne Bild bleibt die Textfarbe sichtbar.')}</p>`;
  controls += `<label class="config-check"><input type="checkbox" data-field="element.textOutline" ${e.textOutline ? 'checked' : ''}> ${t('Nur Kontur (Outline)')}</label>`;
  if (e.textOutline)
    controls +=
      input(t('Konturstärke (px)'), 'textOutlineWidth', 0.1, 20, 0.1) +
      (e.textPaint === 'color' ? colorField(t('Konturfarbe'), 'element.textOutlineColor', e.textOutlineColor) : '') +
      `<p class="small-note">${t('Die Buchstaben bleiben innen transparent. Bei Verlauf oder Bildfüllung wird die Kontur damit eingefärbt.')}</p>`;
  return controls;
}
