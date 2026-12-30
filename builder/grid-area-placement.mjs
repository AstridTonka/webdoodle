import {gridArea, layoutCells, usedGridRows} from './layout-containers.mjs';

export function gridColumnGeometry(columns, gap) {
  const starts = [0];
  for (const width of columns) starts.push(starts.at(-1) + width + gap);
  return {
    width: starts.at(-1) - gap,
    starts: starts.slice(0, -1),
    box(area, cell) {
      const base = starts[area.cellColumn - 1 + area.cellWidth] - starts[area.cellColumn - 1] - gap;
      return {
        base,
        left: starts[area.cellColumn - 1] + ((cell.cellGridOffset || 0) / 100) * base,
        width: ((cell.cellGridWidth ?? 100) / 100) * base
      };
    }
  };
}

// Use the rendered horizontal footprint for every resize and recovery plan.
// A row change can collide with a resized cell in a different logical track.
export function resolveVisibleGridPlan(view, plan, columns, gap, cells = layoutCells(view), activeSlot = null) {
  if (!plan || view.containerOverlap) return plan;
  const geometry = gridColumnGeometry(columns, gap),
    original = new Map(cells.map(cell => [cell.slot, cell]));
  const areas = plan.cells.map(area => ({
    ...area,
    cellGridWidth: area.cellGridWidth ?? original.get(area.slot)?.cellGridWidth ?? 100,
    cellGridOffset: area.cellGridOffset ?? original.get(area.slot)?.cellGridOffset ?? 0
  }));
  const ordered = [...areas].sort(
      (a, b) =>
        (a.slot === activeSlot ? -1 : b.slot === activeSlot ? 1 : 0) ||
        a.cellRow - b.cellRow ||
        a.cellColumn - b.cellColumn ||
        a.slot - b.slot
    ),
    placed = [];
  let changed = false;
  for (const area of ordered) {
    let box = geometry.box(area, area);
    const width = Math.min(box.width, geometry.width),
      left = Math.max(0, Math.min(geometry.width - width, box.left));
    if (Math.abs(width - box.width) > 0.1 || Math.abs(left - box.left) > 0.1) {
      area.cellGridWidth = Math.round((width / box.base) * 100000) / 1000;
      area.cellGridOffset = Math.round(((left - geometry.starts[area.cellColumn - 1]) / box.base) * 100000) / 1000;
      box = geometry.box(area, area);
      changed = true;
    }
    const overlaps = other =>
      area.cellRow < other.area.cellRow + other.area.cellHeight &&
      other.area.cellRow < area.cellRow + area.cellHeight &&
      box.left < other.box.left + other.box.width - 0.5 &&
      other.box.left < box.left + box.width - 0.5;
    while (placed.some(overlaps)) {
      const blockers = placed.filter(overlaps);
      area.cellRow = Math.max(...blockers.map(other => other.area.cellRow + other.area.cellHeight));
      changed = true;
      if (area.cellRow + area.cellHeight > 25) return null;
    }
    placed.push({area, box});
  }
  return {
    ...plan,
    cells: areas,
    rows: Math.max(plan.rows, ...areas.map(area => area.cellRow + area.cellHeight - 1)),
    repaired: changed
  };
}

