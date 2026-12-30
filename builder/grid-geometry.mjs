// The browser resolves minmax(26px, auto) into unequal tracks when content grows.
import {gapPixels} from './distance-geometry.mjs';
import {distanceCSS} from './distance-units.mjs';
// Hit testing and the drop marker must use those same resolved tracks.
export function gridGeometry(grid, section) {
  const style = grid.ownerDocument.defaultView.getComputedStyle(grid),
    rect = grid.getBoundingClientRect();
  const parse = value =>
    /^\s*\d+(?:\.\d+)?px(?:\s+\d+(?:\.\d+)?px)*\s*$/.test(value || '') ? value.trim().split(/\s+/).map(parseFloat) : [];
  const rowGap = gapPixels(grid, 'row', distanceCSS(section, 'gap')),
    colGap = gapPixels(grid, 'column', distanceCSS(section, 'gap'));
  const rows = parse(style.gridTemplateRows),
    columns = parse(style.gridTemplateColumns);
  const rowLimit = Math.max(
    130,
    rows.length,
    ...(section.elements || []).filter(e => !e.parentId).map(e => e.row + e.rows + 30)
  );
  const rowHeights = Array.from({length: rowLimit}, (_, i) => rows[i] ?? 26),
    columnWidths = Array.from({length: 12}, (_, i) => columns[i] ?? Math.max(1, (rect.width - 11 * colGap) / 12));
  const starts = (sizes, gap) => {
    const result = [0];
    for (const size of sizes) result.push(result.at(-1) + size + gap);
    return result;
  };
  const y = starts(rowHeights, rowGap),
    x = starts(columnWidths, colGap);
  const sectionTop = grid.closest?.('[data-section]')?.getBoundingClientRect().top ?? rect.top;
  const topPadding = Math.max(0, rect.top - sectionTop);
  const nearest = (offsets, value, max) => {
    let index = 0;
    while (index < max - 1 && value >= (offsets[index] + offsets[index + 1]) / 2) index++;
    return index + 1;
  };
  return {
    cell(clientX, clientY, entry, offset = {x: 0, y: 0}) {
      // Limit external handle offsets to the reachable padding, keeping every row reachable.
      const top = clientY - rect.top - Math.max(offset.y, -topPadding);
      return {
        col: nearest(x, clientX - rect.left - offset.x, 13 - entry.span),
        row: nearest(y, top, rowLimit - entry.rows + 1)
      };
    },
    box(col, row, entry) {
      return {
        left: x[col - 1],
        top: y[row - 1],
        width: x[col - 1 + entry.span] - x[col - 1] - colGap,
        height: y[row - 1 + entry.rows] - y[row - 1] - rowGap
      };
    }
  };
}
