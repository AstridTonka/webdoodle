// Shared CSS lengths for spacing controls, normalization and export.
export const distanceUnits = ['px', 'rem', 'em', 'vw', '%', 'vh', 'vmin', 'vmax'];
export const distanceKeys = [
  'gap',
  'paddingX',
  'paddingY',
  'menuGap',
  'menuPadding',
  'submenuGap',
  'submenuPadding',
  'submenuMegaPadding',
  'submenuItemPaddingX',
  'submenuItemPaddingY',
  'containerGap',
  'containerRowGap',
  'cellGap',
  'galleryGap',
  'sliderDotGap',
  'sliderCaptionInset',
  'sliderCaptionPadding',
  'newsGap',
  'newsCardPadding',
  'formGap',
  'formFieldPadding',
  'buttonPaddingX',
  'buttonPaddingY',
  'listItemGap',
  'listIndent',
  'tableCellPadding',
  'mediaControlPadding',
  'lineSpaceBefore',
  'lineSpaceAfter',
  // Radii, sizes and widths that only end up in CSS. Values without a stored unit stay px.
  'formFieldRadius',
  'newsCardRadius',
  'newsImageHeight',
  'mediaControlRadius',
  'mediaControlSize',
  'sliderArrowSize',
  'sliderDotSize',
  'galleryRadius',
  'galleryThumbSize',
  'galleryBorderWidth',
  'sliderTitleSize',
  'sliderTextSize',
  'sliderCaptionRadius',
  'lineThickness',
  'barHeight',
  'containerMaxWidth',
  'iconSize'
];
export const isDistanceKey = key => distanceKeys.includes(key);
export const distanceUnit = (input, key) =>
  distanceUnits.includes(input?.[key + 'Unit']) ? input[key + 'Unit'] : 'px';
export const distanceBounds = (min, max, unit) =>
  unit === 'px' ? [min, max] : [Math.min(0, min), Math.max(max, ['rem', 'em'].includes(unit) ? 10 : 100)];
export function distanceNumber(input, key, min, max, fallback = 0) {
  if (!Number.isFinite(Number(input?.[key])) || input[key] === null || input[key] === '') return fallback;
  const [low, high] = distanceBounds(min, max, distanceUnit(input, key));
  return Math.round(Math.max(low, Math.min(high, Number(input[key]))) * 1000) / 1000;
}
export function copyDistanceUnits(result, input, keys = distanceKeys) {
  for (const key of keys) if (Object.hasOwn(input || {}, key + 'Unit')) result[key + 'Unit'] = distanceUnit(input, key);
  return result;
}
export function addDistanceRules(fields) {
  for (const key of Object.keys(fields)) if (isDistanceKey(key)) fields[key + 'Unit'] = distanceUnits;
  return fields;
}
export function distanceCSS(input, key, fallback = 0) {
  const value = Number.isFinite(input?.[key]) ? input[key] : fallback;
  return `${Math.round(Math.max(0, Math.min(10000, value)) * 1000) / 1000}${distanceUnit(input, key)}`;
}
