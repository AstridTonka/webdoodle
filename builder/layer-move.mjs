import {t} from './i18n.mjs';
import {isContainer, descendantIds, layoutCells} from './layout-containers.mjs';
import {enterStack} from './stack-layout.mjs';
import {panelItemName} from './content-panels.mjs';
import {availableSectionSpot} from './section-placement.mjs';
import {responsiveSection, responsiveValue, setResponsive} from './responsive.mjs';

// Where a dragged layer may land: `section` (top level of a section, at its end), `into` (inside a
// container), `before`/`after` (next to another layer, with the same parent and column).
export function layerDropAllowed(page, id, target) {
  const source = page.sections.find(section => section.elements.some(element => element.id === id));
  if (!source || !target) return false;
  const group = descendantIds(source, id);
  if (target.kind === 'section') return page.sections.some(section => section.id === target.sectionId);
  if (group.has(target.id)) return false;
  const owner = page.sections.find(section => section.elements.some(element => element.id === target.id)),
    ref = owner?.elements.find(element => element.id === target.id);
  if (!ref) return false;
  if (target.kind === 'into') return isContainer(ref);
  return ['before', 'after'].includes(target.kind);
}

// A free column of a Grid/Flex container (or the first slide of a slider); 0 if all are taken.
function freeSlot(section, container, ignore) {
  if (container.type === 'stack-container') return 0;
  const used = new Set(
    section.elements.filter(element => element.parentId === container.id && !ignore.has(element.id)).map(element => element.slot)
  );
  const cells = layoutCells(container, section.elements);
  return cells.find(cell => !used.has(cell.slot))?.slot ?? cells[0]?.slot ?? 0;
}

// Moves an element together with everything inside it. Returns {sectionId, id} or null if the drop
// is not possible (unknown target, or a container dropped into itself).
export function moveLayer(page, id, target, device = 'desktop') {
  if (!layerDropAllowed(page, id, target)) return null;
  const source = page.sections.find(section => section.elements.some(element => element.id === id)),
    group = descendantIds(source, id),
    moved = source.elements.filter(element => group.has(element.id)),
    element = moved.find(item => item.id === id),
    descendants = moved.filter(item => item.id !== id);
  const dest =
    target.kind === 'section'
      ? page.sections.find(section => section.id === target.sectionId)
      : page.sections.find(section => section.elements.some(item => item.id === target.id));
  const ref = target.kind === 'section' ? null : dest.elements.find(item => item.id === target.id);
  const previousParent = element.parentId || '';
  // Where it goes in the list and which parent/column it gets.
  let parentId = '',
    slot = 0;
  if (target.kind === 'into') {
    parentId = ref.id;
    // A column row in the overview names its slot; a container row picks a free column.
    slot = Number.isInteger(target.slot) && ref.type !== 'stack-container' ? target.slot : freeSlot(dest, ref, group);
  } else if (ref) {
    parentId = ref.parentId || '';
    slot = ref.slot || 0;
  }
  source.elements = source.elements.filter(item => !group.has(item.id));
  element.parentId = parentId;
  element.slot = slot;
  const parent = dest.elements.find(item => item.id === parentId);
  enterStack(element, parent, dest.elements, {preserveOrder: previousParent === parentId && source === dest});
  if (!parentId) {
    const view = responsiveSection(dest, device),
      own = responsiveValue(element, device),
      refView = ref ? view.elements.find(item => item.id === ref.id) : null,
      roots = view.elements.filter(item => !item.parentId),
      end = roots.length ? Math.max(...roots.map(item => item.row + item.rows)) : 1,
      row = refView ? (target.kind === 'after' ? refView.row + refView.rows : refView.row) : end,
      spot = availableSectionSpot(view, own, refView ? refView.col : own.col || 1, row);
    for (const [key, value] of Object.entries(spot)) setResponsive(element, device, key, value);
  }
  const index = ref ? dest.elements.indexOf(ref) + (target.kind === 'after' ? 1 : 0) : dest.elements.length;
  dest.elements.splice(index, 0, element, ...descendants);
  return {sectionId: dest.id, id};
}

