import {t} from './i18n.mjs';
// Accordion, tabs and modal are variants of the free slider ("content-slider"): the same entries
// (cells) with any elements inside, the same editing (add, rename, reorder, remove, drag content in).
// Only the website rendering and behaviour differ (panelMode).
export const panelModes = {
  slider: {item: t('Folie'), add: t('+ Folie hinzufügen'), hint: t('Folie auswählen und Elemente aus dem Werkzeugkasten einfügen oder hineinziehen.')},
  tabs: {item: 'Tab', add: t('+ Tab hinzufügen'), hint: t('Tab auswählen, Namen unter „Name im Editor“ ändern und Elemente hineinziehen. Der Name ist die Beschriftung des Reiters.')},
  accordion: {item: t('Eintrag'), add: t('+ Eintrag hinzufügen'), hint: t('Eintrag auswählen und Elemente hineinziehen. Der Name des Eintrags ist die Zeile zum Aufklappen.')},
  modal: {item: t('Inhalt'), add: '', hint: t('Der Button öffnet ein Fenster. Den Inhalt auswählen und Elemente hineinziehen.')}
};
export const panelMode = e => (Object.hasOwn(panelModes, e?.panelMode) ? e.panelMode : 'slider');
export const panelItemName = (e, index) => `${panelModes[panelMode(e)].item} ${index + 1}`;
export const panelColorKeys = [
  'panelHeaderBackground',
  'panelHeaderColor',
  'panelActiveBackground',
  'panelActiveColor',
  'panelContentBackground',
  'panelContentColor',
  'panelBorderColor'
];
export const panelDefaults = {
  panelMode: 'slider',
  modalLabel: t('Mehr erfahren'),
  accordionSingle: false,
  accordionFirstOpen: true,
  ...Object.fromEntries(panelColorKeys.map(key => [key, ''])),
  panelGap: 0,
  panelRadius: 0,
  panelTabRadius: 0,
  panelTabCorners: 'top'
};
// Tabs: 999 = pill.
const panelColor = value => {
  const text = String(value ?? '').trim();
  return /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(text) ? text.toLowerCase() : '';
};
const panelNumber = (value, max) => (Number.isFinite(Number(value)) ? Math.round(Math.max(0, Math.min(max, Number(value)))) : 0);
export function normalizePanels(input = {}) {
  return {
    panelMode: panelMode(input),
    modalLabel: String(input.modalLabel ?? panelDefaults.modalLabel).slice(0, 120) || panelDefaults.modalLabel,
    accordionSingle: input.accordionSingle === true,
    accordionFirstOpen: input.accordionFirstOpen !== false,
    ...Object.fromEntries(panelColorKeys.map(key => [key, panelColor(input[key])])),
    panelGap: panelNumber(input.panelGap, 48),
    panelRadius: panelNumber(input.panelRadius, 40),
    panelTabRadius: Number(input.panelTabRadius) >= 999 ? 999 : panelNumber(input.panelTabRadius, 40),
    panelTabCorners: input.panelTabCorners === 'all' ? 'all' : 'top'
  };
}
// Colors of headers/tabs and of the content area. The content color also becomes the text color of the
// elements inside (as container text colors do), so a light text on a dark entry needs one setting.
function panelStyle(e) {
  const vars = [
    ['--panel-head-bg', e.panelHeaderBackground],
    ['--panel-head-color', e.panelHeaderColor],
    ['--panel-active-bg', e.panelActiveBackground],
    ['--panel-active-color', e.panelActiveColor],
    ['--panel-border', e.panelBorderColor],
    ['--panel-marker', e.panelActiveColor || e.panelHeaderColor],
    // Closed entries show the header color: the active color belongs to the open entry's background.
    ['--panel-marker-closed', e.panelHeaderColor]
  ]
    .filter(([, value]) => panelColor(value))
    .map(([name, value]) => `${name}:${panelColor(value)};`);
  if (panelNumber(e.panelGap, 48)) vars.push(`--panel-gap:${panelNumber(e.panelGap, 48)}px;`);
  if (panelNumber(e.panelRadius, 40)) vars.push(`--panel-radius:${panelNumber(e.panelRadius, 40)}px;`);
  if (panelColor(e.panelHeaderBackground) || panelColor(e.panelActiveBackground) || panelNumber(e.panelGap, 48)) vars.push('--panel-pad-x:18px;');
  // Tabs have their own corners: rounded on top (sitting on the content) or all round (as buttons).
  if (panelMode(e) === 'tabs') {
    const radius = Number(e.panelTabRadius) >= 999 ? 999 : panelNumber(e.panelTabRadius, 40),
      all = e.panelTabCorners === 'all' || radius === 999;
    if (radius) vars.push(`--panel-tab-radius:${all ? `${radius}px` : `${radius}px ${radius}px 0 0`};`);
    if (all) vars.push('--panel-tab-indicator:transparent;--panel-list-line:none;--panel-list-gap:10px;');
  }
  return vars.join('');
}
function contentStyle(e) {
  const bg = panelColor(e.panelContentBackground),
    color = panelColor(e.panelContentColor);
  return `${bg ? `background:${bg};` : ''}${color ? `color:${color};--ink:${color};--muted:${color};--heading:${color};--link:${color};` : ''}`;
}

