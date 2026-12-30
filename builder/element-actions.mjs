import {t} from './i18n.mjs';
import {clone, uid} from './core.mjs';
import {layoutCells, descendantIds, fitGridAreas, normalizeWeights} from './layout-containers.mjs';
import {responsiveSection, setResponsive} from './responsive.mjs';

export function copyElementTrees(section, roots) {
  const ids = new Set(roots.flatMap(id => [...descendantIds(section, id)])),
    copies = clone(section.elements.filter(element => ids.has(element.id))),
    mapping = new Map(copies.map(element => [element.id, uid()]));
  for (const element of copies) {
    element.id = mapping.get(element.id);
    element.parentId = mapping.get(element.parentId) || element.parentId;
    for (const cell of element.containerCells || []) cell.id = `${element.id}-cell-${cell.slot}`;
  }
  return {copies, mapping};
}

function assignFlexCells(section, container, cells) {
  const mapping = new Map(cells.map((cell, index) => [cell.slot, index]));
  container.containerCells = cells.map((cell, slot) => ({
    ...cell,
    slot,
    id: `${container.id}-cell-${slot}`,
    name: /^Spalte \d+$/.test(cell.name) ? t('Spalte {n}', {n: slot + 1}) : cell.name
  }));
  for (const child of section.elements)
    if (child.parentId === container.id && mapping.has(child.slot)) child.slot = mapping.get(child.slot);
  container.containerCellCount = cells.length;
  container.containerFreeFlex = true;
}

export function duplicateLayoutCell(section, container, slot) {
  const cells = layoutCells(container, section.elements),
    source = cells.find(cell => cell.slot === slot);
  if (!source || cells.length >= 96) return null;
  const roots = section.elements
      .filter(element => element.parentId === container.id && element.slot === slot)
      .map(element => element.id),
    {copies, mapping} = copyElementTrees(section, roots);
  const newSlot = Array.from({length: 96}, (_, i) => i).find(slot => !cells.some(cell => cell.slot === slot)),
    copy = {...clone(source), slot: newSlot, id: `${container.id}-cell-${newSlot}`, name: source.name + t(' Kopie')};
  let selectedSlot = newSlot;
  if (['flex-container', 'content-slider'].includes(container.type)) {
    const index = cells.indexOf(source) + 1;
    cells.splice(index, 0, copy);
    assignFlexCells(section, container, cells);
    selectedSlot = index;
  } else {
    const plans = [];
    for (const device of ['desktop', 'tablet', 'mobile']) {
      const view = responsiveSection(section, device).elements.find(element => element.id === container.id),
        viewCells = layoutCells(view, section.elements),
        viewCopy = {...viewCells.find(cell => cell.slot === slot), slot: newSlot};
      const fit = fitGridAreas(
        [...viewCells, viewCopy],
        view.containerColumns,
        view.containerRows,
        view.containerOverlap
      );
      if (!fit) return null;
      plans.push({device, view, fit});
    }
    container.containerCells = [...cells, copy];
    container.containerFreeGrid = true;
    for (const {device, view, fit} of plans) {
      const area = fit.cells.find(cell => cell.slot === newSlot);
      for (const [key, value] of Object.entries(area)) if (key !== 'slot') setResponsive(copy, device, key, value);
      if (fit.rows !== view.containerRows) {
        setResponsive(container, device, 'containerRows', fit.rows);
        setResponsive(container, device, 'containerRowWeights', normalizeWeights(view.containerRowWeights, fit.rows));
      }
    }
  }
  for (const root of roots) {
    const child = copies.find(element => element.id === mapping.get(root));
    child.slot = selectedSlot;
  }
  section.elements.push(...copies);
  return selectedSlot;
}

export function removeLayoutCell(section, container, slot) {
  const cells = layoutCells(container, section.elements);
  if (!cells.some(cell => cell.slot === slot)) return false;
  if (container.type === 'content-slider' && cells.length <= 1) return false;
  const ids = new Set(
    section.elements
      .filter(element => element.parentId === container.id && element.slot === slot)
      .flatMap(element => [...descendantIds(section, element.id)])
  );
  section.elements = section.elements.filter(element => !ids.has(element.id));
  const remaining = cells.filter(cell => cell.slot !== slot);
  if (['flex-container', 'content-slider'].includes(container.type)) assignFlexCells(section, container, remaining);
  else {
    container.containerCells = remaining;
    container.containerFreeGrid = true;
  }
  return true;
}

// Duplicate directly below the original: in a column the copy follows the original (array order is the
// order in the column and on phones), at the top level it takes the rows right below the original and
// everything further down moves down by its height — also on tablet/mobile where rows are their own.
export function duplicateElementBelow(section, id) {
  const original = section.elements.find(element => element.id === id);
  if (!original) return null;
  const {copies, mapping} = copyElementTrees(section, [id]),
    root = copies.find(element => element.id === mapping.get(id));
  root.name += t(' Kopie');
  if (!root.parentId) {
    const shift = (row, rows, read, write) => {
      const insert = row + rows;
      for (const element of section.elements)
        if (!element.parentId && read(element) !== undefined && read(element) >= insert) write(element, read(element) + rows);
      return insert;
    };
    root.row = shift(
      original.row,
      original.rows,
      element => element.row,
      (element, value) => (element.row = value)
    );
    for (const device of ['tablet', 'mobile']) {
      const own = original.responsive?.[device];
      if (!own || own.row === undefined) continue;
      root.responsive[device].row = shift(
        own.row,
        own.rows ?? original.rows,
        element => element.responsive?.[device]?.row,
        (element, value) => (element.responsive[device].row = value)
      );
    }
  }
  const group = descendantIds(section, id),
    last = Math.max(...section.elements.map((element, index) => (group.has(element.id) ? index : -1)));
  section.elements.splice(last + 1, 0, ...copies);
  return root;
}
