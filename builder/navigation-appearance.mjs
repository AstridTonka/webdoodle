import {parseColor, hexColor} from './colors.mjs';

export const navigationAppearanceDefaults = {
  iconColor: '',
  iconHoverColor: '',
  iconSize: 0,
  linkHoverBackground: '',
  submenuBackground: {
    type: 'inherit',
    color: '#ffffff',
    color2: '#e8e3fa',
    angle: 135,
    gradientMode: 'linear',
    stops: [],
    image: '',
    position: 'center',
    overlay: '#000000',
    opacity: 0
  },
  submenuTextColor: '',
  submenuHoverColor: '',
  submenuIconColor: '',
  submenuIconHoverColor: '',
  submenuFontSize: 0,
  submenuIconSize: 0,
  submenuHoverBackground: '',
  submenuWidth: 240,
  submenuPadding: 20,
  submenuMegaPadding: 28,
  submenuGap: 12,
  submenuRadius: -1,
  submenuItemPaddingX: 0,
  submenuItemPaddingY: 5,
  submenuItemRadius: 0,
  submenuBorderWidth: 0,
  submenuBorderColor: '',
  submenuShadow: 'soft'
};
export const navigationAppearanceNumbers = {
  iconSize: [0, 96],
  submenuFontSize: [0, 96],
  submenuIconSize: [0, 96],
  submenuWidth: [160, 800],
  submenuPadding: [0, 100],
  submenuMegaPadding: [0, 100],
  submenuGap: [0, 80],
  submenuRadius: [-1, 80],
  submenuItemPaddingX: [0, 60],
  submenuItemPaddingY: [0, 60],
  submenuItemRadius: [0, 60],
  submenuBorderWidth: [0, 20]
};
export const navigationAppearanceColors = [
  'iconColor',
  'iconHoverColor',
  'linkHoverBackground',
  'submenuTextColor',
  'submenuHoverColor',
  'submenuIconColor',
  'submenuIconHoverColor',
  'submenuHoverBackground',
  'submenuBorderColor'
];
export function normalizeNavItemAppearance(item) {
  const result = {};
  for (const key of ['iconColor', 'iconHoverColor']) if (parseColor(item[key])) result[key] = hexColor(item[key]);
  for (const key of ['fontSize', 'iconSize'])
    if (Number.isFinite(item[key]) && item[key] > 0) result[key] = Math.max(8, Math.min(96, Math.round(item[key])));
  return result;
}
export function navItemAppearanceCSS(item) {
  const value = normalizeNavItemAppearance(item);
  return [
    ['iconColor', 'icon'],
    ['iconHoverColor', 'icon-hover'],
    ['fontSize', 'font-size'],
    ['iconSize', 'icon-size']
  ]
    .filter(([key]) => Object.hasOwn(value, key))
    .map(([key, token]) => `--nav-item-${token}:${value[key]}${key.endsWith('Size') ? 'px' : ''}`)
    .join(';');
}
