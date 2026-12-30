import {t} from './i18n.mjs';
import {materialIcons, awesomeIcons} from './icon-catalog.mjs';
import {curatedIconChoices, iconSearchText} from './icon-selection.mjs';
import {parseLibraryIcon, renderIcon} from './icons.mjs';
import {buttonIcons, normalizeButtonIcon, renderButtonIcon} from './button-icons.mjs';

const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
export const normalizeNavigationIcon = value => normalizeButtonIcon(value) || (parseLibraryIcon(value) ? value : '');
export function renderNavigationIcon(value) {
  const icon = parseLibraryIcon(value);
  return icon
    ? renderIcon(icon, {decorative: true}).replace('class="wd-icon"', 'class="wd-icon button-icon"')
    : renderButtonIcon(value);
}
const sets = [
  ['all', t('Alle Bibliotheken')],
  ['material:outlined', t('Material · Kontur')],
  ['material:rounded', t('Material · Abgerundet')],
  ['material:sharp', t('Material · Kantig')],
  ['awesome:solid', t('Font Awesome · Gefüllt')],
  ['awesome:regular', t('Font Awesome · Kontur')],
  ['awesome:brands', t('Font Awesome · Marken')]
];
const catalogs = new Map();
function catalog(set) {
  if (catalogs.has(set)) return catalogs.get(set);
  const [library, variant] = set.split(':'),
    aliases = new Map(curatedIconChoices(library, variant).map(icon => [icon.name, icon]));
  const icons = (
    library === 'material'
      ? materialIcons.map(name => [name, name.replaceAll('_', ' '), ''])
      : awesomeIcons.filter(icon => icon[3] === variant).map(icon => [icon[0], icon[1], icon[4]])
  ).map(([name, label, keywords]) => ({
    value: `${set}:${name}`,
    label: aliases.get(name)?.label || label,
    search: iconSearchText(
      `${name} ${label} ${keywords} ${aliases.get(name)?.label || ''} ${aliases.get(name)?.keywords || ''}`
    ),
    preferred: aliases.has(name)
  }));
  icons.sort((a, b) => Number(b.preferred) - Number(a.preferred));
  catalogs.set(set, icons);
  return icons;
}
export function searchNavigationIcons(query = '', set = 'all') {
  const words = iconSearchText(query).trim().split(/\s+/).filter(Boolean);
  const icons = (
    set === 'all'
      ? ['material:outlined', 'awesome:solid', 'awesome:brands']
      : sets.some(([id]) => id === set)
        ? [set]
        : []
  ).flatMap(catalog);
  return icons.filter(icon => words.every(word => icon.search.includes(word)));
}
function iconLabel(value) {
  const icon = parseLibraryIcon(value);
  return (
    buttonIcons.find(([id]) => id === value)?.[1] ||
    (icon
      ? curatedIconChoices(icon.iconLibrary, icon.iconVariant).find(entry => entry.name === icon.iconName)?.label ||
        icon.iconName.replaceAll('_', ' ').replaceAll('-', ' ')
      : t('Kein Icon'))
  );
}
export function navigationIconPicker(value, {field = 'data-structure-field', id = ''} = {}) {
  return `<div class="nav-icon-picker" data-nav-icon-picker data-nav-icon-owner="${esc(id)}" data-nav-icon-selected="${esc(value || '')}"><input type="hidden" ${field}="icon" value="${esc(value || '')}"><label class="field"><span>${t('Icon vor dem Text · suchen')}</span><input type="search" data-nav-icon-search placeholder="${t('z. B. Telefon, Team, Herz')}" aria-label="${t('Menü-Icons suchen')}"></label><div class="nav-icon-current">${renderNavigationIcon(value)}<span>${esc(iconLabel(value))}</span><button type="button" class="btn btn-outline" data-nav-icon-choose="" aria-label="${t('Menü-Icon entfernen')}" ${value ? '' : 'disabled'}>×</button></div><select data-nav-icon-set aria-label="${t('Icon-Bibliothek und Stil')}">${sets.map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select><div class="nav-icon-results" role="group" aria-label="${t('Gefundene Menü-Icons')}"></div><small data-nav-icon-count role="status"></small><button type="button" class="text-button" data-nav-icon-more>${t('Weitere Icons anzeigen')}</button></div>`;
}
export function updateNavigationIconPicker(root, limit = 12) {
  const icons = searchNavigationIcons(
    root.querySelector('[data-nav-icon-search]').value,
    root.querySelector('[data-nav-icon-set]').value
  );
  root.dataset.navIconLimit = limit;
  root.querySelector('.nav-icon-results').innerHTML =
    icons
      .slice(0, limit)
      .map(
        icon =>
          `<button type="button" data-nav-icon-choose="${esc(icon.value)}" title="${esc(icon.label)}" aria-label="${esc(icon.label)}" aria-pressed="${icon.value === root.dataset.navIconSelected}">${renderNavigationIcon(icon.value)}<small>${esc(icon.label)}</small></button>`
      )
      .join('') || `<p class="small-note">${t('Kein passendes Icon gefunden.')}</p>`;
  root.querySelector('[data-nav-icon-count]').textContent =
    t('{shown} von {count} Icons', {shown: Math.min(limit, icons.length), count: icons.length});
  root.querySelector('[data-nav-icon-more]').hidden = limit >= icons.length;
}
export function bindNavigationIconPickers(doc) {
  const states = new Map(),
    remember = root =>
      states.set(root.dataset.navIconOwner, {
        query: root.querySelector('[data-nav-icon-search]').value,
        set: root.querySelector('[data-nav-icon-set]').value
      });
  const sync = () =>
    doc.querySelectorAll('[data-nav-icon-picker]:not([data-nav-icon-ready])').forEach(root => {
      root.dataset.navIconReady = '';
      const state = states.get(root.dataset.navIconOwner);
      if (state) {
        root.querySelector('[data-nav-icon-search]').value = state.query;
        root.querySelector('[data-nav-icon-set]').value = state.set;
      }
      updateNavigationIconPicker(root);
    });
  const observer = new doc.defaultView.MutationObserver(sync);
  observer.observe(doc.body, {childList: true, subtree: true});
  doc.addEventListener('input', event => {
    if (event.target.matches('[data-nav-icon-search]')) {
      const root = event.target.closest('[data-nav-icon-picker]');
      remember(root);
      updateNavigationIconPicker(root);
    }
  });
  doc.addEventListener('change', event => {
    if (event.target.matches('[data-nav-icon-set]')) {
      const root = event.target.closest('[data-nav-icon-picker]');
      remember(root);
      updateNavigationIconPicker(root);
    }
  });
  doc.addEventListener('click', event => {
    const button = event.target.closest('[data-nav-icon-choose],[data-nav-icon-more]');
    if (!button) return;
    const root = button.closest('[data-nav-icon-picker]');
    if (button.hasAttribute('data-nav-icon-more')) {
      updateNavigationIconPicker(root, Number(root.dataset.navIconLimit || 12) + 24);
      return;
    }
    const input = root.querySelector('input[type=hidden]');
    input.value = normalizeNavigationIcon(button.dataset.navIconChoose);
    remember(root);
    input.dispatchEvent(new doc.defaultView.Event('change', {bubbles: true}));
  });
  sync();
}
