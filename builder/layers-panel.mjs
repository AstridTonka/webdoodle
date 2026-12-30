import {t} from './i18n.mjs';
import {esc} from './core.mjs';
import {panelItemName} from './content-panels.mjs';
import {isContainer as container, layoutCells} from './layout-containers.mjs';

// The layer overview: sections with their elements, nested elements indented below their container.
// Flex and Grid containers and the free slider show their columns (slides) as their own level, also
// when empty, so every column can be selected and used as a drop target. Ebenen (stack) containers
// hold their layers directly. Used in the "Ebenen" tab and in the detachable floating window.
const hasColumns = element => ['flex-container', 'grid-container', 'content-slider'].includes(element.type);
// Keys of collapsible rows: a section, a container element, a column of a container.
export const layerKey = {
  section: id => `s:${id}`,
  element: id => `e:${id}`,
  cell: (id, slot) => `c:${id}:${slot}`
};
// `collapsed` hides what lies inside a collapsed container or column (the row itself stays, so it can
// still be selected, dragged and used as a drop target). Rows report whether they have content.
export function layerTree(section, collapsed = new Set()) {
  const byParent = new Map();
  for (const element of section.elements) {
    const key = element.parentId && section.elements.some(other => other.id === element.parentId) ? element.parentId : '';
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(element);
  }
  const rows = [],
    seen = new Set();
  const descendants = id => (byParent.get(id) || []).flatMap(child => [child.id, ...descendants(child.id)]);
  const walk = (list, depth) => {
    for (const element of list) {
      if (seen.has(element.id)) continue;
      seen.add(element.id);
      const children = byParent.get(element.id) || [],
        closed = collapsed.has(layerKey.element(element.id)),
        columns = hasColumns(element);
      rows.push({element, depth, collapsible: columns || children.length > 0, collapsed: closed});
      if (closed) {
        for (const id of descendants(element.id)) seen.add(id);
        continue;
      }
      if (!columns) {
        walk(children, depth + 1);
        continue;
      }
      const cells = layoutCells(element, section.elements);
      cells.forEach((cell, index) => {
        const inside = children.filter(child => child.slot === cell.slot),
          cellClosed = inside.length > 0 && collapsed.has(layerKey.cell(element.id, cell.slot));
        rows.push({
          cell: {
            container: element,
            slot: cell.slot,
            name: cell.name || (element.type === 'content-slider' ? panelItemName(element, index) : t('Spalte {n}', {n: index + 1}))
          },
          depth: depth + 1,
          collapsible: inside.length > 0,
          collapsed: cellClosed
        });
        if (cellClosed) for (const child of inside) for (const id of [child.id, ...descendants(child.id)]) seen.add(id);
        else walk(inside, depth + 2);
      });
      // Children whose column no longer exists stay reachable directly below the container.
      walk(
        children.filter(child => !cells.some(cell => cell.slot === child.slot)),
        depth + 1
      );
    }
  };
  walk(byParent.get('') || [], 0);
  return rows;
}

// Arrow in front of a collapsible row (its own button next to the row, not inside it).
const toggle = (key, closed, label) =>
  `<button type="button" class="layer-toggle" data-action="layer-toggle" data-layer-key="${esc(key)}" aria-expanded="${!closed}" aria-label="${closed ? t('{label} aufklappen', {label: esc(label)}) : t('{label} zuklappen', {label: esc(label)})}" title="${closed ? t('Aufklappen') : t('Zuklappen')}">${closed ? '▸' : '▾'}</button>`;
