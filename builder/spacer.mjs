import {distanceUnits} from './distance-units.mjs';
export const spacerUnits = distanceUnits;
export const spacerDefaults = {spacerHeight: 40, spacerHeightUnit: 'px'};
export function normalizeSpacer(input = {}) {
  return {
    spacerHeight: Number.isFinite(input.spacerHeight)
      ? Math.round(Math.max(0, Math.min(1600, input.spacerHeight)) * 1000) / 1000
      : spacerDefaults.spacerHeight,
    spacerHeightUnit: spacerUnits.includes(input.spacerHeightUnit)
      ? input.spacerHeightUnit
      : spacerDefaults.spacerHeightUnit
  };
}
export function spacerStyle(input) {
  const value = normalizeSpacer(input),
    height = `${value.spacerHeight}${value.spacerHeightUnit}`;
  return `height:${height};min-height:${height};max-height:${height};width:100%;max-width:100%;flex:0 0 auto;align-self:stretch;`;
}
