import {t} from './i18n.mjs';
export const cornerNames = [
  ['TopLeft', t('Oben links')],
  ['TopRight', t('Oben rechts')],
  ['BottomRight', t('Unten rechts')],
  ['BottomLeft', t('Unten links')]
];
export const cornerGrid = [cornerNames[0], cornerNames[1], cornerNames[3], cornerNames[2]];
export const cornerDefaults = {
  radiusMode: 'all',
  ...Object.fromEntries(cornerNames.map(([corner]) => [`radius${corner}`, 0]))
};
export function normalizeCorners(input) {
  const result = {radiusMode: input.radiusMode === 'individual' ? 'individual' : 'all'};
  for (const [corner] of cornerNames) {
    const key = `radius${corner}`,
      value = input[key];
    result[key] = Math.round(
      Math.max(
        0,
        Math.min(
          80,
          typeof value === 'number' && Number.isFinite(value) ? value : Number.isFinite(input.radius) ? input.radius : 0
        )
      )
    );
  }
  return result;
}
export function cornerCSS(value) {
  return value.radiusMode === 'individual'
    ? cornerNames.map(([corner]) => `${Math.max(0, Math.min(80, Number(value[`radius${corner}`]) || 0))}px`).join(' ')
    : `${Math.max(0, Math.min(80, Number(value.radius) || 0))}px`;
}