export function layerListMarkup(page, {selected = '', sectionId = '', sectionSelected = false, cell: activeCell = null, icon = () => '', collapsed = new Set()} = {}) {
  const row = ({element, cell, depth, collapsible, collapsed: closed}) => {
    const indent = `style="--layer-depth:${Math.min(depth, 10)}"`;
    let body, key, label;
    if (cell) {
      const active = activeCell?.id === cell.container.id && activeCell?.slot === cell.slot;
      body = `<button type="button" draggable="true" class="layer-element layer-cell ${active ? 'active' : ''}" data-layer-col="${cell.container.type === 'grid-container' ? 'grid' : 'order'}" data-action="select-layer-cell" data-id="${esc(cell.container.id)}" data-slot="${cell.slot}" data-layer-cell="${esc(cell.container.id)}:${cell.slot}" ${indent}${active ? ' aria-current="true"' : ''}><span>▯</span>${esc(cell.name)}</button>`;
      key = layerKey.cell(cell.container.id, cell.slot);
      label = cell.name;
    } else {
      const videoTitle = element.type === 'html-video' && element.name === 'Video'
        ? element.title?.replace(/^Erklärfilm:\s*/i, '') : '';
      const name = videoTitle && videoTitle !== 'Video' && videoTitle !== 'Hier beginnt etwas Gutes.' && videoTitle !== t('Hier beginnt etwas Gutes.')
        ? element.name + ' · ' + videoTitle : element.name;
      body = `<button type="button" draggable="true" class="layer-element ${element.id === selected ? 'active' : ''} ${element.hidden === true ? 'is-hidden' : ''} ${container(element) ? 'is-container' : ''}" data-action="select-element" data-id="${esc(element.id)}" data-layer-drag="${esc(element.id)}"${videoTitle ? ` title="${esc(name)}"` : ''} ${indent}${element.id === selected ? ' aria-current="true"' : ''}><span>${icon(element.type) || '·'}</span>${esc(name)}</button>`;
      key = layerKey.element(element.id);
      label = element.name;
    }
    return collapsible ? `<div class="layer-row" ${indent}>${toggle(key, closed, label)}${body}</div>` : body;
  };
  const tools = page.sections.length
    ? `<div class="layer-tools"><button type="button" class="text-button" data-action="layers-collapse-all">${t('Alle zuklappen')}</button><button type="button" class="text-button" data-action="layers-expand-all">${t('Alle aufklappen')}</button></div>`
    : '';
  return `${tools}<div class="layer-list">${page.sections
    .map((section, index) => {
      const count = section.elements.length,
        closed = count > 0 && collapsed.has(layerKey.section(section.id));
      return `<div class="layer-section ${section.id === sectionId ? 'active' : ''} ${closed ? 'is-collapsed' : ''}">${count ? toggle(layerKey.section(section.id), closed, section.name) : ''}<button type="button" draggable="true" data-action="select-section" data-id="${esc(section.id)}" data-layer-section="${esc(section.id)}" data-layer-section-move="${esc(section.id)}" class="layer-section-title${sectionSelected && section.id === sectionId ? ' active' : ''}"${sectionSelected && section.id === sectionId ? ' aria-current="true"' : ''} title="${t('Klicken zum Auswählen · ziehen, um den Abschnitt zu verschieben')}"><span>▦</span>${esc(section.name)}${closed ? `<em class="layer-count">${count} ${count === 1 ? 'Element' : 'Elemente'}</em>` : ''}<small>${String(index + 1).padStart(2, '0')}</small></button>${closed ? '' : layerTree(section, collapsed).map(row).join('')}</div>`;
    })
    .join('')}</div>`;
}
// Which rows are collapsed is remembered in the browser (keys are unique ids).
const collapsedKey = 'webdoodle-layers-collapsed';
export function loadLayersCollapsed(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(collapsedKey) || '[]');
    return new Set(Array.isArray(value) ? value.filter(key => typeof key === 'string').slice(0, 2000) : []);
  } catch {
    return new Set();
  }
}
export function saveLayersCollapsed(set, storage = globalThis.localStorage) {
  try {
    storage?.setItem(collapsedKey, JSON.stringify([...set].slice(-2000)));
  } catch {
    // Private mode or full storage: rows simply open again next time.
  }
}
export function toggleLayer(set, key) {
  if (set.has(key)) set.delete(key);
  else set.add(key);
  return set;
}
// "Alle zuklappen" folds the sections (handy for reordering them); "Alle aufklappen" opens everything.
export function collapseAllLayers(page, set) {
  for (const section of page.sections) set.add(layerKey.section(section.id));
  return set;
}
export function expandAllLayers(page, set) {
  const ids = new Set(page.sections.flatMap(section => [section.id, ...section.elements.map(element => element.id)]));
  for (const key of [...set]) if (ids.has(key.split(':')[1])) set.delete(key);
  return set;
}

const storageKey = 'webdoodle-layers-window';
export function loadLayersWindow(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(storageKey) || '{}');
    return {
      open: value.open === true,
      // Layers open as a detached window unless the user docked them in the sidebar once.
      docked: value.docked === true,
      x: Number.isFinite(value.x) ? value.x : null,
      y: Number.isFinite(value.y) ? value.y : null,
      width: Number.isFinite(value.width) ? value.width : 280,
      height: Number.isFinite(value.height) ? value.height : 460
    };
  } catch {
    return {open: false, docked: false, x: null, y: null, width: 280, height: 460};
  }
}
export function saveLayersWindow(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Private mode or full storage: the window simply opens at its default place next time.
  }
}