// Moving uses the same visible widths and offsets as rendering. Logical grid
// occupancy alone cannot describe the gaps left by independent column resizing.
export function placeVisibleGridArea(view, slot, {left, cellRow}, columns, gap, cells = layoutCells(view)) {
  const cell = cells.find(cell => cell.slot === slot);
  if (!cell || !Number.isFinite(left) || !Number.isInteger(cellRow)) return null;
  const area = gridArea(cell, view),
    geometry = gridColumnGeometry(columns, gap),
    source = geometry.box(area, cell),
    width = source.width,
    epsilon = 0.01;
  if (cellRow < 1 || cellRow + area.cellHeight > 25 || width > geometry.width + epsilon) return null;
  const others = cells
    .filter(other => other.slot !== slot)
    .map(other => {
      const area = gridArea(other, view);
      return {area, ...geometry.box(area, other)};
    });
  const blockers = view.containerOverlap
    ? []
    : others
        .filter(
          other =>
            cellRow < other.area.cellRow + other.area.cellHeight && other.area.cellRow < cellRow + area.cellHeight
        )
        .sort((a, b) => a.left - b.left);
  const intervals = [];
  let cursor = 0;
  for (const other of blockers) {
    const end = other.left - gap - width;
    if (end >= cursor - epsilon) intervals.push([cursor, Math.max(cursor, end)]);
    cursor = Math.max(cursor, other.left + other.width + gap);
  }
  const end = geometry.width - width;
  if (end >= cursor - epsilon) intervals.push([cursor, Math.max(cursor, end)]);
  if (!intervals.length) return null;
  let position = intervals
    .map(([low, high]) => Math.max(low, Math.min(high, left)))
    .sort((a, b) => Math.abs(a - left) - Math.abs(b - left))[0];
  const fits = x => intervals.some(([low, high]) => x >= low - epsilon && x <= high + epsilon);
  const anchors = [
    0,
    end,
    ...geometry.starts,
    ...geometry.starts.map((start, index) => start + columns[index] - width),
    ...others.flatMap(other => [
      other.left,
      other.left + other.width,
      other.left - width,
      other.left + other.width - width,
      other.left - gap - width,
      other.left + other.width + gap
    ])
  ];
  const snap = anchors
    .filter(x => fits(x) && Math.abs(x - position) <= 10)
    .sort((a, b) => Math.abs(a - position) - Math.abs(b - position))[0];
  if (snap !== undefined) position = Math.max(0, Math.min(end, snap));
  let column = 1;
  for (let i = 1; i < columns.length; i++) if (geometry.starts[i] <= position + epsilon) column = i + 1;
  let span = Math.min(area.cellWidth, columns.length - column + 1),
    base = geometry.box({...area, cellColumn: column, cellWidth: span}, cell).base;
  // Retain pixel size across unequal tracks, within the stored percentage range.
  while (width / base > 12 && column > 1) {
    column--;
    span++;
    base = geometry.box({...area, cellColumn: column, cellWidth: span}, cell).base;
  }
  while (width / base > 12 && column + span <= columns.length) {
    span++;
    base = geometry.box({...area, cellColumn: column, cellWidth: span}, cell).base;
  }
  if (width / base > 12 + epsilon || width / base < 0.05 - epsilon) {
    // A small visible cell can still fit inside a wide track. Use another
    // reference area if the closest track would exceed the stored size limits.
    const references = [];
    for (let col = 1; col <= columns.length; col++)
      for (let count = 1; col + count <= columns.length + 1; count++) {
        const candidate = geometry.box({...area, cellColumn: col, cellWidth: count}, cell).base,
          ratio = width / candidate,
          offset = (position - geometry.starts[col - 1]) / candidate;
        if (ratio >= 0.05 - epsilon && ratio <= 12 + epsilon && Math.abs(offset) <= 12)
          references.push({
            column: col,
            span: count,
            base: candidate,
            distance: Math.abs(position - geometry.starts[col - 1])
          });
      }
    references.sort(
      (a, b) => a.distance - b.distance || Math.abs(a.span - area.cellWidth) - Math.abs(b.span - area.cellWidth)
    );
    if (!references.length) return null;
    ({column, span, base} = references[0]);
  }
  const percent = pixels => Math.round((pixels / base) * 100000) / 1000;
  const placed = {
    slot,
    ...area,
    cellColumn: column,
    cellWidth: span,
    cellRow,
    cellGridWidth: percent(width),
    cellGridOffset: percent(position - geometry.starts[column - 1])
  };
  const result = cells.map(other =>
    other.slot === slot
      ? placed
      : {
          slot: other.slot,
          ...gridArea(other, view),
          cellGridWidth: other.cellGridWidth ?? 100,
          cellGridOffset: other.cellGridOffset ?? 0
        }
  );
  return {
    cells: result,
    rows: usedGridRows(result),
    placement: true
  };
}
