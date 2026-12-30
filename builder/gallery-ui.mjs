import {t} from './i18n.mjs';
import {galleryLayouts, galleryFields, galleryHasColumns, staticGallery} from './gallery.mjs';

export function galleryLayoutControls(e) {
  const icons = {
    slider: '▰',
    thumbnails: '▣',
    grid: '▦',
    masonry: '▥',
    carousel: '▤',
    fluid: '▧',
    tiles: '▩',
    mosaic: '◫'
  };
  return `<div class="panel-section-label">${t('GALERIEANSICHT')}</div><div class="gallery-layout-options" role="group" aria-label="${t('Galerieansicht auswählen')}">${galleryLayouts.map(([key, label]) => `<button type="button" data-action="gallery-layout" data-layout="${key}" aria-pressed="${e.galleryLayout === key}"><span aria-hidden="true">${icons[key]}</span><strong>${label}</strong></button>`).join('')}</div>`;
}
export function galleryStyleControls(e, {field, select, paint}) {
  const number = (label, key) =>
      field(label, `element.${key}`, e[key], 'number', `min="${galleryFields[key][0]}" max="${galleryFields[key][1]}"`),
    choice = (label, key, values) => select(label, `element.${key}`, e[key], values),
    check = (label, key) =>
      `<label class="config-check"><input type="checkbox" data-field="element.${key}" ${e[key] ? 'checked' : ''}> ${label}</label>`,
    columns = galleryHasColumns(e);
  return `<div class="gallery-style-controls"><div class="panel-section-label">${t('GALERIE GESTALTEN')}</div>${columns ? `<p class="small-note">${t('Spalten je Geräteansicht')}</p><div class="gallery-column-fields">` + number(t('Desktop'), 'galleryColumns') + number(t('Tablet'), 'galleryTabletColumns') + number(t('Mobil'), 'galleryMobileColumns') + '</div>' : ''}${number(t('Bildabstand (px)'), 'galleryGap')}${
    ['grid', 'carousel'].includes(e.galleryLayout)
      ? choice(t('Bildformat'), 'galleryImageRatio', [
          ['auto', t('Originalformat')],
          ['1/1', t('Quadrat · 1:1')],
          ['4/3', t('Querformat · 4:3')],
          ['3/2', t('Foto · 3:2')],
          ['16/9', t('Breitbild · 16:9')],
          ['9/16', t('Hochformat · 9:16')]
        ])
      : ''
  }${['fluid', 'mosaic', 'tiles'].includes(e.galleryLayout) ? number(t('Bild- / Zeilenhöhe (px)'), 'galleryRowHeight') : ''}${number(t('Bildrundung (px)'), 'galleryRadius')}${number(t('Bildrahmen (px)'), 'galleryBorderWidth')}${check(t('Bildschatten anzeigen'), 'galleryShadow')}${choice(t('Effekt bei Mausberührung'),
    'galleryHover',
    [
      ['none', t('Keiner')],
      ['zoom', t('Leicht vergrößern')],
      ['lift', t('Leicht anheben')],
      ['grayscale', t('Schwarzweiß zu Farbe')]
    ]
  )}${check(t('Bilder und Videos in Lightbox öffnen'), 'galleryLightbox')}${e.galleryLightbox ? paint(t('Overlay-Farbe'), 'galleryLightboxColor') : ''}${choice(t('Beschriftung platzieren'),
    'galleryCaptionMode',
    [
      ['overlay', t('Im Bild · immer sichtbar')],
      ['hover', t('Im Bild · bei Mausberührung')],
      ['below', t('Unter dem Bild')],
      ['cover', t('Über dem ganzen Bild · bei Mausberührung')]
    ]
  )}${
    e.galleryLayout === 'thumbnails'
      ? number(t('Vorschaubildgröße (px)'), 'galleryThumbSize') +
        choice(t('Vorschaubilder anordnen'), 'galleryThumbPosition', [
          ['bottom', t('Unter dem Bild')],
          ['top', t('Über dem Bild')]
        ])
      : ''
  }${
    !staticGallery(e)
      ? choice(t('Position der Pfeile'), 'galleryArrowPosition', [
          ['center', t('Seitlich mittig')],
          ['bottom-left', t('Unten links')],
          ['bottom-right', t('Unten rechts')],
          ['outside', t('Unter der Galerie')]
        ])
      : ''
  }</div>`;
}
