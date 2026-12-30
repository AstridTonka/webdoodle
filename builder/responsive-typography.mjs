import {t} from './i18n.mjs';
import {headingSizeKey, lengthCSS, bodyBaseCSS, fontSizeUnits, deviceTypography} from './typography.mjs';
import {pageBackgroundDeviceStyle} from './page-background.mjs';

export const typographySizeRoles = [
  ['fontSize', t('Fließtext')],
  ...[1, 2, 3, 4, 5, 6].map(level => [headingSizeKey(level), `H${level}`]),
  ['buttonSize', 'Buttons']
];
export const responsiveTypographyDefaults = Object.fromEntries(
  typographySizeRoles.flatMap(([key]) =>
    ['Tablet', 'Mobile'].flatMap(device => [
      [key + device, 0],
      [key + device + 'Unit', 'px']
    ])
  )
);
export function normalizeResponsiveTypography(input = {}) {
  return Object.fromEntries(
    Object.keys(responsiveTypographyDefaults).map(key => [
      key,
      key.endsWith('Unit')
        ? fontSizeUnits.includes(input[key])
          ? input[key]
          : 'px'
        : Number.isFinite(input[key])
          ? Math.round(Math.min(300, Math.max(0, input[key])) * 1000) / 1000
          : 0
    ])
  );
}
export function typographyForDevice(settings, device = 'desktop') {
  const suffix = device === 'tablet' ? 'Tablet' : device === 'mobile' ? 'Mobile' : '';
  return deviceTypography({...settings, ...normalizeResponsiveTypography(settings)}, suffix);
}
export function responsiveTypographyStyle(settings, device) {
  const sizes = normalizeResponsiveTypography(settings),
    view = typographyForDevice(settings, device),
    suffix = device === 'tablet' ? 'Tablet' : device === 'mobile' ? 'Mobile' : '';
  if (!suffix) return '';
  const values = {};
  for (const [key] of typographySizeRoles) {
    if (!sizes[key + suffix]) continue;
    const size = lengthCSS(view, key);
    if (key === 'fontSize')
      Object.assign(values, {
        '--body-size': size,
        '--body-text-size': ['em', '%'].includes(view.fontSizeUnit) ? '1em' : size,
        '--body-absolute-size': bodyBaseCSS(view)
      });
    else if (key === 'buttonSize') Object.assign(values, {'--button-size': size, '--button-size-default': size});
    else {
      const level = key === 'heroSize' ? 1 : key === 'headingSize' ? 2 : Number(key[1]);
      values[`--h${level}-size`] = size;
      if (level <= 2) values[`--h${level}-device-size`] = size;
    }
  }
  return (
    Object.entries(values)
      .map(([key, value]) => `${key}:${value}!important;`)
      .join('') + pageBackgroundDeviceStyle(settings, suffix)
  );
}
export function responsiveTypographyCSS(settings) {
  return [
    ['tablet', '(min-width:761px) and (max-width:1024px)'],
    ['mobile', '(max-width:760px)']
  ]
    .map(([device, query]) => {
      const style = responsiveTypographyStyle(settings, device);
      return style ? `@media ${query}{#website-root{${style}}}` : '';
    })
    .join('\n');
}