// Detached layer window: stays open while switching tabs, can be moved at its title bar and resized at
// the lower right corner. Clicks on entries use the normal editor actions (select-section/-element).
export function renderLayersWindow(doc, state, list) {
  let root = doc.querySelector('#layers-window');
  if (!state.open) {
    root?.remove();
    return null;
  }
  if (!root) {
    root = doc.createElement('aside');
    root.id = 'layers-window';
    root.className = 'layers-window';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', t('Ebenen'));
    root.innerHTML =
      `<div class="layers-window-head" data-layers-window-move title="${t('Ziehen zum Verschieben')}"><strong>${t('Ebenen')}</strong><button type="button" class="layers-window-dock" data-action="layers-dock" title="${t('Wieder in die Seitenleiste')}">${t('Andocken')}</button><button type="button" class="layers-window-close" data-action="layers-close" aria-label="${t('Ebenen-Fenster schließen')}">×</button></div><div class="layers-window-body"></div>`;
    doc.body.append(root);
    bindLayersWindow(root, state);
  }
  const view = doc.defaultView,
    width = Math.max(200, Math.min(state.width, view.innerWidth - 16)),
    height = Math.max(160, Math.min(state.height, view.innerHeight - 16)),
    x = state.x ?? view.innerWidth - width - 340,
    y = state.y ?? 120;
  Object.assign(root.style, {
    width: width + 'px',
    height: height + 'px',
    left: Math.max(8, Math.min(x, view.innerWidth - 80)) + 'px',
    top: Math.max(8, Math.min(y, view.innerHeight - 48)) + 'px'
  });
  const body = root.querySelector('.layers-window-body'),
    scroll = body.scrollTop;
  body.innerHTML = list;
  body.scrollTop = scroll;
  return root;
}

