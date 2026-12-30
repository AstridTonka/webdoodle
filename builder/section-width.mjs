export const contentWidthUnits = ['px', '%', 'rem', 'em', 'vw'];
export const contentWidthDefaults = {contentWidth: 1240, contentWidthUnit: 'px'};
export function normalizeContentWidth(value, fallback = 1240) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0
    ? Math.round(Math.min(100000, Math.max(0.001, number)) * 1000) / 1000
    : fallback;
}
export const normalizeContentWidthUnit = unit => (contentWidthUnits.includes(unit) ? unit : 'px');
export function sectionWidthCSS(section) {
  if (section.kind === 'full-width') return '--section-content-width:100%;';
  if (section.kind === 'custom')
    return `--section-content-width:${normalizeContentWidth(section.contentWidth)}${normalizeContentWidthUnit(section.contentWidthUnit)};`;
  return '';
}
