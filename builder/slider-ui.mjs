import {t} from './i18n.mjs';
import {galleryContentControls} from './gallery-content-ui.mjs';
import {normalizeSlider, sliderPositions, sliderFields} from './slider.mjs';
import {colorControl} from './color-picker.mjs';
import {galleryStyleControls} from './gallery-ui.mjs';
import {staticGallery} from './gallery.mjs';
import {gradientEditorMarkup} from './gradient-editor.mjs';

const positionNames = [
  t('Oben links'),
  t('Oben mittig'),
  t('Oben rechts'),
  t('Mitte links'),
  t('Zentriert'),
  t('Mitte rechts'),
  t('Unten links'),
  t('Unten mittig'),
  t('Unten rechts')
];
const positions = sliderPositions.map((value, i) => [value, positionNames[i]]);
const check = (label, key, value) =>
  `<label class="config-check"><input type="checkbox" data-field="element.${key}" ${value ? 'checked' : ''}> ${label}</label>`;
export const sliderContentControls = galleryContentControls;
export function sliderStyleControls(input, {field, select}) {
  const e = {...input, ...normalizeSlider(input)},
    number = (label, key) =>
      field(label, `element.${key}`, e[key], 'number', `min="${sliderFields[key][0]}" max="${sliderFields[key][1]}"`),
    choice = (label, key, items) => select(label, `element.${key}`, e[key], items),
    paint = (label, key) =>
      colorControl(label, key, e[key], false, e[key], {scope: 'element', idPrefix: `slider-${e.id}`});
  return (
    galleryStyleControls(e, {field, select, paint}) +
    `<p class="small-note" data-shared-device-note><strong>${t('Für alle Geräte:')}</strong> ${t('Pfeile, Punkte, Beschriftungen und Farben. Die Abstände lassen sich pro Geräteansicht anpassen.')}</p><div class="gallery-navigation-controls" ${staticGallery(e) ? 'hidden' : ''}><div class="panel-section-label">${t('GALERIE-NAVIGATION')}</div>${check(t('Seitliche Pfeile anzeigen'), 'sliderArrows', e.sliderArrows)}${e.sliderArrows ? `<details class="slider-options" open><summary>${t('Pfeile gestalten')}</summary>${paint(t('Pfeilfarbe'), 'sliderArrowColor')}${paint(t('Pfeilhintergrund'), 'sliderArrowBackground')}${number(t('Pfeilgröße (px)'), 'sliderArrowSize')}${number(t('Pfeilrundung (%)'), 'sliderArrowRadius')}</details>` : ''}<div ${e.galleryLayout === 'thumbnails' ? 'hidden' : ''}>${check(t('Punkte anzeigen'), 'sliderDots', e.sliderDots)}${
      e.sliderDots
        ? `<details class="slider-options" open><summary>${t('Punkte gestalten')}</summary>${paint(t('Punktfarbe'), 'sliderDotColor')}${paint(t('Aktiver Punkt'), 'sliderDotActiveColor')}${number(t('Punktgröße (px)'), 'sliderDotSize')}${number(t('Punktabstand (px)'), 'sliderDotGap')}${choice(t('Punktposition'),
            'sliderDotPosition',
            [
              ['bottom', t('Unten')],
              ['top', t('Oben')]
            ]
          )}</details>`
        : ''
    }</div>${check(t('Bildzähler anzeigen'), 'sliderCounter', e.sliderCounter)}</div><details class="slider-options" open><summary>${t('Beschriftungen (alle Bilder und Videos)')}</summary>${choice(t('Standardposition'), 'sliderCaptionPosition', positions)}${choice(t('Textausrichtung'),
      'sliderTextAlign',
      [
        ['left', t('Links')],
        ['center', t('Mittig')],
        ['right', t('Rechts')]
      ]
    )}${number(t('Titelgröße (px)'), 'sliderTitleSize')}${number(t('Textgröße (px)'), 'sliderTextSize')}${choice(t('Textfüllung'),
      'sliderTextPaint',
      [
        ['color', t('Farbe')],
        ['gradient', t('Farbverlauf')]
      ]
    )}${e.sliderTextPaint === 'gradient' ? gradientEditorMarkup('sliderText', e, false) + number(t('Textverlauf: Richtung (Grad)'), 'sliderTextGradientAngle') : paint(t('Textfarbe'), 'sliderTextColor')}<button type="button" class="text-button" data-action="slider-caption-edge">${t('Textfeld randbündig setzen')}</button>${number(t('Textbreite (%)'), 'sliderCaptionWidth')}${number(t('Außenabstand / Margin (px)'), 'sliderCaptionInset')}<p class="small-note">${t('0 schließt das Textfeld direkt an den Bildrand an. Der Außenabstand gilt auf allen vier Seiten; der Innenabstand bleibt separat einstellbar.')}</p>${number(t('Text-Innenabstand (px)'), 'sliderCaptionPadding')}${number(t('Textfeld-Rundung (px)'), 'sliderCaptionRadius')}${choice(t('Texthintergrund'),
      'sliderCaptionBackground',
      [
        ['none', t('Keiner')],
        ['color', t('Farbe')],
        ['gradient', t('Farbverlauf')]
      ]
    )}${e.sliderCaptionBackground === 'color' ? paint(t('Hintergrundfarbe'), 'sliderCaptionColor') : ''}${e.sliderCaptionBackground === 'gradient' ? gradientEditorMarkup('sliderCaption', e, false) + number(t('Hintergrundverlauf: Richtung (Grad)'), 'sliderCaptionGradientAngle') : ''}</details>`
  );
}
export function sliderMotionControls(e, {field, select}) {
  if (staticGallery(e))
    return `<p class="info-note">${t('Raster, Masonry, Kacheln und Mosaik zeigen alle Bilder gleichzeitig. Für automatische Bildwechsel wähle eine Slider- oder Karussellansicht unter Inhalt.')}</p>`;
  return `<div class="panel-section-label">${t('SLIDEWECHSEL')}</div>${select(
    t('Übergang'),
    'element.sliderTransition',
    e.sliderTransition,
    [
      ['fade', t('Überblenden')],
      ['slide', t('Schieben')],
      ['zoom', t('Zoomen')],
      ['none', t('Ohne Animation')]
    ]
  )}${field(t('Übergangsdauer (ms)'), 'element.sliderDuration', e.sliderDuration, 'number', 'min="0" max="5000" step="50"')}${check(t('Automatisch abspielen'), 'sliderAutoplay', e.sliderAutoplay)}${field(t('Anzeigedauer pro Wechsel (Sekunden)'), 'element.sliderInterval', e.sliderInterval, 'number', 'min="1" max="60"')}<p class="small-note">${t('Die Diashow pausiert bei Mausberührung und Tastaturfokus. Reduzierte Bewegung wird berücksichtigt.')}</p>`;
}
