import {t} from './i18n.mjs';
import {hexColor, parseColor} from './colors.mjs';
import {gradientCSS, normalizeGradientStops} from './gradients.mjs';

export const boxSides = [
  ['Top', t('Oben')],
  ['Right', t('Rechts')],
  ['Bottom', t('Unten')],
  ['Left', t('Links')]
];
export const spacingUnits = ['px', 'rem', 'em', '%', 'vw', 'vh', 'vmin', 'vmax'];
export const isSpacingValue = key => /^(padding(?:Top|Right|Bottom|Left)?|margin(?:Top|Right|Bottom|Left))$/.test(key);
export const spacingValue = (input, key, max = 240, fallback = 0) =>
  Number.isFinite(Number(input[key]))
    ? Math.round(Math.max(0, Math.min(max, Number(input[key]))) * 1000) / 1000
    : fallback;
export const spacingLength = (input, key) =>
  `${spacingValue(input, key)}${spacingUnits.includes(input[`${key}Unit`]) ? input[`${key}Unit`] : 'px'}`;
const integer = (value, min, max, fallback = 0) =>
  Number.isFinite(Number(value)) ? Math.max(min, Math.min(max, Math.round(Number(value)))) : fallback;
const styles = ['solid', 'dashed', 'dotted', 'double', 'none'];
export function frameDefaults(prefix = 'frame') {
  return {
    [`${prefix}Enabled`]: false,
    [`${prefix}Mode`]: 'all',
    [`${prefix}Width`]: 1,
    [`${prefix}Style`]: 'solid',
    [`${prefix}Color`]: '#dedce5',
    [`${prefix}Paint`]: 'color',
    [`${prefix}GradientMode`]: 'linear',
    [`${prefix}GradientStart`]: '#7764df',
    [`${prefix}GradientEnd`]: '#df62be',
    [`${prefix}GradientAngle`]: 135,
    [`${prefix}GradientStops`]: [],
    ...Object.fromEntries(
      boxSides.flatMap(([side]) => [
        [`${prefix}${side}Width`, 1],
        [`${prefix}${side}Style`, 'solid'],
        [`${prefix}${side}Color`, '#dedce5']
      ])
    )
  };
}
export const spacingDefaults = {
  paddingMode: 'all',
  paddingUnit: 'px',
  ...Object.fromEntries(
    boxSides.flatMap(([side]) => [
      [`padding${side}`, 0],
      [`padding${side}Unit`, 'px'],
      [`margin${side}`, 0],
      [`margin${side}Unit`, 'px']
    ])
  )
};
export function normalizeFrame(input, prefix = 'frame') {
  const result = frameDefaults(prefix);
  result[`${prefix}Enabled`] = input[`${prefix}Enabled`] === true;
  result[`${prefix}Mode`] = input[`${prefix}Mode`] === 'sides' ? 'sides' : 'all';
  for (const side of ['', ...boxSides.map(([side]) => side)]) {
    const key = `${prefix}${side}`;
    result[`${key}Width`] = integer(input[`${key}Width`] ?? 1, 0, 40, 1);
    result[`${key}Style`] = styles.includes(input[`${key}Style`]) ? input[`${key}Style`] : 'solid';
    result[`${key}Color`] = hexColor(input[`${key}Color`], '#dedce5');
  }
  result[`${prefix}Paint`] = input[`${prefix}Paint`] === 'gradient' ? 'gradient' : 'color';
  result[`${prefix}GradientMode`] = input[`${prefix}GradientMode`] === 'radial' ? 'radial' : 'linear';
  result[`${prefix}GradientAngle`] = integer(input[`${prefix}GradientAngle`] ?? 135, 0, 360, 135);
  result[`${prefix}GradientStart`] = hexColor(input[`${prefix}GradientStart`], '#7764df');
  result[`${prefix}GradientEnd`] = hexColor(input[`${prefix}GradientEnd`], '#df62be');
  result[`${prefix}GradientStops`] = normalizeGradientStops(input[`${prefix}GradientStops`]);
  if (result[`${prefix}GradientStops`].length) {
    result[`${prefix}GradientStart`] = result[`${prefix}GradientStops`][0].color;
    result[`${prefix}GradientEnd`] = result[`${prefix}GradientStops`].at(-1).color;
  }
  return result;
}
export function normalizeSpacing(input) {
  const result = {...spacingDefaults, paddingMode: input.paddingMode === 'sides' ? 'sides' : 'all'};
  for (const key of ['padding', ...boxSides.flatMap(([side]) => [`padding${side}`, `margin${side}`])]) {
    result[`${key}Unit`] = spacingUnits.includes(input[`${key}Unit`]) ? input[`${key}Unit`] : 'px';
    if (key !== 'padding') result[key] = spacingValue(input, key);
  }
  return result;
}
export function frameCSS(input, prefix = 'frame', {variable = '', reset = false} = {}) {
  const f = normalizeFrame(input, prefix),
    enabled = f[`${prefix}Enabled`];
  if (!enabled && !reset) return '';
  const gradient = enabled && f[`${prefix}Paint`] === 'gradient',
    token = variable || 'frame';
  const widths = boxSides.map(([side]) => f[`${prefix}${f[`${prefix}Mode`] === 'sides' ? side : ''}Width`]);
  let css = boxSides
    .map(([side], index) => {
      const key = `${prefix}${f[`${prefix}Mode`] === 'sides' ? side : ''}`,
        value = enabled
          ? gradient
            ? `${widths[index]}px solid transparent`
            : `${f[`${key}Width`]}px ${f[`${key}Style`]} ${f[`${key}Color`]}`
          : variable
            ? 'inherit'
            : 'none';
      return `${variable ? `--${variable}-${side.toLowerCase()}` : `border-${side.toLowerCase()}`}:${value};`;
    })
    .join('');
  if (gradient)
    css +=
      `--${token}-gradient-content:'';--${token}-gradient:${gradientCSS({mode: f[`${prefix}GradientMode`], start: f[`${prefix}GradientStart`], end: f[`${prefix}GradientEnd`], angle: f[`${prefix}GradientAngle`], stops: f[`${prefix}GradientStops`]})};--${token}-gradient-widths:${widths.map(width => `${width}px`).join(' ')};` +
      boxSides.map(([side], index) => `--${token}-gradient-${side.toLowerCase()}:${widths[index]}px;`).join('');
  else if (variable && enabled) css += `--${token}-gradient-content:none;--${token}-gradient:none;`;
  else if (variable && reset) css += `--${token}-gradient-content:inherit;--${token}-gradient:inherit;`;
  else if (reset && !variable) css += '--frame-gradient-content:none;--frame-gradient:none;';
  return css;
}
export function paddingCSS(input) {
  return input.paddingMode === 'sides'
    ? boxSides.map(([side]) => spacingLength(input, `padding${side}`)).join(' ')
    : spacingLength(input, 'padding');
}
export function marginCSS(input, {reset = false} = {}) {
  return reset || boxSides.some(([side]) => input[`margin${side}`])
    ? `margin:${boxSides.map(([side]) => spacingLength(input, `margin${side}`)).join(' ')};`
    : '';
}
export const boxResponsiveFields = {
  paddingMode: ['all', 'sides'],
  paddingUnit: spacingUnits,
  ...Object.fromEntries(
    boxSides.flatMap(([side]) => [
      [`padding${side}`, [0, 240]],
      [`padding${side}Unit`, spacingUnits],
      [`margin${side}`, [0, 240]],
      [`margin${side}Unit`, spacingUnits]
    ])
  ),
  frameEnabled: 'boolean',
  frameMode: ['all', 'sides'],
  framePaint: ['color', 'gradient'],
  frameGradientMode: ['linear', 'radial'],
  frameGradientStart: 'color',
  frameGradientEnd: 'color',
  frameGradientAngle: [0, 360],
  frameGradientStops: 'stops',
  ...Object.fromEntries(
    ['', ...boxSides.map(([side]) => side)].flatMap(side => [
      [`frame${side}Width`, [0, 40]],
      [`frame${side}Style`, styles],
      [`frame${side}Color`, 'color']
    ])
  )
};
export function isBoxColor(key) {
  return /^frame(?:Top|Right|Bottom|Left)?Color$/.test(key);
}
export function validBoxValue(key, value) {
  return isBoxColor(key) ? Boolean(parseColor(value)) : true;
}
