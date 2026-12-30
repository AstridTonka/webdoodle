import {t} from './i18n.mjs';
import {htmlDefinition} from './html-elements.mjs';
import {supportsMediaHeight} from './visual-effects.mjs';

export function elementHeightKind(element) {
  if (!element || typeof element.type !== 'string' || element.type === 'layout-cell')
    return '';
  if (supportsMediaHeight(element)) return 'media';
  // The grip of a grid scales its row height, so all rows grow or shrink together.
  if (element.type === 'grid-container') return 'grid';
  if (element.type === 'slider') return '';
  if (element.type === 'spacer') return 'spacer';
  if (
    [
      'flex-container',
      'stack-container',
      'scene',
      'embed',
      'pdf',
      'html-video',
      'html-iframe',
      'html-canvas',
      'html-svg',
      'html-embed',
      'html-object'
    ].includes(element.type) ||
    (element.type === 'text' && element.textMode === 'html')
  )
    return 'box';
  const tag = htmlDefinition(element.type)?.tag;
  if (
    element.type.startsWith('input-') ||
    ['button', 'download', 'icon', 'html-hr', 'html-audio'].includes(element.type) ||
    [
      'input',
      'button',
      'a',
      'textarea',
      'select',
      'option',
      'optgroup',
      'datalist',
      'label',
      'progress',
      'meter',
      'br',
      'wbr',
      'hr',
      'source',
      'track',
      'dialog'
    ].includes(tag)
  )
    return '';
  return 'minimum';
}
export const hasElementHeight = element => ['box', 'minimum'].includes(elementHeightKind(element));
// Embeds, PDFs and HTML text show their content in a frame. The frame height is the element height
// (Stil → Größe and the resize grip); without one the default of 600 px or the aspect ratio applies.
export const usesFrameHeight = element =>
  element?.type === 'pdf' || element?.type === 'embed' || (element?.type === 'text' && element.textMode === 'html');
// What "0 = automatisch" means for a framed element: the aspect ratio of an embed or the stored
// content height (600 px by default; older projects may carry their own value from the former content tab).
export function automaticFrameHeight(element) {
  if (element.type === 'embed' && ['16/9', '4/3', '1/1'].includes(element.embedRatio))
    return t('Seitenverhältnis {ratio}', {ratio: element.embedRatio.replace('/', ':')});
  return `${Math.max(100, Math.min(3000, Number(element.embedHeight) || 600))} px`;
}
export const normalizeElementHeight = value =>
  Number.isFinite(Number(value)) ? Math.round(Math.max(0, Math.min(3000, Number(value)))) : 0;
const sumWeights = (weights, count) =>
  Array.from({length: count}, (_, i) => (Number(weights?.[i]) > 0 ? Number(weights[i]) : 1)).reduce((a, b) => a + b, 0);
