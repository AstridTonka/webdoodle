import {fileMediaURL, localAssetPattern} from './file-media.mjs';

export const galleryMediaAccept =
  'image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml,.svg,video/mp4,video/webm,video/ogg,.mp4,.webm,.ogv';
export const galleryVideo = (element, index) => element.slideCaptions?.[index]?.kind === 'video';
export function galleryPosterURL(value) {
  const text = String(value || '').trim();
  if (/^data:image\/(png|jpeg|webp|gif|avif);base64,[a-z\d+/=]+$/i.test(text)) return text;
  try {
    const url = new URL(text);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}
export function normalizeGalleryVideo(caption) {
  if (caption?.kind !== 'video') return {};
  return {
    kind: 'video',
    fileName: String(caption.fileName || '').slice(0, 250),
    fileSize: Math.max(0, Math.min(200 * 1024 * 1024, Number(caption.fileSize) || 0)),
    poster: galleryPosterURL(caption.poster),
    videoWidth: Math.round(Math.max(0, Math.min(16384, Number(caption.videoWidth) || 0))),
    videoHeight: Math.round(Math.max(0, Math.min(16384, Number(caption.videoHeight) || 0)))
  };
}
export const gallerySourceURL = (source, caption, imageURL) =>
  caption?.kind === 'video' ? fileMediaURL(source, 'video') : imageURL(source);
export const galleryPlayIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="m8 4 12 8-12 8Z"/></svg>';
export function renderGalleryVideo(source, caption, {editing = false, esc}) {
  const url = fileMediaURL(source, 'video'),
    poster = galleryPosterURL(caption.poster),
    label = caption.alt || caption.title || caption.fileName || 'Video';
  return `<div class="gallery-video" data-gallery-video-shell><video data-gallery-video ${url ? (localAssetPattern.test(url) ? `data-local-asset="${esc(url)}"` : `src="${esc(url)}"`) : ''} ${poster ? `poster="${esc(poster)}"` : ''} ${editing ? '' : 'controls'} playsinline preload="none" aria-label="${esc(label)}"></video><button type="button" class="gallery-video-play" data-gallery-video-play aria-label="${esc(label)} abspielen">${galleryPlayIcon}<span>Video abspielen</span></button><span class="gallery-video-status" data-gallery-video-status role="status"></span></div>`;
}
export function renderGalleryVideoThumbnail(caption, {esc}) {
  const poster = galleryPosterURL(caption.poster);
  return `${poster ? `<img data-gallery-video-poster src="${esc(poster)}" alt="" loading="lazy">` : ''}<span class="gallery-video-thumbnail-play" aria-hidden="true">${galleryPlayIcon}</span>`;
}

// A thumbnail is optional: unsupported codecs still retain their original file
// and can use an uploaded cover. Temporary media and object URLs are always freed.
export function prepareVideoPoster(file, {document = globalThis.document, URL = globalThis.URL, timeout = 7000} = {}) {
  if (!document?.createElement || !URL?.createObjectURL)
    return Promise.resolve({poster: '', videoWidth: 0, videoHeight: 0});
  return new Promise(resolve => {
    const video = document.createElement('video');
    let url,
      timer,
      done = false;
    const finish = result => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      video.onloadedmetadata = video.onseeked = video.onerror = null;
      video.removeAttribute('src');
      try {
        video.load();
      } catch {}
      if (url) URL.revokeObjectURL(url);
      resolve(result || {poster: '', videoWidth: 0, videoHeight: 0});
    };
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.onerror = () => finish();
    video.onloadedmetadata = () => {
      try {
        video.currentTime =
          Number.isFinite(video.duration) && video.duration > 0 ? Math.min(0.2, video.duration / 2) : 0;
      } catch {
        finish();
      }
    };
    video.onseeked = () => {
      try {
        const videoWidth = video.videoWidth,
          videoHeight = video.videoHeight;
        if (!videoWidth || !videoHeight) {
          finish();
          return;
        }
        const canvas = document.createElement('canvas'),
          scale = Math.min(1, 1280 / videoWidth, 1280 / videoHeight);
        canvas.width = Math.max(1, Math.round(videoWidth * scale));
        canvas.height = Math.max(1, Math.round(videoHeight * scale));
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
        const poster = canvas.toDataURL('image/webp', 0.82);
        finish({poster: galleryPosterURL(poster), videoWidth, videoHeight});
      } catch {
        finish();
      }
    };
    timer = setTimeout(() => finish(), timeout);
    try {
      url = URL.createObjectURL(file);
      video.src = url;
      video.load();
    } catch {
      finish();
    }
  });
}
