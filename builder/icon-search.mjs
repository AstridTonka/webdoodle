import {materialIcons, awesomeIcons} from './icon-catalog.mjs';
import {curatedIconChoices, iconSearchText} from './icon-selection.mjs';

// The complete icon libraries for searching: every Material and Font Awesome icon, the curated ones
// (with German names and keywords) first. Values are "library:variant:name".
const catalogs = new Map();
export function libraryIcons(set) {
  if (catalogs.has(set)) return catalogs.get(set);
  const [library, variant] = set.split(':'),
    aliases = new Map(curatedIconChoices(library, variant).map(icon => [icon.name, icon]));
  const icons = (
    library === 'material'
      ? materialIcons.map(name => [name, name.replaceAll('_', ' '), ''])
      : awesomeIcons.filter(icon => icon[3] === variant).map(icon => [icon[0], icon[1], icon[4]])
  ).map(([name, label, keywords]) => ({
    value: `${set}:${name}`,
    name,
    label: aliases.get(name)?.label || label,
    search: iconSearchText(`${name} ${label} ${keywords} ${aliases.get(name)?.label || ''} ${aliases.get(name)?.keywords || ''}`),
    preferred: aliases.has(name)
  }));
  icons.sort((a, b) => Number(b.preferred) - Number(a.preferred));
  catalogs.set(set, icons);
  return icons;
}
export const allIconSets = ['material:outlined', 'awesome:solid', 'awesome:brands'];
export function searchLibraryIcons(query = '', sets = allIconSets) {
  const words = iconSearchText(query).trim().split(/\s+/).filter(Boolean);
  return sets.flatMap(libraryIcons).filter(icon => words.every(word => icon.search.includes(word)));
}
