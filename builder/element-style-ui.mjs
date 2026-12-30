import {t} from './i18n.mjs';
import {imageFilterControls} from './image-filters-ui.mjs';
import {textEffectControls} from './text-effects-ui.mjs';
import {elementStyleCapabilities} from './element-style.mjs';
import {textCaseOptions, elementFontSizeUnitOptions} from './typography.mjs';
import {normalizeTextElementOptions} from './text-element-options.mjs';
import {colorControl} from './color-picker.mjs';
import {gradientEditorMarkup} from './gradient-editor.mjs';
import {spacingControls, frameControls} from './box-model-ui.mjs';
import {containerControls} from './layout-container-ui.mjs';
import {sectionBackgroundControls} from './section-background-ui.mjs';
import {shadowControls, mediaControls, mediaHeightControls, blendControls} from './visual-effects-ui.mjs';
import {mediaPlayerStyleControls} from './media-options-ui.mjs';
import {contentBlockStyleControls} from './content-blocks-ui.mjs';
import {newsStyleControls} from './news-ui.mjs';
import {formStyleControls} from './form-area-ui.mjs';
import {styleGroup} from './inspector-groups.mjs';
import {elementHeightControls} from './element-height-ui.mjs';
import {hoursColorKeys} from './opening-hours.mjs';

export function elementStyleControls(e, {field, select, colorField, corners, colors, extra = ''}) {
  const flags = elementStyleCapabilities(e);
  const paint = (label, key, fallback) =>
    colorControl(label, key, e[key] || '', false, fallback, {
      scope: 'element',
      idPrefix: `element-${e.id}`,
      automatic: true,
      resetAction: 'element-color-reset'
    });
  if (flags.divider) {
    const o = normalizeTextElementOptions(e);
    const line =
      field(t('Höhe der Linie (px)'), 'element.lineThickness', o.lineThickness, 'number', 'min="1" max="160"') +
      select(t('Füllung'), 'element.linePaint', o.linePaint, [
        ['color', t('Farbe')],
        ['gradient', t('Farbverlauf')]
      ]) +
      (o.linePaint === 'gradient'
        ? select(t('Verlaufsart'), 'element.lineGradientMode', o.lineGradientMode, [
            ['linear', t('Linear')],
            ['radial', t('Radial')]
          ]) +
          gradientEditorMarkup('line', {...e, ...o}, false) +
          (o.lineGradientMode === 'radial'
            ? ''
            : field(
                t('Verlaufsrichtung (Grad)'),
                'element.lineGradientAngle',
                o.lineGradientAngle,
                'number',
                'min="0" max="360"'
              ))
        : paint(t('Linienfarbe'), 'lineColor', colors.border));
    const spacing =
      field(t('Abstand oben (px)'), 'element.lineSpaceBefore', o.lineSpaceBefore, 'number', 'min="0" max="160"') +
      field(t('Abstand unten (px)'), 'element.lineSpaceAfter', o.lineSpaceAfter, 'number', 'min="0" max="160"');
    // A divider is styled through its line; a box shadow on it is not a design tool.
    return styleGroup('Linie', line) + styleGroup('Abstände', spacing);
  }
  let controls =
    styleGroup('Größe', elementHeightControls(e, {field, select}) + mediaHeightControls(e, {field})) +
    styleGroup('News', newsStyleControls(e, {field, select}), false) +
    styleGroup('Medienplayer', mediaPlayerStyleControls(e, {field, colors}), false) +
    styleGroup(
      e.type === 'list' ? 'Liste' : e.type === 'table' ? 'Tabelle' : 'Darstellung',
      contentBlockStyleControls(e, {field, select, colors}),
      ['list', 'table'].includes(e.type)
    ) +
    styleGroup('Formular', formStyleControls(e, {field, colors}), false) +
    styleGroup('Galerie', extra, false);
  if (flags.container)
    controls +=
      styleGroup('Container', containerControls(e, {field, select}), false) +
      styleGroup('Hintergrund', sectionBackgroundControls(e, 'element'), false);
  let paints = '';
  if (flags.indicator)
    paints +=
      paint(t('Balkenfarbe'), 'barColor', colors.primary) +
      paint(t('Hintergrund des Balkens'), 'trackColor', colors.border) +
      field(t('Balkenhöhe (px)'), 'element.barHeight', e.barHeight, 'number', 'min="4" max="80"');
  if (flags.background && !flags.container)
    paints += colorField(
      flags.button ? t('Buttonfarbe') : flags.control ? t('Feldhintergrund') : t('Hintergrund'),
      'element.background',
      e.background
    );
  if (flags.color)
    paints += colorField(
      e.type === 'icon' ? t('Icon-Farbe') : flags.button ? t('Buttontextfarbe') : t('Textfarbe'),
      'element.color',
      e.color
    );
  controls += styleGroup('Farben', paints);
  // Opening hours: title, days, times, open/closed and today each in their own color.
  if (e.type === 'hours')
    controls += styleGroup('Öffnungszeiten', hoursColorKeys.map(([key, label]) => colorField(label, `element.${key}`, e[key])).join(''));
  let typography = '';
  if (flags.fontSize)
    typography +=
      `<div class="field-row">${field(t('Schriftgröße'), 'element.fontSize', e.fontSize, 'number', `min="0" max="120" step="any" title="${t('0 verwendet die globale Schriftgröße')}"`)}${select(
        t('Einheit'),
        'element.fontSizeUnit',
        e.fontSizeUnit || 'px',
        elementFontSizeUnitOptions
      )}</div><p class="small-note">${t('0 verwendet die globale Schriftgröße. „% der Fensterbreite“ wächst und schrumpft mit dem Browserfenster: 5 heißt 5 % der Fensterbreite.')}</p>` +
      select(t('Schreibweise'), 'element.textCase', e.textCase || 'inherit', [
        ['inherit', t('Globales Design')],
        ...textCaseOptions
      ]);
  if (flags.align)
    typography += select(
      e.type === 'icon' ? 'Icon ausrichten' : flags.button ? 'Button ausrichten' : 'Textausrichtung',
      'element.align',
      e.align,
      [
        ['left', t('Links')],
        ['center', t('Mitte')],
        ['right', t('Rechts')]
      ]
    );
  controls +=
    styleGroup('Schrift & Ausrichtung', typography) +
    styleGroup('Texteffekte', textEffectControls(e, {field, select, colorField}));
  if (flags.background) controls += styleGroup('Rahmen', frameControls(e, {gradient: !flags.control}), false);
  if (flags.corners && !(e.type === 'icon' && ['circle', 'pill'].includes(e.iconShape)))
    controls += styleGroup('Rundungen', corners(e));
  controls +=
    styleGroup('Bildanpassung', mediaControls(e, {field, select}), false) +
    styleGroup('Bildfilter', imageFilterControls(e)) +
    // An invisible spacer has nothing to cast a shadow.
    (e.type === 'spacer' ? '' : styleGroup('Schatten', shadowControls(e, {field, text: flags.color === true || flags.fontSize === true}), false)) +
    (e.type === 'spacer' ? '' : styleGroup('Mischmodus', blendControls(e, {select})));
  return controls + styleGroup('Abstände', spacingControls(e, {includePadding: flags.padding === true}), false);
}
