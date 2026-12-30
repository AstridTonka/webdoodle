import {t} from './i18n.mjs';
export const customFontKey = id => `custom-${id}`;
export const customFontFamily = id => `RasterFont_${id}`;
export function normalizeCustomFonts(value) {
  const ids = new Set();
  return (Array.isArray(value) ? value : [])
    .filter(font => {
      if (
        !font ||
        !/^[-\w]{1,80}$/.test(font.id) ||
        ids.has(font.id) ||
        !/^data:font\/(woff2?|ttf|otf);base64,[a-z\d+/=]+$/i.test(font.data)
      )
        return false;
      ids.add(font.id);
      return true;
    })
    .map(font => ({
      id: font.id,
      name: String(font.name || t('Eigene Schrift')).slice(0, 100),
      data: font.data,
      ...(font.variable === true ? {variable: true} : {})
    }));
}
export const customFontOptions = settings =>
  normalizeCustomFonts(settings?.customFonts).map(font => [customFontKey(font.id), font.name]);
export function findCustomFont(key, settings) {
  if (!String(key).startsWith('custom-') || !Array.isArray(settings?.customFonts)) return;
  const font = settings.customFonts.find(font => font && customFontKey(font.id) === key);
  return font ? normalizeCustomFonts([font])[0] : undefined;
}
export function customFontsCSS(settings, selected) {
  return normalizeCustomFonts(settings.customFonts)
    .filter(font => selected.includes(customFontKey(font.id)))
    .map(
      font =>
        `@font-face{font-family:"${customFontFamily(font.id)}";src:url("${font.data}");${font.variable ? 'font-weight:100 900;' : ''}font-display:swap}`
    )
    .join('');
}

// Variable fonts (TrueType/OpenType with an "fvar" table) contain every weight in one file.
export function isVariableFont(bytes) {
  if (!bytes || bytes.length < 12) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    tables = view.getUint16(4);
  for (let i = 0; i < tables && 12 + i * 16 + 4 <= bytes.length; i++) {
    const offset = 12 + i * 16;
    if (String.fromCharCode(...bytes.slice(offset, offset + 4)) === 'fvar') return true;
  }
  return false;
}
// Family name from the font's "name" table (typographic family 16, else family 1), so uploads show
// "DM Sans" instead of "DMSans-VariableFont_opsz,wght". TrueType/OpenType only.
export function fontFamilyName(bytes, {variable = false} = {}) {
  if (!bytes || bytes.length < 12) return '';
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    tables = view.getUint16(4);
  let table = -1;
  for (let i = 0; i < tables && 12 + i * 16 + 16 <= bytes.length; i++) {
    const offset = 12 + i * 16;
    if (String.fromCharCode(...bytes.slice(offset, offset + 4)) === 'name') table = view.getUint32(offset + 8);
  }
  if (table < 0 || table + 6 > bytes.length) return '';
  const count = view.getUint16(table + 2),
    strings = table + view.getUint16(table + 4),
    found = {};
  for (let i = 0; i < count && table + 6 + i * 12 + 12 <= bytes.length; i++) {
    const record = table + 6 + i * 12,
      platform = view.getUint16(record),
      nameID = view.getUint16(record + 6),
      length = view.getUint16(record + 8),
      start = strings + view.getUint16(record + 10);
    if (![1, 4, 16].includes(nameID) || start + length > bytes.length || found[nameID]) continue;
    let text = '';
    if (platform === 3 || platform === 0)
      for (let j = 0; j + 1 < length; j += 2) text += String.fromCharCode(view.getUint16(start + j));
    else if (platform === 1) text = String.fromCharCode(...bytes.slice(start, start + length));
    text = text.replace(/[\u0000-\u001f]/g, '').trim();
    if (text) found[nameID] = text.slice(0, 100);
  }
  // A static file is one weight: its full name ("Outfit Bold") tells the files apart.
  return (variable ? found[16] || found[1] : found[4] || found[16] || found[1]) || '';
}
