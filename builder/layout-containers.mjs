import {t} from './i18n.mjs';
import {normalizeCorners} from './corners.mjs';
import {distanceCSS, distanceNumber, isDistanceKey, copyDistanceUnits, addDistanceRules} from './distance-units.mjs';
import {
  frameDefaults,
  spacingDefaults,
  normalizeFrame,
  normalizeSpacing,
  boxResponsiveFields,
  isSpacingValue
} from './box-model.mjs';
import {sectionBackgroundDefaults, sectionBackgroundDeviceFields, normalizeSectionBackground} from './section-background.mjs';
import {hexColor, parseColor} from './colors.mjs';
import {shadowDefaults, shadowFields, normalizeShadows} from './visual-effects.mjs';
export const isContainer = e =>
  ['flex-container', 'grid-container', 'stack-container', 'content-slider'].includes(e?.type);
export const semanticTags = ['section', 'main', 'article', 'aside', 'header', 'footer', 'nav', 'div'];
export const layoutColorDefaults = {headingColor: '', linkColor: '', linkHoverColor: ''};
export const layoutColorFields = {headingColor: 'color', linkColor: 'color', linkHoverColor: 'color'};
export const layoutHeightUnits = ['px', 'vh', '%', 'rem', 'em'];
export function flexCellStyle(cell, container, reset = false) {
  const width = Number.isFinite(cell.cellFlexWidth) ? Math.max(0, Math.min(100, cell.cellFlexWidth)) : 0;
  if (container.type !== 'flex-container') return '';
  if (!width || container.containerDirection?.startsWith('column'))
    return reset ? '--cell-flex-basis:initial;--cell-flex-grow:initial;--cell-flex-shrink:initial;' : '';
  const share = Number((width / 100).toFixed(5));
  // Shares totaling 100% fill a row, including its gaps, for any number of items.
  return `--cell-flex-basis:max(0px,calc((100% + var(--container-gap)) * ${share} - var(--container-gap)));--cell-flex-grow:0;--cell-flex-shrink:0;`;
}
export function layoutTextColorStyle(e, reset = false) {
  const values = [
    ['color', '--ink'],
    ['color', '--muted'],
    ['headingColor', '--heading'],
    ['linkColor', '--link'],
    ['linkHoverColor', '--link-hover']
  ];
  return values
    .map(([key, variable]) => {
      const value = e[key] || (key === 'linkHoverColor' ? e.linkColor : '');
      return value ? `${variable}:${hexColor(value)};` : reset ? `${variable}:inherit;` : '';
    })
    .join('');
}
export const containerDefaults = {
  ...layoutColorDefaults,
  containerCellCount: 0,
  containerFreeFlex: false,
  containerMinHeightUnit: 'px',
  containerColumns: 2,
  containerRows: 1,
  containerGap: 16,
  containerRowGap: 16,
  containerMaxWidth: 0,
  containerMinHeight: 0,
  containerReverse: false,
  containerMinRow: 100,
  containerDense: false,
  containerOverlap: false,
  containerDirection: 'row',
  containerWrap: 'wrap',
  containerJustify: 'flex-start',
  containerAlign: 'stretch',
  containerAlignContent: 'stretch',
  containerGrow: 0,
  containerWeights: [1, 1],
  containerRowWeights: [1],
  containerCells: []
};
export const containerResponsiveFields = {
  containerColumns: [1, 6],
  containerRows: [1, 4],
  containerGap: [0, 80],
  containerDirection: ['row', 'column', 'row-reverse', 'column-reverse'],
  containerWrap: ['wrap', 'nowrap'],
  containerJustify: ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'],
  containerAlign: ['stretch', 'flex-start', 'center', 'flex-end'],
  containerAlignContent: ['stretch', 'flex-start', 'center', 'flex-end', 'space-between', 'space-around'],
  containerGrow: [0, 1],
  containerWeights: 'weights',
  containerRowWeights: 'weights'
};
containerDefaults.containerAutoRows = false;
Object.assign(containerResponsiveFields, {
  containerColumns: [1, 12],
  containerRows: [1, 24],
  containerRowGap: [0, 160],
  containerGap: [0, 160],
  containerMaxWidth: [0, 2400],
  ...layoutColorFields,
  containerMinHeightUnit: layoutHeightUnits,
  containerMinHeight: [0, 1600],
  containerReverse: 'boolean',
  containerMinRow: [24, 1200],
  containerAutoRows: 'boolean',
  containerDense: 'boolean',
  containerOverlap: 'boolean',
  containerFreeGrid: 'boolean'
});
addDistanceRules(containerResponsiveFields);
const cellRules = {
  ...sectionBackgroundDeviceFields,
  cellScroll: 'boolean',
  cellScrollbarColor: 'color',
  cellScrollbarTrackColor: 'color',
  cellWrap: ['wrap', 'nowrap'],
  cellFlexWidth: [0, 100],
  cellGridWidth: [5, 1200],
  cellGridOffset: [-1200, 1200],
  ...layoutColorFields,
  ...boxResponsiveFields,
  ...shadowFields,
  padding: [0, 240],
  radius: [0, 80],
  background: 'color',
  color: 'color',
  cellColumn: [1, 12],
  cellRow: [1, 24],
  cellWidth: [1, 12],
  cellHeight: [1, 24],
  cellLayer: [0, 20],
  cellGap: [0, 160],
  cellDirection: containerResponsiveFields.containerDirection,
  cellAlign: containerResponsiveFields.containerAlign,
  cellJustify: containerResponsiveFields.containerJustify,
  align: ['left', 'center', 'right'],
  cellSelf: ['auto', 'stretch', 'start', 'center', 'end']
};
addDistanceRules(cellRules);
export const cellResponsiveFields = cellRules;
const imageURL = value =>
  typeof value === 'string' &&
  /^(https?:\/\/[^\s<>"']+|data:image\/(png|jpeg|gif|webp|avif|svg\+xml);base64,[a-z\d+/=]+)$/i.test(value)
    ? value
    : '';
export function normalizeCell(input = {}, slot = 0, columns = 2, image = imageURL) {
  const cell = {
    ...layoutColorDefaults,
    cellScroll: false,
    cellScrollbarColor: '',
    cellScrollbarTrackColor: '',
    cellFlexWidth: 0,
    cellGridWidth: 100,
    cellGridOffset: 0,
    type: 'layout-cell',
    name: t('Spalte {n}', {n: slot + 1}),
    slot,
    cellColumn: (slot % columns) + 1,
    cellRow: Math.floor(slot / columns) + 1,
    cellWidth: 1,
    cellHeight: 1,
    cellLayer: 0,
    cellGap: 16,
    cellDirection: 'column',
    cellWrap: 'nowrap',
    cellAlign: 'stretch',
    cellJustify: 'flex-start',
    cellSelf: 'auto',
    align: 'left',
    padding: 0,
    radius: 0,
    color: '',
    background: '',
    ...frameDefaults(),
    ...spacingDefaults,
    ...shadowDefaults,
    ...sectionBackgroundDefaults,
    ...normalizeSectionBackground(input, image),
    ...normalizeFrame(input),
    ...normalizeSpacing(input),
    ...normalizeShadows(input),
    // Every corner can be rounded on its own, as for elements.
    ...normalizeCorners({radius: Number(input.radius) || 0, ...input}),
    responsive: {}
  };
  for (const [key, rule] of Object.entries(cellRules)) {
    // Normalized above together with the other frame and background values.
    if (key.startsWith('frame') || Object.hasOwn(sectionBackgroundDeviceFields, key)) continue;
    const value = input[key];
    if (rule === 'color') {
      if (value === undefined) continue;
      cell[key] = value ? hexColor(value, cell[key] || '#ffffff') : key.startsWith('frame') ? cell[key] : '';
    } else if (rule === 'boolean') {
      if (typeof value === 'boolean') cell[key] = value;
    } else if (typeof rule[0] === 'number') {
      if (Number.isFinite(value))
        cell[key] = isDistanceKey(key)
          ? distanceNumber(input, key, ...rule, cell[key])
          : Math.round(
              Math.max(rule[0], Math.min(rule[1], value)) *
                (['cellFlexWidth', 'cellGridWidth', 'cellGridOffset'].includes(key) || isSpacingValue(key) ? 1000 : 1)
            ) / (['cellFlexWidth', 'cellGridWidth', 'cellGridOffset'].includes(key) || isSpacingValue(key) ? 1000 : 1);
    } else if (rule.includes(value)) cell[key] = value;
  }
  cell.name = String(input.name || cell.name)
    .replace(/^Div (\d+)$/, 'Spalte $1')
    .slice(0, 100);
  if (/^[a-z\d_-]{1,160}$/i.test(input.id || '')) cell.id = input.id;
  for (const device of ['tablet', 'mobile'])
    if (input.responsive?.[device]) {
      const own = {};
      for (const key of Object.keys(cellRules))
        if (Object.hasOwn(input.responsive[device], key))
          own[key] = normalizeCell({...input.responsive[device], responsive: {}}, slot, columns, image)[key];
      if (Object.keys(own).length) cell.responsive[device] = own;
    }
  return copyDistanceUnits(cell, input);
}
export function layoutCells(e, elements = []) {
  const free =
    e.type === 'content-slider' || (e.type === 'grid-container' && (e.containerFreeGrid || e.containerCells?.length));
  const count = free ? e.containerCells.length : containerSlotCount(e, elements);
  const slots = new Set(Array.from({length: count}, (_, i) => (free ? e.containerCells[i].slot : i)));
  for (const child of elements) if (child.parentId === e.id) slots.add(child.slot);
  return [...slots]
    .sort((a, b) => a - b)
    .map(slot => ({
      ...normalizeCell(e.containerCells?.find(cell => cell.slot === slot) || {}, slot, e.containerColumns),
      id: `${e.id}-cell-${slot}`
    }));
}
export function ensureCell(e, slot, elements = []) {
  if (!e.containerCells?.length && !e.containerFreeGrid) e.containerCells = layoutCells(e, elements);
  e.containerCells ??= [];
  let cell = e.containerCells.find(c => c.slot === slot);
  if (!cell) {
    cell = normalizeCell({}, slot, e.containerColumns);
    e.containerCells.push(cell);
  }
  cell.id = `${e.id}-cell-${slot}`;
  return cell;
}
export function addFlexColumn(e, elements = []) {
  if (e?.type !== 'flex-container') return null;
  const cells = layoutCells(e, elements),
    slot = Math.max(-1, ...cells.map(cell => cell.slot)) + 1;
  if (slot >= 96) return null;
  e.containerCells = cells;
  e.containerCellCount = slot + 1;
  return ensureCell(e, slot, elements);
}
// Grid rows follow the areas: as many rows as the lowest area needs, never empty rows below it.
export const usedGridRows = cells => Math.min(24, Math.max(1, ...cells.map(cell => cell.cellRow + cell.cellHeight - 1)));
export function gridArea(cell, e) {
  const col = Math.min(e.containerColumns, cell.cellColumn),
    row = Math.min(e.containerRows, cell.cellRow);
  return {
    cellColumn: col,
    cellRow: row,
    cellWidth: Math.min(cell.cellWidth, e.containerColumns - col + 1),
    cellHeight: Math.min(cell.cellHeight, e.containerRows - row + 1)
  };
}
export function areasOverlap(a, b) {
  return (
    a.cellColumn < b.cellColumn + b.cellWidth &&
    a.cellColumn + a.cellWidth > b.cellColumn &&
    a.cellRow < b.cellRow + b.cellHeight &&
    a.cellRow + a.cellHeight > b.cellRow
  );
}
// Keep the edited area fixed; move colliding neighbours down without changing their size.
export function placeGridArea(view, slot, next, cells = layoutCells(view)) {
  if (
    ![next.cellColumn, next.cellRow, next.cellWidth, next.cellHeight].every(Number.isInteger) ||
    next.cellColumn < 1 ||
    next.cellRow < 1 ||
    next.cellWidth < 1 ||
    next.cellHeight < 1 ||
    next.cellColumn + next.cellWidth > view.containerColumns + 1 ||
    next.cellRow + next.cellHeight > 25
  )
    return null;
  if (!cells.some(cell => cell.slot === slot)) return null;
  const placed = [{slot, ...next}];
  for (const cell of cells
    .filter(cell => cell.slot !== slot)
    .sort((a, b) => a.cellRow - b.cellRow || a.cellColumn - b.cellColumn || a.slot - b.slot)) {
    const area = {slot: cell.slot, ...gridArea(cell, view)};
    if (!view.containerOverlap)
      while (placed.some(other => areasOverlap(other, area))) {
        area.cellRow++;
        if (area.cellRow + area.cellHeight > 25) return null;
      }
    placed.push(area);
  }
  return {cells: placed, rows: usedGridRows(placed)};
}
// Resize a shared boundary as one connected seam, preserving the outer edges of neighbours.
export function resizeGridArea(view, slot, next, cells = layoutCells(view)) {
  const keys = ['cellColumn', 'cellRow', 'cellWidth', 'cellHeight'];
  if (
    !keys.every(key => Number.isInteger(next[key])) ||
    next.cellColumn < 1 ||
    next.cellRow < 1 ||
    next.cellWidth < 1 ||
    next.cellHeight < 1 ||
    next.cellColumn + next.cellWidth > view.containerColumns + 1 ||
    next.cellRow + next.cellHeight > 25
  )
    return null;
  let areas = cells.map(cell => ({slot: cell.slot, ...gridArea(cell, view)}));
  if (!areas.some(cell => cell.slot === slot)) return null;
  for (const [start, size, otherStart, otherSize, limit] of [
    ['cellColumn', 'cellWidth', 'cellRow', 'cellHeight', view.containerColumns],
    ['cellRow', 'cellHeight', 'cellColumn', 'cellWidth', 24]
  ]) {
    for (const leading of [true, false]) {
      const target = next[start] + (leading ? 0 : next[size]);
      while (true) {
        const active = areas.find(cell => cell.slot === slot),
          boundary = active[start] + (leading ? 0 : active[size]);
        if (boundary === target) break;
        const delta = Math.sign(target - boundary),
          seam = new Map([[slot, !leading]]),
          queue = [active];
        if (!view.containerOverlap)
          for (let i = 0; i < queue.length; i++) {
            const current = queue[i],
              low = seam.get(current.slot);
            for (const cell of areas) {
              if (
                seam.has(cell.slot) ||
                (low ? cell[start] !== boundary : cell[start] + cell[size] !== boundary) ||
                current[otherStart] >= cell[otherStart] + cell[otherSize] ||
                cell[otherStart] >= current[otherStart] + current[otherSize]
              )
                continue;
              seam.set(cell.slot, !low);
              queue.push(cell);
            }
          }
        const candidate = areas.map(cell =>
          !seam.has(cell.slot)
            ? cell
            : seam.get(cell.slot)
              ? {...cell, [size]: cell[size] + delta}
              : {...cell, [start]: cell[start] + delta, [size]: cell[size] - delta}
        );
        const valid =
          candidate.every(cell => cell[size] >= 1 && cell[start] >= 1 && cell[start] + cell[size] <= limit + 1) &&
          (view.containerOverlap ||
            candidate.every((cell, i) => candidate.slice(i + 1).every(other => !areasOverlap(cell, other))));
        if (!valid) break;
        areas = candidate;
      }
    }
  }
  const plan = {
    cells: areas,
    rows: usedGridRows(areas)
  };
  // A one-track neighbour must not lock the selected area. Reflow from the
  // original layout so a failed seam resize never leaves partially shrunk cells.
  const actual = areas.find(cell => cell.slot === slot);
  if (keys.some(key => actual[key] !== next[key])) return placeGridArea(view, slot, next, cells) || plan;
  return plan;
}
export function fitGridAreas(cells, columns, rows, overlap = false) {
  const placed = [];
  let height = rows;
  for (const cell of cells) {
    let area = gridArea(cell, {containerColumns: columns, containerRows: rows});
    if (!overlap && placed.some(other => areasOverlap(other, area))) {
      let found;
      for (let row = 1; row <= 24 - area.cellHeight + 1 && !found; row++)
        for (let col = 1; col <= columns - area.cellWidth + 1; col++) {
          const candidate = {...area, cellColumn: col, cellRow: row};
          if (!placed.some(other => areasOverlap(other, candidate))) {
            found = candidate;
            break;
          }
        }
      if (!found) return null;
      area = found;
    }
    height = Math.max(height, area.cellRow + area.cellHeight - 1);
    placed.push({slot: cell.slot, ...area});
  }
  return {rows: height, cells: placed};
}
export const gridPresets = {
  bento: {
    label: 'Bento',
    columns: 4,
    rows: 3,
    areas: [
      [1, 1, 2, 2],
      [3, 1, 2, 1],
      [3, 2, 2, 1],
      [1, 3, 4, 1]
    ]
  },
  editorial: {
    label: 'Editorial',
    columns: 6,
    rows: 3,
    areas: [
      [1, 1, 4, 3],
      [5, 1, 2, 1],
      [5, 2, 2, 2]
    ]
  },
  mosaic: {
    label: t('Mosaik'),
    columns: 4,
    rows: 4,
    areas: [
      [1, 1, 2, 2],
      [3, 1, 2, 1],
      [3, 2, 2, 2],
      [1, 3, 2, 2],
      [3, 4, 2, 1]
    ]
  }
};
export function applyGridPreset(e, key, elements = []) {
  const preset = gridPresets[key];
  if (!preset) return false;
  const old = layoutCells(e, elements),
    count = Math.max(old.length, preset.areas.length);
  if (count > 96) return false;
  e.containerColumns = preset.columns;
  e.containerRows = Math.min(24, preset.rows + Math.ceil(Math.max(0, count - preset.areas.length) / preset.columns));
  e.containerWeights = normalizeWeights([], e.containerColumns);
  e.containerRowWeights = normalizeWeights([], e.containerRows);
  e.containerFreeGrid = true;
  const used = new Set(old.map(c => c.slot));
  e.containerCells = Array.from({length: count}, (_, i) => {
    const slot = old[i]?.slot ?? Array.from({length: 96}, (_, i) => i).find(slot => !used.has(slot));
    used.add(slot);
    const cell = old[i] || normalizeCell({}, slot, preset.columns),
      a = preset.areas[i] || [
        ((i - preset.areas.length) % preset.columns) + 1,
        preset.rows + Math.floor((i - preset.areas.length) / preset.columns) + 1,
        1,
        1
      ];
    return {...cell, cellColumn: a[0], cellRow: a[1], cellWidth: a[2], cellHeight: a[3]};
  });
  return true;
}
export function normalizeWeights(value, count = 2) {
  return Array.from(
    {length: count},
    (_, i) => Math.round(Math.max(0.1, Math.min(20, Number(value?.[i]) || 1)) * 100) / 100
  );
}
export const flexLayoutPresets = {
  1: [[1]],
  2: [
    [1, 1],
    [1, 2],
    [2, 1],
    [1, 3],
    [3, 1]
  ],
  3: [
    [1, 1, 1],
    [1, 2, 1],
    [2, 1, 1],
    [1, 1, 2]
  ],
  4: [
    [1, 1, 1, 1],
    [2, 1, 1, 2],
    [1, 2, 2, 1]
  ],
  5: [[1, 1, 1, 1, 1]],
  6: [[1, 1, 1, 1, 1, 1]]
};
// Resolve each device from desktop so tablet overrides never leak into mobile.
export function flexContainerView(e, device = 'desktop') {
  const own = device === 'desktop' ? {} : e.responsive?.[device] || {};
  const mobile =
    device === 'mobile'
      ? {containerColumns: 1, containerWeights: [1], containerDirection: 'row', containerWrap: 'wrap'}
      : {};
  // Preserve projects which explicitly chose a mobile direction or ratio.
  if (
    device === 'mobile' &&
    (Object.hasOwn(own, 'containerDirection') || Object.hasOwn(own, 'containerWeights')) &&
    !Object.hasOwn(own, 'containerColumns')
  ) {
    mobile.containerColumns = e.containerColumns;
    mobile.containerWeights = e.containerWeights;
  }
  return {...e, ...own, ...normalizeContainer({...e, ...mobile, ...own}), containerBaseSlots: containerSlotCount(e)};
}
export function resetFlexCellWidths(e, device, elements = []) {
  if (e?.type !== 'flex-container') return false;
  e.containerCells = layoutCells(e, elements);
  for (const cell of e.containerCells) {
    if (device === 'desktop') cell.cellFlexWidth = 0;
    else {
      cell.responsive ??= {};
      cell.responsive[device] = {...cell.responsive[device], cellFlexWidth: 0};
    }
  }
  return true;
}
export function applyFlexLayout(e, device, weights, elements = []) {
  if (e?.type !== 'flex-container' || !Array.isArray(weights) || weights.length < 1 || weights.length > 6) return false;
  const cells = layoutCells(e, elements);
  let keep = cells.length;
  if (device === 'desktop') {
    keep = Math.max(weights.length, e.containerCellCount || 0);
    for (const cell of cells) {
      const blank = normalizeCell({id: cell.id}, cell.slot, e.containerColumns),
        styled = Object.keys(blank).some(
          key =>
            !['cellColumn', 'cellRow', 'cellWidth', 'cellHeight', 'cellFlexWidth'].includes(key) &&
            JSON.stringify(cell[key]) !== JSON.stringify(blank[key])
        );
      if (styled || elements.some(child => child.parentId === e.id && child.slot === cell.slot))
        keep = Math.max(keep, cell.slot + 1);
    }
  }
  e.containerCells = cells.filter(cell => cell.slot < keep);
  e.containerFreeFlex = false;
  const values = {
    containerColumns: weights.length,
    containerWeights: normalizeWeights(weights, weights.length),
    containerDirection: 'row',
    containerWrap: 'wrap'
  };
  if (device === 'desktop') Object.assign(e, values);
  else {
    e.responsive ??= {};
    e.responsive[device] = {...e.responsive[device], ...values};
  }
  resetFlexCellWidths(e, device, elements);
  return true;
}
export function flexColumnWeights(weights, index, percentage) {
  if (
    weights.length < 2 ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= weights.length ||
    !Number.isFinite(percentage)
  )
    return weights;
  const share = Math.max(5, Math.min(100 - 5 * (weights.length - 1), percentage)) / 100,
    total = weights.reduce((a, b) => a + b, 0),
    rest = total - weights[index];
  return normalizeWeights(
    weights.map((weight, i) => (i === index ? share : (weight / rest) * (1 - share)) * weights.length),
    weights.length
  );
}
export function normalizeContainer(input, image = imageURL) {
  const result = {...containerDefaults};
  for (const [key, rule] of Object.entries(containerResponsiveFields)) {
    if (rule === 'weights') continue;
    if (rule === 'color') {
      result[key] = parseColor(input[key]) ? hexColor(input[key]) : '';
      continue;
    }
    if (rule === 'boolean') {
      result[key] = input[key] === true;
      continue;
    }
    if (typeof rule[0] === 'number')
      result[key] = isDistanceKey(key)
        ? distanceNumber(input, key, ...rule, result[key])
        : Number.isFinite(input[key])
          ? Math.round(Math.max(rule[0], Math.min(rule[1], input[key])) * (key === 'containerMinHeight' ? 1000 : 1)) /
            (key === 'containerMinHeight' ? 1000 : 1)
          : result[key];
    else if (rule.includes(input[key])) result[key] = input[key];
  }
  result.containerFreeFlex = input.containerFreeFlex === true;
  result.containerCellCount = Number.isFinite(input.containerCellCount)
    ? Math.max(0, Math.min(96, Math.round(input.containerCellCount)))
    : 0;
  result.containerRowGap = Number.isFinite(input.containerRowGap) ? result.containerRowGap : result.containerGap;
  result.containerCells = Array.isArray(input.containerCells)
    ? input.containerCells
        .slice(0, 96)
        .filter(
          (cell, i, list) =>
            cell &&
            Number.isInteger(cell.slot) &&
            cell.slot >= 0 &&
            cell.slot < 96 &&
            list.findIndex(c => c?.slot === cell.slot) === i
        )
        .map(cell => normalizeCell(cell, cell.slot, result.containerColumns, image))
    : [];
  result.containerWeights = normalizeWeights(input.containerWeights, result.containerColumns);
  result.containerRowWeights = normalizeWeights(input.containerRowWeights, result.containerRows);
  return copyDistanceUnits(result, input);
}
export function containerSlotCount(e, elements = []) {
  return Math.max(
    e.containerCellCount || 0,
    e.containerBaseSlots || 0,
    e.type === 'flex-container' && e.containerFreeFlex
      ? 0
      : e.containerColumns * (e.type === 'grid-container' ? e.containerRows : 1),
    ...(e.containerCells || []).map(cell => cell.slot + 1),
    ...elements.filter(child => child.parentId === e.id).map(child => child.slot + 1)
  );
}
export function gridRowTemplate(e, count = e.containerRows) {
  return normalizeWeights(e.containerRowWeights, count)
    .map(weight => {
      const height = Math.round(weight * e.containerMinRow * 1000) / 1000;
      return e.containerAutoRows ? `minmax(${height}px,auto)` : `${height}px`;
    })
    .join(' ');
}
export function containerStyle(e, slotCount = containerSlotCount(e)) {
  const o = normalizeContainer(e),
    sum = o.containerWeights.reduce((a, b) => a + b, 0);
  const own = e.responsive?.mobile || {},
    mobile = normalizeContainer({...e, ...own}),
    mobileTemplate =
      Object.hasOwn(own, 'containerColumns') || Object.hasOwn(own, 'containerWeights')
        ? `--container-mobile-template:${mobile.containerWeights.map(weight => `minmax(0,${weight}fr)`).join(' ')};`
        : '';
  return `--container-min-height:${o.containerMinHeight}${o.containerMinHeightUnit};--container-order-direction:${o.containerReverse ? -1 : 1};${e.type === 'flex-container' ? Array.from({length: slotCount}, (_, slot) => `--container-slot-weight-${slot}:${o.containerWeights[slot % o.containerColumns]};`).join('') : ''}--container-cell-basis:${o.containerDirection.startsWith('column') ? 'auto' : 'initial'};--container-cell-width:${o.containerDirection.startsWith('column') ? '100%' : 'auto'};--container-row-gap:${distanceCSS(o, 'containerRowGap')};--container-max-width:${o.containerMaxWidth ? distanceCSS(o, 'containerMaxWidth') : '100%'};--container-min-row:${o.containerMinRow}px;--container-auto-flow:${o.containerDense ? 'row dense' : 'row'};--container-grow:${o.containerGrow};--container-align-content:${o.containerAlignContent};--container-row-template:${gridRowTemplate(o)};--container-columns:${o.containerColumns};--container-template:${o.containerWeights.map(weight => `minmax(0,${weight}fr)`).join(' ')};--container-gap:${distanceCSS(o, 'containerGap')};--container-direction:${o.containerDirection};--container-wrap:${o.containerWrap};--container-justify:${o.containerJustify};--container-align:${o.containerAlign};--container-weight-sum:${sum};${o.containerWeights.map((weight, i) => `--container-weight-${i + 1}:${weight};`).join('')}${mobileTemplate}${Object.hasOwn(own, 'containerRows') || Object.hasOwn(own, 'containerRowWeights') || Object.hasOwn(own, 'containerAutoRows') ? `--container-mobile-rows:${gridRowTemplate(mobile)};` : ''}${Object.hasOwn(own, 'containerDirection') ? `--container-mobile-direction:${mobile.containerDirection};--container-mobile-basis:${mobile.containerDirection.startsWith('column') ? 'auto' : 'initial'};--container-mobile-cell-width:${mobile.containerDirection.startsWith('column') ? '100%' : 'auto'};` : ''}`;
}
export function normalizeParents(section) {
  const byId = new Map(section.elements.map(e => [e.id, e]));
  for (const e of section.elements) {
    const visited = new Set([e.id]);
    let parent = byId.get(e.parentId),
      depth = 0,
      valid = true;
    if (e.parentId && !isContainer(parent)) valid = false;
    while (parent) {
      if (!isContainer(parent) || visited.has(parent.id) || ++depth > 200) {
        valid = false;
        break;
      }
      visited.add(parent.id);
      parent = byId.get(parent.parentId);
    }
    if (!valid) e.parentId = '';
    e.slot = Math.max(0, Math.min(95, Math.round(Number(e.slot) || 0)));
  }
  return section;
}
export function descendantIds(section, id) {
  const ids = new Set([id]);
  let count;
  do {
    count = ids.size;
    for (const e of section.elements) if (ids.has(e.parentId)) ids.add(e.id);
  } while (count !== ids.size);
  return ids;
}
export function canParent(section, id, parentId) {
  if (!parentId) return true;
  return isContainer(section.elements.find(e => e.id === parentId)) && !descendantIds(section, id).has(parentId);
}
