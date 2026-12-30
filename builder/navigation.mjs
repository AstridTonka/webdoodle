import {t} from './i18n.mjs';
import {distanceCSS, distanceNumber, isDistanceKey} from './distance-units.mjs';
import {
  navigationAppearanceDefaults,
  navigationAppearanceNumbers,
  navigationAppearanceColors,
  normalizeNavItemAppearance,
  navItemAppearanceCSS
} from './navigation-appearance.mjs';
import {normalizeNavTree, navParent} from './navigation-tree.mjs';
import {newsPostURL} from './news.mjs';
import {navigationFontVariables} from './navigation-fonts.mjs';
import {gradientCSS, normalizeGradientStops} from './gradients.mjs';
import {hexColor, parseColor, withAlpha} from './colors.mjs';
import {cornerNames} from './corners.mjs';
import {normalizeButtonIcon, buttonContents} from './button-icons.mjs';
import {normalizeNavigationIcon, renderNavigationIcon} from './navigation-icons.mjs';
import {frameDefaults, normalizeFrame, frameCSS, spacingUnits, spacingValue, spacingLength} from './box-model.mjs';
import {renderChromeRows} from './site-chrome.mjs';
import {renderSiteSearch} from './site-search.mjs';
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
const text = (value, fallback = '', max = 100) => (typeof value === 'string' ? value.slice(0, max) : fallback);
const number = (value, min, max, fallback) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : fallback;
const choice = (value, choices, fallback) => (choices.includes(value) ? value : fallback);
const copy = value => JSON.parse(JSON.stringify(value));
export const defaultNavBackground = {
  type: 'solid',
  color: '#ffffff',
  color2: '#e8e3fa',
  angle: 135,
  gradientMode: 'linear',
  stops: [],
  image: '',
  position: 'center',
  overlay: '#000000',
  opacity: 0
};
export const defaultNavigation = {
  ...navigationAppearanceDefaults,
  ...frameDefaults(),
  ...frameDefaults('menuFrame'),
  ...frameDefaults('toggleFrame'),
  ...frameDefaults('closeFrame'),
  toggleRadiusMode: 'all',
  closeRadiusMode: 'all',
  ...Object.fromEntries(
    cornerNames.flatMap(([corner]) => [
      [`toggleRadius${corner}`, 10],
      [`closeRadius${corner}`, 10]
    ])
  ),
  submenuStyle: 'flyout',
  megaColumns: 3,
  paddingXUnit: 'px',
  paddingYUnit: 'px',
  menuPaddingUnit: 'px',
  mode: 'auto',
  items: [],
  desktopDisplay: 'links',
  tabletDisplay: 'toggle',
  mobileDisplay: 'toggle',
  openStyle: 'right',
  sticky: false,
  hideOnScroll: false,
  background: {...defaultNavBackground},
  menuBackground: {...defaultNavBackground},
  textColor: '',
  hoverColor: '',
  fontSize: 14,
  fontFamily: 'body',
  fontWeight: '600',
  gap: 24,
  paddingX: 32,
  paddingY: 20,
  logoWidth: 180,
  logoHeight: 40,
  logoScale: 100,
  align: 'right',
  menuTextColor: '',
  menuHoverColor: '',
  menuFontSize: 28,
  menuGap: 22,
  menuPadding: 40,
  menuWidth: 380,
  menuRadius: 16,
  menuAlign: 'left',
  menuVerticalAlign: 'center',
  backdropColor: '#171321',
  backdropOpacity: 45,
  toggleStyle: 'hamburger',
  toggleImage: '',
  toggleImageScale: 100,
  toggleLabel: t('Menü'),
  toggleShowLabel: false,
  toggleColor: '',
  toggleBackground: '',
  toggleHoverColor: '',
  toggleHoverBackground: '',
  toggleHoverBorderColor: '',
  toggleSize: 44,
  toggleRadius: 10,
  toggleBorder: 0,
  toggleBorderColor: '',
  closeColor: '',
  closeBackground: '',
  closeHoverBackground: '',
  closeHoverBorderColor: '',
  closeSize: 44,
  closeFontSize: 30,
  closeRadius: 10,
  closeBorder: 0,
  closeBorderColor: '',
  responsive: {}
};
const numeric = {
  ...navigationAppearanceNumbers,
  megaColumns: [2, 6],
  fontSize: [10, 40],
  gap: [0, 80],
  paddingX: [0, 120],
  paddingY: [0, 80],
  logoWidth: [32, 800],
  logoHeight: [8, 300],
  logoScale: [25, 300],
  menuFontSize: [12, 96],
  menuGap: [0, 80],
  menuPadding: [0, 120],
  menuWidth: [220, 800],
  menuRadius: [0, 80],
  backdropOpacity: [0, 95],
  toggleSize: [28, 100],
  toggleImageScale: [25, 500],
  toggleRadius: [0, 300],
  ...Object.fromEntries(cornerNames.map(([corner]) => [`toggleRadius${corner}`, [0, 300]])),
  toggleBorder: [0, 8],
  closeSize: [28, 160],
  closeFontSize: [12, 96],
  closeRadius: [0, 300],
  closeBorder: [0, 8],
  ...Object.fromEntries(cornerNames.map(([corner]) => ['closeRadius' + corner, [0, 300]]))
};
const colors = [
  ...navigationAppearanceColors,
  'textColor',
  'hoverColor',
  'menuTextColor',
  'menuHoverColor',
  'backdropColor',
  'toggleColor',
  'toggleBackground',
  'toggleHoverColor',
  'toggleHoverBackground',
  'toggleHoverBorderColor',
  'toggleBorderColor',
  'closeColor',
  'closeBackground',
  'closeHoverBackground',
  'closeHoverBorderColor',
  'closeBorderColor'
];
const choices = {
  ...Object.fromEntries(
    Object.keys(numeric)
      .filter(isDistanceKey)
      .map(key => [key + 'Unit', spacingUnits])
  ),
  fontFamily: Object.keys(navigationFontVariables),
  submenuShadow: ['none', 'soft', 'strong'],
  submenuStyle: ['flyout', 'mega'],
  paddingXUnit: spacingUnits,
  paddingYUnit: spacingUnits,
  menuPaddingUnit: spacingUnits,
  openStyle: ['fullscreen', 'dropdown', 'left', 'right'],
  fontWeight: ['400', '500', '600', '700'],
  align: ['left', 'center', 'right'],
  menuAlign: ['left', 'center', 'right'],
  menuVerticalAlign: ['top', 'center', 'bottom'],
  toggleRadiusMode: ['all', 'individual', 'round'],
  closeRadiusMode: ['all', 'individual', 'round'],
  toggleStyle: ['hamburger', 'dots', 'plus', 'text', 'image']
};
export const navResponsiveKeys = [
  ...Object.keys(numeric),
  ...colors,
  ...Object.keys(choices),
  'background',
  'menuBackground',
  'submenuBackground',
  'toggleImage',
  'toggleLabel',
  'toggleShowLabel',
  ...Object.keys(frameDefaults()),
  ...Object.keys(frameDefaults('menuFrame')),
  ...Object.keys(frameDefaults('toggleFrame')),
  ...Object.keys(frameDefaults('closeFrame'))
];
export const newNavigation = () => copy(defaultNavigation);
function background(value = {}, image, inherit = false) {
  if (!value || typeof value !== 'object') value = {};
  return {
    type: choice(
      value.type,
      ['solid', 'gradient', 'image', 'transparent', ...(inherit ? ['inherit'] : [])],
      inherit ? 'inherit' : 'solid'
    ),
    color: value.color === '' ? '' : hexColor(value.color, defaultNavBackground.color),
    color2: value.color2 === '' ? '' : hexColor(value.color2, defaultNavBackground.color2),
    angle: number(value.angle, 0, 360, 135),
    gradientMode: choice(value.gradientMode, ['linear', 'radial'], 'linear'),
    stops: normalizeGradientStops(value.stops),
    image: image(value.image || ''),
    position: choice(value.position, ['center', 'top', 'bottom'], 'center'),
    overlay: hexColor(value.overlay, '#000000'),
    opacity: number(value.opacity, 0, 95, 0)
  };
}
export function normalizeNavigation(
  input,
  pages,
  {image = value => (/^data:image\/(png|jpeg|webp|gif|avif);base64,[a-z\d+/=]+$/i.test(value) ? value : '')} = {}
) {
  const raw = input && typeof input === 'object' ? input : {},
    result = newNavigation();
  Object.assign(
    result,
    normalizeFrame(raw),
    normalizeFrame(raw, 'menuFrame'),
    normalizeFrame(raw, 'toggleFrame'),
    normalizeFrame(raw, 'closeFrame')
  );
  result.mode = raw.mode === 'custom' ? 'custom' : 'auto';
  result.sticky = raw.sticky === true;
  result.hideOnScroll = result.sticky && raw.hideOnScroll === true;
  for (const device of ['desktop', 'tablet', 'mobile'])
    result[`${device}Display`] = choice(
      raw[`${device}Display`],
      ['links', 'toggle'],
      defaultNavigation[`${device}Display`]
    );
  for (const [key, range] of Object.entries(numeric))
    result[key] =
      isDistanceKey(key) && !['paddingX', 'paddingY', 'menuPadding'].includes(key)
        ? distanceNumber(raw, key, ...range, defaultNavigation[key])
        : ['paddingX', 'paddingY', 'menuPadding'].includes(key)
          ? spacingValue(
              raw,
              key,
              spacingUnits.includes(raw[key + 'Unit']) && raw[key + 'Unit'] !== 'px' ? 240 : range[1],
              defaultNavigation[key]
            )
          : number(raw[key], ...range, defaultNavigation[key]);
  for (const key of colors) result[key] = raw[key] === '' ? '' : hexColor(raw[key], defaultNavigation[key]);
  for (const [key, values] of Object.entries(choices))
    if (Object.hasOwn(defaultNavigation, key) || Object.hasOwn(raw, key))
      result[key] = choice(raw[key], values, defaultNavigation[key] || 'px');
  for (const key of ['background', 'menuBackground', 'submenuBackground'])
    result[key] = background(raw[key], image, key === 'submenuBackground');
  result.toggleImage = image(raw.toggleImage || '');
  result.toggleLabel = text(raw.toggleLabel, 'Menü', 50) || 'Menü';
  result.toggleShowLabel = raw.toggleShowLabel === true;
  for (const key of navResponsiveKeys.filter(key => key.startsWith('close'))) {
    const previous = key.replace(/^close/, 'toggle');
    if (!Object.hasOwn(raw, key) && Object.hasOwn(result, previous)) result[key] = copy(result[previous]);
  }
  result.items = normalizeNavItems(raw.items);
  for (const device of ['tablet', 'mobile']) {
    const value = raw.responsive?.[device];
    if (!value || typeof value !== 'object') continue;
    const normalized = normalizeNavigation({...raw, ...value, responsive: {}}, pages, {image});
    const own = {};
    for (const key of navResponsiveKeys)
      if (
        Object.hasOwn(value, key) ||
        (key.startsWith('close') && !Object.hasOwn(raw, key) && Object.hasOwn(value, key.replace(/^close/, 'toggle')))
      )
        own[key] = normalized[key];
    if (Object.keys(own).length) result.responsive[device] = own;
  }
  return result;
}
// Menu entries (pages, sections, posts, external links) as used by the main menu and own menus.
export function normalizeNavItems(input) {
  const used = new Set(),
    items = (Array.isArray(input) ? input : []).slice(0, 100).map((item, index) => {
    if (!item || typeof item !== 'object') item = {};
    let id = /^[\w-]{1,80}$/.test(item.id || '') ? item.id : `nav-${index + 1}`;
    while (used.has(id)) id += '-2';
    used.add(id);
    const href = text(item.href, '', 2000).trim();
    return {
      ...normalizeNavItemAppearance(item),
      id,
      type: choice(item.type, ['page', 'section', 'post', 'external'], 'page'),
      pageId: text(item.pageId),
      sectionId: text(item.sectionId),
      label: text(item.label),
      href: /^(https?:\/\/[^\s<>"']+|mailto:[^\s<>"']+|tel:[+\d() -]+)$/i.test(href) ? href : '',
      appearance: item.appearance === 'button' ? 'button' : 'link',
      newTab: item.newTab === true,
      buttonIcon: normalizeButtonIcon(item.buttonIcon),
      buttonIconPosition: item.buttonIconPosition === 'before' ? 'before' : 'after',
      ...(item.parentId ? {parentId: text(item.parentId)} : {}),
      ...(item.postId ? {postId: text(item.postId)} : {}),
      ...(normalizeNavigationIcon(item.icon) ? {icon: normalizeNavigationIcon(item.icon)} : {}),
      ...(item.description ? {description: text(item.description, '', 300)} : {}),
      ...(['flyout', 'mega'].includes(item.submenuStyle) ? {submenuStyle: item.submenuStyle} : {}),
      ...(item.columnSpan ? {columnSpan: number(item.columnSpan, 1, 6, 1)} : {})
    };
  });
  normalizeNavTree(items);
  return items;
}
// Further menus besides the main menu, e.g. a footer menu with “Datenschutz” and “Impressum”.
export const maxExtraMenus = 8;
// The contact section of the page templates (German or English studio) gets the menu button.
const contactAnchor = section => ['kontakt', 'contact'].includes(section.anchor);
export function normalizeExtraMenus(input) {
  const ids = new Set();
  return (Array.isArray(input) ? input : [])
    .filter(menu => menu && typeof menu === 'object')
    .slice(0, maxExtraMenus)
    .map((menu, index) => {
      let id = /^[\w-]{1,40}$/.test(menu.id || '') ? menu.id : `menu-${index + 1}`;
      while (ids.has(id)) id += '-2';
      ids.add(id);
      return {id, name: text(menu.name, '', 40).trim() || t('Menü') + ' ' + (index + 2), items: normalizeNavItems(menu.items)};
    });
}
// The entries of a menu: '' is the main menu, otherwise an own menu by id.
export const menuItems = (project, menuId = '') =>
  menuId ? project.menus?.find(menu => menu.id === menuId)?.items || [] : navigationItems(project);
export const navigationView = (nav, device = 'desktop') => ({...nav, ...nav.responsive?.[device]});
export function setNavigationValue(nav, device, path, value) {
  const [key, child] = path.split('.');
  if (
    !(Object.hasOwn(defaultNavigation, key) || (key.endsWith('Unit') && isDistanceKey(key.slice(0, -4)))) ||
    ['items', 'responsive', 'mode'].includes(key)
  )
    return;
  const scoped = device !== 'desktop' && navResponsiveKeys.includes(key);
  let target = nav;
  if (scoped) {
    nav.responsive ??= {};
    nav.responsive[device] ??= {};
    target = nav.responsive[device];
  }
  if (child) {
    if (
      !['background', 'menuBackground', 'submenuBackground'].includes(key) ||
      !Object.hasOwn(defaultNavBackground, child)
    )
      return;
    target[key] = {...navigationView(nav, device)[key], ...target[key], [child]: value};
  } else target[key] = value;
}
export function sectionAnchor(page, section) {
  const used = new Set();
  for (const entry of page.sections) {
    const fallback = `section-${entry.id}`;
    let anchor = entry.anchor || fallback;
    if (used.has(anchor)) anchor = fallback;
    let suffix = 2;
    while (used.has(anchor)) anchor = `${fallback}-${suffix++}`;
    used.add(anchor);
    if (entry.id === section.id) return anchor;
  }
  return `section-${section.id}`;
}
export const legalPage = page =>
  /^(datenschutz|impressum|privacy|imprint|agb|legal)/i.test(page?.slug || '') ||
  /^(datenschutz|impressum|agb)/i.test(page?.name || '');
// With the automatic menu, imprint and privacy policy move to the footer: they stay reachable from every
// page without filling the main menu. Without a footer they stay in the menu.
export function automaticLegalPages(project) {
  if (project.navigation?.mode === 'custom' || project.settings?.siteFooterEnabled === false) return [];
  return project.pages.filter((page, index) => index > 0 && !page.translationOf && legalPage(page));
}
// The automatic menu stays short: the content pages, and on the start page at most six sections, without
// the first one (the top of the page) and without the contact section, which gets its own button.
export const automaticSectionLimit = 6;
export function automaticNavigation(project) {
  const legal = new Set(automaticLegalPages(project)),
    pages = project.pages.filter(page => !legal.has(page)),
    home = project.pages[0],
    items = [];
  if (pages.length > 1)
    for (const p of pages)
      items.push({
        id: `page-${p.id}`,
        type: 'page',
        pageId: p.id,
        sectionId: '',
        label: '',
        href: '',
        appearance: 'link',
        newTab: false
      });
  for (const s of home.sections.filter((s, index) => s.anchor && !contactAnchor(s) && (index > 0 || home.sections.length === 1)).slice(0, automaticSectionLimit))
    items.push({
      id: `section-${s.id}`,
      type: 'section',
      pageId: home.id,
      sectionId: s.id,
      label: '',
      href: '',
      appearance: 'link',
      newTab: false
    });
  const contact = project.pages.find(p => p.sections.some(contactAnchor));
  if (contact)
    items.push({
      id: 'contact-button',
      type: 'section',
      pageId: contact.id,
      sectionId: contact.sections.find(contactAnchor).id,
      label: t('Lass uns sprechen'),
      href: '',
      appearance: 'button',
      newTab: false
    });
  return items;
}
export const navigationItems = project =>
  project.navigation?.mode === 'custom' ? project.navigation.items : automaticNavigation(project);
export function resolveNavItem(project, current, item) {
  if (item.type === 'post') {
    const post = project.news?.posts.find(post => post.id === item.postId);
    return {
      href: post ? newsPostURL(project, post) : '',
      label: item.label || post?.title || t('Beitrag'),
      active: current.newsPage?.postID === post?.id,
      missing: !post || post.status !== 'published'
    };
  }
  if (item.type === 'external')
    return {href: item.href, label: item.label || item.href, active: false, missing: !item.href};
  const target = project.pages.find(p => p.id === item.pageId),
    section = item.type === 'section' ? target?.sections.find(s => s.id === item.sectionId) : null;
  if (!target || (item.type === 'section' && !section))
    return {href: '', label: item.label || 'Ziel nicht mehr vorhanden', active: false, missing: true};
  return {
    href:
      item.type === 'section'
        ? `${target.id === current.id ? '' : `${target.slug}.html`}#${sectionAnchor(target, section)}`
        : `${target.slug}.html`,
    label: item.label || (section ? section.name : target.name),
    active: item.type === 'page' && target.id === current.id,
    missing: false
  };
}
export function backgroundCSS(bg) {
  if (bg.type === 'inherit') return 'var(--nav-menu-background)';
  if (bg.type === 'transparent') return 'transparent';
  if (bg.type === 'gradient')
    return gradientCSS({
      mode: bg.gradientMode,
      angle: bg.angle,
      start: bg.color || '#ffffff',
      end: bg.color2 || '#e8e3fa',
      stops: bg.stops
    });
  if (bg.type === 'image' && bg.image) {
    const overlay = withAlpha(
      bg.overlay || '#000000',
      ((parseColor(bg.overlay || '#000000')?.a ?? 1) * bg.opacity) / 100
    );
    return `linear-gradient(${overlay},${overlay}),url("${bg.image}") ${bg.position}/cover no-repeat`;
  }
  return bg.color || 'transparent';
}
export function navigationTokens(nav) {
  const logoScale = (nav.logoScale ?? 100) / 100,
    imageScale = (nav.toggleImageScale ?? 100) / 100;
  const closeBorderColors = nav.closeFrameEnabled
    ? nav.closeFrameMode === 'sides'
      ? ['Top', 'Right', 'Bottom', 'Left'].map(side => nav['closeFrame' + side + 'Color']).join(' ')
      : nav.closeFrameColor
    : nav.closeBorderColor || 'currentColor';
  const closeRadius =
    nav.closeRadiusMode === 'round'
      ? '999px'
      : nav.closeRadiusMode === 'individual'
        ? cornerNames.map(([corner]) => `${nav['closeRadius' + corner] ?? nav.closeRadius}px`).join(' ')
        : `${nav.closeRadius}px`;
  const toggleBorderColors = nav.toggleFrameEnabled
    ? nav.toggleFrameMode === 'sides'
      ? ['Top', 'Right', 'Bottom', 'Left'].map(side => nav['toggleFrame' + side + 'Color']).join(' ')
      : nav.toggleFrameColor
    : nav.toggleBorderColor || 'currentColor';
  const toggleRadius =
    nav.toggleRadiusMode === 'round'
      ? '999px'
      : nav.toggleRadiusMode === 'individual'
        ? cornerNames.map(([corner]) => `${nav[`toggleRadius${corner}`] ?? nav.toggleRadius}px`).join(' ')
        : `${nav.toggleRadius}px`;
  const tokens = {
    'icon-color': nav.iconColor || 'currentColor',
    'icon-hover': nav.iconHoverColor || nav.iconColor || 'currentColor',
    'icon-size': nav.iconSize ? nav.iconSize + 'px' : '1.25em',
    'link-hover-background': nav.linkHoverBackground || 'transparent',
    'submenu-background': backgroundCSS(nav.submenuBackground),
    'submenu-color': nav.submenuTextColor || nav.menuTextColor || 'var(--ink)',
    'submenu-hover': nav.submenuHoverColor || nav.menuHoverColor || 'var(--primary)',
    'submenu-icon-color': nav.submenuIconColor || nav.iconColor || 'currentColor',
    'submenu-icon-hover':
      nav.submenuIconHoverColor || nav.submenuIconColor || nav.iconHoverColor || nav.iconColor || 'currentColor',
    'submenu-icon-size': nav.submenuIconSize
      ? nav.submenuIconSize + 'px'
      : nav.iconSize
        ? nav.iconSize + 'px'
        : '1.25em',
    'submenu-font-size': (nav.submenuFontSize || nav.fontSize) + 'px',
    'submenu-font-size-toggle': (nav.submenuFontSize || nav.menuFontSize) + 'px',
    'submenu-hover-background': nav.submenuHoverBackground || 'transparent',
    'submenu-width': nav.submenuWidth + 'px',
    'submenu-padding': distanceCSS(nav, 'submenuPadding'),
    'submenu-mega-padding': distanceCSS(nav, 'submenuMegaPadding'),
    'submenu-gap': distanceCSS(nav, 'submenuGap'),
    'submenu-radius': (nav.submenuRadius < 0 ? nav.menuRadius : nav.submenuRadius) + 'px',
    'submenu-item-x': distanceCSS(nav, 'submenuItemPaddingX'),
    'submenu-item-y': distanceCSS(nav, 'submenuItemPaddingY'),
    'submenu-item-radius': nav.submenuItemRadius + 'px',
    'submenu-border': nav.submenuBorderWidth + 'px solid ' + (nav.submenuBorderColor || 'var(--border)'),
    'submenu-shadow':
      nav.submenuShadow === 'none'
        ? 'none'
        : nav.submenuShadow === 'strong'
          ? '0 18px 48px #0004'
          : '0 12px 32px #0002',
    'mega-columns': nav.megaColumns,
    'close-color': nav.closeColor || 'var(--ink)',
    'close-background': nav.closeBackground || 'transparent',
    'close-hover-background': nav.closeHoverBackground || nav.closeBackground || 'transparent',
    'close-hover-border-color': nav.closeHoverBorderColor || closeBorderColors,
    'close-size': `${nav.closeSize}px`,
    'close-font-size': `${nav.closeFontSize}px`,
    'close-radius': closeRadius,
    'close-border': `${nav.closeBorder}px`,
    'close-border-color': nav.closeBorderColor || 'currentColor',
    background: backgroundCSS(nav.background),
    'menu-background': backgroundCSS(nav.menuBackground),
    color: nav.textColor || 'var(--ink)',
    'hover-color': nav.hoverColor || 'var(--primary)',
    'font-family': `var(${navigationFontVariables[nav.fontFamily] || navigationFontVariables.body})`,
    'font-size': `${nav.fontSize}px`,
    'font-weight': nav.fontWeight,
    gap: distanceCSS(nav, 'gap'),
    'padding-x': spacingLength(nav, 'paddingX'),
    'padding-y': spacingLength(nav, 'paddingY'),
    'logo-width': `${nav.logoWidth * logoScale}px`,
    'logo-height': `${nav.logoHeight * logoScale}px`,
    align: {left: 'flex-start', center: 'center', right: 'flex-end'}[nav.align],
    'menu-color': nav.menuTextColor || 'var(--ink)',
    'menu-hover': nav.menuHoverColor || 'var(--primary)',
    'menu-font-size': `${nav.menuFontSize}px`,
    'menu-gap': distanceCSS(nav, 'menuGap'),
    'menu-padding': spacingLength(nav, 'menuPadding'),
    'menu-width': `${nav.menuWidth}px`,
    'menu-radius': `${nav.menuRadius}px`,
    'menu-align': {left: 'flex-start', center: 'center', right: 'flex-end'}[nav.menuAlign],
    'menu-text-align': nav.menuAlign,
    'menu-margin-top': nav.menuVerticalAlign === 'top' ? '0' : 'auto',
    'menu-margin-bottom': nav.menuVerticalAlign === 'bottom' ? '0' : 'auto',
    'backdrop-color': withAlpha(
      nav.backdropColor || '#171321',
      ((parseColor(nav.backdropColor || '#171321')?.a ?? 1) * nav.backdropOpacity) / 100
    ),
    'toggle-color': nav.toggleColor || 'var(--ink)',
    'toggle-background': nav.toggleBackground || 'transparent',
    'toggle-hover-color': nav.toggleColor || 'var(--ink)',
    'toggle-hover-background': nav.toggleHoverBackground || nav.toggleBackground || 'transparent',
    'toggle-hover-border-color': nav.toggleHoverBorderColor || toggleBorderColors,
    'toggle-size': `${nav.toggleSize}px`,
    'toggle-image-size': `${(nav.toggleSize - 16) * imageScale}px`,
    'toggle-radius': toggleRadius,
    'toggle-border': `${nav.toggleBorder}px`,
    'toggle-border-color': nav.toggleBorderColor || 'currentColor'
  };
  return (
    Object.entries(tokens)
      .map(([k, v]) => `--nav-${k}:${v}`)
      .join(';') +
    ';' +
    frameCSS(nav, 'frame', {variable: 'nav-frame', reset: true}) +
    frameCSS(nav, 'menuFrame', {variable: 'nav-menu-frame', reset: true}) +
    frameCSS(nav, 'toggleFrame', {variable: 'nav-toggle-frame', reset: true}) +
    frameCSS(nav, 'closeFrame', {variable: 'nav-close-frame', reset: true})
  );
}
export function navigationCSS(project) {
  const nav = project.navigation || newNavigation();
  return ['tablet', 'mobile']
    .filter(device => Object.keys(nav.responsive?.[device] || {}).length)
    .map(
      device =>
        `@media ${device === 'tablet' ? '(min-width:761px) and ' : ''}(max-width:${device === 'tablet' ? 1024 : 760}px){#website-root .site-navigation:not([data-nav-device]){${navigationTokens(navigationView(nav, device))}}}`
    )
    .join('\n');
}
// Without a header there is no navigation on the page, so no navigation script is needed.
export const navigationNeedsRuntime = project =>
  project.settings?.siteHeaderEnabled !== false &&
  (project.navigation?.items?.some(item => item.parentId) ||
    project.navigation?.sticky ||
    ['desktop', 'tablet', 'mobile'].some(
      device => (project.navigation || defaultNavigation)[`${device}Display`] === 'toggle'
    ));
export function renderNavigation(project, page, {editing = false, device = 'desktop'} = {}) {
  const base = project.navigation || newNavigation(),
    nav = navigationView(base, device),
    settings = project.settings;
  const layouts = ['desktop', 'tablet', 'mobile']
    .map(
      d =>
        `data-submenus-${d}="${navigationView(base, d).submenuStyle}" data-layout-${d}="${base[`${d}Display`]}" data-open-${d}="${navigationView(base, d).openStyle}"`
    )
    .join(' ');
  // The icon variants coexist so each device may choose its own uploaded image or icon.
  const icons = ['desktop', 'tablet', 'mobile']
    .map(d => {
      const value = navigationView(base, d);
      return `<span class="nav-toggle-variant nav-icon-${d}" aria-hidden="true">${value.toggleStyle === 'image' && value.toggleImage ? `<img src="${esc(value.toggleImage)}" alt="">` : value.toggleStyle === 'text' ? esc(value.toggleLabel) : `<span class="nav-symbol nav-symbol-${value.toggleStyle === 'image' ? 'hamburger' : value.toggleStyle}"><i></i><i></i><i></i></span>`}${value.toggleShowLabel && value.toggleStyle !== 'text' ? `<span>${esc(value.toggleLabel)}</span>` : ''}</span>`;
    })
    .join('');
  const source = navigationItems(project),
    visible = source.filter(item => !resolveNavItem(project, page, item).missing),
    visibleIDs = new Set(visible.map(item => item.id));
  const parent = item => (visibleIDs.has(navParent(item)) ? navParent(item) : '');
  const renderItems = (parentID = '', depth = 0) =>
    visible
      .filter(item => parent(item) === parentID)
      .map(item => {
        const resolved = resolveNavItem(project, page, item),
          children = depth < 100 ? renderItems(item.id, depth + 1) : '',
          label = esc(resolved.label);
        const contents =
          item.appearance === 'button'
            ? item.icon
              ? renderNavigationIcon(item.icon) + label
              : buttonContents(item, label)
            : renderNavigationIcon(item.icon) +
              `<span class="nav-link-copy">${label}${item.description ? `<small>${esc(item.description)}</small>` : ''}</span>`;
        const panelID = 'nav-submenu-' + item.id;
        const link = `<a ${children ? `data-nav-submenu-toggle aria-expanded="false" aria-controls="${esc(panelID)}" aria-haspopup="true" ` : ''}${editing ? `data-edit-nav-item="${esc(item.id)}" title="${t('Menüpunkt bearbeiten')}" ` : ''}${resolved.active ? 'aria-current="page" ' : ''}href="${esc(resolved.href)}"${item.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''} ${navItemAppearanceCSS(item) ? `style="${esc(navItemAppearanceCSS(item))}" ` : ''}class="nav-link ${item.appearance === 'button' ? 'nav-contact site-button' : ''}">${contents}</a>`;
        if (!children)
          return depth
            ? `<div class="nav-entry" data-nav-column-span="${item.columnSpan || 1}" style="--nav-column-span:${Math.min(item.columnSpan || 1, nav.megaColumns || 3)}">${link}</div>`
            : link;
        return `<div class="nav-entry nav-branch" ${item.submenuStyle ? `data-submenu-style="${item.submenuStyle}"` : ''} data-nav-column-span="${item.columnSpan || 1}" style="--nav-column-span:${Math.min(item.columnSpan || 1, nav.megaColumns || 3)}">${link}<div class="nav-submenu" id="${esc(panelID)}" hidden>${children}</div></div>`;
      })
      .join('');
  const items = renderItems();
  // Optional magnifier (settings.siteSearch); it sits before the menu button in both header kinds.
  const search = renderSiteSearch(project, page, {editing});
  if (settings.headerBuilder) {
    const menu = `${search}<button type="button" class="nav-toggle" data-nav-toggle aria-expanded="false" aria-controls="site-navigation-panel" aria-label="Menü öffnen">${icons}</button><button type="button" class="nav-backdrop" data-nav-backdrop tabindex="-1" aria-hidden="true"></button><nav class="nav-panel" id="site-navigation-panel" aria-label="Hauptnavigation"><button type="button" class="nav-close" data-nav-close aria-label="Menü schließen">×</button><div class="nav-links">${items}</div></nav>`;
    const layout = settings.headerBuilder,
      menuRow = layout.rows.find(row =>
        Object.values(row.zones).some(blocks => blocks.some(block => block.type === 'menu'))
      ),
      menuBlock =
        menuRow &&
        Object.values(menuRow.zones)
          .flat()
          .find(block => block.type === 'menu'),
      menuVisibility = ['desktop', 'tablet', 'mobile']
        .map(d => `data-menu-${d}="${Boolean(menuRow?.visible[d] && menuBlock?.visible[d])}"`)
        .join(' ');
    return `<header class="site-header site-navigation site-chrome ${base.sticky ? 'is-sticky' : ''}" data-navigation ${menuVisibility} data-chrome-kind="header" ${editing ? `data-nav-device="${device}" data-chrome-device="${device}"` : ''} data-scroll-behavior="${base.sticky ? (base.hideOnScroll ? 'smart' : 'sticky') : 'static'}" ${layouts} style="${esc(navigationTokens(nav))};--chrome-width:${layout.fullWidth ? 'none' : layout.maxWidth + 'px'}">${renderChromeRows(layout, 'header', project, page, {editing, device, menu})}</header>`;
  }
  return `<header class="site-header site-navigation ${base.sticky ? 'is-sticky' : ''}" data-navigation ${editing ? `data-nav-device="${esc(device)}" ` : ''}data-scroll-behavior="${base.sticky ? (base.hideOnScroll ? 'smart' : 'sticky') : 'static'}" ${layouts} style="${esc(navigationTokens(nav))}"><div class="nav-inner"><a class="site-brand" href="index.html">${settings.logo ? `<img src="${esc(settings.logo)}" alt="${esc(settings.brand)}"${editing ? ` data-inline-logo tabindex="0" role="button" title="${t('Logo austauschen')}"` : ''}>` : `<span class="brand-symbol" aria-hidden="true">✳</span><span${editing ? ` data-inline-setting="brand" tabindex="0" title="${t('Markennamen bearbeiten')}"` : ''}>${esc(settings.brand)}</span>`}</a>${editing ? `<button type="button" class="nav-edit-button" data-edit-navigation>${t('Navigation gestalten')}</button>` : ''}${search}<button type="button" class="nav-toggle" data-nav-toggle aria-expanded="false" aria-controls="site-navigation-panel" aria-label="Menü öffnen">${icons}</button><button type="button" class="nav-backdrop" data-nav-backdrop tabindex="-1" aria-hidden="true"></button><nav class="nav-panel" id="site-navigation-panel" aria-label="Hauptnavigation"><button type="button" class="nav-close" data-nav-close aria-label="Menü schließen">×</button><div class="nav-links">${items}</div></nav></div></header>`;
}
