import {t, studioLanguage} from './i18n.mjs';
import {esc} from './core.mjs';
import {customFontOptions} from './custom-fonts.mjs';
import {googleFontCatalog, googleFontKey, searchGoogleFonts} from './google-fonts.mjs';

const systemFonts = [
  ['modern', t('Modern & schnörkellos')],
  ['editorial', t('Editorial · Georgia')],
  ['clean', t('Klar · Arial')],
  ['mono', t('Technisch · Monospace')],
  ['custom', t('Eigene Schrift')]
];
const option = ([value, label]) => `<option value="${esc(value)}">${esc(label)}</option>`;
const googleRows = fonts => fonts.map(font => [googleFontKey(font.id), font.family]);
const googleOptions = fonts => googleRows(fonts).map(option).join('');
const allGoogleOptions = googleOptions(googleFontCatalog);
const allGoogleRows = googleRows(googleFontCatalog);
const systems = (inherit, custom = [], lead = []) => [
  ...lead,
  ...(inherit === 'heading'
    ? [['heading', t('Gemeinsame Überschriftenschrift')], ['inherit', t('Gleiche Schrift wie Fließtext')], ...systemFonts]
    : inherit
      ? [['inherit', t('Gleiche Schrift wie Fließtext')], ...systemFonts]
      : systemFonts),
  ...custom
];
const pickerFonts = picker => JSON.parse(picker.dataset.customFonts || '[]');
// Rows above the system fonts, such as “Übernehmen” and the fonts of the website design.
const pickerLead = picker => JSON.parse(picker.dataset.leadFonts || '[]');
const inheritMode = picker =>
  picker.dataset.fontInherit === 'heading' ? 'heading' : picker.dataset.fontInherit === 'true';
const labelFor = (value, custom = [], lead = []) =>
  systems('heading', custom, lead).find(row => row[0] === value)?.[1] ||
  allGoogleRows.find(row => row[0] === value)?.[1] ||
  t('Schrift auswählen');
