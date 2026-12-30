import {hexColor, parseColor} from './colors.mjs';
import {gradientCSS, normalizeGradientStops} from './gradients.mjs';

export const textEffectDefaults = {
  textPaint: 'color',
  textOutline: false,
  textOutlineWidth: 1,
  textOutlineColor: '',
  textGradientStart: '#7764df',
  textGradientEnd: '#df62be',
  textGradientStops: [],
  textGradientAngle: 135,
  textGradientType: 'linear',
  textImage: '',
  textImageX: 50,
  textImageY: 50
};
export const textEffectFields = {
  textPaint: ['color', 'gradient', 'image'],
  textOutline: 'boolean',
  textOutlineWidth: [0.1, 20],
  textOutlineColor: 'color',
  textGradientStart: 'color',
  textGradientEnd: 'color',
  textGradientStops: 'stops',
  textGradientAngle: [0, 360],
  textGradientType: ['linear', 'radial'],
  textImage: 'image',
  textImageX: [0, 100],
  textImageY: [0, 100]
};
export const supportsTextEffects = e =>
  (['heading', 'hero', 'card', 'text', 'html-p', 'html-blockquote', 'html-pre'].includes(e?.type) &&
    !(e.type === 'text' && e.textMode === 'html')) ||
  /^html-h[1-6]$/.test(e?.type || '');
export function textImageURL(value) {
  const src = String(value || '').trim();
  if (/^data:image\/(?:png|jpeg|webp|avif|gif|svg\+xml);base64,[a-z\d+/=]+$/i.test(src)) return src;
  if (/^(?:\.{0,2}\/|img\/)[^\s<>"'\\]+$/.test(src) && !src.startsWith('//')) return src;
  if (!/^https?:\/\/[^\s<>"'\\]+$/i.test(src)) return '';
  try {
    const url = new URL(src);
    return !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}
export function normalizeTextEffects(e = {}) {
  const out = {...textEffectDefaults};
  for (const [key, rule] of Object.entries(textEffectFields)) {
    const value = e[key];
    if (rule === 'boolean') out[key] = value === true;
    else if (rule === 'stops') out[key] = normalizeGradientStops(value);
    else if (rule === 'image') out[key] = textImageURL(value);
    else if (rule === 'color') {
      if (value === '' && key === 'textOutlineColor') out[key] = '';
      else if (parseColor(value)) out[key] = hexColor(value);
    } else if (typeof rule[0] === 'number') {
      if (Number.isFinite(value)) out[key] = Math.round(Math.min(rule[1], Math.max(rule[0], value)) * 1000) / 1000;
    } else if (rule.includes(value)) out[key] = value;
  }
  if (out.textGradientStops.length) {
    out.textGradientStart = out.textGradientStops[0].color;
    out.textGradientEnd = out.textGradientStops.at(-1).color;
  }
  return out;
}
export const hasTextEffects = e =>
  supportsTextEffects(e) &&
  [e, ...Object.values(e.responsive || {}).map(own => ({...e, ...own}))].some(
    view => view.textOutline || view.textPaint === 'gradient' || view.textPaint === 'image'
  );
const filterId = e =>
  `text-outline-${String(e.id || 'text').replace(/[^a-z\d_-]/gi, '')}-${String(e.textOutlineWidth).replace('.', 'p')}`;
export function textEffectStyle(element, {important = false} = {}) {
  const e = normalizeTextEffects(element),
    image = e.textPaint === 'image' && e.textImage,
    painted = e.textPaint === 'gradient' || image;
  const imagePaint =
    e.textPaint === 'gradient'
      ? gradientCSS({
          mode: e.textGradientType,
          start: e.textGradientStart,
          end: e.textGradientEnd,
          angle: e.textGradientAngle,
          stops: e.textGradientStops
        })
      : image
        ? `url('${e.textImage}')`
        : 'none';
  // Form the silhouette at full opacity so a translucent outline stays hollow.
  const outlineColor = e.textOutline && !painted ? e.textOutlineColor : '';
  const opacity = outlineColor.length === 9 ? ` opacity(${parseColor(outlineColor).a})` : '';
  const values = {
    '--text-paint-image': imagePaint,
    '--text-paint-position': `${e.textImageX}% ${e.textImageY}%`,
    '--text-paint-clip': painted ? 'text' : 'border-box',
    // Trace the composed text mask. Stroking the font paths exposes overlapping
    // components inside glyphs in variable fonts such as Outfit.
    '--text-paint-fill': painted ? 'transparent' : outlineColor.slice(0, 7) || 'currentColor',
    '--text-paint-stroke': '0 transparent',
    '--text-paint-filter': e.textOutline ? `url('#${filterId({...element, ...e})}')${opacity}` : 'none'
  };
  return Object.entries(values)
    .map(([key, value]) => `${key}:${value}${important ? '!important' : ''};`)
    .join('');
}
export function renderTextEffectDefinitions(element) {
  if (!hasTextEffects(element)) return '';
  const views = [element, ...Object.values(element.responsive || {}).map(own => ({...element, ...own}))],
    filters = new Map();
  for (const view of views) {
    const e = {...element, ...normalizeTextEffects(view)};
    if (e.textOutline) filters.set(filterId(e), e.textOutlineWidth);
  }
  if (!filters.size) return '';
  return `<svg class="text-effect-definitions" width="0" height="0" aria-hidden="true" focusable="false"><defs>${[...filters].map(([id, width]) => `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="erode" radius="${width}" result="text-core"/><feComposite in="SourceGraphic" in2="text-core" operator="out"/></filter>`).join('')}</defs></svg>`;
}
