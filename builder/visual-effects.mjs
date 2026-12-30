import {hexColor} from './colors.mjs';

// How an element mixes with what lies behind it (CSS mix-blend-mode). plus-darker is left out: Safari only.
export const blendModes = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity', 'plus-lighter'];
export const shadowDefaults = {
  shadowEnabled: false,
  shadowColor: '#00000033',
  shadowX: 0,
  shadowY: 8,
  shadowBlur: 24,
  shadowSpread: 0,
  shadowInset: false,
  textShadowEnabled: false,
  textShadowColor: '#00000066',
  textShadowX: 0,
  textShadowY: 2,
  textShadowBlur: 4,
  blendMode: 'normal'
};
export const shadowFields = {
  shadowEnabled: 'boolean',
  shadowColor: 'color',
  shadowX: [-200, 200],
  shadowY: [-200, 200],
  shadowBlur: [0, 200],
  shadowSpread: [-100, 100],
  shadowInset: 'boolean',
  textShadowEnabled: 'boolean',
  textShadowColor: 'color',
  textShadowX: [-200, 200],
  textShadowY: [-200, 200],
  textShadowBlur: [0, 200],
  blendMode: blendModes
};
export const mediaFrames = ['auto', 'container', '1/1', '4/3', '3/2', '16/9', '9/16'];
export const mediaDefaults = {
  objectFit: 'auto',
  mediaFrame: 'auto',
  mediaHeight: 0,
  objectPositionX: 50,
  objectPositionY: 50,
  // Width of a picture in % of its column or area; narrower pictures sit in the middle.
  mediaWidth: 100,
  // Tilt of a single picture in degrees. It only turns the box; quarter turns change the picture itself.
  mediaRotation: 0
};
export const mediaFields = {
  objectFit: ['auto', 'cover', 'contain', 'fill', 'scale-down', 'none'],
  mediaFrame: mediaFrames,
  mediaHeight: [0, 3000],
  objectPositionX: [0, 100],
  objectPositionY: [0, 100],
  mediaWidth: [10, 100],
  mediaRotation: [-180, 180]
};
export const supportsMediaFit = e =>
  ['image', 'slider', 'html-figure', 'html-picture', 'html-map', 'html-area', 'input-image', 'html-video'].includes(
    e?.type
  );
export const supportsMediaHeight = e =>
  supportsMediaFit(e) &&
  e.type !== 'html-video' &&
  !(e.type === 'slider' && ['grid', 'masonry', 'tiles', 'mosaic', 'fluid'].includes(e.galleryLayout));
const normalize = (input, defaults, fields) =>
  Object.fromEntries(
    Object.entries(fields).map(([key, rule]) => {
      const value = input[key],
        fallback = defaults[key];
      return [
        key,
        rule === 'boolean'
          ? value === true
          : rule === 'color'
            ? hexColor(value, fallback)
            : typeof rule[0] === 'number'
              ? Number.isFinite(value)
                ? Math.round(Math.max(rule[0], Math.min(rule[1], value)))
                : fallback
              : rule.includes(value)
                ? value
                : fallback
      ];
    })
  );
export const normalizeShadows = (input = {}) => normalize(input, shadowDefaults, shadowFields);
export const normalizeMedia = (input = {}) => normalize(input, mediaDefaults, mediaFields);
export function shadowStyle(input, {surface = false, reset = false} = {}) {
  const e = normalizeShadows(input),
    styles = [];
  const resets = prefix => reset === true || Object.keys(reset || {}).some(key => key.startsWith(prefix));
  if (e.shadowEnabled || resets('shadow'))
    styles.push(
      `${surface ? '--element-shadow' : 'box-shadow'}:${e.shadowEnabled ? `${e.shadowInset ? 'inset ' : ''}${e.shadowX}px ${e.shadowY}px ${e.shadowBlur}px ${e.shadowSpread}px ${e.shadowColor}` : 'none'};`
    );
  if (e.textShadowEnabled || resets('textShadow'))
    styles.push(
      `text-shadow:${e.textShadowEnabled ? `${e.textShadowX}px ${e.textShadowY}px ${e.textShadowBlur}px ${e.textShadowColor}` : 'none'};`
    );
  if (e.blendMode !== 'normal' || resets('blendMode')) styles.push(`mix-blend-mode:${e.blendMode};`);
  return styles.join('');
}
// True when the element blends on any device; its containers then let the blend reach the background.
export function elementBlends(e) {
  return [e, ...Object.values(e?.responsive || {})].some(view => blendModes.includes(view?.blendMode) && view.blendMode !== 'normal');
}
// True when the picture is tilted on any device; the page then hides what sticks out at its sides.
export const tiltedMedia = e =>
  e?.type === 'image' && [e, ...Object.values(e.responsive || {})].some(view => Number(view?.mediaRotation));
