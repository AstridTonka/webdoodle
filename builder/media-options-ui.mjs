import {t} from './i18n.mjs';
import {formatBytes} from './media.mjs';
import {normalizeMediaPlayer, isMediaPlayer} from './media-player.mjs';
import {colorControl} from './color-picker.mjs';
export function mediaPlaybackControls(e, {select}) {
  const p = normalizeMediaPlayer(e),
    video = e.type === 'html-video';
  const check = (label, key) =>
    `<label class="config-check"><input type="checkbox" data-field="element.${key}" ${p[key] ? 'checked' : ''}> ${label}</label>`;
  return `<div class="panel-section-label">${t('WIEDERGABE')}</div>${check(t('Wiederholen (Loop)'), 'mediaLoop')}${check(t('Stumm starten'), 'mediaMuted')}${check(t('Automatisch abspielen'), 'mediaAutoplay')}${check(t('Steuerung anzeigen'), 'mediaControls')}<details class="inspector-fold content-fold" data-group="Player-Details"><summary><span>${t('Player-Details')}</span></summary><div class="inspector-fold-body">${select(
    t('Steuerung'),
    'element.mediaControlsStyle',
    p.mediaControlsStyle,
    [
      ['custom', t('Eigene, gestaltbare Steuerung')],
      ['native', t('Browser-Steuerung')]
    ]
  )}${check(t('Zeitleiste anzeigen'), 'mediaShowSeek')}${check(t('Zeit anzeigen'), 'mediaShowTime')}${check(t('Lautstärke und Stummschalter anzeigen'), 'mediaShowVolume')}${video ? check(t('Vollbild-Button anzeigen'), 'mediaShowFullscreen') + check(t('Video direkt in der Seite abspielen'), 'mediaPlaysInline') : ''}${select(
    t('Vorladen'),
    'element.mediaPreload',
    p.mediaPreload,
    [
      ['none', t('Erst beim Abspielen')],
      ['metadata', t('Nur Metadaten')],
      ['auto', t('Automatisch')]
    ]
  )}<p class="small-note">${t('Die sichtbaren Bedienelemente lassen sich bei der eigenen Steuerung einzeln wählen.')}</p></div></details><p class="small-note">${t('Autoplay wird von Browsern meist nur bei stummem Start erlaubt.')}</p>`;
}
export function mediaPlayerStyleControls(e, {field, colors}) {
  if (!isMediaPlayer(e)) return '';
  const p = normalizeMediaPlayer(e);
  if (!p.mediaControls || p.mediaControlsStyle !== 'custom')
    return `<div class="info-note">${t('Für eine gestaltbare Playerleiste unter Inhalt die eigene Steuerung aktivieren.')}</div>`;
  const paint = (label, key, fallback) =>
    colorControl(label, key, p[key], false, fallback, {
      scope: 'element',
      idPrefix: `player-${e.id}`,
      automatic: true,
      resetAction: 'element-color-reset'
    });
  return `<div class="panel-section-label">${t('PLAYERSTEUERUNG')}</div>${paint(t('Hintergrund der Steuerung'), 'mediaControlBackground', colors.surface)}${paint(t('Symbole und Text'), 'mediaControlColor', colors.text)}${paint(t('Akzent und Fortschritt'), 'mediaControlAccent', colors.primary)}${paint(t('Spur der Zeitleiste'), 'mediaControlTrack', colors.border)}${field(t('Rundung der Steuerung (px)'), 'element.mediaControlRadius', p.mediaControlRadius, 'number', 'min="0" max="80"')}${field(t('Größe der Buttons (px)'), 'element.mediaControlSize', p.mediaControlSize, 'number', 'min="26" max="64"')}${field(t('Innenabstand der Steuerung (px)'), 'element.mediaControlPadding', p.mediaControlPadding, 'number', 'min="0" max="40"')}`;
}
export function mediaFileControls(e, {field, esc}) {
  const video = e.type === 'html-video',
    kind = video ? 'video' : 'audio',
    accept = video ? '.mp4,.webm,.ogv' : '.mp3,.wav,.ogg,.oga,.m4a,.aac,.webm';
  const poster = video
    ? `<div class="panel-section-label">${t('VORSCHAUBILD')}</div><label class="upload-button">${t('↑ Vorschaubild laden')}<input type="file" data-upload="poster" data-target-id="${esc(e.id)}" accept="image/png,image/jpeg,image/webp" hidden></label>${e.poster ? `<img class="section-background-thumb" src="${esc(e.poster)}" alt="${t('Vorschaubild des Videos')}">${field(t('Vorschaubild-Adresse'), 'element.poster', /^https?:/.test(e.poster) ? e.poster : '', 'url', 'placeholder="https://…"')}` : ''}<p class="small-note">${t('Wird angezeigt, bis das Video startet – und solange es noch lädt.')}</p>`
    : '';
  return `<div class="panel-section-label">${video ? t('VIDEODATEI') : t('AUDIODATEI')}</div>${e.mediaFileName ? `<p class="small-note">${esc(e.mediaFileName)} · ${formatBytes(e.mediaFileSize)}</p>` : ''}
    <button type="button" class="btn btn-wide btn-outline" data-action="choose-file-media">${video ? (e.mediaSrc ? t('Video ersetzen') : t('↑ Video vom Computer laden')) : (e.mediaSrc ? t('Audio ersetzen') : t('↑ Audio vom Computer laden'))}</button>
    <input type="file" data-file-media="${kind}" data-target-id="${esc(e.id)}" accept="${accept}" hidden>
    <details class="media-address" ${/^https?:/.test(e.mediaSrc) ? 'open' : ''}><summary>${t('Stattdessen eine Adresse verwenden')}</summary>${field(t('Medien-Adresse'), 'element.mediaSrc', /^https?:/.test(e.mediaSrc) ? e.mediaSrc : '', 'url', 'placeholder="https://…"')}</details><p class="small-note">${video ? t('MP4, WebM oder OGV bis 200 MB. Lokale Dateien werden mit dem ZIP im Ordner Medien gespeichert.') : t('MP3, WAV, OGG, M4A, AAC oder WebM bis 200 MB. Lokale Dateien werden mit dem ZIP im Ordner Medien gespeichert.')}</p>${e.mediaSrc ? `<button type="button" class="text-button" data-action="clear-file-media">${t('Medium entfernen')}</button>` : ''}${poster}`;
}
export function modelContentControls(e, {field, select, esc}) {
  return `<div class="panel-section-label">${t('3D-MODELL')}</div><label class="upload-button">${t('↑ 3D-Modell laden')}<input type="file" data-file-media="model" data-target-id="${esc(e.id)}" accept=".glb,.gltf" hidden></label><p class="small-note">${t('GLB oder glTF 2.0 mit eingebetteten Texturen, bis 200 MB.')}</p>${e.modelFileName ? `<p class="small-note">${esc(e.modelFileName)} · ${formatBytes(e.modelFileSize)}</p>` : ''}${field(t('Oder Modell-Adresse'), 'element.modelSrc', /^https?:/.test(e.modelSrc) ? e.modelSrc : '', 'url', `placeholder="${t('https://…/modell.glb')}"`)}${
    e.modelSrc
      ? `<button type="button" class="text-button" data-action="clear-model">${t('Modell entfernen')}</button>`
      : select(t('3D-Form'), 'element.shape', e.shape, [
          ['cube', t('Würfel')],
          ['orb', t('Kugel')]
        ])
  }${field(t('Beschreibung'), 'element.alt', e.alt)}`;
}
export function modelMotionControls(e, {field, select, esc}) {
  const check = (label, key) =>
    `<label class="config-check"><input type="checkbox" data-field="element.${key}" ${e[key] ? 'checked' : ''}> ${label}</label>`;
  return `<div class="panel-section-label">${t('3D-VERHALTEN')}</div>${check(t('Mit Maus / Touch drehbar'), 'modelInteractive')}${e.modelSrc ? check(t('Zoomen erlauben'), 'modelZoom') + check(t('Automatisch drehen'), 'modelAutoRotate') + field(t('Drehgeschwindigkeit (Grad/Sekunde)'), 'element.modelRotationSpeed', e.modelRotationSpeed, 'number', 'min="1" max="180"') : ''}${check(e.modelSrc ? t('Modellanimation abspielen') : t('Schwebeanimation abspielen'), 'modelAnimationEnabled')}${field(t('Animationsgeschwindigkeit (%)'), 'element.modelAnimationSpeed', e.modelAnimationSpeed, 'number', 'min="10" max="400"')}${e.modelSrc ? check(t('Animation wiederholen'), 'modelAnimationLoop') + `<label class="field"><span>${t('Animation im Modell')}</span><select data-field="element.modelAnimationName">${[['', t('Erste Animation')], ...e.modelAnimations.map(name => [name, name])].map(([value, label]) => `<option value="${esc(value)}" ${e.modelAnimationName === value ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label><p class="small-note">${e.modelAnimations.length ? t('{n} Animation(en) in der Datei gefunden.', {n: e.modelAnimations.length}) : t('Bei Modellen ohne eingebaute Animation wirkt nur die automatische Drehung.')}</p>` : ''}`;
}
