import {responsiveSection, setResponsive} from './responsive.mjs';
import {
  layoutCells,
  ensureCell,
  normalizeWeights,
  gridArea,
  resizeGridArea,
  placeGridArea
} from './layout-containers.mjs';

export function applyGridPlan(section, id, device, plan) {
  const container = section.elements.find(element => element.id === id);
  if (container?.type !== 'grid-container' || !plan) return false;
  const view = responsiveSection(section, device).elements.find(element => element.id === id),
    cells = layoutCells(view, section.elements),
    keys = ['cellColumn', 'cellRow', 'cellWidth', 'cellHeight', 'cellGridWidth', 'cellGridOffset'];
  const changes = plan.cells.filter(area => {
    const cell = cells.find(cell => cell.slot === area.slot);
    return cell && keys.some(key => Object.hasOwn(area, key) && area[key] !== cell[key]);
  });
  const weightsChanged = plan.containerWeights?.some((weight, index) => weight !== view.containerWeights[index]);
  if (!changes.length && plan.rows === view.containerRows && !weightsChanged) return false;
  if (weightsChanged) setResponsive(container, device, 'containerWeights', plan.containerWeights);
  if (!container.containerCells?.length) container.containerCells = layoutCells(container, section.elements);
  container.containerFreeGrid = true;
  for (const area of changes) {
    const cell = ensureCell(container, area.slot),
      current = cells.find(cell => cell.slot === area.slot);
    for (const key of keys)
      if (Object.hasOwn(area, key) && (device === 'mobile' || current[key] !== area[key]))
        setResponsive(cell, device, key, area[key]);
  }
  if (plan.rows !== view.containerRows || device !== 'desktop') {
    setResponsive(container, device, 'containerRows', plan.rows);
    setResponsive(container, device, 'containerRowWeights', normalizeWeights(view.containerRowWeights, plan.rows));
  }
  return true;
}
export function editGridArea(section, id, slot, device, key, value) {
  const view = responsiveSection(section, device).elements.find(element => element.id === id);
  if (view?.type !== 'grid-container') return null;
  const cells = layoutCells(view, section.elements),
    cell = cells.find(cell => cell.slot === slot);
  if (!cell) return null;
  const next = gridArea({...cell, [key]: value}, view),
    plan = (['cellWidth', 'cellHeight'].includes(key) ? resizeGridArea : placeGridArea)(view, slot, next, cells);
  if (plan) applyGridPlan(section, id, device, plan);
  return plan?.cells.find(cell => cell.slot === slot) || gridArea(cell, view);
}
