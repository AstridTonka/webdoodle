import {t} from './i18n.mjs';
import {distanceCSS, addDistanceRules} from './distance-units.mjs';
import {galleryImagePositionStyle} from './gallery-image-position.mjs';
import {parseColor} from './colors.mjs';
import {lightboxCloseIcon, lightboxZoomButton} from './image-lightbox.mjs';
import {galleryVideo, renderGalleryVideo, renderGalleryVideoThumbnail} from './gallery-media.mjs';
export const galleryLayouts = [
  ['slider', t('Slider')],
  ['thumbnails', t('Vorschaubilder')],
  ['grid', t('Raster')],
  ['masonry', t('Masonry')],
  ['carousel', t('Karussell')],
  ['fluid', t('Fließendes Karussell')],
  ['tiles', t('Kacheln')],
  ['mosaic', t('Mosaik')]
];
export const galleryDefaults = {
  galleryLayout: 'slider',
  galleryColumns: 3,
  galleryTabletColumns: 2,
  galleryMobileColumns: 1,
  galleryGap: 16,
  galleryImageRatio: '4/3',
  galleryRowHeight: 240,
  galleryRadius: 12,
  galleryShadow: false,
  galleryHover: 'zoom',
  galleryLightbox: false,
  galleryLightboxColor: '#16121bf5',
  galleryCaptionMode: 'overlay',
  galleryThumbSize: 72,
  galleryThumbPosition: 'bottom',
  galleryArrowPosition: 'center',
  galleryBorderWidth: 0,
  // A new random order on every page view (website and preview; the editor keeps the saved order).
  galleryRandom: false
};
// Views laid out in columns; every device has its own number.
export const galleryHasColumns = e => ['grid', 'masonry', 'carousel', 'tiles', 'mosaic'].includes(e?.galleryLayout);
export const galleryColumnKeys = {desktop: 'galleryColumns', tablet: 'galleryTabletColumns', mobile: 'galleryMobileColumns'};
export const galleryFields = {
  galleryLayout: galleryLayouts.map(([key]) => key),
  galleryColumns: [1, 6],
  galleryTabletColumns: [1, 6],
  galleryMobileColumns: [1, 4],
  galleryGap: [0, 80],
  galleryImageRatio: ['auto', '1/1', '4/3', '3/2', '16/9', '9/16'],
  galleryRowHeight: [80, 800],
  galleryRadius: [0, 80],
  galleryShadow: 'boolean',
  galleryHover: ['none', 'zoom', 'lift', 'grayscale'],
  galleryLightbox: 'boolean',
  galleryLightboxColor: 'color',
  galleryCaptionMode: ['overlay', 'hover', 'below', 'cover'],
  galleryThumbSize: [40, 160],
  galleryThumbPosition: ['top', 'bottom'],
  galleryArrowPosition: ['center', 'bottom-left', 'bottom-right', 'outside'],
  galleryBorderWidth: [0, 12]
};
addDistanceRules(galleryFields);
export const staticGallery = e => ['grid', 'masonry', 'tiles', 'mosaic'].includes(e.galleryLayout);
galleryDefaults.galleryEnabled = false;
galleryFields.galleryEnabled = 'boolean';
galleryFields.galleryRandom = 'boolean';
export function tileSpans(count, columns) {
  let used = 0;
  return Array.from({length: count}, (_, index) => {
    const remaining = columns - used,
      width = index === count - 1 ? remaining : Math.min(remaining, index % 6 === 0 ? Math.min(2, columns) : 1);
    used = (used + width) % columns;
    return width;
  });
}
export function mosaicAreas(count, columns) {
  const areas = [];
  let row = 1,
    block = 0;
  while (areas.length < count) {
    const remaining = count - areas.length,
      wide = columns === 2 ? 1 : Math.min(2, columns),
      needed = 1 + (columns - wide) * 2;
    if (columns > 1 && needed > 1 && remaining >= needed) {
      const start = block++ % 2 ? columns - wide + 1 : 1;
      areas.push({column: start, row, width: wide, height: 2});
      for (let y = 0; y < 2; y++)
        for (let column = 1; column <= columns; column++)
          if (column < start || column >= start + wide) areas.push({column, row: row + y, width: 1, height: 1});
      row += 2;
    } else {
      const amount = Math.min(remaining, columns),
        width = Math.floor(columns / amount),
        extra = columns % amount;
      let column = 1;
      for (let index = 0; index < amount; index++) {
        const span = width + (index < extra ? 1 : 0);
        areas.push({column, row, width: span, height: 1});
        column += span;
      }
      row++;
    }
  }
  return areas;
}
export const galleryStyle = e =>
  Object.entries({
    '--gallery-columns': e.galleryColumns,
    '--gallery-tablet-columns': e.galleryTabletColumns,
    '--gallery-mobile-columns': e.galleryMobileColumns,
    '--gallery-gap': distanceCSS(e, 'galleryGap'),
    '--gallery-image-ratio': e.galleryImageRatio === 'auto' ? 'auto' : e.galleryImageRatio,
    '--gallery-row-height': `${e.galleryRowHeight}px`,
    '--gallery-radius': distanceCSS(e, 'galleryRadius'),
    '--gallery-thumb-size': distanceCSS(e, 'galleryThumbSize'),
    '--gallery-border-width': distanceCSS(e, 'galleryBorderWidth')
  })
    .map(([key, value]) => `${key}:${value}`)
    .join(';');

