import {t} from './i18n.mjs';
import {parseLibraryIcon, renderIcon} from './icons.mjs';
import {searchLibraryIcons} from './icon-search.mjs';
// Static SVG paths keep icons available in the exported website without a font or service.
export const buttonIcons = [
  ['home', 'Startseite', 'm3 11 9-8 9 8M5 10v11h14V10M9 21v-8h6v8'],
  ['file', 'Seite', 'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h8'],
  ['folder', 'Ordner', 'M3 5h7l2 3h9v13H3z'],
  ['edit', 'Blogbeitrag', 'm15 3 6 6-12 12H3v-6zM12 6l6 6'],
  [
    'users',
    'Team',
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M22 21v-2a4 4 0 0 0-3-4M16 3a4 4 0 0 1 0 8'
  ],
  ['grid', 'Übersicht', 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
  ['info', 'Information', 'M12 8v.1M12 11v6M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20'],
  ['search', 'Suche', 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14m5 12 6 6'],
  ['arrow-right', 'Pfeil rechts', 'M4 12h16m-6-6 6 6-6 6'],
  ['chevron-right', 'Weiter', 'm9 5 7 7-7 7'],
  ['external', 'Externer Link', 'M14 4h6v6m0-6L10 14m0-10H4v16h16v-6'],
  ['mail', 'E-Mail', 'M3 5h18v14H3z m0 0 9 8 9-8'],
  ['phone', 'Telefon', 'M7 3H3c0 10 8 18 18 18v-4l-5-2-2 2a15 15 0 0 1-7-7l2-2z'],
  ['download', 'Download', 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5'],
  ['check', 'Häkchen', 'm4 12 5 5L20 6'],
  ['plus', 'Plus', 'M12 4v16M4 12h16'],
  ['calendar', 'Kalender', 'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16'],
  ['heart', 'Herz', 'M12 21 3 12C-3 4 7-2 12 6c5-8 15-2 9 6z']
];
// Display names for the icon picker in the studio (the list above keeps the German names as fallback).
export const buttonIconNames = () => ({
  home: t('Startseite'),
  file: t('Seite'),
  folder: t('Ordner'),
  edit: t('Blogbeitrag'),
  users: t('Team'),
  grid: t('Übersicht'),
  info: t('Information'),
  search: t('Suche'),
  'arrow-right': t('Pfeil rechts'),
  'chevron-right': t('Weiter'),
  external: t('Externer Link'),
  mail: t('E-Mail'),
  phone: t('Telefon'),
  download: t('Download'),
  check: t('Häkchen'),
  plus: t('Plus'),
  calendar: t('Kalender'),
  heart: t('Herz')
});
// Besides the built-in SVG icons, a button can use any library icon ("library:variant:name").
export const normalizeButtonIcon = value =>
  buttonIcons.some(([id]) => id === value) || parseLibraryIcon(value) ? value : '';
export function renderButtonIcon(value) {
  const icon = buttonIcons.find(([id]) => id === value),
    library = icon ? null : parseLibraryIcon(value);
  if (library) return renderIcon(library, {decorative: true}).replace('class="wd-icon"', 'class="wd-icon button-icon"');
  return icon
    ? `<svg class="button-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${icon[2]}"></path></svg>`
    : '';
}
export function buttonContents(element, label) {
  const icon = renderButtonIcon(element.buttonIcon);
  return element.buttonIconPosition === 'before' ? icon + label : label + icon;
}

// Search the complete icon libraries for a button icon (inspector). Results use the normal
// "button-icon" action, so choosing one is a regular, undoable change.
export function buttonIconResults(query, selected = '', limit = 48) {
  if (!String(query).trim()) return '';
  const icons = searchLibraryIcons(query);
  if (!icons.length) return '<p class="small-note">' + t('Kein passendes Icon gefunden. Englische Begriffe finden oft mehr (z. B. star, rocket).') + '</p>';
  return (
    icons
      .slice(0, limit)
      .map(
        icon =>
          `<button type="button" data-action="button-icon" data-icon="${icon.value}" title="${icon.label.replace(/"/g, '&quot;')}" aria-label="${icon.label.replace(/"/g, '&quot;')}" aria-pressed="${icon.value === selected}">${renderButtonIcon(icon.value)}</button>`
      )
      .join('') + (icons.length > limit ? `<p class="small-note">${t('{shown} von {count} Treffern · Suche genauer eingrenzen', {shown: limit, count: icons.length})}</p>` : '')
  );
}
export function bindButtonIconSearch(doc) {
  doc.addEventListener('input', event => {
    const input = event.target.closest?.('[data-button-icon-search]');
    if (!input) return;
    const results = input.closest('.inspector-fold-body, .button-icon-search')?.querySelector('[data-button-icon-results]');
    if (results) results.innerHTML = buttonIconResults(input.value, input.dataset.selected || '');
  });
}