// Columns inside their container (overview drag). Flex containers and the free slider change the
// order: the column moves before/after another one with its content and settings. Grid areas have a
// fixed place, so there the two areas swap places (with content and settings). Returns the new slot of
// the moved column, or false.
const geometryKeys = ['cellColumn', 'cellRow', 'cellWidth', 'cellHeight', 'cellGridWidth', 'cellGridOffset'];
const autoName = (container, slot) => (container.type === 'content-slider' ? panelItemName(container, slot) : t('Spalte {n}', {n: slot + 1}));
export function columnDropAllowed(page, containerId, slot, target) {
  const section = page.sections.find(item => item.elements.some(element => element.id === containerId)),
    container = section?.elements.find(element => element.id === containerId);
  if (!container || !['flex-container', 'grid-container', 'content-slider'].includes(container.type)) return false;
  if (!target || target.id !== containerId || target.slot === slot) return false;
  const slots = layoutCells(container, section.elements).map(cell => cell.slot);
  return slots.includes(slot) && slots.includes(target.slot);
}
export function moveColumn(page, containerId, slot, target) {
  if (!columnDropAllowed(page, containerId, slot, target)) return false;
  const section = page.sections.find(item => item.elements.some(element => element.id === containerId)),
    container = section.elements.find(element => element.id === containerId),
    cells = layoutCells(container, section.elements);
  // Store every column explicitly so names, settings and geometry can travel.
  container.containerCells = cells.map(({id, ...cell}) => cell);
  const cellAt = value => container.containerCells.find(cell => cell.slot === value);
  if (container.type === 'grid-container') {
    const a = cellAt(slot),
      b = cellAt(target.slot);
    const swap = (one, two) => {
      for (const key of geometryKeys) [one[key], two[key]] = [two[key], one[key]];
    };
    swap(a, b);
    const devices = new Set([...Object.keys(a.responsive || {}), ...Object.keys(b.responsive || {})]);
    for (const device of devices) {
      a.responsive ??= {};
      b.responsive ??= {};
      const ra = (a.responsive[device] ??= {}),
        rb = (b.responsive[device] ??= {});
      for (const key of geometryKeys) {
        const va = ra[key],
          vb = rb[key];
        if (vb === undefined) delete ra[key];
        else ra[key] = vb;
        if (va === undefined) delete rb[key];
        else rb[key] = va;
      }
      if (!Object.keys(ra).length) delete a.responsive[device];
      if (!Object.keys(rb).length) delete b.responsive[device];
    }
    for (const cell of [a, b]) if (cell.responsive && !Object.keys(cell.responsive).length) delete cell.responsive;
    container.containerFreeGrid = true;
    return {slot};
  }
  // Flex / slider: new order, the set of slot numbers stays the same.
  const slots = cells.map(cell => cell.slot),
    order = slots.filter(value => value !== slot);
  order.splice(order.indexOf(target.slot) + (target.kind === 'after' ? 1 : 0), 0, slot);
  const mapping = new Map(order.map((value, index) => [value, slots[index]]));
  for (const cell of container.containerCells) {
    const next = mapping.get(cell.slot);
    if (cell.name === autoName(container, cell.slot)) cell.name = autoName(container, next);
    cell.slot = next;
  }
  container.containerCells.sort((x, y) => x.slot - y.slot);
  for (const child of section.elements) if (child.parentId === container.id) child.slot = mapping.get(child.slot) ?? child.slot;
  // Flex column widths belong to their column.
  const permute = weights => {
    if (!Array.isArray(weights)) return weights;
    const next = [...weights];
    for (const [from, to] of mapping) if (from < weights.length && to < weights.length) next[to] = weights[from];
    return next;
  };
  if (container.type === 'flex-container') {
    container.containerWeights = permute(container.containerWeights);
    for (const values of Object.values(container.responsive || {}))
      if (Array.isArray(values.containerWeights)) values.containerWeights = permute(values.containerWeights);
  }
  return {slot: mapping.get(slot)};
}

// Whole sections in the overview: a section dragged onto another one goes before or after it (upper or
// lower half), with all its elements. Dropping it next to itself changes nothing and is not offered.
export function sectionDropAllowed(page, id, target) {
  const from = page.sections.findIndex(section => section.id === id),
    to = page.sections.findIndex(section => section.id === target?.sectionId);
  if (from < 0 || to < 0 || from === to || !['before', 'after'].includes(target.kind)) return false;
  return !(target.kind === 'before' ? to === from + 1 : to === from - 1);
}
export function moveSectionTo(page, id, target) {
  if (!sectionDropAllowed(page, id, target)) return false;
  const [section] = page.sections.splice(page.sections.findIndex(item => item.id === id), 1),
    index = page.sections.findIndex(item => item.id === target.sectionId);
  page.sections.splice(index + (target.kind === 'after' ? 1 : 0), 0, section);
  return true;
}
