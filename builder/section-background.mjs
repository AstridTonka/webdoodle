import {hexColor, parseColor, withAlpha} from './colors.mjs';
import {gradientCSS, normalizeGradientStops} from './gradients.mjs';

export const sectionBackgroundDefaults = {
  backgroundType: 'color',
  backgroundGradientMode: 'linear',
  backgroundGradientStart: '#7764df',
  backgroundGradientEnd: '#df62be',
  backgroundGradientAngle: 135,
  backgroundGradientStops: [],
  backgroundImage: '',
  backgroundMode: 'cover',
  backgroundPosition: 'center',
  backgroundVideo: '',
  backgroundPoster: '',
  backgroundSlides: [],
  backgroundInterval: 6,
  backgroundOverlay: '#000000',
  backgroundOpacity: 0
};
// Tablet and mobile can bring their own picture, fit and position, or hide the background.
export const sectionBackgroundDeviceFields = {
  backgroundImage: 'image',
  backgroundMode: ['cover', 'contain', 'tile', 'none'],
  backgroundPosition: ['center', 'top', 'bottom', 'left', 'right']
};
const fitCSS = s => ({
  size: s.backgroundMode === 'tile' ? 'auto' : s.backgroundMode || 'cover',
  position: s.backgroundPosition || 'center',
  repeat: s.backgroundMode === 'tile' ? 'repeat' : 'no-repeat',
  fit: s.backgroundMode === 'contain' ? 'contain' : 'cover'
});
// own: the values set for this device; view: the values in effect on it.
export function sectionBackgroundDeviceCSS(selector, view, own = {}) {
  if (!['image', 'video', 'slideshow'].includes(view.backgroundType)) return '';
  if (!Object.hasOwn(own, 'backgroundMode') && !Object.hasOwn(own, 'backgroundPosition')) return '';
  const layer = `${selector}>.section-background`;
  if (view.backgroundMode === 'none') return `${layer},${layer}-toggle{display:none!important}`;
  const {size, position, repeat, fit} = fitCSS(view);
  return `${layer}>*{background-size:${size}!important;background-position:${position}!important;background-repeat:${repeat}!important;object-fit:${fit}!important;object-position:${position}!important}`;
}
// Keep the appearance of saved projects that used both color alpha and a separate opacity.
export function backgroundOverlayColor(input) {
  const color = input.backgroundOverlay || '#000000',
    alpha = parseColor(color)?.a || 0,
    opacity = Math.max(0, Math.min(100, Number(input.backgroundOpacity) || 0)) / 100;
  return withAlpha(color, alpha * opacity);
}
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
export function videoURL(value) {
  const text = String(value || '').trim();
  if (/^data:video\/(mp4|webm);base64,[a-z\d+/=]+$/i.test(text)) return text;
  try {
    const url = new URL(text);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}
export function normalizeSectionBackground(input, image) {
  const result = {...sectionBackgroundDefaults};
  result.backgroundType = ['color', 'gradient', 'image', 'video', 'slideshow'].includes(input.backgroundType)
    ? input.backgroundType
    : 'color';
  result.backgroundGradientMode = input.backgroundGradientMode === 'radial' ? 'radial' : 'linear';
  for (const key of ['backgroundGradientStart', 'backgroundGradientEnd', 'backgroundOverlay'])
    result[key] = hexColor(input[key], result[key]);
  result.backgroundGradientStops = normalizeGradientStops(input.backgroundGradientStops);
  for (const [key, min, max] of [
    ['backgroundGradientAngle', 0, 360],
    ['backgroundInterval', 2, 60],
    ['backgroundOpacity', 0, 100]
  ])
    result[key] = Math.round(Math.max(min, Math.min(max, Number.isFinite(input[key]) ? input[key] : result[key])));
  for (const key of ['backgroundImage', 'backgroundPoster']) result[key] = image(input[key] || '');
  result.backgroundVideo = videoURL(input.backgroundVideo);
  result.backgroundSlides = Array.isArray(input.backgroundSlides)
    ? input.backgroundSlides.slice(0, 20).map(image).filter(Boolean)
    : [];
  result.backgroundMode = sectionBackgroundDeviceFields.backgroundMode.includes(input.backgroundMode) ? input.backgroundMode : 'cover';
  result.backgroundPosition = ['center', 'top', 'bottom', 'left', 'right'].includes(input.backgroundPosition)
    ? input.backgroundPosition
    : 'center';
  return result;
}
export const sectionBackgroundNeedsRuntime = s =>
  (s.backgroundType === 'video' && Boolean(s.backgroundVideo)) ||
  (s.backgroundType === 'slideshow' && s.backgroundSlides?.length > 1);
// The editor passes the values of its device; the website carries every picture and CSS shows the right one.
export function renderSectionBackground(section, editing = false) {
  const type = section.backgroundType;
  if (!type || type === 'color') return '';
  if (section.backgroundMode === 'none' && type !== 'gradient') return '';
  const {size, position, repeat, fit} = fitCSS(section);
  const overlay = backgroundOverlayColor(section);
  const mediaStyle = src =>
    `background-image:url(&quot;${esc(src)}&quot;);background-size:${size};background-position:${position};background-repeat:${repeat}`;
  let content = '',
    style = `--section-overlay:${overlay};`;
  if (type === 'gradient')
    style += `background-image:${gradientCSS({mode: section.backgroundGradientMode, start: section.backgroundGradientStart, end: section.backgroundGradientEnd, angle: section.backgroundGradientAngle, stops: section.backgroundGradientStops})};`;
  if (type === 'image') {
    const own = editing ? [] : ['tablet', 'mobile'].filter(device => section.responsive?.[device]?.backgroundImage),
      picture = (src, devices) =>
        `<div class="section-background-image"${own.length ? ` data-device-image="${devices.join(' ')}"` : ''} style="${mediaStyle(src)}"></div>`;
    if (section.backgroundImage)
      content = picture(section.backgroundImage, ['desktop', ...['tablet', 'mobile'].filter(device => !own.includes(device))]);
    content += own.map(device => picture(section.responsive[device].backgroundImage, [device])).join('');
  }
  if (type === 'video') {
    if (section.backgroundPoster)
      content = `<div class="section-background-image" style="${mediaStyle(section.backgroundPoster)}"></div>`;
    if (section.backgroundVideo)
      content += `<video data-background-video muted loop playsinline preload="none" src="${esc(section.backgroundVideo)}" ${section.backgroundPoster ? `poster="${esc(section.backgroundPoster)}"` : ''} style="object-fit:${fit};object-position:${position}"></video>`;
  }
  if (type === 'slideshow')
    content = (section.backgroundSlides || [])
      .map(
        (src, index) =>
          `<div class="section-background-slide ${index === 0 ? 'is-active' : ''}" style="${mediaStyle(src)}"></div>`
      )
      .join('');
  return `<div class="section-background" aria-hidden="true" style="${style}" ${type === 'slideshow' ? `data-background-slideshow data-interval="${Math.max(2, Math.min(60, section.backgroundInterval || 6)) * 1000}"` : ''}>${content}</div>${sectionBackgroundNeedsRuntime(section) ? '<button type="button" class="section-background-toggle" data-background-toggle aria-label="Hintergrund pausieren" aria-pressed="false">Ⅱ</button>' : ''}`;
}
