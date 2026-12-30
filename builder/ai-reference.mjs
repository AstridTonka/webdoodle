import {t} from './i18n.mjs';
import {prepareImage} from './media.mjs';

export const maxLayoutReferenceBytes = 10 * 1024 * 1024;
export const layoutReferenceAccept = 'image/png,image/jpeg,image/webp';
const invalid = () => new Error(t('Bitte ein Layoutbild als PNG, JPG oder WebP mit höchstens 10 MB verwenden.'));
export function layoutReferenceData(value) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || value.length > Math.ceil(maxLayoutReferenceBytes / 3) * 4 + 40) throw invalid();
  const match = value.match(/^data:image\/(png|jpeg|webp);base64,([a-z\d+/]+={0,2})$/i);
  if (!match || match[2].length % 4 !== 0) throw invalid();
  const bytes = (match[2].length * 3) / 4 - (match[2].endsWith('==') ? 2 : match[2].endsWith('=') ? 1 : 0);
  if (bytes > maxLayoutReferenceBytes) throw invalid();
  return value;
}
export async function prepareLayoutReference(file, {prepare = prepareImage} = {}) {
  if (
    !file ||
    !layoutReferenceAccept.split(',').includes(file.type) ||
    !Number.isFinite(file.size) ||
    file.size <= 0 ||
    file.size > maxLayoutReferenceBytes
  )
    throw invalid();
  const result = await prepare(file, {kind: 'photo', maxWidth: 2560, quality: 88}),
    data = layoutReferenceData(result.data);
  if (!data) throw invalid();
  return {data, name: String(file.name || t('Layoutbild')).slice(0, 250)};
}
