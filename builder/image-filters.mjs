import {t} from './i18n.mjs';
export const imageFilterOptions = [
  ['imageSaturation', t('Sättigung'), 100, 0, 300, 1, '%', 'saturate'],
  ['imageGrayscale', t('Schwarzweiß'), 0, 0, 100, 1, '%', 'grayscale'],
  ['imageBrightness', t('Helligkeit'), 100, 0, 300, 1, '%', 'brightness'],
  ['imageContrast', t('Kontrast'), 100, 0, 300, 1, '%', 'contrast'],
  ['imageSepia', t('Sepia'), 0, 0, 100, 1, '%', 'sepia'],
  ['imageBlur', t('Unschärfe'), 0, 0, 30, 0.1, 'px', 'blur'],
  ['imageHueRotate', t('Farbton'), 0, 0, 360, 1, 'deg', 'hue-rotate'],
  ['imageInvert', t('Farben umkehren'), 0, 0, 100, 1, '%', 'invert'],
  ['imageOpacity', t('Deckkraft'), 100, 0, 100, 1, '%', 'opacity']
];
export const imageFilterDefaults = Object.fromEntries(imageFilterOptions.map(([key, , value]) => [key, value]));
export const imageFilterFields = Object.fromEntries(imageFilterOptions.map(([key, , , min, max]) => [key, [min, max]]));
export const imageFilterPresets = {
  original: {...imageFilterDefaults},
  grayscale: {...imageFilterDefaults, imageGrayscale: 100},
  sepia: {...imageFilterDefaults, imageSepia: 85},
  vivid: {...imageFilterDefaults, imageSaturation: 140, imageContrast: 115}
};
export const supportsImageFilters = e =>
  ['image', 'slider', 'html-figure', 'html-picture', 'html-svg', 'html-map', 'html-area', 'input-image'].includes(
    e?.type
  );
export function normalizeImageFilters(input = {}) {
  return Object.fromEntries(
    imageFilterOptions.map(([key, , fallback, min, max]) => [
      key,
      Number.isFinite(input[key]) ? Math.round(Math.max(min, Math.min(max, input[key])) * 1000) / 1000 : fallback
    ])
  );
}
export function imageFilterValue(input) {
  const values = normalizeImageFilters(input);
  return imageFilterOptions
    .filter(([key, , fallback]) => values[key] !== fallback)
    .map(([key, , , , , , unit, fn]) => `${fn}(${values[key]}${unit})`)
    .join(' ');
}
export function imageFilterStyle(input) {
  if (!supportsImageFilters(input)) return '';
  const value = imageFilterValue(input);
  return `--image-filter:${value || 'none'};--image-filter-active:${value || 'brightness(1)'};`;
}
