import {t} from './i18n.mjs';
import {hexColor, parseColor} from './colors.mjs';

// surround: the area outside a centred page.
export const gradientPrefixes = ['background', 'button', 'buttonHover', 'surround'];
export const gradientColorKeys = gradientPrefixes.flatMap(prefix => [`${prefix}GradientStart`, `${prefix}GradientEnd`]);
export const gradientDefaults = Object.fromEntries(
  gradientPrefixes.flatMap(prefix => [
    [`${prefix}GradientMode`, prefix === 'buttonHover' ? 'inherit' : 'none'],
    [`${prefix}GradientStart`, '#7764df'],
    [`${prefix}GradientEnd`, '#df62be'],
    [`${prefix}GradientAngle`, 135],
    [`${prefix}GradientStops`, []]
  ])
);
export const gradientPresets = {
  violet: {label: 'Flieder', start: '#7764df', end: '#df62be', angle: 135},
  ocean: {label: t('Ozean'), start: '#21688a', end: '#76d6c4', angle: 90},
  sunset: {label: 'Abendsonne', start: '#f4aa62', end: '#bb4b84', angle: 135},
  forest: {label: t('Wald'), start: '#37664f', end: '#e5eece', angle: 45},
  fade: {label: 'Transparent', start: '#7764dfcc', end: '#7764df00', angle: 180}
};
export const maxGradientStops = 32;
const gradientStartKey = prefix =>
  ({line: 'lineColor', sliderText: 'sliderTextColor', sliderCaption: 'sliderCaptionColor'})[prefix] ||
  `${prefix}GradientStart`;
const position = value => Math.round(Math.min(100, Math.max(0, value)) * 10) / 10;
export function normalizeGradientStops(value) {
  if (!Array.isArray(value)) return [];
  const ids = new Set(),
    stops = [];
  for (const [index, stop] of value.slice(0, maxGradientStops).entries()) {
    if (!stop || typeof stop !== 'object' || !parseColor(stop.color)) continue;
    let id = typeof stop.id === 'string' && /^[\w-]{1,80}$/.test(stop.id) ? stop.id : `stop-${index + 1}`;
    let suffix = 2;
    const base = id.slice(0, 65);
    while (ids.has(id)) id = `${base}-${suffix++}`;
    ids.add(id);
    stops.push({
      id,
      color: hexColor(stop.color),
      position: position(Number.isFinite(stop.position) ? stop.position : (index * 100) / Math.max(1, value.length - 1))
    });
  }
  return stops.length >= 2 ? stops.sort((a, b) => a.position - b.position) : [];
}
export function gradientStops(settings, prefix) {
  const stored = normalizeGradientStops(settings[`${prefix}GradientStops`]);
  return stored.length
    ? stored
    : [
        {
          id: 'start',
          color: hexColor(settings[gradientStartKey(prefix)], prefix === 'line' ? '#dedce5' : '#7764df'),
          position: 0
        },
        {id: 'end', color: hexColor(settings[`${prefix}GradientEnd`], '#df62be'), position: 100}
      ];
}
export function setGradientStops(settings, prefix, stops) {
  if (
    !gradientPrefixes.includes(prefix) &&
    !['line', 'frame', 'buttonFrame', 'buttonHoverFrame', 'text', 'sliderText', 'sliderCaption'].includes(prefix)
  )
    return;
  const normalized = normalizeGradientStops(stops);
  if (!normalized.length) return;
  settings[`${prefix}GradientStops`] = normalized;
  if (!['sliderText', 'sliderCaption'].includes(prefix)) settings[gradientStartKey(prefix)] = normalized[0].color;
  settings[`${prefix}GradientEnd`] = normalized.at(-1).color;
}
export function gradientColorAt(stops, at) {
  const ordered = normalizeGradientStops(stops);
  if (!ordered.length) return '#7764df';
  if (at < ordered[0].position) return ordered[0].color;
  const right = ordered.findIndex(stop => stop.position > at);
  if (right < 0) return ordered.at(-1).color;
  const left = ordered[right - 1],
    next = ordered[right],
    t = (at - left.position) / (next.position - left.position),
    a = parseColor(left.color),
    b = parseColor(next.color),
    alpha = a.a * (1 - t) + b.a * t;
  return hexColor({
    r: alpha ? (a.r * a.a * (1 - t) + b.r * b.a * t) / alpha : a.r * (1 - t) + b.r * t,
    g: alpha ? (a.g * a.a * (1 - t) + b.g * b.a * t) / alpha : a.g * (1 - t) + b.g * t,
    b: alpha ? (a.b * a.a * (1 - t) + b.b * b.a * t) / alpha : a.b * (1 - t) + b.b * t,
    a: alpha
  });
}
export function normalizeGradients(settings) {
  for (const prefix of gradientPrefixes) {
    const key = `${prefix}GradientMode`,
      modes = prefix === 'buttonHover' ? ['inherit', 'none', 'linear', 'radial'] : ['none', 'linear', 'radial'];
    if (!modes.includes(settings[key])) settings[key] = gradientDefaults[key];
    for (const stop of ['Start', 'End']) {
      const key = `${prefix}Gradient${stop}`;
      settings[key] = hexColor(settings[key], gradientDefaults[key]);
    }
    const angle = `${prefix}GradientAngle`;
    settings[angle] = Math.round(Math.min(360, Math.max(0, Number.isFinite(settings[angle]) ? settings[angle] : 135)));
    const stops = normalizeGradientStops(settings[`${prefix}GradientStops`]);
    settings[`${prefix}GradientStops`] = stops;
    if (stops.length) {
      settings[`${prefix}GradientStart`] = stops[0].color;
      settings[`${prefix}GradientEnd`] = stops.at(-1).color;
    }
  }
}
export function gradientCSS({mode = 'linear', start = '#7764df', end = '#df62be', angle = 135, stops} = {}) {
  start = hexColor(start);
  end = hexColor(end);
  angle = Math.min(360, Math.max(0, Number(angle) || 0));
  const normalized = normalizeGradientStops(stops),
    colors = normalized.length
      ? normalized.map(stop => `${stop.color} ${stop.position}%`).join(',')
      : `${start},${end}`;
  return mode === 'radial' ? `radial-gradient(circle at center,${colors})` : `linear-gradient(${angle}deg,${colors})`;
}
export function themeGradient(settings, prefix) {
  const mode = settings[`${prefix}GradientMode`];
  return ['linear', 'radial'].includes(mode)
    ? gradientCSS({
        mode,
        start: settings[`${prefix}GradientStart`],
        end: settings[`${prefix}GradientEnd`],
        angle: settings[`${prefix}GradientAngle`],
        stops: settings[`${prefix}GradientStops`]
      })
    : '';
}
export const gradientPaint = (settings, prefix) => gradientColorAt(gradientStops(settings, prefix), 50);
export function gradientPresetValues(prefix, id) {
  const preset = gradientPresets[id];
  return gradientPrefixes.includes(prefix) && preset
    ? {
        [`${prefix}GradientMode`]: 'linear',
        [`${prefix}GradientStart`]: preset.start,
        [`${prefix}GradientEnd`]: preset.end,
        [`${prefix}GradientAngle`]: preset.angle,
        [`${prefix}GradientStops`]: []
      }
    : null;
}
