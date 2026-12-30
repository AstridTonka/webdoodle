import {gridArea, layoutCells, placeGridArea, resizeGridArea} from './layout-containers.mjs';
import {createDragFeedback, gridDragMessage} from './drag-feedback.mjs';
import {gridColumnGeometry, placeVisibleGridArea, resolveVisibleGridPlan} from './grid-area-placement.mjs';
const bound = new WeakSet();
const recovering = new WeakSet();
function recoverGridLayouts(doc, api) {
  if (!api.recover) return;
  for (const layout of doc.querySelectorAll('[data-container-layout]')) {
    if (recovering.has(layout)) continue;
    const id = layout.dataset.containerLayout,
      view = api.view(id);
    if (view?.type !== 'grid-container' || view.containerOverlap) continue;
    const rect = layout.getBoundingClientRect();
    if (!rect.width) continue;
    const gap = gapPixels(layout, 'column', distanceCSS(view, 'containerGap')),
      columns = tracks(
        doc.defaultView.getComputedStyle(layout),
        'gridTemplateColumns',
        view.containerColumns,
        rect.width,
        gap,
        view.containerWeights
      ),
      cells = layoutCells(view);
    const plan = resolveVisibleGridPlan(
      view,
      {cells: cells.map(cell => ({slot: cell.slot, ...gridArea(cell, view)})), rows: view.containerRows},
      columns,
      gap,
      cells
    );
    if (!plan?.repaired) continue;
    recovering.add(layout);
    doc.defaultView.queueMicrotask(() => {
      if (layout.isConnected) api.recover(id, plan);
    });
  }
}
function independentWidth(view, slot, edge, cells) {
  return (
    edge &&
    edge.includes('e') &&
    gridArea(
      cells.find(cell => cell.slot === slot),
      view
    ).cellWidth === 1
  );
}
// Exchange space with direct neighbours in the edited rows. Never traverse a
// T junction back into another row or change the shared grid tracks.
function widthResize(view, slot, next, cells, columns, gap, delta) {
  const plan = resizeGridArea(view, slot, next, cells);
  if (!plan) return null;
  const area = plan.cells.find(cell => cell.slot === slot),
    cell = cells.find(cell => cell.slot === slot);
  const start = column => columns.slice(0, column - 1).reduce((sum, size) => sum + size + gap, 0);
  const box = area => {
    const original = cells.find(cell => cell.slot === area.slot),
      base =
        columns.slice(area.cellColumn - 1, area.cellColumn - 1 + area.cellWidth).reduce((sum, size) => sum + size, 0) +
        gap * (area.cellWidth - 1);
    return {
      area,
      original,
      base,
      left: start(area.cellColumn) + ((original.cellGridOffset || 0) / 100) * base,
      width: ((original.cellGridWidth ?? 100) / 100) * base
    };
  };
  const active = box(area),
    right = active.left + active.width,
    minimum = entry => Math.min(entry.base, Math.max(24, entry.base * 0.05)),
    neighbours = [];
  const requested = (delta / 100) * active.base;
  let maximum = Math.min(
    columns.reduce((sum, size) => sum + size, 0) + gap * (columns.length - 1) - right,
    active.base * 12 - active.width
  );
  if (!view.containerOverlap)
    for (const other of plan.cells) {
      if (
        other.slot === slot ||
        area.cellRow >= other.cellRow + other.cellHeight ||
        other.cellRow >= area.cellRow + area.cellHeight
      )
        continue;
      const entry = box(other);
      if (entry.left < right - 0.75) continue;
      entry.free = Math.max(0, entry.left - gap - right);
      maximum = Math.min(maximum, entry.free + entry.width - minimum(entry));
      neighbours.push(entry);
    }
  const shift = Math.max(minimum(active) - active.width, Math.min(maximum, requested)),
    percent = (pixels, base) => Math.round((pixels / Math.max(1, base)) * 100000) / 1000;
  area.cellGridWidth = percent(active.width + shift, active.base);
  for (const entry of neighbours) {
    const movement = entry.free < 0.75 ? shift : Math.max(0, shift - entry.free);
    // Only the directly affected neighbours move; all outer edges stay fixed.
    entry.area.cellGridOffset = percent(entry.left + movement - start(entry.area.cellColumn), entry.base);
    entry.area.cellGridWidth = percent(entry.width - movement, entry.base);
  }
  plan.widthLimited = Math.abs(requested - shift) > 0.01;
  return plan;
}
function tracks(style, property, count, size, gap, weights) {
  const parsed = (style[property] || '')
    .trim()
    .split(/\s+/)
    .map(v => (/^\d+(\.\d+)?px$/.test(v) ? parseFloat(v) : NaN));
  if (parsed.length === count && parsed.every(Number.isFinite)) return parsed;
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map(w => (Math.max(1, size - gap * (count - 1)) * w) / sum);
}
export function areaFromDelta(area, columns, rows, dx, dy, resize = false) {
  const index = (sizes, start, delta) => {
    const lines = [0];
    for (const size of sizes) lines.push(lines.at(-1) + size);
    const origin = lines[start - 1] || 0;
    let best = 0;
    for (let i = 1; i < lines.length; i++)
      if (Math.abs(lines[i] - origin - delta) < Math.abs(lines[best] - origin - delta)) best = i;
    return best + 1;
  };
  if (resize) {
    const edge = resize === true ? 'se' : resize,
      next = {...area},
      right = area.cellColumn + area.cellWidth,
      bottom = area.cellRow + area.cellHeight;
    if (edge.includes('w')) {
      next.cellColumn = Math.max(1, Math.min(right - 1, index(columns, area.cellColumn, dx)));
      next.cellWidth = right - next.cellColumn;
    }
    if (edge.includes('e'))
      next.cellWidth = Math.max(
        1,
        Math.min(columns.length - area.cellColumn + 1, index(columns, right, dx) - area.cellColumn)
      );
    if (edge.includes('n')) {
      next.cellRow = Math.max(1, Math.min(bottom - 1, index(rows, area.cellRow, dy)));
      next.cellHeight = bottom - next.cellRow;
    }
    if (edge.includes('s'))
      next.cellHeight = Math.max(1, Math.min(rows.length - area.cellRow + 1, index(rows, bottom, dy) - area.cellRow));
    return next;
  }
  return {
    ...area,
    cellColumn: Math.max(1, Math.min(columns.length - area.cellWidth + 1, index(columns, area.cellColumn, dx))),
    cellRow: Math.max(1, Math.min(rows.length - area.cellHeight + 1, index(rows, area.cellRow, dy)))
  };
}
export function bindGridAreas(doc, api) {
  recoverGridLayouts(doc, api);
  if (bound.has(doc)) return;
  bound.add(doc);
  let drag;
  const release = d => {
    try {
      if (d.handle.hasPointerCapture?.(d.pointer)) d.handle.releasePointerCapture(d.pointer);
    } catch {}
  };
  const cancel = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    d.feedback.destroy();
    release(d);
    doc.body.classList.remove('is-grid-dragging');
    api.cancel(d.before);
  };
  const preview = (d, plan) => {
    d.widths ??= new Map(d.cells.map(cell => [cell.slot, `${cell.cellGridWidth ?? 100}:${cell.cellGridOffset ?? 0}`]));
    for (const area of plan.cells)
      if (Object.hasOwn(area, 'cellGridWidth')) {
        const node = d.nodes.get(area.slot);
        if (!node) continue;
        const width = area.cellGridWidth === 100 ? 'auto' : `${area.cellGridWidth}%`,
          align = area.cellGridWidth === 100 ? 'stretch' : 'start',
          offset = area.cellGridOffset ?? d.cells.find(cell => cell.slot === area.slot)?.cellGridOffset ?? 0,
          left = offset ? `${offset}%` : 'auto';
        const key = `${area.cellGridWidth}:${offset}`;
        if (d.widths.get(area.slot) === key) continue;
        d.widths.set(area.slot, key);
        if (node.style.width !== width) node.style.setProperty('width', width, 'important');
        if (node.style.left !== left) node.style.setProperty('left', left, 'important');
        if (node.style.justifySelf !== align) node.style.setProperty('justify-self', align);
      }
    for (const area of plan.cells) {
      const node = d.nodes.get(area.slot),
        geometry = `${area.cellColumn}:${area.cellRow}:${area.cellWidth}:${area.cellHeight}`;
      if (!node || d.geometry.get(area.slot) === geometry) continue;
      d.geometry.set(area.slot, geometry);
      node.style.setProperty('grid-column', `${area.cellColumn}/span ${area.cellWidth}`, 'important');
      node.style.setProperty('grid-row', `${area.cellRow}/span ${area.cellHeight}`, 'important');
      const size = node.querySelector('[data-grid-area-size]');
      if (size) size.textContent = `${area.cellWidth} \u00d7 ${area.cellHeight}`;
    }
    if (plan.rows > d.visibleRows) {
      d.visibleRows = plan.rows;
      api.preview?.();
    }
  };
  doc.addEventListener('pointerdown', event => {
    const handle = event.target.closest('[data-grid-move],[data-grid-resize]');
    if (!handle || event.button !== 0 || drag) return;
    const id = handle.dataset.containerId,
      slot = Number(handle.dataset.slot),
      view = api.view(id),
      cells = layoutCells(view),
      cell = cells.find(c => c.slot === slot);
    if (!cell) return;
    const layout = handle.closest('[data-container-layout]'),
      rect = layout.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    event.preventDefault();
    event.stopPropagation();
    const style = doc.defaultView.getComputedStyle(layout);
    const columnGap = gapPixels(layout, 'column', distanceCSS(view, 'containerGap')),
      rowGap = gapPixels(layout, 'row', distanceCSS(view, 'containerRowGap'));
    const cols = tracks(
        style,
        'gridTemplateColumns',
        view.containerColumns,
        rect.width,
        columnGap,
        view.containerWeights
      ).map(v => v + columnGap),
      rows = tracks(style, 'gridTemplateRows', view.containerRows, rect.height, rowGap, view.containerRowWeights).map(
        v => v + rowGap
      );
    const extra = view.containerMinRow + rowGap;
    while (rows.length < 24) rows.push(extra);
    const nodes = new Map(
        [...layout.children]
          .filter(node => node.hasAttribute('data-container-cell'))
          .map(node => [Number(node.dataset.containerCell), node])
      ),
      geometry = new Map(
        cells.map(cell => {
          const area = gridArea(cell, view);
          return [cell.slot, `${area.cellColumn}:${area.cellRow}:${area.cellWidth}:${area.cellHeight}`];
        })
      );
    const resize = handle.hasAttribute('data-grid-resize') ? handle.dataset.gridResize || 'se' : false;
    drag = {
      id,
      slot,
      view,
      cells,
      nodes,
      geometry,
      columnGap,
      visibleRows: view.containerRows,
      area: gridArea(cell, view),
      cols,
      rows,
      x: event.clientX,
      y: event.clientY,
      resize,
      independent: independentWidth(view, slot, resize, cells),
      before: api.begin(),
      pointer: event.pointerId,
      handle,
      layout,
      node: handle.closest('[data-container-cell]'),
      feedback: createDragFeedback(doc)
    };
    api.select(id, slot);
    handle.focus({preventScroll: true});
    handle.setPointerCapture?.(event.pointerId);
    doc.body.classList.add('is-grid-dragging');
  });
  doc.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    event.preventDefault();
    const d = drag,
      dx = event.clientX - d.x,
      next = areaFromDelta(d.area, d.cols, d.rows, d.independent ? 0 : dx, event.clientY - d.y, d.resize);
    const delta = d.independent ? (dx / Math.max(1, d.cols[d.area.cellColumn - 1] - d.columnGap)) * 100 : 0;
    const key = `${next.cellColumn}:${next.cellRow}:${next.cellWidth}:${next.cellHeight}:${d.resize ? delta : dx}`;
    if (d.snap === key) return;
    d.snap = key;
    const columns = d.cols.map(size => size - d.columnGap);
    let plan;
    if (!d.resize) {
      const origin = gridColumnGeometry(columns, d.columnGap).box(
        d.area,
        d.cells.find(cell => cell.slot === d.slot)
      );
      plan = placeVisibleGridArea(
        d.view,
        d.slot,
        {left: origin.left + dx, cellRow: next.cellRow},
        columns,
        d.columnGap,
        d.cells
      );
      // Keep the existing reflow behaviour for untouched, track-aligned grids.
      if (!plan && !d.cells.some(cell => cell.cellGridWidth !== 100 || cell.cellGridOffset)) {
        plan = placeGridArea(d.view, d.slot, next, d.cells);
        if (plan) for (const area of plan.cells) Object.assign(area, {cellGridWidth: 100, cellGridOffset: 0});
      }
    } else
      plan = d.independent
        ? widthResize(d.view, d.slot, next, d.cells, columns, d.columnGap, delta)
        : resizeGridArea(d.view, d.slot, next, d.cells);
    plan = resolveVisibleGridPlan(d.view, plan, columns, d.columnGap, d.cells, d.slot);
    const status = gridDragMessage(plan, d.slot, next);
    d.node.classList.toggle('is-area-blocked', !plan);
    d.node.classList.toggle('is-area-limited', status.limited);
    d.feedback.update(status.message, {x: event.clientX, y: event.clientY, limited: status.limited});
    if (plan) {
      d.plan = plan;
      preview(d, plan);
    }
  });
  doc.addEventListener('pointerup', event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const d = drag;
    drag = null;
    d.feedback.destroy();
    release(d);
    doc.body.classList.remove('is-grid-dragging');
    if (d.plan) api.update(d.id, d.plan);
    api.finish(d.before);
  });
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
    const handle = event.target.closest('[data-grid-move],[data-grid-resize]');
    if (!handle || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const id = handle.dataset.containerId,
      slot = Number(handle.dataset.slot),
      view = api.view(id),
      cell = layoutCells(view).find(c => c.slot === slot);
    if (!cell) return;
    const area = gridArea(cell, view),
      horizontal = ['ArrowLeft', 'ArrowRight'].includes(event.key),
      delta = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1,
      edge = handle.hasAttribute('data-grid-resize')
        ? handle.dataset.gridResize || 'se'
        : event.shiftKey
          ? horizontal
            ? 'e'
            : 's'
          : false;
    if (edge && !(horizontal ? /[we]/ : /[ns]/).test(edge)) return;
    const next = edge
      ? areaFromDelta(
          area,
          Array(view.containerColumns).fill(1),
          Array(24).fill(1),
          horizontal ? delta : 0,
          horizontal ? 0 : delta,
          edge
        )
      : {...area, [horizontal ? 'cellColumn' : 'cellRow']: area[horizontal ? 'cellColumn' : 'cellRow'] + delta};
    const cells = layoutCells(view),
      independent = horizontal && independentWidth(view, slot, edge, cells);
    let plan;
    if (!edge && cells.some(cell => cell.cellGridWidth !== 100 || cell.cellGridOffset)) {
      const layout = handle.closest('[data-container-layout]'),
        rect = layout.getBoundingClientRect(),
        style = doc.defaultView.getComputedStyle(layout),
        gap = gapPixels(layout, 'column', distanceCSS(view, 'containerGap'));
      const columns = tracks(
          style,
          'gridTemplateColumns',
          view.containerColumns,
          rect.width ||
            view.containerWeights.reduce((sum, weight) => sum + weight * 100, 0) + gap * (view.containerColumns - 1),
          gap,
          view.containerWeights
        ),
        origin = gridColumnGeometry(columns, gap).box(area, cell);
      plan = placeVisibleGridArea(
        view,
        slot,
        {left: origin.left + (horizontal ? delta * (columns[area.cellColumn - 1] + gap) : 0), cellRow: next.cellRow},
        columns,
        gap,
        cells
      );
    } else
      plan = independent
        ? widthResize(
            view,
            slot,
            area,
            cells,
            view.containerWeights.map(weight => weight * 100),
            0,
            delta
          )
        : (edge ? resizeGridArea : placeGridArea)(view, slot, next);
    if (edge) {
      const layout = handle.closest('[data-container-layout]'),
        rect = layout.getBoundingClientRect(),
        style = doc.defaultView.getComputedStyle(layout),
        gap = gapPixels(layout, 'column', distanceCSS(view, 'containerGap'));
      const columns = tracks(
        style,
        'gridTemplateColumns',
        view.containerColumns,
        rect.width ||
          view.containerWeights.reduce((sum, weight) => sum + weight * 100, 0) + gap * (view.containerColumns - 1),
        gap,
        view.containerWeights
      );
      plan = resolveVisibleGridPlan(view, plan, columns, gap, cells, slot);
    }
    const status = gridDragMessage(plan, slot, independent ? area : next);
    if (status.limited) api.notice?.(status.message);
    if (!plan) return;
    const before = api.begin();
    api.select(id, slot);
    api.update(id, plan);
    api.finish(before);
    const selector = handle.hasAttribute('data-grid-resize')
      ? `[data-grid-resize="${handle.dataset.gridResize}"]`
      : '[data-grid-move]';
    doc.querySelector(`[data-container-layout="${id}"] ${selector}[data-slot="${slot}"]`)?.focus({preventScroll: true});
  });
}
export const gridEditorCSS = `.flex-cell-select{position:absolute;right:0;top:-20px;z-index:16;padding:3px 7px;border:0;border-radius:5px 5px 0 0;background:#7764df;color:#fff;font:10px system-ui;opacity:0;cursor:pointer}.layout-cell:hover>.flex-cell-select,.is-active-cell>.flex-cell-select,.flex-cell-select:focus-visible{opacity:1}.layout-grid{background-image:linear-gradient(90deg,#7764df09 1px,transparent 1px),linear-gradient(#7764df09 1px,transparent 1px)}.layout-grid>.layout-cell{min-height:0}.layout-cell.is-area-blocked{outline:2px solid #c94f66!important}.grid-area-toolbar{position:absolute;top:3px;left:3px;right:3px;display:flex;gap:3px;z-index:16}.grid-area-toolbar button,.grid-area-resize,.grid-add-area{border:0;border-radius:5px;background:#7764df;color:white;padding:3px 7px;font:11px system-ui;cursor:pointer}.grid-area-toolbar button{cursor:grab;touch-action:none;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}.is-grid-dragging .grid-area-toolbar button{cursor:grabbing}.grid-area-resize{--grid-resize-color:#7764df;--grid-resize-size:22px;position:absolute;display:grid;place-items:center;width:var(--grid-resize-size);height:var(--grid-resize-size);padding:0;background:transparent;line-height:1;touch-action:none;z-index:17;opacity:0}.grid-area-resize-icon{display:grid;place-items:center;width:var(--grid-resize-size);height:var(--grid-resize-size);border-radius:5px;background:var(--grid-resize-color);pointer-events:none;position:relative}.grid-area-resize:before{content:"";position:absolute;background:var(--grid-resize-color);opacity:0;pointer-events:none}.grid-area-resize:hover:before,.grid-area-resize:focus-visible:before{opacity:.65}.layout-cell:hover>.grid-area-resize,.layout-cell.is-active-cell>.grid-area-resize,.grid-area-resize:focus-visible{opacity:1}.grid-area-resize[data-grid-resize=se]{right:2px;bottom:2px;cursor:nwse-resize}.grid-area-resize[data-grid-resize=e]{right:2px;top:2px;bottom:calc(var(--grid-resize-size) + 4px);height:auto;cursor:ew-resize}.grid-area-resize[data-grid-resize=e]:before{right:0;top:0;bottom:0;width:2px}.grid-area-resize[data-grid-resize=s]{bottom:2px;left:2px;right:calc(var(--grid-resize-size) + 4px);width:auto;cursor:ns-resize}.grid-area-resize[data-grid-resize=s]:before{left:0;right:0;bottom:0;height:2px}.grid-area-size{position:absolute;right:29px;bottom:4px;color:#7764df;font:10px system-ui;pointer-events:none;opacity:0}.layout-cell:hover>.grid-area-size,.is-active-cell>.grid-area-size{opacity:1}.is-grid-dragging{user-select:none}.is-grid-dragging .is-active-cell>.grid-area-resize{opacity:1}.grid-add-area{position:absolute;right:3px;top:-28px;z-index:18}.layout-cell>.section-background{border-radius:inherit}.layout-cell>.nested-element{position:relative;z-index:1}.layout-cell>.empty-cell{position:relative;z-index:1}.layout-cell.is-active-cell{box-shadow:inset 0 0 0 2px #7764df}`;
import {gapPixels} from './distance-geometry.mjs';
import {distanceCSS} from './distance-units.mjs';
