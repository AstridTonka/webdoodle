// Shared heading values: weight, letter spacing and line height are set once for all
// levels. Changing a shared value sets it on every level. A level changed on its own
// afterwards counts as a deviation (h3LineHeightCustom: true) until the next shared change
// or a reset.
// The per-level keys (h3LineHeight …) always hold the effective value, so CSS, previews
// and exports read them as before. Letter spacing is always px, so no unit is copied.
import {headingLevels} from './typography.mjs';

export const headingSharedProps = [
  ['Weight', 'headingWeight', 'Schriftgewicht'],
  ['LetterSpacing', 'headingLetterSpacing', 'Zeichenabstand'],
  ['LineHeight', 'headingLineHeight', 'Zeilenhöhe']
];
export const headingCustomKey = (level, prop) => `h${level}${prop}Custom`;
export const headingSharedDefaults = {
  headingWeight: '600',
  headingLetterSpacing: -0.5,
  headingLineHeight: 1.2,
  ...Object.fromEntries(
    headingLevels.flatMap(level => headingSharedProps.map(([prop]) => [headingCustomKey(level, prop), false]))
  )
};
// Every settings key that applyHeadingDefaults or releaseHeadingLevels may change.
export const headingDefaultKeys = [
  ...headingSharedProps.map(([, sharedKey]) => sharedKey),
  ...headingLevels.flatMap(level =>
    headingSharedProps.flatMap(([prop]) => [`h${level}${prop}`, headingCustomKey(level, prop)])
  )
];
// "h3LetterSpacing" → "h3LetterSpacingCustom"; other keys → ''.
export function headingCustomKeyFor(key) {
  const match = /^h([1-6])(Weight|LetterSpacing|LineHeight)$/.exec(key);
  return match ? headingCustomKey(match[1], match[2]) : '';
}
// A change to a shared value ("headingLineHeight") reaches every level again.
export function releaseHeadingLevels(s, key) {
  const shared = headingSharedProps.find(([, sharedKey]) => sharedKey === key);
  if (shared) for (const level of headingLevels) s[headingCustomKey(level, shared[0])] = false;
}
// With `input` (while normalizing) projects from before the shared values are migrated:
// H2 becomes the shared value and levels that differ from it keep their own value.
export function applyHeadingDefaults(s, input) {
  const legacy = input && !headingSharedProps.some(([, sharedKey]) => Object.hasOwn(input, sharedKey));
  if (legacy) for (const [prop, sharedKey] of headingSharedProps) s[sharedKey] = s[`h2${prop}`];
  for (const level of headingLevels)
    for (const [prop, sharedKey] of headingSharedProps) {
      const custom = headingCustomKey(level, prop);
      if (input && typeof input[custom] !== 'boolean')
        s[custom] = Boolean(
          legacy && Object.hasOwn(input, `h${level}${prop}`) && String(s[`h${level}${prop}`]) !== String(s[sharedKey])
        );
      if (!s[custom]) s[`h${level}${prop}`] = s[sharedKey];
    }
  return s;
}
