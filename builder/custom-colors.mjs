import {t} from './i18n.mjs';
import {hexColor, parseColor} from './colors.mjs';

// Own colours below the fixed palette: a name and a colour, offered under “Deine Farben” in every
// colour picker. They are a choice, not a role: no part of the website uses them by itself.
export const maxCustomColors = 12;
export const customColorKey = id => `customColor_${id}`;
export const customNameKey = id => `customColorName_${id}`;
export function parseCustomKey(key) {
  const match = /^customColor(Name)?_([a-z0-9]{1,12})$/.exec(String(key));
  return match ? {id: match[2], prop: match[1] ? 'name' : 'color'} : null;
}
const cleanName = (value, fallback) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) || fallback;
export function normalizeCustomColors(value) {
  if (!Array.isArray(value)) return [];
  const ids = new Set(),
    result = [];
  for (const entry of value) {
    if (result.length >= maxCustomColors) break;
    if (!entry || typeof entry !== 'object' || !parseColor(entry.color)) continue;
    let id = /^[a-z0-9]{1,12}$/.test(entry.id) ? entry.id : '';
    if (!id || ids.has(id)) id = nextCustomColorId([...ids].map(id => ({id})));
    ids.add(id);
    result.push({id, name: cleanName(entry.name, t('Eigene Farbe {n}', {n: result.length + 1})), color: hexColor(entry.color)});
  }
  return result;
}
export function nextCustomColorId(list) {
  let number = 1;
  while (list.some(entry => entry.id === `c${number}`)) number++;
  return `c${number}`;
}
export function addCustomColor(s, color) {
  const list = normalizeCustomColors(s.customColors);
  if (list.length >= maxCustomColors) return null;
  const entry = {id: nextCustomColorId(list), name: t('Eigene Farbe {n}', {n: list.length + 1}), color: hexColor(color, '#7764df')};
  s.customColors = [...list, entry];
  return entry;
}
export function removeCustomColor(s, id) {
  s.customColors = normalizeCustomColors(s.customColors).filter(entry => entry.id !== id);
}
// Writes one field (name or colour); invalid colours are ignored.
export function setCustomColor(s, key, value) {
  const field = parseCustomKey(key);
  if (!field) return false;
  const list = normalizeCustomColors(s.customColors),
    entry = list.find(item => item.id === field.id);
  if (!entry) return false;
  if (field.prop === 'color') {
    if (!parseColor(value)) return false;
    entry.color = hexColor(value);
  } else entry.name = cleanName(value, entry.name);
  s.customColors = list;
  return true;
}
