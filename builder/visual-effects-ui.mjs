import {t} from './i18n.mjs';
import {normalizeShadows, normalizeMedia, supportsMediaFit, supportsMediaHeight, blendModes} from './visual-effects.mjs';
import {colorControl} from './color-picker.mjs';

// Same naming everywhere: "Schatten" for an element, "Containerschatten"/"Spaltenschatten" for boxes
// that hold other elements, "Textschatten" for the letters.
export function shadowControls(target, {field, scope = 'element', text = true, label: boxLabel = t('Schatten')} = {}) {
  const e = normalizeShadows(target);
  return [['shadow', boxLabel], ...(text ? [['textShadow', t('Textschatten')]] : [])]
    .map(([prefix, label]) => {
      const enabled = e[prefix + 'Enabled'],
        key = name => `${scope}.${prefix}${name}`;
      const number = (label, name, min, max) =>
        field(label, key(name), e[prefix + name], 'number', `min="${min}" max="${max}"`);
      const body = enabled
        ? `${colorControl(t('Schattenfarbe'), prefix + 'Color', e[prefix + 'Color'], false, e[prefix + 'Color'], {scope, idPrefix: `${scope}-${target.id}-${prefix}`})}<div class="field-row">${number(t('Versatz X (px)'), 'X', -200, 200)}${number(t('Versatz Y (px)'), 'Y', -200, 200)}</div>${number(t('Unschärfe (px)'), 'Blur', 0, 200)}${prefix === 'shadow' ? number(t('Ausbreitung (px)'), 'Spread', -100, 100) + `<label class="config-check"><input type="checkbox" data-field="${key('Inset')}" ${e.shadowInset ? 'checked' : ''}> ${t('Schatten nach innen')}</label>` : ''}`
        : '';
      return `<div class="shadow-controls" data-shadow-controls="${prefix}"><label class="config-check shadow-toggle"><input type="checkbox" data-field="${key('Enabled')}" ${enabled ? 'checked' : ''}> ${label}</label><div data-shadow-body ${enabled ? '' : 'hidden'}>${body}</div></div>`;
    })
    .join('');
}
// Image height belongs to the common "Größe" group like every other element height.
// Names as in common image editors, so designers recognise them.
const blendLabels = {
  normal: t('Normal'),
  multiply: t('Multiplizieren'),
  screen: t('Negativ multiplizieren'),
  overlay: t('Ineinanderkopieren'),
  darken: t('Abdunkeln'),
  lighten: t('Aufhellen'),
  'color-dodge': t('Farbig abwedeln'),
  'color-burn': t('Farbig nachbelichten'),
  'hard-light': t('Hartes Licht'),
  'soft-light': t('Weiches Licht'),
  difference: t('Differenz'),
  exclusion: t('Ausschluss'),
  hue: t('Farbton'),
  saturation: t('Sättigung'),
  color: t('Farbe'),
  luminosity: t('Luminanz'),
  'plus-lighter': t('Addieren')
};
export function blendControls(target, {select}) {
  // Pictures also get one-tap chips ("Mischen") in the quick controls; this is the full list for every element.
  const value = normalizeShadows(target).blendMode;
  return `${select(
    t('Mischmodus'),
    'element.blendMode',
    value,
    blendModes.map(mode => [mode, blendLabels[mode]])
  )}<p class="small-note">${t('„Weiß ausblenden“ (Multiplizieren) lässt weiße Flächen verschwinden, ideal für Bilder mit weißem Hintergrund. „Schwarz ausblenden“ (Negativ multiplizieren) macht es mit Schwarz.')}</p>`;
}
export function mediaHeightControls(target, {field}) {
  if (!supportsMediaFit(target) || !supportsMediaHeight(target) || Object.hasOwn(target, 'stackHeight')) return '';
  const e = normalizeMedia(target);
  return (
    field(
      t('Bildhöhe (px)'),
      'element.mediaHeight',
      e.mediaHeight,
      'number',
      'min="0" max="3000" step="1" data-auto-value="0"'
    ) +
    `<p class="small-note">${t('Automatisch: natürliche Bildhöhe bzw. das Bildformat unter „Bildanpassung“. Alternativ den Griff unten am Bild ziehen; eine eigene Höhe hat Vorrang vor dem Bildformat.')}</p>` +
    (target.type === 'image'
      ? field(t('Bildbreite (%)'), 'element.mediaWidth', e.mediaWidth, 'number', 'min="10" max="100" step="1" data-auto-value="100"') +
        `<p class="small-note">${t('100 % = so breit wie die Spalte. Schmalere Bilder stehen mittig, z. B. für ein rundes Porträt.')}</p>`
      : '')
  );
}
export function mediaControls(target, {field, select}) {
  if (!supportsMediaFit(target)) return '';
  const e = normalizeMedia(target),
    showFrame = target.type !== 'slider' || ['slider', 'thumbnails'].includes(target.galleryLayout || 'slider');
  return `<div class="panel-section-label">${t('BILDANPASSUNG')}</div>${
    showFrame
      ? select(t('Bildrahmen'), 'element.mediaFrame', e.mediaFrame, [
          ['auto', t('Automatisch / natürliche Bildhöhe')],
          ['container', t('Spalte / Element ausfüllen')],
          ['1/1', t('Quadrat · 1:1')],
          ['4/3', t('Querformat · 4:3')],
          ['3/2', t('Foto · 3:2')],
          ['16/9', t('Breitbild · 16:9')],
          ['9/16', t('Hochformat · 9:16')]
        ])
      : ''
  }${select(t('Bild einpassen (object-fit)'), 'element.objectFit', e.objectFit, [
    ['auto', t('Automatisch')],
    ['cover', t('Rahmen füllen · Zuschneiden')],
    ['contain', t('Ganzes Bild zeigen')],
    ['fill', t('Auf Rahmen strecken')],
    ['scale-down', t('Einpassen · nur verkleinern')],
    ['none', t('Originalgröße beibehalten')]
  ])}<p class="small-note">${t('„Rahmen füllen“ schneidet Überstände ab. „Ganzes Bild zeigen“ erhält das vollständige Motiv. Bei einer manuellen Bildanpassung wird automatisch der vorhandene Rahmen genutzt.')}</p><div class="field-row">${field(t('Bildposition X (%)'), 'element.objectPositionX', e.objectPositionX, 'number', 'min="0" max="100"')}${field(t('Bildposition Y (%)'), 'element.objectPositionY', e.objectPositionY, 'number', 'min="0" max="100"')}</div><p class="small-note">${t('0 % = links / oben · 50 % = mittig · 100 % = rechts / unten.')}</p>${
    target.type === 'image'
      ? field(t('Neigung (°)'), 'element.mediaRotation', e.mediaRotation, 'number', 'min="-180" max="180" step="1" data-range-unit="°"') +
        `<p class="small-note">${t('Kippt das Bild samt Rahmen und Schatten, z. B. für einen Polaroid-Look. Stark geneigte Bilder können Nachbarn überdecken; für hochkant liegende Fotos nimm oben „Drehen“.')}</p>`
      : ''
  }`;
}