export function renderGallery(e, {editing, esc, image, caption, arrow, style}) {
  const layout = e.galleryLayout,
    staticLayout = staticGallery(e),
    single = ['slider', 'thumbnails'].includes(layout),
    count = e.slides.length,
    controls = !staticLayout && count > 1;
  const devices = [
      ['desktop', e.galleryColumns],
      ['tablet', e.galleryTabletColumns],
      ['mobile', e.galleryMobileColumns]
    ],
    plans = devices.map(([device, columns]) => [
      device,
      layout === 'tiles' ? tileSpans(count, columns) : layout === 'mosaic' ? mosaicAreas(count, columns) : []
    ]);
  const photo = (src, i) => {
    const html = image(src, i, e.slideCaptions[i]?.alt || e.alt || '');
    return editing
      ? html.replace(`title="${t('Bildelement auswählen')}"`, `title="${t('Bildausschnitt ziehen · Alt + Pfeiltasten')}"`)
      : html;
  };
  const items = e.slides
    .map((src, i) => {
      const isVideo = galleryVideo(e, i),
        c = e.slideCaptions[i],
        picture = isVideo ? '' : photo(src, i),
        media = isVideo
          ? `<div class="gallery-image gallery-video-container" style="--gallery-video-ratio:${c.videoWidth && c.videoHeight ? `${c.videoWidth}/${c.videoHeight}` : '16/9'}">${renderGalleryVideo(src, c, {editing, esc})}</div>`
          : e.galleryLightbox && !editing
            ? `<button type="button" class="gallery-open" data-gallery-open="${i}" aria-label="${esc(c.alt || `Bild ${i + 1}`)} vergrößern">${picture}<span class="gallery-zoom" aria-hidden="true">⤢</span></button>`
            : `<div class="gallery-image">${picture}</div>`;
      const geometry = [
        galleryImagePositionStyle(e.slideCaptions[i]),
        isVideo && layout === 'fluid'
          ? `--gallery-fluid-width:${Math.round(e.galleryRowHeight * (c.videoWidth && c.videoHeight ? c.videoWidth / c.videoHeight : 16 / 9))}px`
          : '',
        ...plans.flatMap(([device, plan]) =>
          layout === 'tiles'
            ? [`--gallery-${device}-width:${plan[i]}`]
            : layout === 'mosaic'
              ? Object.entries(plan[i]).map(([key, value]) => `--gallery-${device}-${key}:${value}`)
              : []
        )
      ]
        .filter(Boolean)
        .join(';');
      return `<figure class="gallery-item slide${i === 0 ? ' is-current' : ''}" data-gallery-item="${i}"${isVideo ? ' data-gallery-media="video"' : ''} id="gallery-${esc(e.id)}-${i}" ${geometry ? `style="${geometry}"` : ''} ${single && i ? 'hidden aria-hidden="true" inert' : ''}>${media}${caption(e.slideCaptions[i])}</figure>`;
    })
    .join('');
  const navigation = controls
    ? `<div class="gallery-navigation" data-gallery-arrows="${e.galleryArrowPosition}">${e.sliderArrows ? `<button type="button" class="gallery-arrow gallery-prev" data-slider-control data-gallery-prev data-prev aria-label="Vorheriges Bild">${arrow('prev')}</button><button type="button" class="gallery-arrow gallery-next" data-slider-control data-gallery-next data-next aria-label="Nächstes Bild">${arrow('next')}</button>` : ''}${e.sliderCounter ? `<span class="gallery-count" data-gallery-count aria-live="${e.sliderAutoplay ? 'off' : 'polite'}">1 / ${count}</span>` : ''}${e.sliderAutoplay && !editing ? '<button type="button" class="gallery-playback" data-slider-control data-gallery-play aria-label="Diashow pausieren" aria-pressed="false">Ⅱ</button>' : ''}</div>`
    : '';
  const thumbnails =
    layout === 'thumbnails' && count > 1
      ? `<div class="gallery-thumb-strip" role="group" aria-label="Bild auswählen">${e.slides.map((src, i) => `<button type="button" class="gallery-thumbnail" data-slider-control data-gallery-to="${i}" aria-label="${galleryVideo(e, i) ? 'Video' : 'Bild'} ${i + 1} anzeigen" aria-controls="gallery-${esc(e.id)}-${i}" aria-current="${i === 0}">${galleryVideo(e, i) ? renderGalleryVideoThumbnail(e.slideCaptions[i], {esc}) : photo(src, i)}</button>`).join('')}</div>`
      : '';
  const dots =
    layout !== 'thumbnails' && controls && e.sliderDots
      ? `<div class="gallery-dots" data-dots-position="${e.sliderDotPosition}" role="group" aria-label="Bild auswählen">${e.slides.map((_, i) => `<button type="button" class="gallery-dot" data-slider-control data-gallery-to="${i}" aria-label="${galleryVideo(e, i) ? 'Video' : 'Bild'} ${i + 1} anzeigen" aria-current="${i === 0}"></button>`).join('')}</div>`
      : '';
  const overlay = parseColor(e.galleryLightboxColor) || parseColor('#16121bf5'),
    lightboxInk = overlay.r * 0.299 + overlay.g * 0.587 + overlay.b * 0.114 > 160 ? '#16121b' : '#ffffff';
  const lightboxVideo = e.galleryLightbox && !editing && e.slides.some((_, i) => galleryVideo(e, i))
    ? '<video data-gallery-large-video controls playsinline preload="none" hidden aria-label="Video in vergrößerter Ansicht"></video>'
    : '';
  const lightbox =
    e.galleryLightbox && !editing && count
      ? `<dialog class="gallery-lightbox" data-gallery-dialog style="--gallery-lightbox-background:${esc(e.galleryLightboxColor)};--gallery-lightbox-ink:${lightboxInk}" aria-label="Bildergalerie vergrößert"><div class="gallery-lightbox-panel"><button type="button" class="gallery-lightbox-close" data-gallery-close aria-label="Vergrößerte Ansicht schließen">${lightboxCloseIcon}</button>${lightboxZoomButton}<div class="gallery-lightbox-stage">${count > 1 ? `<button type="button" class="gallery-lightbox-arrow" data-gallery-lightbox-prev aria-label="Vorheriges Bild">${arrow('prev')}</button>` : ''}<div class="gallery-lightbox-viewport"><img data-gallery-large draggable="false" alt=""></div>${lightboxVideo}<p data-gallery-large-error role="status" hidden></p>${count > 1 ? `<button type="button" class="gallery-lightbox-arrow" data-gallery-lightbox-next aria-label="Nächstes Bild">${arrow('next')}</button>` : ''}</div><div class="gallery-lightbox-caption"><p data-gallery-large-title></p><p data-gallery-large-text></p><span data-gallery-large-count aria-live="polite"></span></div></div></dialog>`
      : '';
  return `<div class="site-gallery gallery-${layout}"${e.galleryRandom && !editing && count > 1 ? ' data-gallery-random' : ''} data-gallery="${layout}" data-gallery-lightbox="${e.galleryLightbox}" ${staticLayout ? 'data-gallery-static' : ''} data-gallery-columns="${e.galleryColumns}" data-gallery-tablet-columns="${e.galleryTabletColumns}" data-gallery-mobile-columns="${e.galleryMobileColumns}" data-gallery-caption="${e.galleryCaptionMode}" data-gallery-hover="${e.galleryHover}" data-gallery-shadow="${e.galleryShadow}" data-gallery-thumbs="${e.galleryThumbPosition}" data-gallery-transition="${e.sliderTransition}" data-gallery-duration="${e.sliderDuration}" data-gallery-autoplay="${e.sliderAutoplay}" data-gallery-interval="${e.sliderInterval}" role="region" aria-label="${esc(e.name || 'Bildergalerie')}" tabindex="0" style="${style};${galleryStyle(e)}"><div class="gallery-stage"><div class="gallery-track" data-gallery-track>${count ? items : `<div class="gallery-empty">${image('')}</div>`}</div>${navigation}</div>${thumbnails}${dots}${lightbox}</div>`;
}
