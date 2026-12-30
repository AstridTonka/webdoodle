import {t} from './i18n.mjs';
import {materialIcons, awesomeIcons} from './icon-catalog.mjs';
import {curatedIconChoices, iconCategories, iconSearchText} from './icon-selection.mjs';
import {searchLibraryIcons} from './icon-search.mjs';
import {chromeLinkIcon} from './chrome-links.mjs';
import {distanceNumber, distanceUnit} from './distance-units.mjs';
const esc = v =>
  String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
export const iconDefaults = {iconLibrary: 'material', iconVariant: 'outlined', iconName: 'home', iconSize: 48};
export function normalizeIcon(input, prefix = 'icon') {
  const library = input[prefix + 'Library'] === 'awesome' ? 'awesome' : 'material',
    variants = library === 'material' ? ['outlined', 'rounded', 'sharp'] : ['solid', 'regular', 'brands'];
  const variant = variants.includes(input[prefix + 'Variant']) ? input[prefix + 'Variant'] : variants[0],
    name = String(input[prefix + 'Name'] || 'home');
  const valid =
    library === 'material'
      ? materialIcons.includes(name)
      : awesomeIcons.some(icon => icon[0] === name && icon[3] === variant);
  return {
    [prefix + 'Library']: library,
    [prefix + 'Variant']: variant,
    [prefix + 'Name']: valid
      ? name
      : library === 'material'
        ? 'home'
        : variant === 'brands'
          ? 'font-awesome'
          : variant === 'regular'
            ? 'star'
            : 'house',
    ...(prefix === 'icon'
      ? {
          iconSize: distanceNumber(input, 'iconSize', 12, 240, 48),
          ...(Object.hasOwn(input, 'iconSizeUnit') ? {iconSizeUnit: distanceUnit(input, 'iconSize')} : {})
        }
      : {})
  };
}
const family = (library, variant) => `Webdoodle-${library}-${variant}`;
export function parseLibraryIcon(value) {
  if (typeof value !== 'string') return null;
  const [library, variant, name, ...extra] = value.split(':');
  if (extra.length || !name) return null;
  if (
    (library === 'material' && ['outlined', 'rounded', 'sharp'].includes(variant) && materialIcons.includes(name)) ||
    (library === 'awesome' && awesomeIcons.some(icon => icon[0] === name && icon[3] === variant))
  )
    return {iconLibrary: library, iconVariant: variant, iconName: name};
  return null;
}
export const iconFontFiles = [
  ...['Outlined', 'Rounded', 'Sharp'].map(style => ({
    library: 'material',
    variant: style.toLowerCase(),
    source: `../assets/fonts/Material_Symbols_${style}/static/MaterialSymbols${style}-Regular.ttf`,
    path: `assets/fonts/icons/material-${style.toLowerCase()}.ttf`,
    format: 'truetype',
    license: `../assets/fonts/Material_Symbols_${style}/LICENSE.txt`
  })),
  ...['solid', 'regular', 'brands'].map(style => ({
    library: 'awesome',
    variant: style,
    source: `../assets/fonts/fontawesome-free-6.4.2-web/webfonts/fa-${style}-${style === 'solid' ? 900 : 400}.woff2`,
    path: `assets/fonts/icons/awesome-${style}.woff2`,
    format: 'woff2',
    license: '../assets/fonts/fontawesome-free-6.4.2-web/LICENSE.txt'
  }))
];
export function usedIconFonts(project) {
  const used = new Set();
  for (const page of project.pages)
    for (const section of page.sections)
      for (const e of section.elements) {
        if (e.type === 'icon') {
          const n = normalizeIcon(e);
          used.add(n.iconLibrary + '-' + n.iconVariant);
        }
        if (e.type === 'list' && e.listStyle === 'check') used.add('material-outlined');
        // Buttons may carry a library icon.
        const buttonIcon = parseLibraryIcon(e.buttonIcon);
        if (buttonIcon) used.add(buttonIcon.iconLibrary + '-' + buttonIcon.iconVariant);
        if (e.type === 'list' && e.listStyle === 'icon') {
          const n = normalizeIcon(e, 'listIcon');
          used.add(n.listIconLibrary + '-' + n.listIconVariant);
        }
      }
  for (const item of project.navigation?.items || [])
    for (const value of [item.icon, item.buttonIcon]) {
      const icon = parseLibraryIcon(value);
      if (icon) used.add(icon.iconLibrary + '-' + icon.iconVariant);
    }
  for (const key of ['headerBuilder', 'footerBuilder'])
    for (const row of project.settings?.[key]?.rows || [])
      for (const block of Object.values(row.zones).flat())
        for (const entry of block.type === 'icon'
          ? [block]
          : ['social', 'languages'].includes(block.type) && block.linkDisplay !== 'text'
            ? block.links
            : []) {
          const icon = parseLibraryIcon(chromeLinkIcon(entry));
          if (icon) used.add(icon.iconLibrary + '-' + icon.iconVariant);
        }
  return iconFontFiles.filter(font => used.has(font.library + '-' + font.variant));
}
export function iconFontCSS(fonts = iconFontFiles, {exported = false, baseURL = import.meta.url} = {}) {
  return (
    fonts
      .map(
        font =>
          `@font-face{font-family:"${family(font.library, font.variant)}";src:url("${exported ? '../' + font.path : new URL(font.source, baseURL).href}") format("${font.format}");font-style:normal;font-weight:400;font-display:block}`
      )
      .join('') +
    '.wd-icon{font-family:var(--icon-family)!important;font-weight:400;font-style:normal;line-height:1;letter-spacing:normal;text-transform:none;white-space:nowrap;word-wrap:normal;font-feature-settings:"liga";display:inline-block;vertical-align:middle}'
  );
}
// An icon is decoration unless the user describes it: its technical name says nothing to screen readers.
export function renderIcon(input, {prefix = 'icon', decorative = false, alt = ''} = {}) {
  const n = normalizeIcon(input, prefix),
    library = n[prefix + 'Library'],
    variant = n[prefix + 'Variant'],
    name = n[prefix + 'Name'],
    glyph =
      library === 'material'
        ? name
        : String.fromCodePoint(
            parseInt(awesomeIcons.find(icon => icon[0] === name && icon[3] === variant)?.[2] || 'f005', 16)
          );
  return `<span class="wd-icon" style="--icon-family:'${family(library, variant)}'" ${decorative || !String(alt).trim() ? 'aria-hidden="true"' : `role="img" aria-label="${esc(alt)}"`}>${esc(glyph)}</span>`;
}
export function iconPicker(e, {prefix = 'icon'} = {}) {
  const n = normalizeIcon(e, prefix),
    library = n[prefix + 'Library'],
    variant = n[prefix + 'Variant'];
  return `<div class="icon-picker" data-icon-picker="${prefix}" data-icon-library="${library}" data-icon-variant="${variant}" data-icon-selected="${esc(n[prefix + 'Name'])}"><label class="field"><span>${t('Bibliothek')}</span><select data-field="element.${prefix}Library"><option value="material" ${library === 'material' ? 'selected' : ''}>${t('Material Design')}</option><option value="awesome" ${library === 'awesome' ? 'selected' : ''}>${t('Font Awesome')}</option></select></label><label class="field"><span>${t('Stil der Bibliothek')}</span><select data-field="element.${prefix}Variant">${(library ===
  'material'
    ? [
        ['outlined', t('Kontur')],
        ['rounded', t('Abgerundet')],
        ['sharp', t('Kantig')]
      ]
    : [['solid', t('Gefüllt')], ['regular', t('Kontur')], ...(prefix === 'listIcon' ? [] : [['brands', t('Marken')]])]
  )
    .map(([key, label]) => `<option value="${key}" ${key === variant ? 'selected' : ''}>${label}</option>`)
    .join(
      ''
    )}</select></label><div class="icon-picker-preview" style="color:${esc(prefix === 'listIcon' ? e.listMarkerColor || 'var(--purple,#7764df)' : e.color || 'var(--ink)')};background:${esc(e.background || 'var(--surface)')}">${renderIcon(n, {prefix})}<small>${esc(curatedIconChoices(library, variant).find(icon => icon.name === n[prefix + 'Name'])?.label || n[prefix + 'Name'].replaceAll('_', ' '))}</small></div><p class="small-note">${prefix === 'listIcon' ? t('Eine kleine Auswahl passender Listenzeichen.') : t('Häufig gebrauchte Website-Symbole, nach Thema sortiert.')}</p>${prefix !== 'listIcon' && variant !== 'brands' ? `<label class="field"><span>${t('Thema')}</span><select data-icon-category>${iconCategories.map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label>` : ''}<label class="field"><span>${t('Icon suchen')}</span><input type="search" data-icon-search placeholder="${prefix === 'listIcon' ? t('z. B. Häkchen, Pfeil, Stern') : t('z. B. Telefon, Herz, Kalender')}" aria-label="${t('Icons suchen')}"></label><div class="icon-picker-results" role="group" aria-label="${t('Icon-Vorschau')}"></div><button type="button" class="btn btn-wide btn-outline" data-icon-more>${t('Weitere Icons anzeigen')}</button><small data-icon-count></small></div>`;
}
export function updateIconPicker(root, limit = 48) {
  const library = root.dataset.iconLibrary,
    variant = root.dataset.iconVariant,
    words = iconSearchText(root.querySelector('[data-icon-search]').value).trim().split(/\s+/).filter(Boolean),
    category = root.querySelector('[data-icon-category]')?.value || 'alle';
  root.dataset.iconLimit = limit;
  // A search covers the complete library; without a search the curated choices (with categories) show.
  const icons = words.length
    ? searchLibraryIcons(words.join(' '), [`${library}:${variant}`])
        .filter(icon => root.dataset.iconPicker !== 'listIcon' || variant !== 'brands')
        .map(icon => ({name: icon.name, label: icon.label}))
    : curatedIconChoices(library, variant, {forList: root.dataset.iconPicker === 'listIcon'}).filter(
    icon =>
      (library === 'material'
        ? materialIcons.includes(icon.name)
        : awesomeIcons.some(item => item[0] === icon.name && item[3] === variant)) &&
      (category === 'alle' || category === icon.category) &&
      words.every(word => iconSearchText(`${icon.name} ${icon.label} ${icon.keywords}`).includes(word))
  );
  root.querySelector('.icon-picker-results').innerHTML =
    icons
      .slice(0, limit)
      .map(
        ({name, label}) =>
          `<button type="button" data-icon-choose="${esc(name)}" data-icon-prefix="${root.dataset.iconPicker}" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${name === root.dataset.iconSelected}">${renderIcon({iconLibrary: library, iconVariant: variant, iconName: name}, {decorative: true})}<small>${esc(label)}</small></button>`
      )
      .join('') || `<p class="small-note">${t('Kein passendes Symbol gefunden.')}</p>`;
  root.querySelector('[data-icon-count]').textContent =
    t('{shown} von {count} passenden Symbolen', {shown: Math.min(limit, icons.length), count: icons.length});
  root.querySelector('[data-icon-more]').hidden = limit >= icons.length;
}
export function bindIconPickers(doc) {
  const style = doc.createElement('style');
  style.textContent = iconFontCSS();
  doc.head.append(style);
  const sync = () =>
    doc.querySelectorAll('[data-icon-picker]:not([data-icon-ready])').forEach(root => {
      root.dataset.iconReady = '';
      updateIconPicker(root);
    });
  const observer = new doc.defaultView.MutationObserver(sync);
  observer.observe(doc.body, {childList: true, subtree: true});
  doc.addEventListener('input', event => {
    if (event.target.matches('[data-icon-search]')) updateIconPicker(event.target.closest('[data-icon-picker]'));
  });
  doc.addEventListener('change', event => {
    if (event.target.matches('[data-icon-category]')) updateIconPicker(event.target.closest('[data-icon-picker]'));
  });
  doc.addEventListener('click', event => {
    if (event.target.closest('[data-icon-more]')) {
      const root = event.target.closest('[data-icon-picker]');
      updateIconPicker(root, Number(root.dataset.iconLimit) + 48);
    }
  });
  sync();
}