const bound = new WeakSet();
export const fontCatalogBlurb = t('Über {count} Schriften. Viel Spaß beim Stöbern!', {
  count: new Intl.NumberFormat(studioLanguage()).format(Math.floor(googleFontCatalog.length / 100) * 100)
});
function options(value, inherit, matches = googleFontCatalog, custom = [], lead = []) {
  const selected = googleFontCatalog.find(font => googleFontKey(font.id) === value);
  const pinned =
    selected && !matches.includes(selected)
      ? `<optgroup label="Aktuelle Auswahl">${googleOptions([selected])}</optgroup>`
      : '';
  const markup = `<optgroup label="System & eigene Schriften">${systems(inherit, custom, lead).map(option).join('')}</optgroup>${pinned}<optgroup label="Google Fonts">${matches === googleFontCatalog ? allGoogleOptions : googleOptions(matches)}</optgroup>`;
  return markup.replace(`value="${esc(value)}"`, `value="${esc(value)}" selected`);
}
export function fontPicker(label, key, value, wizard = false, inherit = false, settings = {}, {lead = [], binding = ''} = {}) {
  const custom = customFontOptions(settings);
  const id = `${wizard ? 'wizard' : 'design'}-font-${key}`;
  // The hidden select remains the single form value for saving, undo and export.
  return `<div class="field font-picker" id="${id}-picker" data-font-picker data-custom-fonts="${esc(JSON.stringify(custom))}" data-font-inherit="${inherit}" ${lead.length ? `data-lead-fonts="${esc(JSON.stringify(lead))}"` : ''}><span id="${id}-label">${label}</span><button type="button" class="font-picker-trigger" data-font-toggle aria-haspopup="dialog" aria-expanded="false" aria-controls="${id}-popup" aria-labelledby="${id}-label ${id}-value"><span id="${id}-value" data-font-label>${esc(labelFor(value, custom, lead))}</span><span aria-hidden="true">⌄</span></button><div id="${id}-popup" class="font-picker-popup" data-font-popup role="dialog" aria-labelledby="${id}-label" aria-describedby="${id}-note" hidden><div class="font-picker-search"><input type="search" data-font-search placeholder="${t('Schrift suchen …')}" role="combobox" aria-label="${t('{label}: Schrift suchen', {label})}" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-list" autocomplete="off"></div><small id="${id}-note" class="font-picker-note">${t('Google Fonts lädt dein Browser direkt von Google. In deiner fertigen Website liegen sie lokal.')}</small><div id="${id}-list" class="font-picker-options" role="listbox" aria-label="${label}"></div><small class="font-search-count" role="status" aria-live="polite" hidden></small><button type="button" class="font-picker-more" data-font-more hidden>${t('Weitere Schriften anzeigen')}</button></div><select id="${id}" data-font-select aria-label="${label}" hidden ${binding ? binding : wizard ? `name="${key}"` : `data-field="settings.${key}"`}>${options(value, inherit, googleFontCatalog, custom, lead)}</select></div>`;
}
function state(picker) {
  return (picker.__fontPickerState ??= {query: '', limit: 80, active: 0});
}
function setActive(picker, index) {
  const rows = [...picker.querySelectorAll('[data-font-option]')],
    input = picker.querySelector('[data-font-search]');
  const chosen = rows.length ? Math.max(0, Math.min(index, rows.length - 1)) : -1;
  state(picker).active = chosen;
  rows.forEach((row, i) => row.classList.toggle('is-active', i === chosen));
  if (rows[chosen]) input.setAttribute('aria-activedescendant', rows[chosen].id);
  else input.removeAttribute('aria-activedescendant');
  // Scroll only the results; scrollIntoView can move the wizard and dismiss the popup.
  if (rows[chosen]) {
    const list = picker.querySelector('[role="listbox"]'),
      area = list.getBoundingClientRect(),
      row = rows[chosen].getBoundingClientRect();
    if (row.top < area.top) list.scrollTop -= area.top - row.top;
    else if (row.bottom > area.bottom) list.scrollTop += row.bottom - area.bottom;
  }
}
function renderResults(picker) {
  const current = state(picker),
    select = picker.querySelector('select'),
    words = current.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const local = systems(inheritMode(picker), pickerFonts(picker), pickerLead(picker)).filter(([key, label]) =>
    words.every(word => `${key} ${label}`.toLowerCase().includes(word))
  );
  const matches = current.query ? googleRows(searchGoogleFonts(current.query)) : allGoogleRows,
    shown = matches.slice(0, current.limit),
    rows = [...local, ...shown];
  if (!current.query && !rows.some(row => row[0] === select.value))
    rows.unshift([select.value, labelFor(select.value, pickerFonts(picker), pickerLead(picker))]);
  const list = picker.querySelector('[role="listbox"]'),
    id = select.id;
  list.innerHTML = rows.length
    ? rows
        .map(
          ([key, label], i) =>
            `<div id="${id}-option-${i}" role="option" aria-selected="${key === select.value}" data-font-option="${esc(key)}"><span>${esc(label)}</span>${key === select.value ? '<span aria-hidden="true">✓</span>' : ''}</div>`
        )
        .join('')
    : `<p class="font-picker-empty">${t('Keine Schrift gefunden. Versuch einen anderen Namen.')}</p>`;
  const count = picker.querySelector('.font-search-count');
  count.hidden = !current.query;
  count.textContent = current.query
    ? `${matches.length + local.length} ${matches.length + local.length === 1 ? t('Schrift gefunden') : t('Schriften gefunden')}`
    : '';
  picker.querySelector('[data-font-more]').hidden = shown.length >= matches.length;
  current.total = rows.length;
  setActive(picker, Math.min(current.active, rows.length - 1));
}
export function filterFontPicker(input) {
  const picker = input.closest('[data-font-picker]'),
    select = picker.querySelector('select'),
    value = select.value,
    current = state(picker);
  current.query = input.value;
  current.limit = 80;
  current.active = 0;
  select.innerHTML = options(value, inheritMode(picker), searchGoogleFonts(input.value), pickerFonts(picker), pickerLead(picker));
  select.value = value;
  renderResults(picker);
}
export function closeFontPicker(picker, focus = false) {
  picker.querySelector('[data-font-popup]').hidden = true;
  picker.querySelector('[data-font-toggle]').setAttribute('aria-expanded', 'false');
  picker.querySelector('[data-font-search]').setAttribute('aria-expanded', 'false');
  if (focus) picker.querySelector('[data-font-toggle]').focus();
}
export function openFontPicker(picker) {
  const doc = picker.ownerDocument,
    win = doc.defaultView;
  doc.querySelectorAll('[data-font-picker]').forEach(other => {
    if (other !== picker) closeFontPicker(other);
  });
  const select = picker.querySelector('select'),
    input = picker.querySelector('[data-font-search]'),
    popup = picker.querySelector('[data-font-popup]'),
    trigger = picker.querySelector('[data-font-toggle]');
  input.value = '';
  Object.assign(state(picker), {query: '', limit: 80, active: 0});
  select.innerHTML = options(select.value, inheritMode(picker), googleFontCatalog, pickerFonts(picker), pickerLead(picker));
  renderResults(picker);
  popup.hidden = false;
  trigger.setAttribute('aria-expanded', 'true');
  input.setAttribute('aria-expanded', 'true');
  const rect = trigger.getBoundingClientRect(),
    width = Math.min(Math.max(220, rect.width), win.innerWidth - 24),
    below = win.innerHeight - rect.bottom - 18,
    above = rect.top - 18,
    up = below < 240 && above > below;
  Object.assign(popup.style, {
    width: `${width}px`,
    left: `${Math.max(12, Math.min(rect.left, win.innerWidth - width - 12))}px`,
    maxHeight: `${Math.max(160, Math.min(400, up ? above : below))}px`,
    top: up ? 'auto' : `${rect.bottom + 6}px`,
    bottom: up ? `${win.innerHeight - rect.top + 6}px` : 'auto'
  });
  const selected = [...picker.querySelectorAll('[data-font-option]')].findIndex(
    node => node.dataset.fontOption === select.value
  );
  setActive(picker, Math.max(0, selected));
  input.focus({preventScroll: true});
}
function sync(picker) {
  picker.querySelector('[data-font-label]').textContent = labelFor(
    picker.querySelector('select').value,
    pickerFonts(picker),
    pickerLead(picker)
  );
  if (!picker.querySelector('[data-font-popup]').hidden) renderResults(picker);
}
function choose(picker, value) {
  const select = picker.querySelector('select'),
    win = picker.ownerDocument.defaultView;
  if (select.value !== value) {
    select.value = value;
    select.dispatchEvent(new win.Event('input', {bubbles: true}));
    select.dispatchEvent(new win.Event('change', {bubbles: true}));
  }
  sync(picker);
  closeFontPicker(picker, true);
}
export function handleFontPickerKeydown(event) {
  const picker = event.target.closest('[data-font-picker]');
  if (!picker) return false;
  const popup = picker.querySelector('[data-font-popup]'),
    trigger = event.target.closest('[data-font-toggle]'),
    search = event.target.matches('[data-font-search]');
  if (event.key === 'Escape' && !popup.hidden) {
    event.preventDefault();
    closeFontPicker(picker, true);
    return true;
  }
  if (trigger && ['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    if (!popup.hidden && ['Enter', ' '].includes(event.key)) closeFontPicker(picker, true);
    else openFontPicker(picker);
    return true;
  }
  if (!search) return false;
  if (event.key === 'Enter') {
    event.preventDefault();
    const row = picker.querySelectorAll('[data-font-option]')[state(picker).active];
    if (row) choose(picker, row.dataset.fontOption);
    return true;
  }
  if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    const current = state(picker);
    if (
      event.key === 'ArrowDown' &&
      current.active >= current.total - 1 &&
      !picker.querySelector('[data-font-more]').hidden
    ) {
      current.limit += 80;
      renderResults(picker);
    }
    setActive(picker, current.active + (event.key === 'ArrowDown' ? 1 : -1));
    return true;
  }
  return false;
}
export function bindFontPickers(doc) {
  if (bound.has(doc)) return;
  bound.add(doc);
  // Non-focusable options must not blur the search before their click arrives.
  doc.addEventListener('mousedown', event => {
    if (event.button === 0 && event.target.closest('[data-font-option]')) event.preventDefault();
  });
  doc.addEventListener('click', event => {
    const picker = event.target.closest('[data-font-picker]');
    doc.querySelectorAll('[data-font-picker]').forEach(other => {
      if (other !== picker) closeFontPicker(other);
    });
    if (!picker) return;
    if (event.target.closest('[data-font-toggle]')) {
      const popup = picker.querySelector('[data-font-popup]');
      if (popup.hidden) openFontPicker(picker);
      else closeFontPicker(picker, true);
    }
    const row = event.target.closest('[data-font-option]');
    if (row) choose(picker, row.dataset.fontOption);
    if (event.target.closest('[data-font-more]')) {
      const list = picker.querySelector('[role="listbox"]'),
        offset = list.scrollTop;
      state(picker).limit += 80;
      renderResults(picker);
      list.scrollTop = offset;
    }
  });
  doc.addEventListener('input', event => {
    if (event.target.matches('[data-font-select]')) sync(event.target.closest('[data-font-picker]'));
  });
  doc.addEventListener('change', event => {
    if (event.target.matches('[data-font-select]')) sync(event.target.closest('[data-font-picker]'));
  });
  doc.addEventListener('focusout', event => {
    const picker = event.target.closest('[data-font-picker]');
    // A null relatedTarget also occurs while pressing an option. Outside clicks
    // are handled above; close here only for an actual focus move (for example Tab).
    if (picker && event.relatedTarget && !picker.contains(event.relatedTarget)) closeFontPicker(picker);
  });
  doc.addEventListener(
    'scroll',
    event =>
      doc.querySelectorAll('[data-font-picker]').forEach(picker => {
        if (!picker.querySelector('[data-font-popup]').contains(event.target)) closeFontPicker(picker);
      }),
    true
  );
  doc.defaultView.addEventListener('resize', () =>
    doc.querySelectorAll('[data-font-picker]').forEach(picker => closeFontPicker(picker))
  );
}
