import {contentPages} from './news-content.mjs';
import {t} from './i18n.mjs';
import {mediaPlayerDefaults, normalizeMediaPlayer} from './media-player.mjs';
import {contentFileURL} from './content-blocks.mjs';
export const localAssetPattern = /^asset:[a-z\d-]{8,100}$/i;
const mediaTypes = {
  video: {mp4: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg'},
  audio: {
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    oga: 'audio/ogg',
    m4a: 'audio/mp4',
    aac: 'audio/aac',
    webm: 'audio/webm'
  },
  model: {glb: 'model/gltf-binary', gltf: 'model/gltf+json'}
};
const dataPattern = {
  video: /^data:video\/(mp4|webm|ogg);base64,[a-z\d+/=]+$/i,
  audio: /^data:audio\/(mpeg|mp3|wav|x-wav|ogg|mp4|aac|webm);base64,[a-z\d+/=]+$/i,
  model: /^data:model\/(gltf-binary|gltf\+json);base64,[a-z\d+/=]+$/i
};
export const fileMediaDefaults = {
  ...mediaPlayerDefaults,
  mediaFileName: '',
  mediaFileSize: 0,
  modelSrc: '',
  modelFileName: '',
  modelFileSize: 0,
  modelAnimations: [],
  modelAnimationName: '',
  modelInteractive: true,
  modelAnimationEnabled: true,
  modelAnimationLoop: true,
  modelAnimationSpeed: 100,
  modelAutoRotate: false,
  modelRotationSpeed: 30,
  modelZoom: true
};
export const fileMediaRanges = {modelAnimationSpeed: [10, 400], modelRotationSpeed: [1, 180]};
export function fileMediaURL(value, kind) {
  const text = String(value || '').trim();
  if (localAssetPattern.test(text) || dataPattern[kind]?.test(text)) return text;
  try {
    const url = new URL(text);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}
export function normalizeFileMedia(e) {
  const result = {...fileMediaDefaults, ...normalizeMediaPlayer(e), modelAnimations: []};
  for (const key of ['mediaFileName', 'modelFileName', 'modelAnimationName'])
    result[key] = String(e[key] || '').slice(0, 250);
  for (const key of ['mediaFileSize', 'modelFileSize'])
    result[key] = Math.max(0, Math.min(200 * 1024 * 1024, Number(e[key]) || 0));
  for (const key of ['modelInteractive', 'modelAnimationEnabled', 'modelAnimationLoop', 'modelAutoRotate', 'modelZoom'])
    if (typeof e[key] === 'boolean') result[key] = e[key];
  for (const [key, [min, max]] of Object.entries(fileMediaRanges))
    if (Number.isFinite(e[key])) result[key] = Math.round(Math.max(min, Math.min(max, e[key])));
  result.modelSrc = fileMediaURL(e.modelSrc, 'model');
  result.modelAnimations = Array.isArray(e.modelAnimations)
    ? e.modelAnimations
        .filter(s => typeof s === 'string')
        .slice(0, 100)
        .map(s => s.slice(0, 250))
    : [];
  return result;
}
export function fileType(file, kind) {
  const ext = String(file.name || '')
      .split('.')
      .at(-1)
      .toLowerCase(),
    mime = mediaTypes[kind]?.[ext];
  if (!mime)
    throw new Error(
      kind === 'model'
        ? t('Bitte eine GLB- oder glTF-Datei wählen.')
        : kind === 'video'
          ? t('Bitte MP4, WebM oder OGV wählen.')
          : t('Bitte MP3, WAV, OGG, M4A, AAC oder WebM wählen.')
    );
  if (!file.size || file.size > 200 * 1024 * 1024)
    throw new Error(t('Bitte eine Datei zwischen 1 Byte und 200 MB wählen.'));
  return mime;
}
export async function inspectModel(file) {
  const mime = fileType(file, 'model'),
    bytes = new Uint8Array(await file.arrayBuffer());
  let json;
  try {
    if (mime === 'model/gltf-binary') {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      if (
        bytes.length < 20 ||
        view.getUint32(0, true) !== 0x46546c67 ||
        view.getUint32(4, true) !== 2 ||
        view.getUint32(8, true) !== bytes.length ||
        view.getUint32(16, true) !== 0x4e4f534a
      )
        throw Error();
      const length = view.getUint32(12, true);
      if (length > bytes.length - 20) throw Error();
      json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length)).replace(/\0+$/, ''));
    } else json = JSON.parse(new TextDecoder().decode(bytes));
    if (json.asset?.version !== '2.0') throw Error();
  } catch {
    throw new Error(t('Die Datei enthält kein gültiges glTF-2.0-Modell.'));
  }
  for (const key of ['buffers', 'images', 'animations'])
    if (
      json[key] !== undefined &&
      (!Array.isArray(json[key]) || json[key].some(item => !item || typeof item !== 'object'))
    )
      throw new Error(t('Das Modell enthält eine ungültige Ressourcenliste.'));
  for (const item of [...(json.buffers || []), ...(json.images || [])])
    if (
      item.uri &&
      !/^data:(?:image\/(?:png|jpeg|webp|ktx2)|application\/(?:octet-stream|gltf-buffer));base64,[a-z\d+/=]+$/i.test(
        item.uri
      )
    )
      throw new Error(t('Dieses Modell benötigt weitere Dateien. Bitte als GLB mit eingebetteten Texturen exportieren.'));
  return {
    mime,
    animations: (json.animations || []).slice(0, 100).map((a, i) => String(a.name || `animation_${i}`).slice(0, 250))
  };
}
export const projectElements = (project, all = true) => contentPages(project, all, all).flatMap(p => p.sections.flatMap(s => s.elements));
export function projectAssetEntries(project, all = true) {
  return projectElements(project, all).flatMap(e => [
    ...['mediaSrc', 'modelSrc', 'documentSrc', 'downloadSrc'].map(key => ({
      owner: e,
      key,
      name: e[
        key === 'modelSrc'
          ? 'modelFileName'
          : key === 'documentSrc'
            ? 'documentFileName'
            : key === 'downloadSrc'
              ? 'downloadFileName'
              : 'mediaFileName'
      ],
      kind:
        key === 'modelSrc'
          ? 'model'
          : key === 'mediaSrc'
            ? e.type === 'html-audio'
              ? 'audio'
              : 'video'
            : key === 'documentSrc'
              ? 'document'
              : 'download'
    })),
    ...(e.type === 'slider'
      ? (e.slides || []).flatMap((_, index) =>
          e.slideCaptions?.[index]?.kind === 'video'
            ? [{owner: e.slides, key: index, name: e.slideCaptions[index].fileName, kind: 'video'}]
            : []
        )
      : [])
  ]);
}
export async function resolveProjectAssets(project, resolve, all = true) {
  const snapshot = JSON.parse(JSON.stringify(project)),
    cache = new Map();
  for (const {owner: e, key, kind} of projectAssetEntries(snapshot, all))
    if (localAssetPattern.test(e[key] || '')) {
      if (!resolve) throw new Error(t('Die lokale Mediendatei muss vor dem Export geladen werden.'));
      if (!cache.has(e[key])) cache.set(e[key], Promise.resolve(resolve(e[key])));
      const value = await cache.get(e[key]);
      if (
        ['document', 'download'].includes(kind)
          ? !contentFileURL(value, {pdf: kind === 'document'})
          : !String(value || '').startsWith('data:' + kind + '/') || !fileMediaURL(value, kind)
      )
        throw new Error(t('Eine lokale Datei fehlt. Bitte die Datei erneut hochladen.'));
      e[key] = value;
    }
  return snapshot;
}