function bindLayersWindow(root, state) {
  const view = root.ownerDocument.defaultView;
  let move = null;
  root.addEventListener('pointerdown', event => {
    const head = event.target.closest('[data-layers-window-move]');
    if (!head || event.target.closest('button') || event.button !== 0) return;
    const rect = root.getBoundingClientRect();
    move = {dx: event.clientX - rect.left, dy: event.clientY - rect.top};
    head.setPointerCapture?.(event.pointerId);
    root.classList.add('is-moving');
    event.preventDefault();
  });
  root.addEventListener('pointermove', event => {
    if (!move) return;
    state.x = Math.max(8, Math.min(event.clientX - move.dx, view.innerWidth - 80));
    state.y = Math.max(8, Math.min(event.clientY - move.dy, view.innerHeight - 48));
    root.style.left = state.x + 'px';
    root.style.top = state.y + 'px';
  });
  const end = () => {
    if (!move) return;
    move = null;
    root.classList.remove('is-moving');
    saveLayersWindow(state);
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  // Resizing uses the native corner (CSS resize); remember the size.
  if (view.ResizeObserver)
    new view.ResizeObserver(() => {
      if (!root.isConnected || !root.offsetWidth) return;
      if (state.width === root.offsetWidth && state.height === root.offsetHeight) return;
      state.width = root.offsetWidth;
      state.height = root.offsetHeight;
      saveLayersWindow(state);
    }).observe(root);
}

// Drag and drop inside the layer list (tab and window). A container row takes the dragged layer in
// its middle; the upper and lower edge of any row place it before or after; a section title moves it
// to the end of that section. `move(id, target)` does the actual change (one undo step).
export function layerDropTarget(row, clientY) {
  if (row.matches('[data-layer-section]')) return {kind: 'section', sectionId: row.dataset.layerSection};
  if (row.matches('[data-layer-cell]')) return {kind: 'into', id: row.dataset.id, slot: Number(row.dataset.slot)};
  const rect = row.getBoundingClientRect(),
    ratio = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.5,
    id = row.dataset.layerDrag;
  if (row.classList.contains('is-container')) return {kind: ratio < 0.25 ? 'before' : ratio > 0.75 ? 'after' : 'into', id};
  return {kind: ratio < 0.5 ? 'before' : 'after', id};
}
// Columns drag only among the columns of their own container: before/after (Flex, slider) or onto
// another area to swap places (Grid).
export function columnDropTarget(row, clientY, grid = false) {
  if (!row?.matches('[data-layer-cell]')) return null;
  const rect = row.getBoundingClientRect(),
    ratio = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.5;
  return {kind: grid ? 'swap' : ratio < 0.5 ? 'before' : 'after', id: row.dataset.id, slot: Number(row.dataset.slot)};
}
// A dragged section goes before or after the section under the pointer (upper or lower half of its block).
export function sectionDropTarget(block, clientY) {
  const title = block?.querySelector('[data-layer-section]');
  if (!title) return null;
  const rect = block.getBoundingClientRect(),
    ratio = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.5;
  return {kind: ratio < 0.5 ? 'before' : 'after', sectionId: title.dataset.layerSection};
}
export function bindLayerDrag(
  doc,
  {move, allowed = () => true, moveColumn = () => {}, columnAllowed = () => false, moveSection = () => {}, sectionAllowed = () => false}
) {
  let dragged = '',
    column = null,
    section = '';
  const clear = () =>
    doc.querySelectorAll('.layer-drop-before,.layer-drop-after,.layer-drop-into,.is-layer-dragging').forEach(node =>
      node.classList.remove('layer-drop-before', 'layer-drop-after', 'layer-drop-into', 'is-layer-dragging')
    );
  const active = () => dragged || column || section;
  const unmark = () =>
    doc.querySelectorAll('.layer-drop-before,.layer-drop-after,.layer-drop-into').forEach(node =>
      node.classList.remove('layer-drop-before', 'layer-drop-after', 'layer-drop-into')
    );
  const rowAt = event => event.target.closest?.('.layer-list [data-layer-drag],.layer-list [data-layer-section],.layer-list [data-layer-cell]');
  const resolve = event => {
    if (section) {
      const block = event.target.closest?.('.layer-list .layer-section'),
        target = block && sectionDropTarget(block, event.clientY);
      return block ? {row: block, target: target && sectionAllowed(section, target) ? target : null} : null;
    }
    const row = rowAt(event);
    if (!row) return null;
    if (column) {
      const target = columnDropTarget(row, event.clientY, column.grid);
      return target && columnAllowed(column.id, column.slot, target) ? {row, target} : {row, target: null};
    }
    const target = layerDropTarget(row, event.clientY);
    return {row, target: allowed(dragged, target) ? target : null};
  };
  doc.addEventListener('dragstart', event => {
    const sectionRow = event.target.closest?.('.layer-list [data-layer-section-move]');
    if (sectionRow) {
      section = sectionRow.dataset.layerSectionMove;
      dragged = '';
      column = null;
      sectionRow.closest('.layer-section').classList.add('is-layer-dragging');
      try {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', section);
      } catch {
        // See below.
      }
      return;
    }
    const cellRow = event.target.closest?.('.layer-list [data-layer-col]'),
      row = cellRow ? null : event.target.closest?.('.layer-list [data-layer-drag]');
    if (!row && !cellRow) return;
    if (cellRow) {
      column = {id: cellRow.dataset.id, slot: Number(cellRow.dataset.slot), grid: cellRow.dataset.layerCol === 'grid'};
      dragged = '';
    } else {
      dragged = row.dataset.layerDrag;
      column = null;
    }
    (row || cellRow).classList.add('is-layer-dragging');
    try {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', dragged || `${column.id}:${column.slot}`);
    } catch {
      // Some browsers refuse data on synthetic events; the id is kept here anyway.
    }
  });
  doc.addEventListener('dragover', event => {
    if (!active()) return;
    const found = resolve(event);
    if (!found) return;
    unmark();
    if (!found.target) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    const kind = found.target.kind;
    found.row.classList.add(`layer-drop-${['section', 'swap', 'into'].includes(kind) ? 'into' : kind}`);
  });
  doc.addEventListener('drop', event => {
    if (!active()) return;
    const found = resolve(event);
    if (!found) return;
    event.preventDefault();
    const id = dragged,
      col = column,
      moved = section;
    dragged = '';
    column = null;
    section = '';
    clear();
    if (!found.target) return;
    if (moved) moveSection(moved, found.target);
    else if (col) moveColumn(col.id, col.slot, found.target);
    else move(id, found.target);
  });
  doc.addEventListener('dragend', () => {
    dragged = '';
    column = null;
    section = '';
    clear();
  });
}
