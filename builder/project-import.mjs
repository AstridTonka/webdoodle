import {contentPages} from './news-content.mjs';
import {t} from './i18n.mjs';
import {projectAssetEntries, fileType, inspectModel} from './file-media.mjs';
import {contentUploadType} from './content-actions.mjs';

const MiB = 1024 * 1024;
export const importLimits = Object.freeze({
  file: 512 * MiB,
  text: 16 * MiB,
  media: 350 * MiB,
  asset: 200 * MiB,
  elements: 5000,
  sections: 500,
  nodes: 1000000,
  depth: 64
});

export function base64Size(body) {
  if (
    !body.length ||
    body.length % 4 === 1 ||
    !/^[a-z\d+/]*={0,2}$/i.test(body) ||
    (body.includes('=') && body.length % 4 !== 0)
  )
    throw Error(t('Eine eingebettete Datei enthält ungültiges Base64.'));
  return Math.floor((body.length * 3) / 4) - (body.endsWith('==') ? 2 : body.endsWith('=') ? 1 : 0);
}

function embeddedByteLimit(mime, path) {
  const key = path.at(-1),
    type = mime.toLowerCase();
  if (type === 'image/svg+xml') return 2 * MiB;
  if (type.startsWith('font/')) return (path.includes('googleFonts') ? 16 : 2) * MiB;
  if (key === 'backgroundVideo') return 50 * MiB;
  if (type.startsWith('image/'))
    return (key === 'downloadSrc' ? 100 : ['logo', 'favicon'].includes(key) ? 8 : 25) * MiB;
  return importLimits.asset;
}

// Run before normalization, decoding or IndexedDB writes. Include ignored fields
// and duplicate strings: they still consume memory while the JSON is processed.
export function assertProjectBudget(input, limits = importLimits) {
  let nodes = 0,
    characters = 0,
    encoded = 0,
    media = 0,
    elements = 0,
    sections = 0;
  const seen = new WeakSet();
  const visit = (value, depth, path = []) => {
    if (++nodes > limits.nodes || depth > limits.depth)
      throw Error(t('Die Projektstruktur ist zu groß oder zu tief verschachtelt.'));
    if (typeof value === 'string') {
      characters += value.length;
      if (characters > limits.file) throw Error(t('Die Projektinhalte sind zu groß.'));
      for (const match of value.matchAll(/data:([\w.+/-]+);base64,([a-z\d+/=]+)/gi)) {
        const size = base64Size(match[2]),
          limit = Math.min(limits.asset, embeddedByteLimit(match[1], path));
        if (size > limit)
          throw Error(t('Eine eingebettete Datei ist zu groß (maximal {size} MB für diesen Dateityp).', {size: limit / MiB}));
        media += size;
        encoded += match[2].length;
        if (media > limits.media) throw Error(t('Die eingebetteten Medien überschreiten das Gesamtbudget.'));
      }
    } else if (value && typeof value === 'object') {
      if (seen.has(value)) throw Error(t('Die Projektstruktur enthält zyklische Objekte.'));
      seen.add(value);
      if (Array.isArray(value) && value.length > limits.nodes) throw Error(t('Die Projektstruktur ist zu groß.'));
      for (const [key, child] of Object.entries(value)) {
        characters += key.length;
        if (characters > limits.file) throw Error(t('Die Projektinhalte sind zu groß.'));
        visit(child, depth + 1, [...path, key]);
      }
      seen.delete(value);
    }
  };
  for (const page of Array.isArray(input?.pages) ? contentPages(input, true, true) : [])
    for (const section of Array.isArray(page?.sections) ? page.sections : []) {
      if (++sections > limits.sections) throw Error(t('Das Projekt enthält zu viele Abschnitte.'));
      elements += Array.isArray(section?.elements) ? section.elements.length : 0;
      if (elements > limits.elements) throw Error(t('Das Projekt enthält zu viele Elemente (maximal 5000).'));
    }
  visit(input, 0);
  if (characters - encoded > limits.text) throw Error(t('Projekttext und Struktur überschreiten die erlaubten 16 MB.'));
}

