import {t} from './i18n.mjs';
import {fileType} from './file-media.mjs';
import {prepareVideoPoster} from './gallery-media.mjs';

export async function prepareGalleryFiles(
  files,
  {put, prepareImage, preparePoster = prepareVideoPoster, settings = {}, onProgress = () => {}} = {}
) {
  const result = [];
  for (const file of files) {
    onProgress(result.length, file.name || 'Medium');
    try {
      if (/^video\//i.test(file.type || '') || /\.(mp4|webm|ogv)$/i.test(file.name || '')) {
        const mime = fileType(file, 'video'),
          src = await put(file, mime),
          poster = await Promise.resolve()
            .then(() => preparePoster(file))
            .catch(() => ({poster: '', videoWidth: 0, videoHeight: 0}));
        result.push({src, metadata: {kind: 'video', fileName: file.name || 'Video', fileSize: file.size, ...poster}});
      } else {
        const image = await prepareImage(file, {
          kind: file.type === 'image/svg+xml' ? 'logo' : 'photo',
          maxWidth: settings.imageMaxWidth,
          quality: settings.imageQuality
        });
        result.push({src: image.data, metadata: {}});
      }
    } catch (error) {
      throw Error((file.name ? file.name + ': ' : '') + error.message);
    }
    onProgress(result.length, file.name || 'Medium');
  }
  return result;
}
export function applyGalleryFiles(element, entries, {replaceId} = {}) {
  if (replaceId) {
    const index = element.slideCaptions.findIndex(c => c.id === replaceId);
    if (index < 0) throw Error(t('Das ausgewählte Medium wurde entfernt.'));
    const caption = {...element.slideCaptions[index]};
    for (const key of ['kind', 'fileName', 'fileSize', 'poster', 'videoWidth', 'videoHeight']) delete caption[key];
    element.slides[index] = entries[0].src;
    element.slideCaptions[index] = {...caption, ...entries[0].metadata};
    return index;
  }
  const start = element.slides.length;
  for (const entry of entries.slice(0, Math.max(0, 100 - start))) {
    element.slides.push(entry.src);
    element.slideCaptions.push({...entry.metadata});
  }
  return start;
}
