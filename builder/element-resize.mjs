import {reflowSection, sectionContentRows} from './core.mjs';
import {responsiveSection, setResponsive} from './responsive.mjs';
import {setMediaHeight} from './media-resize.mjs';
import {elementHeightKind, gridRowHeightFor} from './element-height.mjs';

export function setElementHeight(section, id, height, device = 'desktop', options = {}) {
  const target = section.elements.find(element => element.id === id),
    kind = elementHeightKind(target);
  if (!kind) return responsiveSection(section, device);
  if (kind === 'media') return setMediaHeight(section, id, height, device, options);
  if (kind === 'grid') {
    // All rows scale together; the section rows follow the new height like every other element.
    const view = responsiveSection(section, device),
      element = view.elements.find(element => element.id === id);
    let pixels = Math.max(24, Math.round(Number(height) || 24));
    if (!target.parentId) {
      // The box snaps to whole section rows; the grid rows fill exactly that box.
      const rows = Math.max(1, Math.min(30, Math.ceil((pixels + view.gap) / (26 + view.gap))));
      setResponsive(target, device, 'rows', rows);
      if (options.grid && Number.isFinite(options.grid.overhead)) pixels = rows * 26 + (rows - 1) * view.gap;
    }
    setResponsive(target, device, 'containerMinRow', gridRowHeightFor(element, pixels, options.grid));
    if (device === 'desktop') reflowSection(section);
    return responsiveSection(section, device);
  }
  const view = responsiveSection(section, device),
    element = view.elements.find(element => element.id === id),
    parent = view.elements.find(element => element.id === target.parentId),
    pixels = Math.max(
      kind === 'spacer' ? 8 : 24,
      Math.min(kind === 'spacer' ? 1600 : 3000, Math.round(Number(height) || 24))
    );
  if (parent?.type === 'stack-container' && options.stageHeight > 0 && kind !== 'spacer') {
    setResponsive(
      target,
      device,
      'stackHeight',
      Math.round(Math.max(1, Math.min(100, (pixels / options.stageHeight) * 100)) * 100) / 100
    );
    if (element.elementHeight) setResponsive(target, device, 'elementHeight', 0);
  } else {
    if (kind === 'spacer') {
      setResponsive(target, device, 'spacerHeight', pixels);
      setResponsive(target, device, 'spacerHeightUnit', 'px');
    } else if (target.type === 'flex-container') {
      setResponsive(target, device, 'containerMinHeight', Math.min(1600, pixels));
      setResponsive(target, device, 'containerMinHeightUnit', 'px');
      if (element.elementHeight) setResponsive(target, device, 'elementHeight', 0);
    } else setResponsive(target, device, 'elementHeight', pixels);
    if (!target.parentId && kind !== 'spacer')
      setResponsive(
        target,
        device,
        'rows',
        Math.max(1, Math.min(30, Math.ceil((pixels + view.gap) / (26 + view.gap))))
      );
  }
  if (device === 'desktop') reflowSection(section);
  return responsiveSection(section, device);
}

// The section grip sets a minimum number of grid rows. Rows the elements need always stay; pulling
// the grip back up to the content returns the section to its automatic height (0).
export function setSectionRows(section, rows, device = 'desktop') {
  if (!section) return null;
  const view = responsiveSection(section, device),
    target = Math.max(1, Math.min(120, Math.round(Number(rows) || 0))),
    value = target > sectionContentRows(view) ? target : 0;
  if (device === 'desktop' && !value) delete section.minRows;
  else setResponsive(section, device, 'minRows', value);
  return responsiveSection(section, device);
}
