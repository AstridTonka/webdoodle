import {t} from './i18n.mjs';
import {headingFontKey, googleFontFamily} from './google-fonts.mjs';
import {findCustomFont} from './custom-fonts.mjs';
import {fonts, fontStack} from './font-stack.mjs';

// Reference design fonts so menus follow later font changes and use the same export assets.
export const navigationFontVariables = {
  body: '--font-body',
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map(level => [`h${level}`, `--h${level}-font`])),
  button: '--font-button'
};
// Header and footer elements take a design role ("h1") or any font from the font search ("google-lora").
export const isChromeFont = value =>
  typeof value === 'string' &&
  (Object.hasOwn(navigationFontVariables, value) ||
    Object.hasOwn(fonts, value) ||
    /^custom-[-\w]{1,80}$/.test(value) ||
    (value.startsWith('google-') && Boolean(googleFontFamily(value.slice(7)))));
export const chromeFontCSS = (value, settings) =>
  Object.hasOwn(navigationFontVariables, value) ? `var(${navigationFontVariables[value]})` : fontStack(value, settings);
// The font chosen for the menu in the header editor wins over the one in the navigation design.
export function headerMenuFontNote(settings, device = 'desktop') {
  const menu = (settings.headerBuilder?.rows || [])
    .flatMap(row => Object.values(row.zones).flat())
    .find(block => block.type === 'menu');
  return menu && {...menu.style, ...(device === 'desktop' ? {} : menu.responsive?.[device])}.fontFamily
    ? `<p class="small-note">${t('Für das Menü ist in der Kopfzeilen-Gestaltung eine eigene Schrift gewählt. Sie hat Vorrang.')}</p>`
    : '';
}
const systemNames = {
  modern: t('Systemschrift'),
  editorial: 'Georgia',
  clean: 'Arial',
  mono: 'Monospace',
  custom: t('Eigene Schrift')
};
export function navigationFontOptions(settings, current = 'body') {
  const slots = [
    ['body', settings.font, t('Fließtext')],
    ...[1, 2, 3, 4, 5, 6].map(level => [`h${level}`, headingFontKey(settings, level), `H${level}`]),
    ['button', settings.buttonFont === 'inherit' ? settings.font : settings.buttonFont, 'Buttons']
  ];
  const groups = new Map();
  for (const slot of slots) {
    const group = groups.get(slot[1]) || [];
    group.push(slot);
    groups.set(slot[1], group);
  }
  return [...groups.values()].map(group => {
    const [role, key, label] = group.find(([role]) => role === current) || group[0];
    const name =
      findCustomFont(key, settings)?.name ||
      googleFontFamily(String(key).replace(/^google-/, '')) ||
      systemNames[key] ||
      t('Systemschrift');
    return [role, `${name} · ${label}`];
  });
}
