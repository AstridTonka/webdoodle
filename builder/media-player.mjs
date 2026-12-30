import {t} from './i18n.mjs';
import {distanceCSS, distanceNumber, isDistanceKey, copyDistanceUnits, addDistanceRules} from './distance-units.mjs';
import {parseColor, hexColor, contrastText} from './colors.mjs';

export const mediaPlayerDefaults = {
  mediaControls: true,
  mediaControlsStyle: 'custom',
  mediaLoop: false,
  mediaMuted: false,
  mediaAutoplay: false,
  mediaPlaysInline: true,
  mediaPreload: 'metadata',
  mediaShowSeek: true,
  mediaShowTime: true,
  mediaShowVolume: true,
  mediaShowFullscreen: true,
  mediaControlBackground: '',
  mediaControlColor: '',
  mediaControlAccent: '',
  mediaControlTrack: '',
  mediaControlRadius: 8,
  mediaControlSize: 36,
  mediaControlPadding: 12
};
export const mediaPlayerStyleFields = {
  mediaControlBackground: 'color',
  mediaControlColor: 'color',
  mediaControlAccent: 'color',
  mediaControlTrack: 'color',
  mediaControlRadius: [0, 80],
  mediaControlSize: [26, 64],
  mediaControlPadding: [0, 40]
};
addDistanceRules(mediaPlayerStyleFields);
export const isMediaPlayer = e => ['html-audio', 'html-video'].includes(e.type);
export const mediaPlayersNeedRuntime = project =>
  project.pages.some(page =>
    page.sections.some(section =>
      section.elements.some(e => isMediaPlayer(e) && e.mediaControls !== false && e.mediaControlsStyle !== 'native')
    )
  );
const posterURL = value => {
  const url = String(value || '').trim();
  return /^data:image\/(?:png|jpeg|webp|gif|avif);base64,[a-z\d+/=]+$/i.test(url) ||
    /^https:\/\/[^\s"'<>]+$/i.test(url) ||
    /^(?:\.{0,2}\/)?[\w%./-]+\.(?:png|jpe?g|webp|gif|avif)$/i.test(url)
    ? url
    : '';
};
export function normalizeMediaPlayer(e) {
  const result = {...mediaPlayerDefaults};
  for (const [key, value] of Object.entries(mediaPlayerDefaults)) {
    if (typeof value === 'boolean') {
      if (typeof e[key] === 'boolean') result[key] = e[key];
    } else if (mediaPlayerStyleFields[key] === 'color')
      result[key] = e[key] && parseColor(e[key]) ? hexColor(e[key]) : '';
    else if (typeof value === 'number') {
      const [min, max] = mediaPlayerStyleFields[key];
      if (Number.isFinite(e[key]))
        result[key] = isDistanceKey(key)
          ? distanceNumber(e, key, min, max, result[key])
          : Math.round(Math.max(min, Math.min(max, e[key])));
    }
  }
  if (['native', 'custom'].includes(e.mediaControlsStyle)) result.mediaControlsStyle = e.mediaControlsStyle;
  if (['none', 'metadata', 'auto'].includes(e.mediaPreload)) result.mediaPreload = e.mediaPreload;
  // Preview image of a video, shown before playback starts.
  const poster = posterURL(e.poster);
  if (poster) result.poster = poster;
  return copyDistanceUnits(result, e);
}
export function mediaPlayerStyle(e, settings = {}) {
  if (!isMediaPlayer(e)) return '';
  const p = normalizeMediaPlayer(e);
  return Object.entries({
    background: p.mediaControlBackground || 'var(--surface)',
    color: p.mediaControlColor || 'var(--ink)',
    accent: p.mediaControlAccent || 'var(--primary)',
    'play-ink': contrastText(p.mediaControlAccent || settings.primary, p.mediaControlBackground || settings.surface),
    track: p.mediaControlTrack || 'var(--border)',
    radius: distanceCSS(p, 'mediaControlRadius'),
    size: distanceCSS(p, 'mediaControlSize'),
    padding: distanceCSS(p, 'mediaControlPadding')
  })
    .map(([key, value]) => `--player-${key}:${value};`)
    .join('');
}
const svg = paths =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
export function renderMediaPlayer(e, {editing = false, esc, url, local = false}) {
  const p = normalizeMediaPlayer(e),
    video = e.type === 'html-video',
    kind = video ? 'video' : 'audio',
    label = video ? 'Video' : 'Audio',
    custom = p.mediaControls && p.mediaControlsStyle === 'custom';
  const source = url ? (local ? `data-local-asset="${esc(url)}"` : `src="${esc(url)}"`) : '';
  const player = `<${kind} ${source} ${p.mediaControls ? 'controls' : ''} ${p.mediaLoop ? 'loop' : ''} ${p.mediaMuted ? 'muted' : ''} ${p.mediaAutoplay && !editing ? 'autoplay' : ''} ${video && p.mediaPlaysInline ? 'playsinline' : ''} ${video && p.poster ? `poster="${esc(p.poster)}"` : ''} preload="${p.mediaPreload}" aria-label="${esc(e.name || label)}"></${kind}>`;
  const controls = custom
    ? `<div class="media-player-controls" data-media-controls role="group" aria-label="${label}steuerung" hidden>
 <button type="button" data-media-play aria-label="Abspielen"><span class="media-icon-play">${svg('<path d="m8 5 11 7-11 7Z"/>')}</span><span class="media-icon-pause">${svg('<path d="M8 5v14M16 5v14"/>')}</span></button>
 ${p.mediaShowSeek ? '<input class="media-player-seek" data-media-seek type="range" min="0" max="1000" step="1" value="0" aria-label="Wiedergabeposition" disabled>' : ''}
 ${p.mediaShowTime ? '<span class="media-player-time" data-media-time aria-label="Wiedergabezeit">0:00 / 0:00</span>' : ''}
 ${p.mediaShowVolume ? `<button type="button" data-media-mute aria-label="Stummschalten" aria-pressed="${p.mediaMuted}">${svg('<path d="m11 5-6 4H2v6h3l6 4Z"/><path class="media-icon-volume" d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/><path class="media-icon-muted" d="m16 9 6 6m0-6-6 6"/>')}</button><button type="button" data-volume-toggle aria-label="Lautstärke einstellen" aria-expanded="false">${svg('<path d="M4 7h3m4 0h9M4 17h9m4 0h3"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>')}</button><input class="media-player-volume" data-media-volume type="range" min="0" max="100" step="1" value="100" aria-label="Lautstärke">` : ''}
 ${video && p.mediaShowFullscreen ? `<button type="button" data-media-fullscreen aria-label="Vollbild">${svg('<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>')}</button>` : ''}
 </div><small class="media-player-status" data-media-status role="status"></small>`
    : '';
  return `<div class="media-player media-player-${kind}" data-media-player="${kind}" ${custom ? 'data-media-custom' : ''}>${player}${!url ? `<span class="media-player-empty">${editing ? (video ? t('Video über den Button oben rechts hochladen') : t('Audio über den Button oben rechts hochladen')) : label}</span>` : ''}${controls}${editing ? `<button type="button" class="media-settings-button" data-media-settings>${video ? t('Video bearbeiten') : t('Audio bearbeiten')}</button>` : ''}</div>`;
}
