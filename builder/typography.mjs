import {t} from './i18n.mjs';
import {spacingUnits} from './box-model.mjs';
import {previewViewportWidth} from './preview-viewport.mjs';
export const textCaseOptions = [
  ['none', t('Original')],
  ['uppercase', t('GROSSBUCHSTABEN (uppercase)')],
  ['lowercase', t('kleinbuchstaben (lowercase)')],
  ['capitalize', t('Wortanfänge groß (capitalize)')],
  ['small-caps', t('Echte Kapitälchen')],
  ['all-small-caps', t('Alles in echten Kapitälchen')]
];
export const textCaseDefaults = Object.fromEntries(
  ['body', 'button', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map(prefix => [`${prefix}TextCase`, 'none'])
);
export const textCaseValues = value => ({
  transform: ['uppercase', 'lowercase', 'capitalize'].includes(value) ? value : 'none',
  caps: ['small-caps', 'all-small-caps'].includes(value) ? value : 'normal'
});
export function textCaseVariables(value, prefix) {
  const {transform, caps} = textCaseValues(value);
  return `--${prefix}-transform:${transform};--${prefix}-caps:${caps}`;
}
export function elementTextCaseStyle(value, {reset = false} = {}) {
  const prefixes = ['body', 'button', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
  if (!value || value === 'inherit')
    return reset
      ? `text-transform:inherit;font-variant-caps:inherit;${prefixes.map(prefix => `--${prefix}-transform:inherit;--${prefix}-caps:inherit;`).join('')}`
      : '';
  const {transform, caps} = textCaseValues(value);
  return `text-transform:${transform};font-variant-caps:${caps};font-synthesis:weight style;${prefixes.map(prefix => textCaseVariables(value, prefix)).join(';')};`;
}
export const fontSizeUnits = ['px', 'em', 'rem', '%', 'vw'];
// Letter spacing is always px: a fixed value is easiest to judge and to match across levels.
export const lengthUnitsFor = key =>
  spacingKeys.includes(key)
    ? ['px']
    : /^buttonPadding[XY]$/.test(key)
    ? spacingUnits
    : Object.hasOwn(sizeLimits, key)
      ? fontSizeUnits
      : ['px', 'rem', 'em'];
export const headingLevels = [1, 2, 3, 4, 5, 6];
export const headingSizeKey = level => (level === 1 ? 'heroSize' : level === 2 ? 'headingSize' : `h${level}Size`);
export const sizeLimits = {
  fontSize: [12, 30],
  heroSize: [28, 120],
  headingSize: [20, 96],
  h3Size: [12, 120],
  h4Size: [12, 120],
  h5Size: [12, 120],
  h6Size: [12, 120],
  buttonSize: [10, 28]
};
// headingLetterSpacing is the shared value for all heading levels (see heading-defaults.mjs).
export const spacingKeys = [
  'bodyLetterSpacing',
  'headingLetterSpacing',
  ...headingLevels.map(level => `h${level}LetterSpacing`)
];
// The font size a letter spacing refers to; the shared heading spacing uses H2.
const spacingSizeKey = key =>
  key === 'bodyLetterSpacing' ? 'fontSize' : key === 'headingLetterSpacing' ? 'headingSize' : headingSizeKey(Number(key[1]));
export const buttonLengthLimits = {
  buttonRadius: [0, 80],
  buttonRadiusTopLeft: [0, 80],
  buttonRadiusTopRight: [0, 80],
  buttonRadiusBottomRight: [0, 80],
  buttonRadiusBottomLeft: [0, 80],
  buttonPaddingX: [8, 64],
  buttonPaddingY: [4, 32],
  buttonBorderWidth: [1, 5]
};
export const lengthKeys = [...Object.keys(sizeLimits), ...spacingKeys, ...Object.keys(buttonLengthLimits)];
export const typographyDefaults = Object.fromEntries(lengthKeys.map(key => [`${key}Unit`, 'px']));
// Tablet and mobile font sizes (e.g. fontSizeTablet) keep their own unit; 0 means "use desktop".
export const deviceSizeKeyParts = key => {
  const match = /^(.+)(Tablet|Mobile)$/.exec(key);
  return match && Object.hasOwn(sizeLimits, match[1]) ? [match[1], match[2]] : null;
};
export const isDeviceSizeUnitKey = key => key.endsWith('Unit') && Boolean(deviceSizeKeyParts(key.slice(0, -4)));
export const isTypographyUnitKey = key =>
  key.endsWith('Unit') && (lengthKeys.includes(key.slice(0, -4)) || isDeviceSizeUnitKey(key));
// Settings as a device sees them: own tablet/mobile sizes replace the desktop values.
export function deviceTypography(s, suffix) {
  const view = {...s};
  if (suffix)
    for (const key of Object.keys(sizeLimits))
      if (s[key + suffix] > 0) {
        view[key] = s[key + suffix];
        view[key + 'Unit'] = fontSizeUnits.includes(s[key + suffix + 'Unit']) ? s[key + suffix + 'Unit'] : 'px';
      }
  return view;
}
function changeDeviceSizeUnit(s, deviceKey, unit) {
  const [key, suffix] = deviceSizeKeyParts(deviceKey),
    previous = fontSizeUnits.includes(s[deviceKey + 'Unit']) ? s[deviceKey + 'Unit'] : 'px';
  if (!fontSizeUnits.includes(unit) || previous === unit) return false;
  if (s[deviceKey] > 0) {
    const view = deviceTypography(s, suffix),
      pixels = s[deviceKey] * lengthBase(view, key, previous);
    view[key + 'Unit'] = unit;
    s[deviceKey] = roundLength(Math.min(300, Math.max(0.01, pixels / lengthBase(view, key, unit))));
  }
  s[deviceKey + 'Unit'] = unit;
  return true;
}
export const roundLength = value => Math.round(value * 10000) / 10000;
export const normalizeFontSizeUnit = unit => (fontSizeUnits.includes(unit) ? unit : 'px');
// Elements offer px, rem, em and the window width (vw). A percentage of the surrounding text is
// the same as em × 100, so older values in % are converted.
export const elementFontSizeUnits = ['px', 'rem', 'em', 'vw'];
export const elementFontSizeUnitOptions = [
  ['px', t('px · fester Wert')],
  ['rem', t('rem · Grundschrift')],
  ['em', t('em · umgebende Schrift')],
  ['vw', t('% der Fensterbreite (vw)')]
];
export function normalizeElementFontSizeSetting(value, unit) {
  if (unit === '%') return {fontSize: normalizeElementFontSize(Number(value) / 100, 'em'), fontSizeUnit: 'em'};
  const fontSizeUnit = elementFontSizeUnits.includes(unit) ? unit : 'px';
  return {fontSize: normalizeElementFontSize(value, fontSizeUnit), fontSizeUnit};
}
export function normalizeElementFontSize(value, unit = 'px') {
  unit = normalizeFontSizeUnit(unit);
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return 0;
  return roundLength(Math.max(unit === 'px' ? 10 : 0.01, Math.min(unit === '%' ? 1000 : 120, number)));
}
// "% der Fensterbreite" relates to the visible page: in a boxed layout it stops growing at the box width,
// so a large title does not run out of the page on wide screens.
export const viewportLengthCSS = value => `calc(var(--site-vw-base, 100vw) * ${Number((Number(value) / 100).toPrecision(10))})`;
export const elementFontSizeCSS = e => {
  const unit = normalizeFontSizeUnit(e.fontSizeUnit),
    size = normalizeElementFontSize(e.fontSize, unit);
  return unit === 'vw' ? viewportLengthCSS(size) : `${size}${unit}`;
};
// Relative sizes apply once, on the element wrapper. Its content inherits that size.
export const elementContentFontSizeCSS = e =>
  ['em', '%'].includes(e.fontSizeUnit) ? 'inherit' : elementFontSizeCSS(e);
export const elementControlFontSizeCSS = e => (['em', '%'].includes(e.fontSizeUnit) ? '1em' : elementFontSizeCSS(e));
export const lengthCSS = (s, key) => {
  const unit = s[`${key}Unit`] || typographyDefaults[`${key}Unit`];
  return unit === 'vw' ? viewportLengthCSS(s[key]) : `${s[key]}${unit}`;
};
const viewportUnitPixels = s => Math.max(1, Number(previewViewportWidth(s)) || 1120) / 100;
export function sizePixels(s, key) {
  const unit = s[`${key}Unit`] || 'px';
  if (unit === 'vw') return s[key] * viewportUnitPixels(s);
  if (unit === '%') return (s[key] / 100) * (key === 'fontSize' ? 16 : sizePixels(s, 'fontSize'));
  return s[key] * (unit === 'px' ? 1 : unit === 'rem' || key === 'fontSize' ? 16 : sizePixels(s, 'fontSize'));
}
export function lengthBase(s, key, unit) {
  if (unit === '%')
    return (
      (key === 'fontSize'
        ? 16
        : spacingKeys.includes(key)
          ? sizePixels(s, spacingSizeKey(key))
          : sizePixels(s, 'fontSize')) / 100
    );
  if (unit === 'vw') return viewportUnitPixels(s);
  if (!['px', 'rem', 'em'].includes(unit)) return 1;
  if (unit === 'px') return 1;
  if (unit === 'rem') return 16;
  if (buttonLengthLimits[key]) return sizePixels(s, 'buttonSize');
  if (spacingKeys.includes(key)) return sizePixels(s, spacingSizeKey(key));
  return key === 'fontSize' ? 16 : sizePixels(s, 'fontSize');
}
export function lengthBounds(s, key) {
  const unit = s[`${key}Unit`] || typographyDefaults[`${key}Unit`];
  if (sizeLimits[key] && unit === 'vw') return [0.1, 100];
  if (sizeLimits[key] && unit === '%') return [1, 1000];
  if (spacingKeys.includes(key) && unit === '%') return [-10, 50];
  if (/^buttonPadding[XY]$/.test(key) && !['px', 'rem', 'em'].includes(unit)) return [0, 240];
  if (buttonLengthLimits[key])
    return unit === 'em'
      ? [0, 80]
      : buttonLengthLimits[key].map(value => roundLength(value / (unit === 'px' ? 1 : 16)));
  if (sizeLimits[key] && unit === 'em' && key !== 'fontSize') return [0.1, 12];
  if (sizeLimits[key]) return sizeLimits[key].map(value => roundLength(value / (unit === 'px' ? 1 : 16)));
  return unit === 'em' ? [-0.1, 0.5] : unit === 'rem' ? [-7.5, 37.5] : [-120, 600];
}
export function changeTypographyUnit(s, key, unit) {
  if (deviceSizeKeyParts(key)) return changeDeviceSizeUnit(s, key, unit);
  if (!lengthKeys.includes(key) || !lengthUnitsFor(key).includes(unit) || s[`${key}Unit`] === unit) return false;
  const convertible = Object.hasOwn(sizeLimits, key) ? fontSizeUnits : ['px', 'rem', 'em'];
  if (!convertible.includes(unit) || !convertible.includes(s[`${key}Unit`])) {
    s[`${key}Unit`] = unit;
    return true;
  }
  const pixels = s[key] * lengthBase(s, key, s[`${key}Unit`] || typographyDefaults[`${key}Unit`]);
  s[`${key}Unit`] = unit;
  const [min, max] = lengthBounds(s, key);
  s[key] = roundLength(Math.min(max, Math.max(min, pixels / lengthBase(s, key, unit))));
  return true;
}
// Older projects stored letter spacing in em, rem or %; a value without a unit was em.
const storedSpacingUnit = (input, key) =>
  ['px', 'rem', 'em', '%'].includes(input[`${key}Unit`]) ? input[`${key}Unit`] : input[key] === undefined ? 'px' : 'em';
export function normalizeTypography(s, input, defaults) {
  for (const key of lengthKeys)
    if (!lengthUnitsFor(key).includes(s[`${key}Unit`])) s[`${key}Unit`] = typographyDefaults[`${key}Unit`];
  // Sizes come first in lengthKeys, so letter spacing converts against normalized sizes.
  for (const key of lengthKeys) {
    const base = lengthBase(s, key, s[`${key}Unit`]);
    let fallback = defaults[key] / base;
    if (key === 'h3Size' && input.h3Size === undefined && input.h3SizeUnit === undefined)
      fallback = sizePixels(s, 'headingSize') * 0.6;
    const stored = typeof input[key] === 'number' && Number.isFinite(input[key]);
    let value = stored ? input[key] : fallback;
    if (stored && spacingKeys.includes(key) && storedSpacingUnit(input, key) !== 'px')
      value = Math.round(value * lengthBase(s, key, storedSpacingUnit(input, key)) * 100) / 100;
    const [min, max] = lengthBounds(s, key);
    s[key] = roundLength(Math.min(max, Math.max(min, value)));
  }
}
// In a preview the editor's own font size must not become the em reference.
export const bodyBaseCSS = s =>
  s.fontSizeUnit === 'em'
    ? `${s.fontSize}rem`
    : s.fontSizeUnit === '%'
      ? `${roundLength(s.fontSize / 100)}rem`
      : lengthCSS(s, 'fontSize');
export const previewParentCSS = (s, key) => (key === 'fontSize' ? '1rem' : bodyBaseCSS(s));
