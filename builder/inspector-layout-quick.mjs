import {t} from './i18n.mjs';
import {esc} from './core.mjs';
import {cellLayoutQuick, containerCellsQuick} from './inspector-scope-quick.mjs';

// "Schnell einrichten" for Flex and Grid containers (Layout tab). The chips operate the existing
// fields (data-proxy: field → value), so every rule behind those fields (keeping grid areas apart,
// device values, undo) stays exactly as it is. Exact values sit behind "…" in their row; the rest of
// the old controls moves into one folded group below "Spalten bearbeiten".
const proxyChip = (label, values, active, title = '') =>
  `<button type="button" class="quick-chip" data-proxy='${esc(JSON.stringify(values))}' aria-pressed="${active}"${title ? ` title="${esc(title)}"` : ''}>${label}</button>`;
const row = (label, chips, custom = '') =>
  `<div class="quick-row"><span class="quick-label">${label}</span><div class="quick-chips" role="group" aria-label="${esc(label)}">${chips}${custom ? `<button type="button" class="quick-chip quick-more" data-quick-more aria-expanded="false" title="${t('Eigener Wert')}" aria-label="${t('{label}: eigener Wert', {label: esc(label)})}">…</button>` : ''}</div>${custom ? `<div class="quick-custom" data-layout-custom="${esc(custom)}" hidden></div>` : ''}</div>`;
const slotRow = (label, key) => `<div class="quick-row" data-layout-slot="${key}"><span class="quick-label">${label}</span></div>`;

export function layoutQuickControls(e) {
  if (!['flex-container', 'grid-container'].includes(e?.type)) return '';
  const grid = e.type === 'grid-container',
    rows = [];
  rows.push(
    row(
      t('Spalten'),
      [1, 2, 3, 4, 5, 6]
        .map(count => proxyChip(String(count), {'element.containerColumns': String(count)}, Number(e.containerColumns) === count, count === 1 ? t('1 Spalte') : t('{n} Spalten', {n: count})))
        .join('')
    )
  );
  rows.push(grid ? slotRow(t('Vorlagen'), 'grid-presets') : slotRow(t('Aufteilung'), 'flex-ratio'));
  const gap = (e.containerGapUnit || 'px') === 'px' && (e.containerRowGapUnit || 'px') === 'px' && Number(e.containerGap) === Number(e.containerRowGap) ? Number(e.containerGap) : null;
  rows.push(
    row(
      t('Abstand'),
      [
        ['0', 0],
        ['S', 8],
        ['M', 16],
        ['L', 32],
        ['XL', 48]
      ]
        .map(([label, value]) => proxyChip(label, {'element.containerGap': value, 'element.containerRowGap': value}, gap === value, t('{value} px zwischen Spalten und Zeilen', {value})))
        .join(''),
      'gaps'
    )
  );
  // Vertical alignment comes once, from "Ausrichtung vertikal" (content of all columns); how the column
  // boxes themselves sit (equal height or not) stays in the fine tuning.
  if (grid)
    rows.push(
      row(
        t('Zeilenhöhe'),
        [
          ['S', 60],
          ['M', 100],
          ['L', 160],
          ['XL', 240]
        ]
          .map(([label, value]) => proxyChip(label, {'element.containerMinRow': value}, Number(e.containerMinRow) === value, `${value} px`))
          .join(''),
        'row-height'
      )
    );
  return `<section class="inspector-quick layout-quick" aria-label="${t('Schnell einrichten')}"><h3 class="panel-section-label">${t('SCHNELL EINRICHTEN')}</h3>${rows.join('')}</section>`;
}

