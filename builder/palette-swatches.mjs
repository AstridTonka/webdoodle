import {hexColor, parseColor} from './colors.mjs';

// These palette colours also have their own field elsewhere (page background, text, headings,
// links). The palette keeps its own value (the swatch); the field only changes the colour in use.
// A field that still shows the swatch colour follows the palette when the swatch changes.
export const linkedPaletteKeys = ['background', 'text', 'headingColor', 'link'];
export const swatchKey = key => `swatch${key[0].toUpperCase()}${key.slice(1)}`;
export const swatchDefaults = Object.fromEntries(linkedPaletteKeys.map(key => [swatchKey(key), '']));
export const roleForSwatch = key => linkedPaletteKeys.find(role => swatchKey(role) === key) || '';
export const sameColor = (a, b) =>
  Boolean(parseColor(a) && parseColor(b)) && hexColor(a) === hexColor(b);
// The value a palette entry shows: its own swatch for linked colours, otherwise the setting itself.
export const paletteValue = (s, key) => (linkedPaletteKeys.includes(key) ? s[swatchKey(key)] || s[key] : s[key]);
// An empty swatch means: the same colour as the field. It is only stored while the two differ.
export function normalizeSwatches(s) {
  for (const key of linkedPaletteKeys) {
    const swatch = s[swatchKey(key)];
    s[swatchKey(key)] = parseColor(swatch) && !sameColor(swatch, s[key]) ? hexColor(swatch) : '';
  }
  return s;
}
// Before a field changes its colour: the palette keeps the colour it had.
export function pinSwatch(s, key, value) {
  if (linkedPaletteKeys.includes(key) && !s[swatchKey(key)] && !sameColor(value, s[key])) s[swatchKey(key)] = s[key];
}
// Before a swatch takes a new value: the field that still follows it moves along.
export function carrySwatch(s, key, value) {
  const role = roleForSwatch(key);
  if (role && parseColor(value) && sameColor(s[role], s[key] || s[role])) s[role] = value;
}
// Presets set the whole look: palette entries and the colours in use.
export function applyColorPreset(s, preset) {
  Object.assign(s, preset);
  for (const key of linkedPaletteKeys) if (Object.hasOwn(preset, key)) s[swatchKey(key)] = '';
  return s;
}
