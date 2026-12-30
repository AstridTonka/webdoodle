import {t} from './i18n.mjs';
import {deviceIcon} from './device-icons.mjs';
import {gapPixels} from './distance-geometry.mjs';
import {distanceCSS} from './distance-units.mjs';
import {stackPlacementControls} from './stack-ui.mjs';
import {createDragFeedback} from './drag-feedback.mjs';
import {
  layoutCells,
  flexLayoutPresets,
  normalizeWeights,
  layoutHeightUnits,
  flexCellStyle
} from './layout-containers.mjs';
function flexRowEdge(handle, view) {
  const layout = handle.closest('[data-container-layout]');
  if (!layout) return null;
  const style = layout.ownerDocument.defaultView.getComputedStyle(layout),
    direction =
      view?.containerDirection ||
      style.flexDirection ||
      style.getPropertyValue('--container-direction').trim() ||
      'row';
  if (direction.startsWith('column')) return null;
  const cells = [...layout.children].filter(node => node.hasAttribute('data-container-cell')),
    slot = Number(handle.dataset.containerCellEdge),
    node = cells.find(node => Number(node.dataset.containerCell) === slot);
  if (!node) return null;
  const a = node.getBoundingClientRect(),
    rect = layout.getBoundingClientRect();
  if (rect.width <= 0 || a.width <= 0 || a.height <= 0) return null;
  const sign = direction === 'row-reverse' ? -1 : 1,
    row = cells
      .map(node => ({node, rect: node.getBoundingClientRect()}))
      .filter(
        ({rect: b}) => b.width > 0 && Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top) > 0.5
      );
  if (
    row.some(
      ({node: other, rect: b}) =>
        other !== node && (sign === 1 ? b.left + b.width > a.left + a.width + 0.5 : b.left < a.left - 0.5)
    )
  )
    return null;
  const gap = gapPixels(
    layout,
    'column',
    view ? distanceCSS(view, 'containerGap') : style.getPropertyValue('--container-gap')
  );
  const margins = row.reduce((sum, {node}) => {
      const cellStyle = layout.ownerDocument.defaultView.getComputedStyle(node);
      return sum + (parseFloat(cellStyle.marginLeft) || 0) + (parseFloat(cellStyle.marginRight) || 0);
    }, 0),
    others = row.reduce((sum, cell) => sum + (cell.node === node ? 0 : cell.rect.width), 0),
    full = rect.width + gap;
  // Stay within this row; rounding up could move its last cell onto a new line.
  const maximum = Math.min(
    100,
    Math.floor(((rect.width - others - margins - gap * (row.length - 1) + gap) / full) * 100000 + 1e-7) / 1000
  );
  if (maximum <= 0) return null;
  return {
    layout,
    slots: [slot],
    a,
    rect,
    gap,
    sign,
    full,
    maximum,
    first: ((a.width + gap) / full) * 100,
    minimum: Math.min(maximum, Math.max(0.1, ((16 + gap) / full) * 100))
  };
}
function flexDividerPair(handle, view) {
  const layout = handle.closest('[data-container-layout]');
  if (!layout) return null;
  const style = layout.ownerDocument.defaultView.getComputedStyle(layout),
    direction = view?.containerDirection || style.flexDirection;
  if (direction.startsWith('column')) return null;
  const slots = [Number(handle.dataset.containerCellA), Number(handle.dataset.containerCellB)],
    nodes = slots.map(slot =>
      [...layout.children].find(
        cell => Number(cell.dataset.containerCell) === slot && cell.hasAttribute('data-container-cell')
      )
    );
  if (nodes.some(node => !node)) return null;
  const [a, b] = nodes.map(node => node.getBoundingClientRect()),
    rect = layout.getBoundingClientRect();
  const top = Math.max(a.top, b.top),
    bottom = Math.min(a.bottom ?? a.top + a.height, b.bottom ?? b.top + b.height);
  if (
    rect.width <= 0 ||
    a.width <= 0 ||
    b.width <= 0 ||
    bottom - top < 0.5 ||
    Math.max(a.left, b.left) < Math.min(a.right, b.right) - 1
  )
    return null;
  const gap = gapPixels(
    layout,
    'column',
    view ? distanceCSS(view, 'containerGap') : style.getPropertyValue('--container-gap')
  );
  return {layout, slots, a, b, rect, gap, top, bottom, sign: a.left < b.left ? 1 : -1};
}
export function syncFlexCellWidths(doc, view) {
  const layout = doc.querySelector(`[data-container-layout="${view.id}"]`);
  if (!layout) return;
  const cells = layoutCells(view);
  for (const node of layout.children) {
    if (!node.hasAttribute('data-container-cell')) continue;
    const cell = cells.find(c => c.slot === Number(node.dataset.containerCell));
    if (!cell) continue;
    for (const declaration of flexCellStyle(cell, view, true).split(';').filter(Boolean)) {
      const colon = declaration.indexOf(':');
      node.style.setProperty(declaration.slice(0, colon), declaration.slice(colon + 1));
    }
  }
}
export function syncFlexWidthChanges(doc, id, changes) {
  const layout = doc.querySelector(`[data-container-layout="${id}"]`);
  if (!layout) return;
  const view = {
    type: 'flex-container',
    containerDirection: layout.style.getPropertyValue('--container-direction').trim() || 'row'
  };
  for (const {slot, width} of changes) {
    const node = [...layout.children].find(node => node.dataset.containerCell === String(slot));
    if (!node) continue;
    for (const declaration of flexCellStyle({cellFlexWidth: width}, view, true).split(';').filter(Boolean)) {
      const colon = declaration.indexOf(':'),
        property = declaration.slice(0, colon),
        value = declaration.slice(colon + 1);
      if (node.style.getPropertyValue(property) !== value) node.style.setProperty(property, value);
    }
  }
}
export function syncContainerGuides(doc, onlyLayout) {
  const parse = value =>
    /^\s*\d+(?:\.\d+)?px(?:\s+\d+(?:\.\d+)?px)*\s*$/.test(value || '') ? value.trim().split(/\s+/).map(parseFloat) : [];
  for (const layout of onlyLayout ? [onlyLayout] : doc.querySelectorAll('[data-container-layout]')) {
    if (!layout.querySelector(':scope > .container-divider,:scope > .container-row-divider')) continue;
    const style = doc.defaultView.getComputedStyle(layout);
    for (const [selector, attribute, property, sizes, gap] of [
      [
        '.container-divider',
        'containerDivider',
        'left',
        parse(style.gridTemplateColumns),
        gapPixels(layout, 'column', style.getPropertyValue('--container-gap'))
      ],
      [
        '.container-row-divider',
        'containerRowDivider',
        'top',
        parse(style.gridTemplateRows),
        gapPixels(layout, 'row', style.getPropertyValue('--container-row-gap'))
      ]
    ]) {
      for (const handle of layout.querySelectorAll(':scope > ' + selector)) {
        if (handle.hasAttribute('data-container-cell-edge')) {
          const edge = flexRowEdge(handle);
          handle.hidden = !edge;
          if (edge) {
            handle.style.left = `${(edge.sign === 1 ? edge.a.left + edge.a.width : edge.a.left) - edge.rect.left}px`;
            handle.style.top = `${edge.a.top - edge.rect.top}px`;
            handle.style.bottom = 'auto';
            handle.style.height = `${edge.a.height}px`;
            handle.setAttribute('aria-valuemin', Math.ceil(edge.minimum * 1000) / 1000);
            handle.setAttribute('aria-valuemax', edge.maximum);
            handle.setAttribute('aria-valuenow', Math.min(edge.maximum, Math.round(edge.first * 1000) / 1000));
          }
          continue;
        }
        if (handle.hasAttribute('data-container-cell-a')) {
          const pair = flexDividerPair(handle);
          handle.hidden = !pair;
          if (pair) {
            handle.style.left = `${(pair.sign === 1 ? pair.a.right + pair.b.left : pair.b.right + pair.a.left) / 2 - pair.rect.left}px`;
            handle.style.top = `${pair.top - pair.rect.top}px`;
            handle.style.bottom = 'auto';
            handle.style.height = `${pair.bottom - pair.top}px`;
            handle.setAttribute('aria-valuenow', Math.round((pair.a.width / (pair.a.width + pair.b.width)) * 100));
          }
          continue;
        }
        const index = Number(handle.dataset[attribute]);
        if (style.display === 'grid' && sizes.length) {
          handle.hidden = index >= sizes.length - 1;
          if (!handle.hidden)
            handle.style[property] = `${sizes.slice(0, index + 1).reduce((a, b) => a + b, 0) + (index + 0.5) * gap}px`;
        } else if (selector === '.container-divider' && style.display === 'flex') {
          const cells = [...layout.children].filter(cell => cell.matches('.layout-cell')),
            columns = parseInt(style.getPropertyValue('--container-columns'), 10) || cells.length,
            rect = layout.getBoundingClientRect();
          const bounds = cells.map((cell, slot) => ({
            slot: Number(cell.dataset.containerCell ?? slot),
            rect: cell.getBoundingClientRect()
          }));
          let left = bounds[index]?.rect,
            right = bounds[index + 1]?.rect;
          // Reversed, incomplete rows may start with a later pair of columns.
          for (const a of bounds.filter(c => c.slot % columns === index)) {
            const b = bounds.find(c => c.slot % columns === index + 1 && Math.abs(c.rect.top - a.rect.top) <= 1);
            if (b) {
              left = a.rect;
              right = b.rect;
              break;
            }
          }
          handle.hidden =
            style.flexDirection.startsWith('column') ||
            !right ||
            (left.width > 0 && Math.abs(left.top - right.top) > 1);
          if (!handle.hidden && left.width > 0) {
            handle.style.left = `${(left.left < right.left ? left.right + right.left : right.right + left.left) / 2 - rect.left}px`;
            handle.style.top = `${Math.max(left.top, right.top) - rect.top}px`;
            handle.style.bottom = 'auto';
            handle.style.height = `${Math.min(left.height, right.height)}px`;
          }
        }
      }
    }
  }
}
function flexControls(e, {field, select, device = 'desktop'}) {
  const weights = normalizeWeights(e.containerWeights, e.containerColumns),
    sum = weights.reduce((a, b) => a + b, 0);
  const same = ratio =>
    !e.containerCells?.some(cell => cell.cellFlexWidth) &&
    ratio.length === weights.length &&
    ratio.every((w, i) => Math.abs(w / ratio.reduce((a, b) => a + b, 0) - weights[i] / sum) < 0.005) &&
    e.containerDirection === 'row';
  const presets = flexLayoutPresets[e.containerColumns] || [];
  return `<div class="panel-section-label">${t('SPALTENLAYOUT')}</div><div class="flex-device-tabs" role="group" aria-label="${t('Layout für Gerät bearbeiten')}">${[
    ['desktop', t('Desktop')],
    ['tablet', t('Tablet')],
    ['mobile', t('Mobil')]
  ]
    .map(
      ([id, label]) =>
        `<button type="button" data-device="${id}" aria-pressed="${device === id}">${deviceIcon(id)}${label}</button>`
    )
    .join(
      ''
    )}</div><p class="small-note">${device === 'desktop' ? t('Desktop ist die Basis. Tablet und Mobil lassen sich separat anpassen.') : device === 'mobile' ? t('Mobil stehen die Spalten standardmäßig untereinander.') : t('Tablet übernimmt zunächst das Desktop-Layout.')}</p>${select(
    t('Standardspalten pro Zeile'),
    'element.containerColumns',
    String(e.containerColumns),
    Array.from({length: 6}, (_, i) => [String(i + 1), i === 0 ? t('1 Spalte') : t('{n} Spalten', {n: i + 1})])
  )}<div class="flex-ratio-choices" role="group" aria-label="${t('Spaltenaufteilung')}">${presets
    .map(ratio => {
      const total = ratio.reduce((a, b) => a + b, 0),
        label = ratio.map(w => Math.round((w / total) * 100) + ' %').join(' / ');
      return `<button type="button" data-flex-ratio="${ratio.join(',')}" aria-pressed="${same(ratio)}" aria-label="${label}" title="${label}"><span class="flex-ratio-preview">${ratio.map(w => `<i style="flex:${w}"></i>`).join('')}</span><small>${ratio.join(' : ')}</small></button>`;
    })
    .join(
      ''
    )}</div><div class="panel-section-label">${t('SPALTENABSTÄNDE')}</div><div class="field-row">${field(t('Spaltenabstand (px)'), 'element.containerGap', e.containerGap, 'number', 'min="0" max="160"')}${field(t('Zeilenabstand (px)'), 'element.containerRowGap', e.containerRowGap, 'number', 'min="0" max="160"')}</div><label class="config-check"><input type="checkbox" data-field="element.containerReverse" ${e.containerReverse ? 'checked' : ''}> ${t('Reihenfolge umkehren')}</label>${select(
    t('Höhe der Spalten'),
    'element.containerAlign',
    e.containerAlign,
    [
      ['stretch', t('Alle gleich hoch')],
      ['flex-start', t('Nach Inhalt, oben')],
      ['center', t('Nach Inhalt, mittig')],
      ['flex-end', t('Nach Inhalt, unten')]
    ]
  )}${field(t('Maximale Inhaltsbreite (px, 0 = voll)'), 'element.containerMaxWidth', e.containerMaxWidth, 'number', 'min="0" max="2400"')}<details class="flex-advanced"><summary>${t('Weitere Flex-Einstellungen')}</summary>${select(
    t('Richtung'),
    'element.containerDirection',
    e.containerDirection,
    [
      ['row', t('Nebeneinander')],
      ['column', t('Untereinander')],
      ['row-reverse', t('Nebeneinander, umgekehrt')],
      ['column-reverse', t('Untereinander, umgekehrt')]
    ]
  )}${select(t('Umbruch'), 'element.containerWrap', e.containerWrap, [
    ['wrap', t('Umbrechen erlauben')],
    ['nowrap', t('Eine Zeile')]
  ])}${select(t('Verteilung'), 'element.containerJustify', e.containerJustify, [
    ['flex-start', t('Am Anfang')],
    ['center', t('Zentriert')],
    ['flex-end', t('Am Ende')],
    ['space-between', t('Platz dazwischen')],
    ['space-around', t('Platz außen und dazwischen')],
    ['space-evenly', t('Gleichmäßige Abstände')]
  ])}${select(t('Freien Platz ausfüllen'), 'element.containerGrow', String(e.containerGrow), [
    ['0', t('Spaltenbreiten beibehalten')],
    ['1', t('Spalten wachsen lassen')]
  ])}${select(t('Zeilen verteilen'), 'element.containerAlignContent', e.containerAlignContent, [
    ['stretch', t('Strecken')],
    ['flex-start', t('Am Anfang')],
    ['center', t('Mittig')],
    ['flex-end', t('Am Ende')],
    ['space-between', t('Platz dazwischen')],
    ['space-around', t('Platz außen und dazwischen')]
  ])}</details>${device !== 'desktop' ? `<button type="button" class="btn btn-wide btn-quiet" data-action="flex-reset-layout">${t('Geräte-Layout zurücksetzen')}</button>` : ''}<p class="small-note">${t('Spaltenbreiten direkt an den Griffen auf der Leinwand ziehen. Bei weniger Spalten pro Zeile bleiben vorhandene Inhalte in weiteren Zeilen erhalten.')}</p>`;
}
export function containerControls(e, options) {
  if (e.type === 'flex-container') return flexControls(e, options);
  const {field, select} = options;
  return `<div class="panel-section-label">${t('GRID-CONTAINER')}</div>${select(
    t('Spalten'),
    'element.containerColumns',
    String(e.containerColumns),
    Array.from({length: 12}, (_, i) => i + 1).map(n => [String(n), n === 1 ? t('1 Spalte') : t('{n} Spalten', {n})])
  )}<p class="small-note grid-row-count">${e.containerRows === 1 ? t('1 Zeile') : t('{n} Zeilen', {n: e.containerRows})} · ${t('ergeben sich automatisch aus den Flächen. Neue Flächen oder größer gezogene Flächen fügen Zeilen hinzu, leere Zeilen unten fallen weg.')}</p><label class="field"><span>${t('Spaltenaufteilung')}</span><select data-container-preset><option value="">${t('Aufteilung wählen …')}</option><option value="1,1">${t('2 · gleich breit')}</option><option value="1,2">${t('2 · ein Drittel / zwei Drittel')}</option><option value="2,1">${t('2 · zwei Drittel / ein Drittel')}</option><option value="1,1,1">${t('3 · gleich breit')}</option><option value="1,2,1">${t('3 · breite Mitte')}</option><option value="1,1,1,1">${t('4 · gleich breit')}</option><option value="1,1,1,1,1,1">${t('6 · gleich breit')}</option></select></label>${field(t('Spaltenabstand (px)'), 'element.containerGap', e.containerGap, 'number', 'min="0" max="80"')}${field(t('Zeilenabstand (px)'), 'element.containerRowGap', e.containerRowGap, 'number', 'min="0" max="160"')}${field(t('Maximale Inhaltsbreite (px, 0 = voll)'), 'element.containerMaxWidth', e.containerMaxWidth, 'number', 'min="0" max="2400"')}${field(t('Zeilenhöhe (px)'), 'element.containerMinRow', e.containerMinRow, 'number', 'min="24" max="1200"')}<p class="small-note">${t('Spalte anklicken, dann Elemente hinzufügen oder hineinziehen. Das Raster bleibt fest. Nur die inneren Spalten lassen sich am Namen verschieben und rechts, unten oder an der Ecke aufziehen.')}</p>`;
}
export function childPlacementControls(e, section, {field, select}) {
  const parent = section.elements.find(item => item.id === e.parentId);
  if (!parent) return '';
  if (parent.type === 'stack-container') return stackPlacementControls(e, {field, anchors: false});
  const actions = `<button type="button" class="btn btn-wide btn-outline" data-action="layout-select-parent" data-id="${parent.id}">${t('Container bearbeiten')}</button><button type="button" class="btn btn-wide btn-quiet" data-action="move-to-section">${t('In den Abschnitt verschieben')}</button>`;
  return (
    actions +
    (parent.type === 'grid-container'
      ? `<details class="flex-advanced" data-child-placement-advanced><summary>${t('Erweitert')}</summary><div class="panel-section-label">${t('POSITION IM GRID')}</div>${select(
          t('Spalte'),
          'element.slot',
          String(e.slot),
          layoutCells(parent, section.elements).map(cell => [String(cell.slot), cell.name])
        )}</details>`
      : '')
  );
}
const bound = new WeakSet();
function flexResizeStart(handle, view) {
  if (handle.hasAttribute('data-container-cell-edge')) {
    return flexRowEdge(handle, view);
  }
  const pair = flexDividerPair(handle, view);
  if (!pair) return null;
  const full = pair.rect.width + pair.gap,
    shares = [pair.a.width, pair.b.width].map(width => ((width + pair.gap) / full) * 100);
  // Round the pair total down so rounding cannot push a third cell onto a new line.
  const total = Math.floor((shares[0] + shares[1]) * 1000 + 1e-7) / 1000;
  if (total <= 0 || total > 200) return null;
  return {
    ...pair,
    full,
    total,
    first: shares[0],
    minimum: Math.min(total / 2, Math.max(0.1, ((16 + pair.gap) / full) * 100))
  };
}
function flexResizeWidths(pair, delta) {
  if (pair.slots.length === 1)
    return [
      {
        slot: pair.slots[0],
        width: Math.round(Math.max(pair.minimum, Math.min(pair.maximum, pair.first + delta)) * 1000) / 1000
      }
    ];
  const min = Math.max(pair.minimum, pair.total - 100),
    max = Math.min(100, pair.total - pair.minimum);
  const first = Math.round(Math.max(min, Math.min(max, pair.first + delta)) * 1000) / 1000;
  return [
    {slot: pair.slots[0], width: first},
    {slot: pair.slots[1], width: Math.round((pair.total - first) * 1000) / 1000}
  ];
}
export function bindContainerResizing(doc, api) {
  if (bound.has(doc)) return;
  bound.add(doc);
  let drag;
  const release = d => {
    try {
      d.handle?.releasePointerCapture?.(d.pointer);
    } catch {}
  };
  const cancel = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    d.feedback?.destroy();
    release(d);
    api.cancel(d.before);
  };
  doc.addEventListener('pointerdown', event => {
    const handle = event.target.closest('[data-container-divider],[data-container-row-divider]');
    if (!handle || event.button !== 0) return;
    if (handle.hasAttribute('data-container-cell-a') || handle.hasAttribute('data-container-cell-edge')) {
      if (handle.hidden || !api.updateCells) return;
      const id = handle.dataset.containerId,
        pair = flexResizeStart(handle, api.view(id));
      if (!pair) return;
      event.preventDefault();
      event.stopPropagation();
      drag = {
        id,
        pair,
        x: event.clientX,
        before: api.begin(),
        pointer: event.pointerId,
        handle,
        feedback: createDragFeedback(doc)
      };
      try {
        handle.setPointerCapture?.(event.pointerId);
      } catch {}
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const id = handle.dataset.containerId,
      view = api.view(id),
      layout = handle.closest('[data-container-layout]'),
      rect = layout.getBoundingClientRect(),
      row = handle.hasAttribute('data-container-row-divider'),
      column = Number(row ? handle.dataset.containerRowDivider : handle.dataset.containerDivider),
      key = row ? 'containerRowWeights' : 'containerWeights',
      weights = [...view[key]];
    if (!Number.isFinite(weights[column + 1])) return;
    const reverse =
      !row &&
      view.type === 'flex-container' &&
      (view.containerDirection === 'row-reverse') !== Boolean(view.containerReverse);
    drag = {
      id,
      column,
      key,
      row,
      sign: reverse ? -1 : 1,
      weights,
      total: weights.reduce((a, b) => a + b, 0),
      x: row ? event.clientY : event.clientX,
      width: Math.max(
        1,
        (row ? rect.height : rect.width) -
          ((row ? view.containerRows : view.containerColumns) - 1) *
            gapPixels(layout, row ? 'row' : 'column', distanceCSS(view, row ? 'containerRowGap' : 'containerGap'))
      ),
      before: api.begin(),
      pointer: event.pointerId
    };
    handle.setPointerCapture?.(event.pointerId);
  });
  doc.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const d = drag;
    if (d.pair) {
      const delta = ((d.pair.sign * (event.clientX - d.x)) / d.pair.full) * 100,
        changes = flexResizeWidths(d.pair, delta),
        limited = Math.abs(changes[0].width - (d.pair.first + delta)) > 0.002;
      d.feedback.update(
        limited
          ? d.pair.slots.length === 1 && delta > 0
            ? t('Zeilenende erreicht.')
            : t('Mindestbreite erreicht.')
          : `${changes.map(change => change.width.toLocaleString('de-DE', {maximumFractionDigits: 1}) + ' %').join(' / ')}`,
        {x: event.clientX, y: event.clientY, limited}
      );
      api.updateCells(d.id, changes);
      return;
    }
    const weights = [...d.weights],
      pair = weights[d.column] + weights[d.column + 1],
      left = Math.max(
        0.1,
        Math.min(
          pair - 0.1,
          weights[d.column] + ((d.sign * ((d.row ? event.clientY : event.clientX) - d.x)) / d.width) * d.total
        )
      );
    weights[d.column] = Math.round(left * 100) / 100;
    weights[d.column + 1] = Math.round((pair - left) * 100) / 100;
    api.update(d.id, weights, d.key);
  });
  const finish = event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const d = drag;
    drag = null;
    d.feedback?.destroy();
    release(d);
    api.finish(d.before);
  };
  doc.addEventListener('pointerup', finish);
  for (const name of ['pointercancel', 'lostpointercapture'])
    doc.addEventListener(name, event => {
      if (drag && event.pointerId === drag.pointer) cancel();
    });
  doc.addEventListener('keydown', event => {
    if (event.key === 'Escape' && drag) {
      event.preventDefault();
      event.stopImmediatePropagation();
      cancel();
      return;
    }
    const handle = event.target.closest('[data-container-divider],[data-container-row-divider]');
    if (!handle) return;
    const row = handle.hasAttribute('data-container-row-divider');
    if (!(row ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight']).includes(event.key)) return;
    if (handle.hasAttribute('data-container-cell-a') || handle.hasAttribute('data-container-cell-edge')) {
      if (handle.hidden || !api.updateCells) return;
      const id = handle.dataset.containerId,
        pair = flexResizeStart(handle, api.view(id));
      if (!pair) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const before = api.begin();
      api.updateCells(
        id,
        flexResizeWidths(pair, (event.key === 'ArrowRight' ? 1 : -1) * pair.sign * (event.shiftKey ? 5 : 1))
      );
      api.finish(before);
      const selector =
        pair.slots.length === 1
          ? `[data-container-cell-edge="${pair.slots[0]}"]`
          : `[data-container-cell-a="${pair.slots[0]}"][data-container-cell-b="${pair.slots[1]}"]`;
      const next = doc.querySelector(`[data-container-layout="${id}"] > ${selector}`);
      if (next && !next.hidden) next.focus({preventScroll: true});
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    const id = handle.dataset.containerId,
      view = api.view(id),
      key = row ? 'containerRowWeights' : 'containerWeights',
      weights = [...view[key]],
      column = Number(row ? handle.dataset.containerRowDivider : handle.dataset.containerDivider),
      pair = weights[column] + weights[column + 1],
      reverse =
        !row &&
        view.type === 'flex-container' &&
        (view.containerDirection === 'row-reverse') !== Boolean(view.containerReverse),
      delta =
        (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1) * (reverse ? -1 : 1) * (event.shiftKey ? 0.5 : 0.1);
    if (!Number.isFinite(pair)) return;
    const before = api.begin();
    weights[column] = Math.max(0.1, Math.min(pair - 0.1, weights[column] + delta));
    weights[column + 1] = pair - weights[column];
    api.update(id, weights, key);
    api.finish(before);
  });
}

// Minimum height of a flex container, with units. Shown under Stil → Größe; the resize grip writes it in px.
export function containerMinHeightControls(e, {field, select}) {
  return `<div class="field-row layout-height-control">${field(t('Mindesthöhe'), 'element.containerMinHeight', e.containerMinHeight, 'number', 'min="0" max="1600" step="any" data-auto-value="0"')}${select(
    t('Einheit'),
    'element.containerMinHeightUnit',
    e.containerMinHeightUnit,
    layoutHeightUnits.map(unit => [unit, unit])
  )}</div><p class="small-note">${t('vh: Bildschirmhöhe · %: Höhe des übergeordneten Bereichs (benötigt eine festgelegte Höhe) · rem/em: Schriftgröße. Mit dem Griff unten am Container direkt auf der Leinwand ändern.')}</p>`;
}