// Moves the existing controls into place after the layout panel is rendered.
export function arrangeLayoutPanel(panel, e, cells = []) {
  if (!panel || !['flex-container', 'grid-container'].includes(e?.type) || panel.querySelector('.layout-quick')) return;
  const doc = panel.ownerDocument,
    grid = e.type === 'grid-container';
  const nameField = panel.querySelector('[data-field="element.name"]')?.closest('label.field');
  const editLabel = [...panel.querySelectorAll(':scope > .panel-section-label')].find(node => node.textContent.trim() === t('SPALTEN BEARBEITEN'));
  if (!nameField || !editLabel || nameField.parentElement !== panel) return;
  // Everything between the name and "Spalten bearbeiten" is the old settings block.
  const details = [];
  for (let node = nameField.nextSibling; node && node !== editLabel; node = node.nextSibling) details.push(node);
  nameField.insertAdjacentHTML('afterend', layoutQuickControls(e));
  // Content placement for all columns at once.
  panel.querySelector('.layout-quick')?.insertAdjacentHTML('beforeend', containerCellsQuick(cells));
  const quick = panel.querySelector('.layout-quick'),
    slot = key => quick.querySelector(`[data-layout-slot="${key}"]`),
    custom = key => quick.querySelector(`[data-layout-custom="${key}"]`);
  const fold = doc.createElement('details');
  fold.className = 'inspector-property-group inspector-fold';
  fold.dataset.group = 'Weitere Layout-Einstellungen';
  fold.innerHTML = `<summary><span>${t('Weitere Layout-Einstellungen')}</span></summary><div class="inspector-fold-body"></div>`;
  const body = fold.querySelector('.inspector-fold-body');
  body.append(...details);
  // Visual choices go up into the quick block.
  const ratio = body.querySelector('.flex-ratio-choices');
  if (ratio && slot('flex-ratio')) slot('flex-ratio').append(ratio);
  else slot('flex-ratio')?.remove();
  if (grid) {
    const presets = body.querySelector('.grid-preset-choices'),
      blueprint = body.querySelector('.grid-blueprint'),
      add = body.querySelector('[data-action="grid-add-cell"]');
    if (presets) slot('grid-presets')?.append(presets);
    if (blueprint) slot('grid-presets')?.append(blueprint);
    if (!presets && !blueprint) slot('grid-presets')?.remove();
    // Adding an area belongs to editing the areas.
    if (add) (editLabel.nextElementSibling?.matches('.layout-cell-list') ? editLabel.nextElementSibling : editLabel).after(add);
  }
  // Exact values behind "…".
  const gapFields = ['element.containerGap', 'element.containerRowGap']
    .map(key => body.querySelector(`[data-field="${key}"]`))
    .filter(Boolean);
  const gapRow = gapFields[0]?.closest('.field-row');
  if (gapRow && gapFields.every(input => gapRow.contains(input))) custom('gaps')?.append(gapRow);
  else for (const input of gapFields) custom('gaps')?.append(input.closest('label.field') || input);
  const rowHeight = body.querySelector('[data-field="element.containerMinRow"]')?.closest('label.field');
  if (rowHeight) custom('row-height')?.append(rowHeight);
  // The chips replace these fields; they stay in the document (hidden) because the chips operate them.
  for (const key of ['element.containerColumns'])
    body.querySelector(`[data-field="${key}"]`)?.closest('label.field')?.setAttribute('hidden', '');
  // The device switch already sits above the canvas.
  body.querySelector('.flex-device-tabs')?.remove();
  for (const row of quick.querySelectorAll('.quick-row')) {
    const box = row.querySelector('.quick-custom'),
      more = row.querySelector('[data-quick-more]');
    if (!box) continue;
    if (!box.children.length) {
      box.remove();
      more?.remove();
    } else if (!row.querySelector('.quick-chip[aria-pressed="true"]:not([data-quick-more])')) {
      box.hidden = false;
      more?.setAttribute('aria-expanded', 'true');
    }
  }
  // The last part of the tab: "Feintuning" with the remaining settings, folded.
  const tail = panel.lastElementChild;
  tail.after(fold);
  fold.insertAdjacentHTML('beforebegin', `<h3 class="panel-section-label finetuning-label">${t('FEINTUNING')}</h3>`);
}

// Proxy chips: set the real field and let the inspector handle it as if it had been edited.
export function bindLayoutProxies(root) {
  root.addEventListener('click', event => {
    const chip = event.target.closest('[data-proxy]');
    if (!chip) return;
    let values;
    try {
      values = JSON.parse(chip.dataset.proxy);
    } catch {
      return;
    }
    // Not every field re-renders the inspector: mark the chosen chip in its row right away.
    for (const other of chip.parentElement.querySelectorAll('[data-proxy]')) other.setAttribute('aria-pressed', String(other === chip));
    for (const [key, value] of Object.entries(values)) {
      // Look the field up each time: a change may re-render the inspector.
      const input = root.querySelector(`#inspector [data-field="${key}"]`);
      if (!input) continue;
      if (input.type === 'checkbox') input.checked = Boolean(value);
      else input.value = String(value);
      input.dispatchEvent(new input.ownerDocument.defaultView.Event('input', {bubbles: true}));
      input.dispatchEvent(new input.ownerDocument.defaultView.Event('change', {bubbles: true}));
    }
  });
}

// "Feintuning" title above the first folded group (sections, columns).
export function addFinetuningLabel(panel) {
  const first = panel?.querySelector(':scope > details.inspector-fold');
  if (first && !panel.querySelector(':scope > .finetuning-label'))
    first.insertAdjacentHTML('beforebegin', `<h3 class="panel-section-label finetuning-label">${t('FEINTUNING')}</h3>`);
}

// Layout tab of a selected column: "Inhalte positionieren" on top, the detailed alignment controls
// folded below (the chips replace them, so they are only reachable for distribution options).
export function arrangeCellPanel(panel, cell) {
  if (!panel || !cell || panel.querySelector('.cell-quick')) return;
  const doc = panel.ownerDocument,
    nameField = panel.querySelector('[data-field="element.name"]')?.closest('label.field');
  if (!nameField || nameField.parentElement !== panel) return;
  const rest = [];
  for (let node = nameField.nextSibling; node; node = node.nextSibling) rest.push(node);
  nameField.insertAdjacentHTML('afterend', cellLayoutQuick(cell).replace('class="inspector-quick"', 'class="inspector-quick cell-quick"'));
  if (!rest.some(node => node.nodeType === 1)) return;
  const fold = doc.createElement('details');
  fold.className = 'inspector-property-group inspector-fold';
  fold.dataset.group = 'Weitere Spalten-Einstellungen';
  fold.innerHTML = `<summary><span>${t('Weitere Spalten-Einstellungen')}</span></summary><div class="inspector-fold-body"></div>`;
  fold.querySelector('.inspector-fold-body').append(...rest);
  panel.append(fold);
  addFinetuningLabel(panel);
}
