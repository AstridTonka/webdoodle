import {reflowSection} from './core.mjs';
import {responsiveSection, setResponsive} from './responsive.mjs';
import {supportsMediaHeight} from './visual-effects.mjs';

export function setMediaHeight(section, id, height, device = 'desktop', {stageHeight = 0} = {}) {
  const target = section.elements.find(element => element.id === id);
  if (!supportsMediaHeight(target)) return responsiveSection(section, device);
  const view = responsiveSection(section, device),
    element = view.elements.find(element => element.id === id),
    parent = view.elements.find(element => element.id === target.parentId),
    pixels = Math.max(24, Math.min(3000, Math.round(Number(height) || 24)));
  if (parent?.type === 'stack-container' && stageHeight > 0) {
    setResponsive(
      target,
      device,
      'stackHeight',
      Math.round(Math.max(1, Math.min(100, (pixels / stageHeight) * 100)) * 100) / 100
    );
    if (element.mediaHeight) setResponsive(target, device, 'mediaHeight', 0);
  } else {
    setResponsive(target, device, 'mediaHeight', pixels);
    if (!target.parentId)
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
