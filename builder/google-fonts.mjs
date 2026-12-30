import {findCustomFont} from './custom-fonts.mjs';
// Editor previews use Google's CSS API; file downloads happen during export.
import {catalogRows, catalogUpdatedAt} from './google-font-catalog.mjs';
import {catalogLicenses} from './google-font-licenses.mjs';
export {catalogUpdatedAt};
export const googleFontCatalog = catalogRows.map(([id, family, category, variants, subsets, licensePath]) => ({
  id,
  family,
  category,
  variants,
  subsets,
  licensePath
}));
const fontById = new Map(googleFontCatalog.map(font => [font.id, font]));
const dataPattern = /^data:font\/(woff2?|ttf|otf);base64,[a-z\d+/=]+$/i;
const weightPattern = /^(?:[1-9]\d{0,2}|1000)(?: (?:[1-9]\d{0,2}|1000))?$/;
const unicodePattern = /^U\+[A-F\d?]+(?:-[A-F\d]+)?(?:,\s*U\+[A-F\d?]+(?:-[A-F\d]+)?)*$/i;
export const googleFontKey = id => `google-${id}`;
export const googleFontFamily = id => fontById.get(id)?.family || '';
export function headingFontKey(settings, level) {
  const key =
    settings[`h${level}Font`] && settings[`h${level}Font`] !== 'heading'
      ? settings[`h${level}Font`]
      : settings.headingFont || 'inherit';
  return key === 'inherit' ? settings.font : key;
}
// Header and footer elements can bring their own font: [font key or design role, weight] per device.
function chromeFonts(settings) {
  return [
    settings.siteHeaderEnabled && settings.headerBuilder,
    settings.siteFooterEnabled && settings.footerBuilder
  ].flatMap(layout =>
    (layout?.rows || []).flatMap(row =>
      Object.values(row.zones || {})
        .flat()
        .flatMap(block =>
          [block.style, ...Object.values(block.responsive || {}).map(own => ({...block.style, ...own}))]
            .filter(style => style?.fontFamily)
            .map(style => [style.fontFamily, style.fontWeight])
        )
    )
  );
}
export const selectedFontKeys = settings => [
  settings.font,
  settings.buttonFont === 'inherit' ? settings.font : settings.buttonFont,
  ...[1, 2, 3, 4, 5, 6].map(level => headingFontKey(settings, level)),
  ...chromeFonts(settings).map(([key]) => key)
];
export function searchGoogleFonts(query = '') {
  const words = String(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
  return googleFontCatalog.filter(font => words.every(word => font.family.toLowerCase().includes(word)));
}
export function availableFontWeights(key, settings = {}) {
  if (key === 'inherit') key = settings.font;
  const font = fontById.get(String(key).replace(/^google-/, ''));
  if (font) {
    const upright = font.variants.filter(variant => /^\d+$/.test(variant));
    return [
      ...new Set((upright.length ? upright : font.variants.map(variant => variant.replace(/i$/, ''))).map(Number))
    ].sort((a, b) => a - b);
  }
  if (findCustomFont(key, settings)?.variable) return [100, 200, 300, 400, 500, 600, 700, 800, 900];
  return key === 'custom' || String(key).startsWith('custom-')
    ? [400]
    : key === 'modern'
      ? [100, 200, 300, 400, 500, 600, 700, 800, 900]
      : [400, 700];
}
export function nearestFontWeight(key, value, settings = {}) {
  const weights = availableFontWeights(key, settings),
    desired = Number(value);
  return String(weights.reduce((a, b) => (Math.abs(a - desired) <= Math.abs(b - desired) ? a : b)));
}
export function requestedFontWeights(settings, font) {
  const key = googleFontKey(font.id),
    weights = [];
  if (settings.font === key) weights.push(settings.bodyWeight || 400);
  for (let level = 1; level <= 6; level++)
    if (headingFontKey(settings, level) === key) weights.push(settings[`h${level}Weight`] || 600);
  if ((settings.buttonFont === 'inherit' ? settings.font : settings.buttonFont) === key)
    weights.push(settings.buttonWeight || 600);
  for (const [chromeKey, weight] of chromeFonts(settings)) if (chromeKey === key && weight) weights.push(weight);
  return weights.map(weight => Number(nearestFontWeight(key, weight, settings)));
}
export function googleFontSpec(font, requested = []) {
  const upright = font.variants.filter(variant => /^\d+$/.test(variant));
  const available = (upright.length ? upright : font.variants.map(variant => variant.replace(/i$/, '')))
    .map(Number)
    .sort((a, b) => a - b);
  const common = available.filter(weight => [400, 500, 600, 700].includes(weight));
  const weights = [
    ...new Set([
      ...(common.length ? common : [available.reduce((a, b) => (Math.abs(a - 400) <= Math.abs(b - 400) ? a : b))]),
      ...requested.filter(weight => available.includes(Number(weight))).map(Number)
    ])
  ].sort((a, b) => a - b);
  return `${encodeURIComponent(font.family).replace(/%20/g, '+')}:${upright.length ? 'wght@' : 'ital,wght@'}${weights.map(weight => `${upright.length ? '' : '1,'}${weight}`).join(';')}`;
}
export function selectedGoogleFonts(settings) {
  const keys = selectedFontKeys(settings);
  return googleFontCatalog.filter(font => keys.includes(googleFontKey(font.id)));
}
export function googleFontURL(settings) {
  const fonts = selectedGoogleFonts(settings);
  return fonts.length
    ? `https://fonts.googleapis.com/css2?${fonts.map(font => `family=${googleFontSpec(font, requestedFontWeights(settings, font))}`).join('&')}&display=swap`
    : '';
}
export function googleFontLink(settings, id = '') {
  const url = googleFontURL(settings);
  return url
    ? `<link ${id ? `id="${id}" ` : ''}data-google-fonts rel="stylesheet" href="${url.replaceAll('&', '&amp;')}">`
    : '';
}
export function normalizeGoogleFonts(value) {
  if (!Array.isArray(value)) return [];
  const result = [];
  for (const input of value.slice(0, 32)) {
    const entry = fontById.get(input?.id);
    if (
      !entry ||
      result.some(font => font.id === entry.id) ||
      typeof input.license !== 'string' ||
      !input.license.trim() ||
      input.license.length > 30000 ||
      !Array.isArray(input.faces)
    )
      continue;
    let size = 0;
    const unique = new Set();
    const faces = input.faces.slice(0, 2048).flatMap(face => {
      if (
        !face ||
        typeof face.data !== 'string' ||
        !dataPattern.test(face.data) ||
        face.data.length > 22000000 ||
        !weightPattern.test(face.weight) ||
        !['normal', 'italic'].includes(face.style)
      )
        return [];
      if (face.unicodeRange && (!unicodePattern.test(face.unicodeRange) || face.unicodeRange.length > 16384)) return [];
      if (!unique.has(face.data)) {
        size += face.data.length;
        unique.add(face.data);
      }
      return [{data: face.data, weight: face.weight, style: face.style, unicodeRange: face.unicodeRange || ''}];
    });
    const licenseFilename = entry.licensePath.split('/').at(-1) || catalogLicenses[entry.id]?.[0] || 'OFL.txt';
    if (faces.length && faces.length === input.faces.length && size <= 64000000)
      result.push({
        id: entry.id,
        family: entry.family,
        license: input.license,
        ...(licenseFilename !== 'OFL.txt' ? {licenseFilename} : {}),
        faces
      });
  }
  return result;
}
export function usedGoogleFonts(settings) {
  const keys = selectedFontKeys(settings);
  return normalizeGoogleFonts(settings.googleFonts).filter(font => keys.includes(googleFontKey(font.id)));
}
export function fontAssets(font) {
  const unique = [...new Set(font.faces.map(face => face.data))];
  return unique.map((data, index) => ({
    data,
    path: `assets/fonts/${font.id}-${index + 1}.${data.match(dataPattern)[1].toLowerCase()}`
  }));
}
export function googleFontCSS(settings, {assets = false} = {}) {
  if (!assets) return '';
  return usedGoogleFonts(settings)
    .map(font => {
      const files = assets ? fontAssets(font) : [];
      return font.faces
        .map(
          face =>
            `@font-face{font-family:"${googleFontFamily(font.id)}";font-style:${face.style};font-weight:${face.weight};font-display:swap;src:url("${files.find(file => file.data === face.data).path}")${face.unicodeRange ? `;unicode-range:${face.unicodeRange}` : ''}}`
        )
        .join('');
    })
    .join('');
}
export function parseGoogleFontCSS(css) {
  if (typeof css !== 'string' || css.length > 2000000) throw new Error('Die Schriftantwort ist ungültig.');
  const faces = [];
  for (const match of css.matchAll(/(?:\/\*\s*([^*]+?)\s*\*\/\s*)?@font-face\s*\{([^}]+)\}/g)) {
    const declarations = Object.fromEntries(
      match[2].split(';').map(part => {
        const index = part.indexOf(':');
        return [part.slice(0, index).trim(), part.slice(index + 1).trim()];
      })
    );
    const source = declarations.src?.match(/url\(\s*['"]?(https:[^)'"\s]+)['"]?\s*\)/)?.[1];
    let url;
    try {
      url = new URL(source);
    } catch {
      throw new Error('Keine gültige Schriftdatei erhalten.');
    }
    if (
      url.origin !== 'https://fonts.gstatic.com' ||
      url.username ||
      url.password ||
      !/^\/(s\/|l\/font)/.test(url.pathname)
    )
      throw new Error('Unbekannte Quelle für die Schriftdatei.');
    const weight = declarations['font-weight'],
      style = declarations['font-style'] || 'normal',
      unicodeRange = declarations['unicode-range'] || '';
    if (
      !weightPattern.test(weight) ||
      !['normal', 'italic'].includes(style) ||
      (unicodeRange && !unicodePattern.test(unicodeRange))
    )
      throw new Error('Unbekanntes Schriftformat.');
    faces.push({url: url.href, weight, style, unicodeRange});
  }
  if (!faces.length || faces.length > 2048) throw new Error('Keine unterstützte Schrift gefunden.');
  return faces;
}
async function response(url, fetcher) {
  const result = await fetcher(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(20000)
  });
  if (!result.ok)
    throw new Error('Die Schrift konnte nicht geladen werden. Bitte Verbindung prüfen und erneut versuchen.');
  return result;
}
function fontData(buffer) {
  const bytes = new Uint8Array(buffer),
    signature = String.fromCharCode(...bytes.slice(0, 4));
  const mime =
    signature === 'wOF2'
      ? 'woff2'
      : signature === 'wOFF'
        ? 'woff'
        : signature === 'OTTO'
          ? 'otf'
          : signature === '\u0000\u0001\u0000\u0000'
            ? 'ttf'
            : '';
  if (!mime || bytes.length < 12 || bytes.length > 16000000)
    throw new Error('Die geladene Schriftdatei ist ungültig oder zu groß.');
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `data:font/${mime};base64,${btoa(binary)}`;
}
export async function loadGoogleFont(id, {fetcher = globalThis.fetch, weights = []} = {}) {
  const entry = fontById.get(id);
  if (!entry) throw new Error('Bitte eine Schrift aus der Liste wählen.');
  const url = `https://fonts.googleapis.com/css2?family=${googleFontSpec(entry, weights)}&display=swap`;
  const [css, license] = await Promise.all([
    response(url, fetcher).then(result => result.text()),
    entry.licensePath
      ? response(`https://raw.githubusercontent.com/google/fonts/main/${entry.licensePath}`, fetcher).then(result =>
          result.text()
        )
      : Promise.resolve(catalogLicenses[id]?.[1] || '')
  ]);
  if (!/(SIL OPEN FONT LICENSE|Apache License|UBUNTU FONT LICEN[CS]E)/i.test(license))
    throw new Error('Die Schriftlizenz konnte nicht geprüft werden.');
  const descriptions = parseGoogleFontCSS(css),
    downloads = new Map();
  for (const face of descriptions) if (!downloads.has(face.url)) downloads.set(face.url, null);
  const queue = [...downloads.keys()];
  await Promise.all(
    Array.from({length: Math.min(4, queue.length)}, async () => {
      while (queue.length) {
        const url = queue.shift();
        downloads.set(url, fontData(await (await response(url, fetcher)).arrayBuffer()));
      }
    })
  );
  const font = {
    id: entry.id,
    family: entry.family,
    license,
    faces: descriptions.map(({url, ...face}) => ({...face, data: downloads.get(url)}))
  };
  const [normalized] = normalizeGoogleFonts([font]);
  if (!normalized) throw new Error('Die Schrift ist zu groß für den lokalen Export.');
  return normalized;
}