// Height of the grid rows (without padding): weighted row heights plus fixed px row gaps.
export function gridHeight(element) {
  const rows = Math.max(1, Number(element.containerRows) || 1),
    gap = element.containerRowGapUnit && element.containerRowGapUnit !== 'px' ? 0 : Number(element.containerRowGap) || 0;
  return Math.round(sumWeights(element.containerRowWeights, rows) * (Number(element.containerMinRow) || 100) + (rows - 1) * gap);
}
// Row height the grid needs so its rows fill `height`. `base` is the measured state when the drag
// started: element height, the sum of the row tracks, the row height and everything around the rows
// (`overhead`: editor bar, padding, borders, row gaps). The rows then fill the box exactly, and every
// pointer move is measured from the same start instead of compounding.
export function gridRowHeightFor(element, height, base = {}) {
  const rows = Math.max(1, Number(element.containerRows) || 1),
    weights = sumWeights(element.containerRowWeights, rows),
    row = base.row > 0 ? base.row : Number(element.containerMinRow) || 100,
    tracks = base.tracks > 0 ? base.tracks : weights * row,
    start = base.height > 0 ? base.height : gridHeight(element),
    next = Number.isFinite(base.overhead) ? Number(height) - base.overhead : tracks + Number(height) - start;
  return Math.round(Math.max(24, Math.min(1200, (row * next) / tracks)));
}
export function elementHeightValue(element) {
  const kind = elementHeightKind(element);
  if (kind === 'grid') return gridHeight(element);
  // Flex containers grow through their minimum height (Stil → Größe).
  if (element.type === 'flex-container')
    return Math.max(
      normalizeElementHeight(element.elementHeight),
      element.containerMinHeightUnit === 'px' ? Number(element.containerMinHeight) || 0 : 0
    );
  return kind === 'media'
    ? element.mediaHeight || 0
    : kind === 'spacer' && element.spacerHeightUnit === 'px'
      ? element.spacerHeight || 0
      : normalizeElementHeight(element.elementHeight);
}
export function elementHeightStyle(element, {reset = false, device = 'desktop'} = {}) {
  if (!hasElementHeight(element) || Number.isFinite(element.stackHeight)) return '';
  const height = normalizeElementHeight(element.elementHeight),
    box = elementHeightKind(element) === 'box',
    // In the desktop grid "start" keeps the row from stretching the box. Phones stack the sections in a
    // column, where align-self works horizontally: the element must stay full width there.
    alignment = element.parentId ? '' : device === 'mobile' ? 'align-self:stretch;' : 'align-self:start;',
    resetAlignment = element.parentId ? '' : 'align-self:auto;',
    minimum =
      device === 'mobile' ? (element.type === 'scene' ? '320px' : element.type === 'card' ? '230px' : '0px') : '0px';
  if (!height)
    return reset ? `${box ? 'height:auto;max-height:none;' : ''}min-height:${minimum};${resetAlignment}` : '';
  if (element.type === 'flex-container') return `height:auto;min-height:${height}px;max-height:none;${alignment}`;
  return `${box ? `height:${height}px;min-height:${['flex-container', 'stack-container'].includes(element.type) ? 'min-content' : '0px'}` : `min-height:${height}px`};max-height:none;${alignment}`;
}
// These selectors are relative to one element; Grid containers never enter this path.
export function elementHeightContentStyles(element, {reset = false, device = 'desktop'} = {}) {
  if (elementHeightKind(element) !== 'box') return [];
  const active = normalizeElementHeight(element.elementHeight) > 0 || Number.isFinite(element.stackHeight);
  if (!active && !reset) return [];
  const rule = (selector, style) => ({selector, style});
  if (element.type === 'scene')
    return [
      rule(':scope > .scene', `height:100%;min-height:${active ? 0 : device === 'mobile' ? 320 : 240}px;flex:1;`),
      rule(':scope > .content-model', `height:100%;min-height:${active ? 0 : 260}px;flex:1;`)
    ];
  if (element.type === 'embed' || element.type === 'pdf' || (element.type === 'text' && element.textMode === 'html')) {
    const ratio =
        element.type === 'embed' && ['16/9', '4/3', '1/1'].includes(element.embedRatio) ? element.embedRatio : 'auto',
      height = Math.max(100, Math.min(3000, Number(element.embedHeight) || 600));
    return [
      rule(
        ':scope > .content-html-embed',
        `height:${active ? '100%' : ratio === 'auto' ? height + 'px' : 'auto'}!important;aspect-ratio:${active ? 'auto' : ratio}!important;min-height:${active ? 0 : 100}px;flex:${active ? '1' : 'initial'};`
      ),
      rule(
        ':scope > .content-pdf',
        `display:flex;flex-direction:column;height:${active ? '100%' : 'auto'};min-height:0;flex:${active ? '1' : 'initial'};`
      ),
      rule(
        ':scope > .content-pdf > iframe',
        `height:${active ? '100%' : height + 'px'}!important;min-height:0;flex:${active ? '1' : 'initial'};`
      ),
      rule(
        ':scope > .content-pdf > .media-placeholder',
        `height:${active ? '100%' : 'auto'};min-height:${active ? 0 : 180}px;flex:${active ? '1' : 'initial'};`
      )
    ];
  }
  if (element.type === 'html-video')
    return [
      rule(
        ':scope > .media-player',
        `display:flex;flex-direction:column;height:${active ? '100%' : 'auto'};min-height:0;flex:${active ? '1' : 'initial'};`
      ),
      rule(
        ':scope > .media-player > video',
        `height:${active ? '100%' : 'var(--media-flow-height,auto)'};min-height:${active ? '0px' : 'var(--media-box-min-height,200px)'};aspect-ratio:${active ? 'auto' : 'var(--media-box-ratio,16/9)'};flex:${active ? '1' : 'initial'};`
      )
    ];
  if (['html-iframe', 'html-canvas', 'html-svg', 'html-embed', 'html-object'].includes(element.type)) {
    const framed = ['html-iframe', 'html-canvas'].includes(element.type);
    return [
      rule(
        ':scope > :is(iframe,canvas,svg,embed,object)',
        `height:${active ? '100%' : 'auto'};min-height:${!active && framed ? 200 : 0}px;aspect-ratio:${!active && framed ? '16/9' : 'auto'};flex:${active ? '1' : 'initial'};`
      ),
      rule(
        ':scope > .media-placeholder',
        `height:${active ? '100%' : 'auto'};min-height:${active ? 0 : 180}px;flex:${active ? '1' : 'initial'};`
      )
    ];
  }
  return [];
}
export function elementHeightContentCSS(element, selector, options) {
  return elementHeightContentStyles(element, options)
    .map(({selector: relative, style}) => `${relative.replaceAll(':scope', selector)}{${style}}`)
    .join('');
}
