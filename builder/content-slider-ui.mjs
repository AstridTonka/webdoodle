import {t} from './i18n.mjs';
import {panelMode, panelModes} from './content-panels.mjs';
import {layoutCells} from './layout-containers.mjs';
import {sliderMotionControls} from './slider-ui.mjs';
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
const check = (label, key, e) =>
  `<label class="config-check"><input type="checkbox" data-field="element.${key}" ${e[key] ? 'checked' : ''}> ${label}</label>`;
export function contentSliderControls(e, section, {field} = {}) {
  const mode = panelMode(e),
    texts = panelModes[mode];
  const cells = layoutCells(e, section.elements);
  return `${panelOptions(e, field)}<p class="small-note">${texts.hint}</p>${mode === 'slider' ? `<p class="small-note slider-height-hint"><strong>${t('Höhe:')}</strong> ${t('den Griff ↕ unten mittig am Slider ziehen oder unter Stil → Größe die Mindesthöhe eintragen.')}</p>` : ''}<div class="layout-cell-list content-slider-list">${cells.map((cell, i) => `<div><button type="button" class="btn btn-outline" data-layout-cell="${cell.slot}" title="${esc(cell.name)}">${esc(cell.name)} →</button><button type="button" class="icon-button" data-action="content-slide-move" data-slot="${cell.slot}" data-delta="-1" aria-label="${t('{item} nach vorne', {item: esc(cell.name)})}" ${i ? '' : 'disabled'}>↑</button><button type="button" class="icon-button" data-action="content-slide-move" data-slot="${cell.slot}" data-delta="1" aria-label="${t('{item} nach hinten', {item: esc(cell.name)})}" ${i < cells.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="icon-button" data-action="content-slide-copy" data-slot="${cell.slot}" aria-label="${t('{item} duplizieren', {item: esc(cell.name)})}" ${cells.length >= 96 ? 'disabled' : ''}>⧉</button><button type="button" class="icon-button" data-action="content-slide-remove" data-slot="${cell.slot}" aria-label="${t('{item} löschen', {item: esc(cell.name)})}" ${cells.length <= 1 ? 'disabled' : ''}>×</button></div>`).join('')}</div>${mode === 'modal' ? '' : `<button type="button" class="btn btn-wide btn-soft" data-action="content-slide-add" ${cells.length >= 96 ? 'disabled' : ''}>${texts.add}</button>`}`;
}
// Options that only exist for one variant.
function panelOptions(e, field) {
  const mode = panelMode(e),
    check = (key, label) =>
      `<label class="config-check"><input type="checkbox" data-field="element.${key}" ${e[key] === true || (key === 'accordionFirstOpen' && e[key] !== false) ? 'checked' : ''}> ${label}</label>`;
  if (mode === 'modal' && field) return field(t('Button-Beschriftung'), 'element.modalLabel', e.modalLabel || 'Mehr erfahren', 'text');
  if (mode === 'accordion')
    return check('accordionFirstOpen', t('Ersten Eintrag geöffnet zeigen')) + check('accordionSingle', t('Nur einen Eintrag gleichzeitig öffnen'));
  return '';
}
export function contentSliderStyleControls(e, {field, select, colorField}) {
  return (
    check(t('Pfeile anzeigen'), 'sliderArrows', e) +
    check(t('Navigationspunkte anzeigen'), 'sliderDots', e) +
    check(t('Folienzähler anzeigen'), 'sliderCounter', e) +
    colorField(t('Pfeilfarbe'), 'element.sliderArrowColor', e.sliderArrowColor) +
    colorField(t('Pfeilhintergrund'), 'element.sliderArrowBackground', e.sliderArrowBackground) +
    field(t('Pfeilgröße (px)'), 'element.sliderArrowSize', e.sliderArrowSize, 'number', 'min="24" max="96"') +
    field(t('Pfeilrundung (%)'), 'element.sliderArrowRadius', e.sliderArrowRadius, 'number', 'min="0" max="50"') +
    colorField(t('Punktfarbe'), 'element.sliderDotColor', e.sliderDotColor) +
    colorField(t('Aktiver Punkt'), 'element.sliderDotActiveColor', e.sliderDotActiveColor) +
    field(t('Punktgröße (px)'), 'element.sliderDotSize', e.sliderDotSize, 'number', 'min="4" max="32"') +
    field(t('Punktabstand (px)'), 'element.sliderDotGap', e.sliderDotGap, 'number', 'min="2" max="32"') +
    select(t('Punktposition'), 'element.sliderDotPosition', e.sliderDotPosition, [
      ['bottom', t('Unten')],
      ['top', t('Oben')]
    ])
  );
}
export const contentSliderMotionControls = sliderMotionControls;
