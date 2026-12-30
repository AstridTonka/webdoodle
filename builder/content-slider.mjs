import {normalizeSlider, sliderStyle} from './slider.mjs';
import {layoutCells, normalizeCell} from './layout-containers.mjs';
import {panelMode, panelItemName, renderPanels} from './content-panels.mjs';

const keys = [
  'sliderArrows',
  'sliderDots',
  'sliderCounter',
  'sliderTransition',
  'sliderDuration',
  'sliderAutoplay',
  'sliderInterval',
  'sliderArrowColor',
  'sliderArrowBackground',
  'sliderArrowSize',
  'sliderArrowRadius',
  'sliderDotColor',
  'sliderDotActiveColor',
  'sliderDotSize',
  'sliderDotGap',
  'sliderDotGapUnit',
  'sliderDotPosition'
];
export function normalizeContentSlider(input) {
  const values = normalizeSlider(input);
  return Object.fromEntries(keys.filter(key => Object.hasOwn(values, key)).map(key => [key, values[key]]));
}
export function addContentSlide(e, elements = []) {
  const cells = layoutCells(e, elements);
  if (cells.length >= 96) return null;
  const slot = Array.from({length: 96}, (_, i) => i).find(slot => !cells.some(cell => cell.slot === slot));
  const cell = normalizeCell({name: panelItemName(e, cells.length), padding: panelMode(e) === 'accordion' ? 16 : 24}, slot, 1);
  e.containerCells = [...cells, cell];
  return cell;
}
export function moveContentSlide(e, elements, slot, delta) {
  const cells = layoutCells(e, elements),
    index = cells.findIndex(cell => cell.slot === slot),
    next = index + delta;
  if (index < 0 || next < 0 || next >= cells.length) return false;
  [cells[index], cells[next]] = [cells[next], cells[index]];
  const mapping = new Map(cells.map((cell, i) => [cell.slot, i]));
  e.containerCells = cells.map((cell, i) => ({...cell, slot: i, id: `${e.id}-cell-${i}`}));
  for (const child of elements) if (child.parentId === e.id) child.slot = mapping.get(child.slot) ?? child.slot;
  return true;
}
export function renderContentSlider(e, {editing = false, esc, renderSlide, cells}) {
  // Accordion, tabs and modal share the entries but render their own markup.
  if (panelMode(e) !== 'slider') return renderPanels(e, {editing, esc, renderSlide, cells});
  const options = {...e, ...normalizeContentSlider(e)},
    count = cells.length,
    controls = count > 1;
  const arrow = direction =>
    `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.5"><path d="${direction === 'prev' ? 'M15 6 9 12 15 18' : 'M9 6 15 12 9 18'}"/></svg>`;
  return `<div class="site-slider content-slider" data-slider data-content-slider data-slider-transition="${options.sliderTransition}" data-slider-duration="${options.sliderDuration}" data-slider-autoplay="${options.sliderAutoplay}" data-slider-interval="${options.sliderInterval}" role="region" aria-roledescription="Karussell" aria-label="${esc(e.name)}" tabindex="0" style="${sliderStyle(options)}"><div class="slider-viewport">${cells.map((cell, i) => `<div id="slide-${esc(e.id)}-${i}" class="slide content-slide" role="group" aria-roledescription="Folie" aria-label="${esc(cell.name)} · ${i + 1} von ${count}" ${i ? 'hidden aria-hidden="true" inert' : 'aria-hidden="false"'}>${renderSlide(cell)}</div>`).join('')}</div>${controls && options.sliderArrows ? `<button class="slider-arrow slider-prev" data-slider-control data-prev type="button" aria-label="Vorherige Folie">${arrow('prev')}</button><button class="slider-arrow slider-next" data-slider-control data-next type="button" aria-label="Nächste Folie">${arrow('next')}</button>` : ''}${controls && options.sliderDots ? `<div class="slider-dots" data-dots-position="${options.sliderDotPosition}" role="group" aria-label="Folie auswählen">${cells.map((_, i) => `<button type="button" class="slider-dot" data-slider-control data-slide-to="${i}" aria-label="Folie ${i + 1}" aria-controls="slide-${esc(e.id)}-${i}" aria-current="${i === 0}"></button>`).join('')}</div>` : ''}${controls && options.sliderCounter ? `<span class="slider-count" data-slide-count aria-live="${options.sliderAutoplay ? 'off' : 'polite'}">1 / ${count}</span>` : ''}${controls && options.sliderAutoplay && !editing ? '<button type="button" class="slider-playback" data-slider-control data-slider-playback aria-label="Diashow pausieren" aria-pressed="false">Ⅱ</button>' : ''}</div>`;
}
