const integer = (value, fallback) => (Number.isFinite(value) ? Math.max(1, Math.round(value)) : fallback);
export function sectionRect(element) {
  const span = element.type === 'spacer' ? 12 : Math.min(12, integer(element.span, 1));
  return {
    col: element.type === 'spacer' ? 1 : Math.min(13 - span, integer(element.col, 1)),
    row: integer(element.row, 1),
    span,
    rows: element.type === 'spacer' ? 1 : integer(element.rows, 1)
  };
}
export const sectionRectsOverlap = (a, b) =>
  a.col < b.col + b.span && a.col + a.span > b.col && a.row < b.row + b.rows && a.row + a.rows > b.row;
export function availableSectionSpot(section, element, col = 1, row = 1) {
  const candidate = {
    ...sectionRect(element),
    col: Math.max(1, Math.min(13 - sectionRect(element).span, Math.round(col) || 1)),
    row: integer(row, 1)
  };
  const occupied = section.elements.filter(e => !e.parentId && e.id !== element.id).map(sectionRect);
  for (;;) {
    const collisions = occupied.filter(other => sectionRectsOverlap(candidate, other));
    if (!collisions.length) return {col: candidate.col, row: candidate.row};
    candidate.row = Math.max(...collisions.map(other => other.row + other.rows));
  }
}
export function separateSectionElements(section) {
  const roots = section.elements
    .filter(e => !e.parentId)
    .map((element, index) => ({element, index, area: sectionRect(element)}));
  roots.sort((a, b) => a.area.row - b.area.row || a.area.col - b.area.col || a.index - b.index);
  const placed = [];
  for (const {element, area} of roots) {
    for (;;) {
      const collisions = placed.filter(other => sectionRectsOverlap(area, other));
      if (!collisions.length) break;
      area.row = Math.max(...collisions.map(other => other.row + other.rows));
    }
    element.row = area.row;
    placed.push(area);
  }
  return section;
}

// Rows of the section grid: what the elements need, at least 4, and at least the height pulled with
// the section grip (`minRows`, 0 = automatic). Extra rows stay empty and can take new elements.
// An element with its own height of at least four rows (e.g. a title picture of 860 px in one row) already
// gives the section its height; empty rows below it would only add a gap on the website.
const tallRoot = e =>
  Math.max(Number(e.elementHeight) || 0, Number(e.mediaHeight) || 0, e.type === 'flex-container' && (e.containerMinHeightUnit || 'px') === 'px' ? Number(e.containerMinHeight) || 0 : 0) >= 150;
export const sectionContentRows = section => {
  const roots = section.elements.filter(e => !e.parentId);
  return Math.max(roots.some(tallRoot) ? 1 : 4, ...roots.map(e => e.row + e.rows - 1));
};
export const sectionRowCount = section => Math.max(sectionContentRows(section), Number(section.minRows) || 0);