// Palette entries that create a variant.
export const panelTypes = {
  accordion: {
    name: t('Akkordeon'),
    cells: [t('Was bekomme ich?'), t('Wie läuft es ab?'), 'Was kostet es?']
  },
  tabs: {name: 'Tabs', cells: ['Tab 1', 'Tab 2', 'Tab 3']},
  modal: {name: 'Modal', cells: [t('Inhalt')]}
};
export function panelElementExtra(type, extra = {}) {
  const def = panelTypes[type];
  return {
    name: def.name,
    panelMode: type,
    ...(type === 'modal' ? {span: 4, rows: 2} : {}),
    containerCells: def.cells.map((name, slot) => ({slot, name, padding: type === 'modal' ? 32 : type === 'tabs' ? 24 : 16})),
    ...extra
  };
}

export function renderPanels(e, {editing = false, esc, renderSlide, cells}) {
  const mode = panelMode(e),
    id = esc(e.id);
  if (mode === 'tabs')
    return `<div class="site-tabs" data-tabs role="region" aria-label="${esc(e.name)}" style="${panelStyle(e)}"><div class="tabs-list" role="tablist">${cells
      .map(
        (cell, i) =>
          `<button type="button" class="tabs-tab" role="tab" id="tab-${id}-${i}" aria-controls="tabpanel-${id}-${i}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}" data-tab-to="${i}">${esc(cell.name)}</button>`
      )
      .join('')}</div>${cells
      .map(
        (cell, i) =>
          `<div class="tabs-panel" role="tabpanel" id="tabpanel-${id}-${i}" aria-labelledby="tab-${id}-${i}" tabindex="0"${i ? ' hidden' : ''} style="${contentStyle(e)}">${renderSlide(cell)}</div>`
      )
      .join('')}</div>`;
  if (mode === 'accordion')
    return `<div class="site-accordion${panelNumber(e.panelGap, 48) ? ' has-gap' : ''}"${e.accordionSingle ? ' data-accordion-single' : ''} style="${panelStyle(e)}">${cells
      .map(
        (cell, i) =>
          `<details class="accordion-item"${editing || (i === 0 && e.accordionFirstOpen !== false) ? ' open' : ''}><summary class="accordion-summary"><span>${esc(cell.name)}</span><i class="accordion-marker" aria-hidden="true"></i></summary><div class="accordion-panel" style="${contentStyle(e)}">${renderSlide(cell)}</div></details>`
      )
      .join('')}</div>`;
  if (mode === 'modal') {
    const label = esc(e.modalLabel || panelDefaults.modalLabel),
      first = cells[0];
    // In the editor the window shows below its button, so its content can be edited directly.
    return `<div class="site-modal-wrap"><button type="button" class="site-button" data-modal-open="modal-${id}" aria-haspopup="dialog">${label}</button>${
      editing
        ? `<div class="site-modal-preview"><span class="site-modal-preview-label">Fenster</span><div class="site-modal-box">${first ? renderSlide(first) : ''}</div></div>`
        : `<dialog class="site-modal" id="modal-${id}" aria-label="${esc(e.name)}"><div class="site-modal-box"><button type="button" class="site-modal-close" data-modal-close aria-label="Fenster schließen">×</button>${first ? renderSlide(first) : ''}</div></dialog>`
    }</div>`;
  }
  return '';
}

// Shared by the editor and the exported website; everything it needs stays inside this function.
export function bindPanels(doc, {editing = false, startIndex = () => 0, onChange = () => {}} = {}) {
  const cleanups = [];
  const listen = (node, type, fn) => {
    node.addEventListener(type, fn);
    cleanups.push(() => node.removeEventListener(type, fn));
  };
  for (const tabs of doc.querySelectorAll('[data-tabs]')) {
    const own = selector => [...tabs.querySelectorAll(selector)].filter(node => node.closest('[data-tabs]') === tabs);
    const buttons = own('[data-tab-to]'),
      panels = own('.tabs-panel');
    if (!buttons.length) continue;
    const show = (index, focus = false) => {
      index = Math.max(0, Math.min(buttons.length - 1, index));
      buttons.forEach((button, i) => {
        button.setAttribute('aria-selected', String(i === index));
        button.tabIndex = i === index ? 0 : -1;
      });
      panels.forEach((panel, i) => (panel.hidden = i !== index));
      if (focus) buttons[index].focus();
      return index;
    };
    show(Number(startIndex(tabs)) || 0);
    buttons.forEach((button, i) => {
      listen(button, 'click', () => onChange(tabs, show(i)));
      listen(button, 'keydown', event => {
        const keys = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: buttons.length - 1};
        if (!(event.key in keys)) return;
        event.preventDefault();
        const next = (keys[event.key] + buttons.length) % buttons.length;
        onChange(tabs, show(next, true));
      });
    });
  }
  for (const accordion of doc.querySelectorAll('[data-accordion-single]')) {
    if (editing) continue;
    const items = [...accordion.querySelectorAll(':scope > .accordion-item')];
    for (const item of items)
      listen(item, 'toggle', () => {
        if (item.open) for (const other of items) if (other !== item) other.open = false;
      });
  }
  if (!editing) {
    for (const opener of doc.querySelectorAll('[data-modal-open]')) {
      const dialog = doc.getElementById(opener.dataset.modalOpen);
      if (!dialog || typeof dialog.showModal !== 'function') continue;
      listen(opener, 'click', () => dialog.showModal());
      listen(dialog, 'click', event => {
        // A click on the dimmed backdrop (outside the box) closes the window.
        if (event.target === dialog || event.target.closest('[data-modal-close]')) dialog.close();
      });
      listen(dialog, 'close', () => opener.focus());
    }
  }
  return {destroy: () => cleanups.splice(0).forEach(fn => fn())};
}
export const panelsRuntime = () => `(${bindPanels.toString()})(document);\n`;