// A new picture in a column fills the column: it takes the height the other columns give the row
// and shrinks to fit, instead of stretching the row to its natural height.
export function startMediaInColumn(element, parent) {
  if (element.type === 'image' && parent && ['flex-container', 'grid-container'].includes(parent.type))
    element.mediaFrame = 'container';
}
// "Ganzes Bild" in a frame of another shape (column, fixed height, 1:1 …, a layer): the picture
// itself gets the fitted size instead of letterboxing inside a full-size box, so rounding and frame
// sit on the corners you actually see. Its alignment comes from the image position.
export function fittedMedia(e, parent) {
  if (e?.type !== 'image' || !e.src || e.imageCaptionEnabled) return false;
  const m = normalizeMedia(e),
    fixed = supportsMediaHeight(e) && m.mediaHeight > 0,
    layer = parent?.type === 'stack-container';
  if (!(fixed || m.mediaFrame !== 'auto' || layer)) return false;
  if (m.objectFit === 'contain') return true;
  if (m.objectFit !== 'auto') return false;
  // Automatic fit shows the whole picture at a set height, in a column-filling frame and in layers.
  return fixed || m.mediaFrame === 'container' || layer;
}
export function fittedMargin(x = 50, y = 50) {
  const place = value => (value <= 33 ? 'start' : value >= 67 ? 'end' : 'center'),
    px = place(Number(x)),
    py = place(Number(y));
  return [py === 'start' ? '0' : 'auto', px === 'end' ? '0' : 'auto', py === 'end' ? '0' : 'auto', px === 'start' ? '0' : 'auto'].join(' ');
}
export function mediaStyle(input) {
  if (!supportsMediaFit(input)) return '';
  const e = normalizeMedia(input),
    fixed = supportsMediaHeight(input) && e.mediaHeight > 0,
    ratio = !fixed && !['auto', 'container'].includes(e.mediaFrame),
    framed = fixed || e.mediaFrame !== 'auto';
  return Object.entries({
    // “Automatisch” shrinks the picture to fit, whole and undistorted, in a column or at a set height;
    // cropping is the explicit choice “Rahmen füllen · Zuschneiden”.
    '--media-fit': e.objectFit === 'auto' ? (fixed || e.mediaFrame === 'container' ? 'contain' : 'initial') : e.objectFit,
    '--media-position': `${e.objectPositionX}% ${e.objectPositionY}%`,
    '--media-fitted-margin': fittedMargin(e.objectPositionX, e.objectPositionY),
    '--media-image-position': framed ? 'absolute' : 'initial',
    '--media-image-height': framed ? '100%' : 'initial',
    '--media-flow-height': fixed || e.mediaFrame === 'container' ? '100%' : 'auto',
    '--media-box-height': fixed ? `${e.mediaHeight}px` : e.mediaFrame === 'container' ? '100%' : 'auto',
    ...(input.type === 'slider' ? {'--gallery-single-height': framed ? '100%' : 'initial'} : {}),
    '--media-box-ratio': ratio ? e.mediaFrame : 'initial',
    // A picture filling its column must not collapse when nothing else gives the row a height.
    '--media-box-min-height': !fixed && e.mediaFrame === 'container' ? '160px' : framed ? '0px' : 'initial',
    '--media-box-max-height': fixed || ratio ? 'none' : 'initial',
    '--media-box-align': fixed || ratio ? 'start' : 'initial',
    '--media-box-grow': fixed ? '0' : e.mediaFrame === 'container' ? '1' : 'initial',
    '--media-box-shrink': fixed || ratio ? '0' : 'initial',
    ...(input.type === 'image' ? {'--media-rotate': e.mediaRotation ? `${e.mediaRotation}deg` : 'initial'} : {}),
    '--media-box-width': input.type === 'image' && e.mediaWidth < 100 ? `${e.mediaWidth}%` : 'initial',
    '--media-box-inline': input.type === 'image' && e.mediaWidth < 100 ? 'auto' : 'initial',
    ...(input.type === 'slider' && input.galleryLayout === 'carousel'
      ? {
          '--gallery-track-height': fixed ? '100%' : 'auto',
          '--gallery-photo-height': fixed ? '100%' : 'auto',
          '--gallery-photo-ratio': fixed ? 'auto' : 'var(--gallery-image-ratio)',
          '--gallery-stage-flex': fixed ? '1' : 'none',
          '--gallery-item-height': fixed ? '100%' : 'auto'
        }
      : {})
  })
    .map(([key, value]) => `${key}:${value};`)
    .join('');
}
