import {distanceCSS, distanceNumber, isDistanceKey, copyDistanceUnits, addDistanceRules} from './distance-units.mjs';
import {normalizeImagePositions} from './gallery-image-position.mjs';
import {hexColor, parseColor} from './colors.mjs';
import {gradientCSS, normalizeGradientStops} from './gradients.mjs';
import {galleryDefaults, galleryFields, renderGallery} from './gallery.mjs';
import {normalizeGalleryVideo, galleryVideo} from './gallery-media.mjs';

export const sliderPositions = [
  'top-left',
  'top-center',
  'top-right',
  'center-left',
  'center-center',
  'center-right',
  'bottom-left',
  'bottom-center',
  'bottom-right'
];
export const sliderDefaults = {
  sliderArrows: true,
  sliderDots: true,
  sliderCounter: false,
  sliderCaptions: true,
  sliderTransition: 'fade',
  sliderDuration: 600,
  sliderAutoplay: false,
  sliderInterval: 5,
  sliderArrowColor: '#ffffff',
  sliderArrowBackground: '#00000066',
  sliderArrowSize: 44,
  sliderArrowRadius: 50,
  sliderDotColor: '#ffffff80',
  sliderDotActiveColor: '#ffffff',
  sliderDotSize: 10,
  sliderDotGap: 8,
  sliderDotPosition: 'bottom',
  sliderCaptionPosition: 'bottom-left',
  sliderCaptionWidth: 100,
  sliderCaptionInset: 0,
  sliderCaptionPadding: 20,
  sliderCaptionRadius: 0,
  sliderTitleSize: 32,
  sliderTextSize: 16,
  sliderCaptionFont: 'body',
  sliderTitleWeight: '700',
  sliderTextWeight: '400',
  sliderTextAlign: 'left',
  sliderTextColor: '#ffffff',
  sliderTextPaint: 'color',
  sliderTextGradientEnd: '#e3bcff',
  sliderTextGradientAngle: 90,
  sliderTextGradientStops: [],
  sliderCaptionGradientStops: [],
  sliderCaptionBackground: 'color',
  sliderCaptionColor: '#00000080',
  sliderCaptionGradientEnd: '#00000000',
  sliderCaptionGradientAngle: 90
};
export const sliderFields = {
  sliderArrows: 'boolean',
  sliderDots: 'boolean',
  sliderCounter: 'boolean',
  sliderCaptions: 'boolean',
  sliderTransition: ['none', 'fade', 'slide', 'zoom'],
  sliderDuration: [0, 5000],
  sliderAutoplay: 'boolean',
  sliderInterval: [1, 60],
  sliderArrowColor: 'color',
  sliderArrowBackground: 'color',
  sliderArrowSize: [24, 96],
  sliderArrowRadius: [0, 50],
  sliderDotColor: 'color',
  sliderDotActiveColor: 'color',
  sliderDotSize: [4, 32],
  sliderDotGap: [2, 32],
  sliderDotPosition: ['top', 'bottom'],
  sliderCaptionPosition: sliderPositions,
  sliderCaptionWidth: [10, 100],
  sliderCaptionInset: [0, 160],
  sliderCaptionPadding: [0, 80],
  sliderCaptionRadius: [0, 80],
  sliderTitleSize: [10, 120],
  sliderTextSize: [10, 80],
  sliderCaptionFont: ['body', 'heading', 'serif', 'mono'],
  sliderTitleWeight: ['400', '500', '600', '700', '800', '900'],
  sliderTextWeight: ['300', '400', '500', '600', '700'],
  sliderTextAlign: ['left', 'center', 'right'],
  sliderTextColor: 'color',
  sliderTextPaint: ['color', 'gradient'],
  sliderTextGradientEnd: 'color',
  sliderTextGradientAngle: [0, 360],
  sliderTextGradientStops: 'stops',
  sliderCaptionGradientStops: 'stops',
  sliderCaptionBackground: ['none', 'color', 'gradient'],
  sliderCaptionColor: 'color',
  sliderCaptionGradientEnd: 'color',
  sliderCaptionGradientAngle: [0, 360]
};
addDistanceRules(sliderFields);
const newSlideID = () =>
  globalThis.crypto?.randomUUID?.() || `slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
export const emptySlideCaption = () => ({id: newSlideID(), title: '', text: '', alt: '', position: 'inherit'});
Object.assign(sliderDefaults, galleryDefaults);
Object.assign(sliderFields, galleryFields);
export function normalizeSlider(input = {}) {
  const result = {};
  for (const [key, rule] of Object.entries(sliderFields)) {
    const value = input[key],
      fallback = sliderDefaults[key];
    if (key.endsWith('Unit') && !Object.hasOwn(input, key)) continue;
    result[key] =
      rule === 'stops'
        ? normalizeGradientStops(value)
        : rule === 'boolean'
          ? typeof value === 'boolean'
            ? value
            : fallback
          : rule === 'color'
            ? parseColor(value)
              ? hexColor(value)
              : fallback
            : typeof rule[0] === 'number'
              ? typeof value === 'number' && Number.isFinite(value)
                ? isDistanceKey(key)
                  ? distanceNumber(input, key, ...rule, fallback)
                  : Math.round(Math.max(rule[0], Math.min(rule[1], value)))
                : fallback
              : rule.includes(value)
                ? value
                : fallback;
  }
  for (const prefix of ['sliderText', 'sliderCaption']) {
    const stops = result[prefix + 'GradientStops'];
    if (stops.length) result[prefix + 'GradientEnd'] = stops.at(-1).color;
  }
  const ids = new Set();
  result.slideCaptions = (Array.isArray(input.slides) ? input.slides : []).slice(0, 100).map((_, index) => {
    const c = input.slideCaptions?.[index] || {};
    let id = typeof c.id === 'string' && /^[\w-]{1,80}$/.test(c.id) && !ids.has(c.id) ? c.id : newSlideID();
    ids.add(id);
    return {
      id,
      ...normalizeGalleryVideo(c),
      title: String(c.title ?? '').slice(0, 2000),
      text: String(c.text ?? '').slice(0, 12000),
      alt: String(c.alt ?? '').slice(0, 2000),
      position: sliderPositions.includes(c.position) ? c.position : 'inherit',
      ...(Object.keys(normalizeImagePositions(c.imagePositions)).length
        ? {imagePositions: normalizeImagePositions(c.imagePositions)}
        : {})
    };
  });
  return copyDistanceUnits(result, input);
}
export function sliderStyle(input) {
  const e = normalizeSlider(input),
    bg =
      e.sliderCaptionBackground === 'none'
        ? 'transparent'
        : e.sliderCaptionBackground === 'gradient'
          ? gradientCSS({
              angle: e.sliderCaptionGradientAngle,
              start: e.sliderCaptionColor,
              end: e.sliderCaptionGradientEnd,
              stops: e.sliderCaptionGradientStops
            })
          : e.sliderCaptionColor;
  return Object.entries({
    '--slider-arrow-color': e.sliderArrowColor,
    '--slider-arrow-background': e.sliderArrowBackground,
    '--slider-arrow-size': distanceCSS(e, 'sliderArrowSize'),
    '--slider-arrow-radius': `${e.sliderArrowRadius}%`,
    '--slider-dot-color': e.sliderDotColor,
    '--slider-dot-active': e.sliderDotActiveColor,
    '--slider-dot-size': distanceCSS(e, 'sliderDotSize'),
    '--slider-dot-gap': distanceCSS(e, 'sliderDotGap'),
    '--slider-caption-width': `${e.sliderCaptionWidth}%`,
    '--slider-caption-inset': distanceCSS(e, 'sliderCaptionInset'),
    '--slider-caption-padding': distanceCSS(e, 'sliderCaptionPadding'),
    '--slider-caption-radius': distanceCSS(e, 'sliderCaptionRadius'),
    '--slider-caption-background': bg,
    '--slider-caption-font': {
      body: 'var(--font-body)',
      heading: 'var(--font-heading)',
      serif: 'Georgia,serif',
      mono: 'var(--font-mono,monospace)'
    }[e.sliderCaptionFont],
    '--slider-title-weight': e.sliderTitleWeight,
    '--slider-text-weight': e.sliderTextWeight,
    '--slider-title-size': distanceCSS(e, 'sliderTitleSize'),
    '--slider-text-size': distanceCSS(e, 'sliderTextSize'),
    '--slider-text-align': e.sliderTextAlign,
    '--slider-text-color': e.sliderTextColor,
    '--slider-text-paint':
      e.sliderTextPaint === 'gradient'
        ? gradientCSS({
            angle: e.sliderTextGradientAngle,
            start: e.sliderTextColor,
            end: e.sliderTextGradientEnd,
            stops: e.sliderTextGradientStops
          })
        : 'none'
  })
    .map(([key, value]) => `${key}:${value}`)
    .join(';');
}
export function renderSlider(input, {editing = false, esc, image}) {
  const e = {...input, ...normalizeSlider(input)},
    count = e.slides.length || 1;
  const caption = c =>
    e.sliderCaptions && (c.title || c.text)
      ? `<div class="slider-caption-position" data-caption-position="${c.position === 'inherit' ? e.sliderCaptionPosition : c.position}"><div class="slider-caption${e.sliderTextPaint === 'gradient' ? ' has-gradient-text' : ''}">${c.title ? `<p class="slider-caption-title">${esc(c.title).replace(/\n/g, '<br>')}</p>` : ''}${c.text ? `<p class="slider-caption-text">${esc(c.text).replace(/\n/g, '<br>')}</p>` : ''}</div></div>`
      : '';
  const controls = count > 1;
  const arrow = direction =>
    `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="${direction === 'prev' ? 'M15 6 9 12 15 18' : 'M9 6 15 12 9 18'}"/></svg>`;
  if (
    e.galleryEnabled ||
    e.galleryLayout !== 'slider' ||
    e.galleryLightbox ||
    e.slides.some((_, index) => galleryVideo(e, index))
  )
    return renderGallery(e, {editing, esc, image, caption, arrow, style: sliderStyle(e)});
  return `<div class="site-slider"${e.galleryRandom && !editing && e.slides.length > 1 ? ' data-gallery-random' : ''} data-slider data-slider-transition="${e.sliderTransition}" data-slider-duration="${e.sliderDuration}" data-slider-autoplay="${e.sliderAutoplay}" data-slider-interval="${e.sliderInterval}" role="region" aria-roledescription="Karussell" aria-label="${esc(e.name || 'Bildergalerie')}" tabindex="0" style="${sliderStyle(e)}"><div class="slider-viewport">${e.slides.length ? e.slides.map((src, i) => `<div id="slide-${esc(e.id)}-${i}" class="slide" role="group" aria-roledescription="Slide" aria-label="${i + 1} von ${count}" ${i ? 'hidden aria-hidden="true" inert' : 'aria-hidden="false"'}>${image(src, i, e.slideCaptions[i].alt || e.alt)}${caption(e.slideCaptions[i])}</div>`).join('') : `<div class="slide">${image('')}</div>`}</div>${e.sliderArrows && controls ? `<button class="slider-arrow slider-prev" data-slider-control data-prev type="button" aria-label="Vorheriges Bild">${arrow('prev')}</button><button class="slider-arrow slider-next" data-slider-control data-next type="button" aria-label="Nächstes Bild">${arrow('next')}</button>` : ''}${e.sliderDots && controls ? `<div class="slider-dots" data-dots-position="${e.sliderDotPosition}" role="group" aria-label="Slide auswählen">${e.slides.map((_, i) => `<button type="button" class="slider-dot" data-slider-control data-slide-to="${i}" aria-controls="slide-${esc(e.id)}-${i}" aria-label="Slide ${i + 1} anzeigen" aria-current="${i === 0 ? 'true' : 'false'}"></button>`).join('')}</div>` : ''}${e.sliderCounter ? `<span class="slider-count" data-slide-count aria-live="${e.sliderAutoplay ? 'off' : 'polite'}">1 / ${count}</span>` : ''}${e.sliderAutoplay && controls && !editing ? '<button type="button" class="slider-playback" data-slider-control data-slider-playback aria-label="Diashow pausieren" aria-pressed="false">Ⅱ</button>' : ''}</div>`;
}
