import {t} from './i18n.mjs';
import {esc} from './core.mjs';
import {colorControl, syncColorField} from './color-picker.mjs';
import {backgroundOverlayColor} from './section-background.mjs';
import {gradientEditorMarkup, syncGradientEditor} from './gradient-editor.mjs';
import {gradientPresets, gradientCSS} from './gradients.mjs';

const select = (label, key, value, options) =>
  `<label class="field"><span>${label}</span><select data-field="section.${key}">${options.map(([id, title]) => `<option value="${id}" ${value === id ? 'selected' : ''}>${title}</option>`).join('')}</select></label>`;
const field = (label, key, value, type = 'number', extra = '') =>
  `<label class="field"><span>${label}</span><input type="${type}" data-field="section.${key}" value="${esc(value)}" ${extra}></label>`;
export function sectionBackgroundControls(s, scope = 'section', device = 'desktop') {
  const wide = device === 'desktop',
    deviceName = device === 'tablet' ? t('Tablet') : t('Mobil'),
    ownImage = !wide && Boolean(s.responsive?.[device]?.backgroundImage);
  const paint = (label, key, automatic = false) =>
    colorControl(
      label,
      key,
      key === 'backgroundOverlay' ? backgroundOverlayColor(s) : s[key] || '',
      false,
      key === 'background' ? '#ffffff00' : s[key],
      {scope, idPrefix: `${scope}-${s.id}`, automatic, resetAction: 'section-bg-color-reset'}
    );
  const upload = (
    key,
    label,
    {accept = 'image/png,image/jpeg,image/webp,image/avif,image/gif,image/svg+xml', multiple = false} = {}
  ) =>
    `<label class="upload-button">↑ ${label}<input type="file" data-section-upload="${key}" data-section-id="${s.id}" accept="${accept}" ${multiple ? 'multiple' : ''} hidden></label>${s[key] && !multiple && (wide || key !== 'backgroundImage') ? `<button type="button" class="text-button" data-action="section-bg-remove" data-key="${key}">${t('Entfernen')}</button>` : ''}`;
  const type = s.backgroundType;
  return `<div class="section-background-controls" data-section-background="${s.id}" data-background-scope="${scope}"><div class="panel-section-label">${scope === 'element' ? t('CONTAINERHINTERGRUND') : t('ABSCHNITTSHINTERGRUND')}</div>${select(
    t('Hintergrund'),
    'backgroundType',
    type,
    [
      ['color', t('Hintergrundfarbe')],
      ['gradient', t('Farbverlauf')],
      ['image', t('Bild')],
      ['video', t('Video')],
      ['slideshow', t('Slideshow')]
    ]
  )}${paint(t('Hintergrundfarbe'), 'background', true)}
 ${
   type === 'gradient'
     ? `${select(t('Verlaufsart'), 'backgroundGradientMode', s.backgroundGradientMode, [
         ['linear', t('Linear')],
         ['radial', t('Radial')]
       ])}${gradientEditorMarkup('background', s, false)}<div class="gradient-presets" aria-label="${t('Verlaufsvorlagen')}">${Object.entries(
         gradientPresets
       )
         .map(
           ([id, p]) =>
             `<button type="button" data-action="gradient-preset" data-prefix="background" data-preset="${id}" title="${p.label}" aria-label="${t('Verlaufsvorlage {name}', {name: p.label})}" style="background-image:${gradientCSS(p)}"></button>`
         )
         .join(
           ''
         )}</div><div data-section-gradient-angle ${s.backgroundGradientMode === 'radial' ? 'hidden' : ''}>${field(t('Richtung (Grad)'), 'backgroundGradientAngle', s.backgroundGradientAngle, 'number', 'min="0" max="360"')}</div>`
     : ''
 }
 ${type === 'image' ? `${upload('backgroundImage', wide ? t('Hintergrundbild auswählen') : t('Eigenes Hintergrundbild für {device}', {device: deviceName}))}${s.backgroundImage ? `<img class="section-background-thumb" src="${esc(s.backgroundImage)}" alt="${t('Hintergrundbild – Vorschau')}">` : ''}${wide ? '' : `<p class="small-note"><strong>${deviceName}:</strong> ${ownImage ? t('eigenes Hintergrundbild. Auf den anderen Geräten bleibt das Desktop-Bild.') : t('zeigt das Desktop-Bild.')}</p>${ownImage ? `<button type="button" class="text-button" data-responsive-reset="section.backgroundImage">${t('Desktop-Bild verwenden')}</button>` : ''}`}` : ''}
 ${type === 'video' ? `${field(t('Video-Adresse (MP4 / WebM)'), 'backgroundVideo', s.backgroundVideo.startsWith('data:') ? '' : s.backgroundVideo, 'text', 'placeholder="https://…/video.mp4"')}${s.backgroundVideo.startsWith('data:') ? `<p class="small-note">${t('✓ Eigenes Video ist hinterlegt.')}</p>` : ''}${upload('backgroundVideo', t('Video hochladen'), {accept: 'video/mp4,video/webm,.mp4,.webm'})}${upload('backgroundPoster', t('Vorschaubild auswählen'))}${s.backgroundPoster ? `<img class="section-background-thumb" src="${esc(s.backgroundPoster)}" alt="${t('Video-Vorschaubild')}">` : ''}<p class="small-note">${t('MP4 oder WebM bis 50 MB. Das Video läuft stumm in Schleife. Das Vorschaubild bleibt sichtbar, wenn das Video pausiert. Auf Smartphones und im Datensparmodus zeigt die Website nur das Vorschaubild und lädt das Video gar nicht erst.')}</p>` : ''}
 ${type === 'slideshow' ? `${upload('backgroundSlides', t('Bilder hinzufügen'), {multiple: true})}<div class="section-slide-list">${s.backgroundSlides.map((src, index) => `<div><img src="${esc(src)}" alt="${t('Hintergrundbild {n}', {n: index + 1})}"><span>${index + 1}</span><button type="button" data-action="section-slide-up" data-index="${index}" ${index === 0 ? 'disabled' : ''} aria-label="${t('Bild {n} nach vorne', {n: index + 1})}">↑</button><button type="button" data-action="section-slide-down" data-index="${index}" ${index === s.backgroundSlides.length - 1 ? 'disabled' : ''} aria-label="${t('Bild {n} nach hinten', {n: index + 1})}">↓</button><button type="button" data-action="section-slide-remove" data-index="${index}" aria-label="${t('Bild {n} entfernen', {n: index + 1})}">×</button></div>`).join('')}</div>${field(t('Bildwechsel nach (Sekunden)'), 'backgroundInterval', s.backgroundInterval, 'number', 'min="2" max="60"')}<p class="small-note">${t('Bis zu 20 Bilder. Die Reihenfolge lässt sich hier ändern.')}</p>` : ''}
 ${
   ['image', 'video', 'slideshow'].includes(type)
     ? `${select(t('Darstellung'), 'backgroundMode', s.backgroundMode, [['cover', t('Fläche ausfüllen')], ['contain', t('Ganzes Motiv zeigen')], ...(type !== 'video' ? [['tile', t('Als Muster wiederholen')]] : []), ...(wide ? [] : [['none', t('Auf diesem Gerät ausblenden')]])])}${select(
         t('Bildposition'),
         'backgroundPosition',
         s.backgroundPosition,
         [
           ['center', t('Mitte')],
           ['top', t('Oben')],
           ['bottom', t('Unten')],
           ['left', t('Links')],
           ['right', t('Rechts')]
         ]
       )}`
     : ''
 }
 ${type !== 'color' ? `${paint(t('Überlagerungsfarbe'), 'backgroundOverlay')}<p class="small-note">${type === 'gradient' ? t('Der Verlauf gilt in allen Ansichten.') : type === 'image' ? t('Bild, Darstellung und Position kannst du für Tablet und Mobil getrennt einstellen. Wechsle dafür oben die Ansicht.') : t('Darstellung und Position kannst du für Tablet und Mobil getrennt einstellen. Wechsle dafür oben die Ansicht.')}</p>` : ''}</div>`.replaceAll(
    'data-field="section.',
    `data-field="${scope}.`
  ).replaceAll('data-responsive-reset="section.', `data-responsive-reset="${scope}.`);
}
export function syncSectionBackgroundControls(root, s) {
  const overlay = root.querySelector('[data-color-field="backgroundOverlay"]');
  if (overlay)
    syncColorField(overlay, backgroundOverlayColor(s), {
      writeValue: !overlay.contains(root.ownerDocument.activeElement)
    });
  const editor = root.querySelector('[data-gradient-editor]');
  if (editor) syncGradientEditor(editor, s);
  const angle = root.querySelector('[data-section-gradient-angle]');
  if (angle) angle.hidden = s.backgroundGradientMode === 'radial';
}
