import {t} from './i18n.mjs';
import {prepareImage} from './media.mjs';
import {pageBackgroundImageKeys} from './page-background.mjs';

const imageKeys = new Set([
  'image',
  'src',
  'hoverSrc',
  'logo',
  'favicon',
  ...pageBackgroundImageKeys,
  'surroundImage',
  'backgroundPoster',
  'cookieNoticeImage',
  'poster',
  'textImage'
]);
const imageArrays = new Set(['slides', 'backgroundSlides']);
// Process a detached snapshot so an export never changes the editable project.
export async function optimizeProjectImages(
  project,
  {fetcher = globalThis.fetch, prepare = prepareImage, onProgress = () => {}} = {}
) {
  const snapshot = JSON.parse(JSON.stringify(project)),
    cache = new Map(),
    stats = {before: 0, after: 0, optimized: 0, unchanged: 0, skipped: 0};
  const optimize = async (value, key) => {
    if (!value || typeof value !== 'string' || /^data:image\/(svg\+xml|gif)/i.test(value)) return value;
    if (!/^(?:data:image\/(?:png|jpeg|webp|avif);base64,|https?:\/\/|\.?\.?\/|img\/)/i.test(value)) return value;
    const kind = key === 'logo' ? 'logo' : key === 'favicon' ? 'favicon' : 'photo',
      cacheKey = kind + ':' + value;
    if (!cache.has(cacheKey))
      cache.set(
        cacheKey,
        (async () => {
          try {
            const response = await fetcher(value, {
              credentials: 'omit',
              signal: globalThis.AbortSignal?.timeout?.(15000)
            });
            if (!response.ok) throw Error(t('Bild nicht erreichbar'));
            const blob = await response.blob();
            if (!/^image\/(png|jpeg|webp|avif)$/.test(blob.type)) {
              stats.skipped++;
              return value;
            }
            const result = await prepare(blob, {
              kind,
              maxWidth: snapshot.settings.imageMaxWidth,
              quality: snapshot.settings.imageQuality
            });
            stats.before += blob.size;
            const smaller = result.after < blob.size;
            stats.after += smaller ? result.after : blob.size;
            stats[smaller ? 'optimized' : 'unchanged']++;
            onProgress({...stats});
            return smaller ? result.data : value;
          } catch {
            stats.skipped++;
            return value;
          }
        })()
      );
    return cache.get(cacheKey);
  };
  const visit = async object => {
    if (!object || typeof object !== 'object') return;
    for (const [key, value] of Object.entries(object)) {
      if (imageKeys.has(key) && typeof value === 'string') object[key] = await optimize(value, key);
      else if (imageArrays.has(key) && Array.isArray(value)) {
        for (let i = 0; i < value.length; i++)
          if (key !== 'slides' || object.slideCaptions?.[i]?.kind !== 'video') value[i] = await optimize(value[i], key);
      } else if (value && typeof value === 'object') await visit(value);
    }
  };
  await visit(snapshot);
  return {project: snapshot, stats};
}