export async function readProjectImport(file, normalize, {limits = importLimits} = {}) {
  if (!Number.isFinite(file?.size) || file.size < 1 || file.size > limits.file)
    throw Error(t('Bitte eine Projektdatei zwischen 1 Byte und 512 MB wählen.'));
  const text = await file.text();
  if (text.length > limits.file) throw Error(t('Die Projektdatei ist zu groß.'));
  // Reject oversized text/structure before JSON.parse while retaining the budget
  // needed for ordinary 200 MB media files in portable projects.
  let encoded = 0,
    media = 0;
  for (const match of text.matchAll(/data:[\w.+/-]+;base64,([a-z\d+/=]+)/gi)) {
    const size = base64Size(match[1]);
    if (size > limits.asset) throw Error(t('Eine eingebettete Datei ist zu groß.'));
    media += size;
    encoded += match[1].length;
    if (media > limits.media) throw Error(t('Die eingebetteten Medien überschreiten das Gesamtbudget.'));
  }
  if (text.length - encoded > limits.text) throw Error(t('Projekttext und Struktur überschreiten die erlaubten 16 MB.'));
  const damaged = t('Die Datei ist unvollständig oder beschädigt. Öffne eine andere Kopie oder eine Sicherung.');
  let input;
  try {
    input = JSON.parse(text);
  } catch {
    throw Error(damaged);
  }
  assertProjectBudget(input, limits);
  if (!input || !Array.isArray(input.pages) || !Object.hasOwn(input, 'version'))
    throw Error(t('Wähle eine webdoodle-Projektdatei (.json).'));
  if (!input.pages.length || input.pages.some(page => !Array.isArray(page?.sections) ||
      page.sections.some(section => !Array.isArray(section?.elements) || section.elements.some(el => !el || typeof el !== 'object'))))
    throw Error(damaged);
  try {
    await validateEmbeddedFiles(input);
    return normalize(input);
  } catch (error) {
    if (error instanceof TypeError || error instanceof SyntaxError) throw Error(damaged);
    throw error;
  }
}

const extensions = {
  'model/gltf-binary': 'glb',
  'model/gltf+json': 'gltf',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/ogg': 'ogv',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/webm': 'webm',
  'application/pdf': 'pdf',
  'application/zip': 'zip',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'text/plain': 'txt',
  'text/csv': 'csv',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp'
};
const canonical = mime => ({'audio/mp3': 'audio/mpeg', 'audio/x-wav': 'audio/wav'})[mime] || mime;
export async function validateEmbeddedFiles(project) {
  const entries = projectAssetEntries(project),
    checked = new Map(),
    result = [];
  for (const entry of entries) {
    const raw = entry.owner[entry.key];
    if (typeof raw !== 'string' || !/^data:/i.test(raw.trim())) continue;
    const data = raw.trim();
    const match = /^data:([\w.+/-]+);base64,([a-z\d+/=]+)$/i.exec(data);
    if (!match) throw Error(t('Eine eingebettete Datei ist ungültig.'));
    const mime = match[1].toLowerCase(),
      size = base64Size(match[2]),
      {kind} = entry,
      limit = (kind === 'document' ? 50 : kind === 'download' ? 100 : 200) * MiB;
    if (!size || size > limit) throw Error(t('Eine eingebettete Datei überschreitet die erlaubten {size} MB.', {size: limit / MiB}));
    if (
      !extensions[mime] ||
      (kind === 'model' && !mime.startsWith('model/')) ||
      (kind === 'video' && !mime.startsWith('video/')) ||
      (kind === 'audio' && !mime.startsWith('audio/')) ||
      (kind === 'document' && mime !== 'application/pdf')
    )
      throw Error(t('Der Typ einer eingebetteten Datei ist nicht erlaubt.'));
    const name = entry.name || `Import.${extensions[mime]}`,
      cacheKey = kind + ':' + name;
    if (!checked.get(data)?.has(cacheKey)) {
      // PDF needs only its signature; models need full structural inspection.
      let blob;
      const file = {
        name,
        size,
        arrayBuffer: async () => {
          blob ??= new Blob([Uint8Array.from(atob(match[2]), c => c.charCodeAt(0))], {type: mime});
          return blob.arrayBuffer();
        },
        slice: (start, end) =>
          new Blob([
            Uint8Array.from(atob(match[2].slice(0, Math.ceil(end / 3) * 4)), c => c.charCodeAt(0)).slice(start, end)
          ])
      };
      const actual =
        kind === 'model'
          ? (await inspectModel(file)).mime
          : ['document', 'download'].includes(kind)
            ? await contentUploadType(file, kind)
            : fileType(file, kind);
      if (canonical(actual) !== canonical(mime))
        throw Error(t('Dateiname und Medientyp einer eingebetteten Datei passen nicht zusammen.'));
      if (!checked.has(data)) checked.set(data, new Set());
      checked.get(data).add(cacheKey);
    }
    result.push({...entry, data, mime, size});
  }
  return result;
}
