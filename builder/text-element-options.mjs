import {t} from './i18n.mjs';
import {codeLanguages} from './code-highlight.mjs';
import {distanceCSS, distanceNumber, isDistanceKey, copyDistanceUnits} from './distance-units.mjs';
import {parseColor, hexColor} from './colors.mjs';
import {textCaseOptions} from './typography.mjs';
import {gradientCSS, normalizeGradientStops} from './gradients.mjs';

export const textElementDefaults = {
  textCase: 'inherit',
  lineColor: '',
  lineThickness: 1,
  lineStyle: 'solid',
  lineWidth: 100,
  linePaint: 'color',
  lineGradientEnd: '#df62be',
  lineGradientAngle: 90,
  lineGradientMode: 'linear',
  lineGradientStops: [],
  lineSpaceBefore: 16,
  lineSpaceAfter: 16,
  barColor: '',
  trackColor: '',
  barHeight: 16,
  progressDisplay: 'plain',
  progressShowLabel: true,
  progressAnimated: false,
  codeDisplay: 'block',
  codeLanguage: 'auto',
  codeTheme: 'dark'
};
export const textElementRanges = {
  lineThickness: [1, 160],
  lineWidth: [1, 100],
  lineGradientAngle: [0, 360],
  lineSpaceBefore: [0, 160],
  lineSpaceAfter: [0, 160],
  barHeight: [4, 80]
};
const ranges = textElementRanges;
const choices = {
  linePaint: ['color', 'gradient'],
  lineStyle: ['solid', 'dashed', 'dotted', 'double'],
  progressDisplay: ['plain', 'percentage'],
  codeDisplay: ['block', 'inline'],
  codeLanguage: ['auto', 'html', 'css', 'js', 'plain'],
  codeTheme: ['dark', 'light']
};
export function normalizeTextElementOptions(element) {
  const result = {
    ...textElementDefaults,
    textCase: ['inherit', ...textCaseOptions.map(([value]) => value)].includes(element.textCase)
      ? element.textCase
      : 'inherit'
  };
  result.lineGradientStops = normalizeGradientStops(element.lineGradientStops);
  result.lineGradientMode = element.lineGradientMode === 'radial' ? 'radial' : 'linear';
  for (const key of ['lineColor', 'lineGradientEnd', 'barColor', 'trackColor'])
    if (parseColor(element[key])) result[key] = hexColor(element[key]);
  if (element.type === 'html-hr' && !element.lineColor) {
    const legacy = element.color || element.background;
    if (parseColor(legacy)) result.lineColor = hexColor(legacy);
  }
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const value = Number(element[key]);
    if (element[key] !== undefined && Number.isFinite(value))
      result[key] = isDistanceKey(key)
        ? distanceNumber(element, key, min, max, result[key])
        : Math.max(min, Math.min(max, Math.round(value)));
  }
  for (const [key, values] of Object.entries(choices)) if (values.includes(element[key])) result[key] = element[key];
  for (const key of ['progressShowLabel', 'progressAnimated'])
    if (typeof element[key] === 'boolean') result[key] = element[key];
  return copyDistanceUnits(result, element);
}

export function dividerStyle(element) {
  const o = normalizeTextElementOptions(element),
    paint = o.lineColor || 'var(--border)';
  const gradient =
    o.linePaint === 'gradient'
      ? o.lineGradientStops.length || o.lineGradientMode === 'radial'
        ? gradientCSS({
            mode: o.lineGradientMode,
            start: o.lineColor || '#dedce5',
            end: o.lineGradientEnd,
            angle: o.lineGradientAngle,
            stops: o.lineGradientStops
          })
        : `linear-gradient(${o.lineGradientAngle}deg,${paint},${o.lineGradientEnd})`
      : '';
  return `height:${distanceCSS(o, 'lineThickness')};border:0;${!gradient && o.lineStyle !== 'solid' ? `border-top:${distanceCSS(o, 'lineThickness')} ${o.lineStyle} ${paint};background:transparent;` : `background:${gradient || paint};`}width:${o.lineWidth}%;margin-block:${distanceCSS(o, 'lineSpaceBefore')} ${distanceCSS(o, 'lineSpaceAfter')};margin-inline:auto;opacity:1`;
}

// Only controls that apply to the selected text element belong in its dialog.
export function textElementControls(element, {field, colorField, esc, colors = {}}) {
  const options = normalizeTextElementOptions(element);
  const select = (label, key, items) =>
    `<label class="field"><span>${label}</span><select name="${key}">${items.map(([value, name]) => `<option value="${value}" ${options[key] === value ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`;
  const color = (label, key, fallback) => colorField(label, key, options[key] || fallback, fallback);
  const number = (label, key) =>
    field(label, key, options[key], 'number', `min="${ranges[key][0]}" max="${ranges[key][1]}"`);
  const text = (label, key) =>
    `<label class="field"><span>${label}</span><textarea name="${key}" rows="4">${esc(element[key])}</textarea></label>`;
  if (['html-progress', 'html-meter'].includes(element.type))
    return (
      field(t('Beschriftung'), 'label', element.label) +
      field(t('Prozent (0–100)'), 'value', element.value, 'number', 'min="0" max="100"') +
      (element.type === 'html-progress'
        ? select(t('Darstellung'), 'progressDisplay', [
            ['plain', t('Ohne Zahl im Balken')],
            ['percentage', t('Mit Prozentzahl im Balken')]
          ]) +
          `<label class="config-check"><input type="checkbox" name="progressShowLabel" ${options.progressShowLabel ? 'checked' : ''}> ${t('Beschriftung anzeigen')}</label><label class="config-check"><input type="checkbox" name="progressAnimated" ${options.progressAnimated ? 'checked' : ''}> ${t('Beim Laden animiert füllen')}</label>`
        : '') +
      color('Balkenfarbe', 'barColor', colors.primary || '#7764df') +
      color(t('Hintergrund des Balkens'), 'trackColor', colors.border || '#dedce5') +
      number(t('Balkenhöhe (px)'), 'barHeight')
    );
  if (element.type === 'html-blockquote')
    return text(t('Zitat'), 'text') + field(t('Quellenangabe'), 'quoteSource', element.quoteSource);
  if (['html-details', 'html-summary'].includes(element.type))
    return field(t('Titel'), 'title', element.title) + text(t('Inhalt'), 'text');
  if (['html-pre', 'html-code'].includes(element.type))
    return (
      select(t('Darstellung'), 'codeDisplay', [
        ['block', t('Codeblock')],
        ['inline', t('Inline-Code')]
      ]) +
      select(t('Sprache (Farben)'), 'codeLanguage', codeLanguages) +
      select(t('Farbschema'), 'codeTheme', [
        ['dark', t('Dunkel')],
        ['light', t('Hell')]
      ]) +
      text('Code', 'text')
    );
  return null;
}

export function applyTextElementOptions(element, data) {
  const options = normalizeTextElementOptions({...element, ...Object.fromEntries(data)});
  for (const key of Object.keys(options)) if (data.has(key)) element[key] = options[key];
  if (element.type === 'html-progress')
    for (const key of ['progressShowLabel', 'progressAnimated']) element[key] = data.has(key);
}
