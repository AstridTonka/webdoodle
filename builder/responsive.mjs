import {deviceVisibilityCSS} from './device-visibility.mjs';
import {sectionBackgroundDeviceFields, sectionBackgroundDeviceCSS} from './section-background.mjs';
import {imageFilterFields, imageFilterStyle} from './image-filters.mjs';
import {distanceCSS, distanceNumber, isDistanceKey, addDistanceRules} from './distance-units.mjs';
import {sliderFields, sliderStyle} from './slider.mjs';
import {galleryStyle} from './gallery.mjs';
import {textEffectFields, textEffectStyle, textImageURL, supportsTextEffects} from './text-effects.mjs';
import {responsiveTypographyCSS} from './responsive-typography.mjs';
import {stackAnchorField, stackFields, stackStyle} from './stack-layout.mjs';
import {separateSectionElements, sectionRowCount} from './section-placement.mjs';
import {
  textCaseOptions,
  elementTextCaseStyle,
  fontSizeUnits,
  elementFontSizeUnits,
  normalizeElementFontSize,
  elementFontSizeCSS,
  elementContentFontSizeCSS,
  elementControlFontSizeCSS
} from './typography.mjs';
import {newsStyleFields, newsStyle} from './news.mjs';
import {cellStyle, cellScrollStyle, gridCellWidthStyle} from './layout-render.mjs';
import {spacerUnits, spacerStyle} from './spacer.mjs';
import {layoutCells, gridArea} from './layout-containers.mjs';
import {cornerNames, cornerCSS} from './corners.mjs';
import {parseColor, hexColor} from './colors.mjs';
import {dividerStyle, textElementRanges} from './text-element-options.mjs';
import {elementStyleCapabilities} from './element-style.mjs';
import {hasElementHeight, elementHeightStyle, elementHeightContentCSS} from './element-height.mjs';
import {mediaPlayerStyleFields, mediaPlayerStyle, isMediaPlayer} from './media-player.mjs';
import {contentStyleFields, contentStyle} from './content-blocks.mjs';
import {formStyleFields, formAreaStyle} from './form-area.mjs';
import {shadowFields, mediaFields, shadowStyle, mediaStyle} from './visual-effects.mjs';
// The standalone preview keeps desktop declarations inline.
// Semicolons inside url(...) or other parentheses (e.g. data URLs) are not declaration ends.
function deviceEffect(style) {
  let depth = 0,
    start = 0,
    out = '';
  for (let i = 0; i < style.length; i++) {
    const c = style[i];
    if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    else if (c === ';' && !depth) {
      const declaration = style.slice(start, i);
      out += (/!important\s*$/.test(declaration) || !declaration.trim() ? declaration : declaration + '!important') + ';';
      start = i + 1;
    }
  }
  return out + style.slice(start);
}
import {normalizeGradientStops} from './gradients.mjs';
import {boxResponsiveFields, paddingCSS, marginCSS, frameCSS, isSpacingValue, spacingLength, spacingValue} from './box-model.mjs';
import {
  isContainer,
  flexCellStyle,
  layoutTextColorStyle,
  flexContainerView,
  containerSlotCount,
  containerResponsiveFields,
  normalizeContainer,
  normalizeWeights,
  containerStyle
} from './layout-containers.mjs';
// Desktop is the shared default. Tablet and mobile store independent overrides.
const elementFields = {
  // Own picture of an image element on tablet or mobile (other formats, e.g. portrait on phones).
  src: 'image',
  ...stackFields,
  ...stackAnchorField,
  stackClip: 'boolean',
  ...newsStyleFields,
  col: [1, 12],
  span: [1, 12],
  row: [1, 10000],
  rows: [1, 30],
  padding: [0, 80],
  radius: [0, 80],
  radiusMode: ['all', 'individual'],
  customRadius: 'boolean',
  ...Object.fromEntries(cornerNames.map(([corner]) => [`radius${corner}`, [0, 80]])),
  fontSize: [0, 120],
  background: 'color',
  color: 'color',
  align: ['left', 'center', 'right'],
  ...textElementRanges,
  lineColor: 'color',
  lineGradientEnd: 'color',
  linePaint: ['color', 'gradient'],
  lineStyle: ['solid', 'dashed', 'dotted', 'double'],
  barColor: 'color',
  trackColor: 'color'
};
Object.assign(
  elementFields,
  boxResponsiveFields,
  containerResponsiveFields,
  shadowFields,
  mediaFields,
  mediaPlayerStyleFields,
  {
    spacerHeight: [0, 1600],
    spacerHeightUnit: spacerUnits,
    lineGradientStops: 'stops',
    lineGradientMode: ['linear', 'radial']
  }
);
Object.assign(elementFields, contentStyleFields, textEffectFields, imageFilterFields);
Object.assign(elementFields, {textCase: ['inherit', ...textCaseOptions.map(([value]) => value)]});
Object.assign(elementFields, formStyleFields);
Object.assign(elementFields, {elementHeight: [0, 3000]});
Object.assign(elementFields, {fontSize: [0, 1000], fontSizeUnit: elementFontSizeUnits});
const sectionFields = {
  padding: [0, 160],
  gap: [0, 48],
  cardSpan: [1, 12],
  minRows: [0, 120],
  background: 'color',
  layout: ['manual', 'flow'],
  ...sectionBackgroundDeviceFields,
  ...boxResponsiveFields
};
// Only containers have a background picture.
Object.assign(elementFields, sectionBackgroundDeviceFields);
for (const [key, rule] of Object.entries(sliderFields))
  if (isDistanceKey(key) || (key.endsWith('Unit') && isDistanceKey(key.slice(0, -4)))) elementFields[key] = rule;
addDistanceRules(elementFields);
addDistanceRules(sectionFields);
export const responsiveField = (scope, key) => Object.hasOwn(scope === 'section' ? sectionFields : elementFields, key);
export function normalizeResponsive(input, scope, base = {}) {
  const result = {},
    fields = scope === 'section' ? sectionFields : elementFields;
  for (const device of ['tablet', 'mobile']) {
    const values = {};
    for (const [key, value] of Object.entries(input?.[device] || {})) {
      if (!Object.hasOwn(fields, key)) continue;
      const rule = fields[key];
      if (key === 'elementHeight' && base.type && !hasElementHeight(base)) continue;
      if (key === 'src' && base.type && base.type !== 'image') continue;
      if (Object.hasOwn(sectionBackgroundDeviceFields, key) && scope === 'element' && base.type && !isContainer(base)) continue;
      if (rule === 'image') values[key] = textImageURL(value);
      else if (rule === 'color') {
        if (value === '') values[key] = '';
        else if (parseColor(value)) values[key] = hexColor(value);
      } else if (rule === 'stops') {
        const stops = normalizeGradientStops(value);
        if (stops.length) values[key] = stops;
      } else if (rule === 'weights') {
        if (
          Array.isArray(value) &&
          value.length >= 1 &&
          value.length <= 24 &&
          value.every(n => typeof n === 'number' && Number.isFinite(n))
        )
          values[key] = normalizeWeights(value, value.length);
      } else if (rule === 'boolean') {
        if (typeof value === 'boolean') values[key] = value;
      } else if (typeof rule[0] === 'number') {
        if (typeof value === 'number' && Number.isFinite(value))
          values[key] = isDistanceKey(key)
            ? distanceNumber({...base, ...input[device]}, key, ...rule)
            : key === 'fontSize'
              ? normalizeElementFontSize(value, input[device].fontSizeUnit || base.fontSizeUnit)
              : Math.max(
                  rule[0],
                  Math.min(
                    rule[1],
                    ['containerMinHeight', 'spacerHeight', 'textOutlineWidth', 'imageBlur'].includes(key) ||
                      isSpacingValue(key)
                      ? Math.round(value * 1000) / 1000
                      : Math.round(value)
                  )
                );
      } else if (rule.includes(value)) values[key] = value;
    }
    if (Object.keys(values).length) result[device] = values;
  }
  return result;
}
export const responsiveValue = (target, device) => ({
  ...target,
  ...(device === 'desktop' ? {} : target.responsive?.[device])
});
export function setResponsive(target, device, key, value) {
  if (device === 'desktop') target[key] = value;
  else {
    target.responsive ??= {};
    target.responsive[device] ??= {};
    target.responsive[device][key] = value;
  }
}
export function responsiveSection(section, device) {
  const result = {
    ...responsiveValue(section, device),
    elements: section.elements.map(e => ({
      ...(e.type === 'flex-container' ? flexContainerView(e, device) : responsiveValue(e, device)),
      ...(isContainer(e) ? {containerBaseSlots: containerSlotCount(e, section.elements)} : {})
    }))
  };
  for (const e of result.elements) {
    e.span = Math.min(12, Math.max(1, e.span));
    e.col = Math.min(e.col, 13 - e.span);
    if (e.type === 'spacer') {
      e.col = 1;
      e.span = 12;
      e.rows = 1;
    }
    if (e.type === 'html-hr') e.rows = 1;
    if (isContainer(e)) {
      Object.assign(e, normalizeContainer(e));
      const cells = layoutCells(e, result.elements);
      e.containerCells = cells.map(cell => ({
        ...responsiveValue(cell, device),
        ...(e.type === 'flex-container' &&
        device === 'mobile' &&
        !Object.hasOwn(cell.responsive?.mobile || {}, 'cellFlexWidth')
          ? {cellFlexWidth: 0}
          : {})
      }));
      if (device === 'mobile' && e.type === 'grid-container') {
        const columns = Object.hasOwn(e.responsive?.mobile || {}, 'containerColumns') ? e.containerColumns : 1;
        e.containerColumns = columns;
        e.containerWeights = normalizeWeights(e.containerWeights, columns);
        e.containerCells = e.containerCells.map((cell, index) =>
          Object.keys(cell.responsive?.mobile || {}).some(key => /^cell(Column|Row|Width|Height)$/.test(key))
            ? cell
            : {
                ...cell,
                cellGridWidth: cell.responsive?.mobile?.cellGridWidth ?? 100,
                cellGridOffset: cell.responsive?.mobile?.cellGridOffset ?? 0,
                cellColumn: (index % columns) + 1,
                cellRow: Math.floor(index / columns) + 1,
                cellWidth: 1,
                cellHeight: 1
              }
        );
        e.containerRows = Math.min(
          24,
          Math.max(e.containerRows, ...e.containerCells.map(c => c.cellRow + c.cellHeight - 1))
        );
        e.containerRowWeights = normalizeWeights(e.containerRowWeights, e.containerRows);
      }
    }
  }
  if (result.layout !== 'flow') separateSectionElements(result);
  if (result.layout === 'flow') {
    let col = 1,
      row = 1,
      height = 0;
    for (const e of result.elements) {
      if (e.parentId) continue;
      if (e.type === 'spacer' || e.type === 'heading' || /^html-h[1-6]$/.test(e.type)) e.span = 12;
      if (col + e.span > 13) {
        col = 1;
        row += height;
        height = 0;
      }
      e.col = col;
      e.row = row;
      height = Math.max(height, e.rows);
      col += e.span;
    }
  }
  return result;
}
export const hasResponsiveGrid = (section, device) =>
  ['layout', 'cardSpan', 'minRows'].some(k => Object.hasOwn(section.responsive?.[device] || {}, k)) ||
  section.elements.some(e => ['col', 'span', 'row', 'rows'].some(k => Object.hasOwn(e.responsive?.[device] || {}, k)));
export function elementFontCSS(e) {
  if (!e.fontSize || !elementStyleCapabilities(e).fontSize) return '';
  return `#website-root .raster-element-${e.id}{font-size:${elementFontSizeCSS(e)};--button-size:${elementControlFontSizeCSS(e)}}#website-root .raster-element-${e.id}>:is(h1,h2,h3,h4,h5,h6,p),#website-root .raster-element-${e.id} .hero-title{font-size:${elementContentFontSizeCSS(e)}}`;
}
// Limit inherited side padding on phones only. An explicit phone value, including zero, wins.
export function mobileSectionPaddingCSS(section) {
  if (Object.keys(section.responsive?.mobile || {}).some(key => key.startsWith('padding'))) return '';
  const [right, left] = section.paddingMode === 'sides' ? ['paddingRight', 'paddingLeft'] : ['padding', 'padding'];
  const wide = [right, left].some(key => spacingValue(section, key) > 24 || (section[key + 'Unit'] || 'px') !== 'px');
  if (!wide) return '';
  return `padding-right:min(${spacingLength(section, right)},6vw)!important;padding-left:min(${spacingLength(section, left)},6vw)!important`;
}

export function responsiveCSS(project) {
  const rules = [responsiveTypographyCSS(project.settings)];
  for (const [device, width] of [
    ['tablet', 1024],
    ['mobile', 760]
  ]) {
    const block = [];
    for (const page of project.pages)
      for (const base of page.sections) {
        const section = responsiveSection(base, device),
          prefix = `#website-root .raster-section-${base.id}`,
          own = base.responsive?.[device] || {},
          grid = hasResponsiveGrid(base, device);
        if (Object.keys(own).length)
          block.push(
            `${prefix}{padding:${deviceEffect(paddingCSS(section) + ';')}${marginCSS(section, {reset: true})}${frameCSS(section, 'frame', {reset: Object.keys(own).some(key => key.startsWith('frame'))})}${Object.hasOwn(own, 'background') ? `background:${section.background || 'var(--paper)'};` : ''}}${prefix}>.site-grid{--gap:${distanceCSS(section, 'gap', 16)}}`
          );
        block.push(sectionBackgroundDeviceCSS(prefix, section, own));
        const mobilePadding = device === 'mobile' && mobileSectionPaddingCSS(base);
        if (mobilePadding) block.push(`${prefix}{${mobilePadding}}`);
        if (grid)
          block.push(
            `${prefix}>.site-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-template-rows:repeat(${sectionRowCount(section)},minmax(26px,auto))}`
          );
        for (const e of section.elements) {
          const original = base.elements.find(item => item.id === e.id),
            values = original.responsive?.[device] || {},
            selector = `#website-root .raster-element-${e.id}`;
          if (isContainer(e)) {
            block.push(sectionBackgroundDeviceCSS(selector, e, values));
            for (const cell of e.containerCells)
              block.push(
                sectionBackgroundDeviceCSS(`${selector} .layout-cell-${e.id}-${cell.slot}`, cell, cell.responsive?.[device])
              );
          }
          const declarations = [],
            flags = elementStyleCapabilities(e);
          if (
            e.type === 'slider' &&
            Object.keys(values).some(
              key => isDistanceKey(key) || (key.endsWith('Unit') && isDistanceKey(key.slice(0, -4)))
            )
          )
            block.push(
              `${selector}>:is(.site-slider,.site-gallery){${deviceEffect(sliderStyle(e) + ';' + galleryStyle(e) + ';')}}`
            );
          if (
            e.type === 'content-slider' &&
            Object.keys(values).some(key => key === 'sliderDotGap' || key === 'sliderDotGapUnit')
          )
            block.push(`${selector}>.content-slider{${deviceEffect(sliderStyle(e) + ';')}}`);
          if (supportsTextEffects(e) && Object.keys(values).some(key => Object.hasOwn(textEffectFields, key)))
            declarations.push(textEffectStyle(e, {important: true}));
          if (Object.hasOwn(values, 'elementHeight')) {
            declarations.push(deviceEffect(elementHeightStyle(e, {reset: true, device})));
            block.push(elementHeightContentCSS(e, selector, {reset: true, device}));
          }
          if (Object.keys(values).some(key => Object.hasOwn(stackFields, key) || key === 'stackAnchor'))
            declarations.push(stackStyle(e, section.elements, {important: true}));
          if (e.type === 'stack-container' && Object.hasOwn(values, 'stackClip'))
            block.push(
              `${selector}>.layout-stack{--stack-overflow:${e.stackClip === false ? 'visible' : 'hidden'}!important}`
            );
          if (e.type === 'form' && Object.keys(values).some(key => Object.hasOwn(formStyleFields, key)))
            declarations.push(deviceEffect(formAreaStyle(e)));
          if (
            Object.keys(values).some(key => Object.hasOwn(contentStyleFields, key)) ||
            (e.type === 'icon' && Object.hasOwn(values, 'align'))
          )
            declarations.push(deviceEffect(contentStyle(e)));
          if (e.type === 'news' && Object.keys(values).some(key => Object.hasOwn(newsStyleFields, key)))
            declarations.push(deviceEffect(newsStyle(e)));
          if (isMediaPlayer(e) && Object.keys(values).some(key => Object.hasOwn(mediaPlayerStyleFields, key)))
            declarations.push(deviceEffect(mediaPlayerStyle(e, project.settings)));
          if (Object.keys(values).some(key => Object.hasOwn(shadowFields, key)))
            declarations.push(deviceEffect(shadowStyle(e, {surface: flags.button || flags.control, reset: values})));
          if (Object.keys(values).some(key => Object.hasOwn(imageFilterFields, key)))
            declarations.push(deviceEffect(imageFilterStyle(e)));
          if (Object.keys(values).some(key => Object.hasOwn(mediaFields, key)))
            declarations.push(deviceEffect(mediaStyle(e)));
          if (e.type === 'spacer' && ['spacerHeight', 'spacerHeightUnit'].some(key => Object.hasOwn(values, key)))
            declarations.push(spacerStyle(e));
          if (grid && !e.parentId)
            declarations.push(`grid-column:${e.col}/span ${e.span}`, `grid-row:${e.row}/span ${e.rows}`);
          if (Object.keys(values).some(key => key.startsWith('padding')) && flags.padding)
            declarations.push(`padding:${paddingCSS(e)}`);
          if (Object.keys(values).some(key => key.startsWith('margin'))) declarations.push(marginCSS(e, {reset: true}));
          if (Object.keys(values).some(key => key.startsWith('frame')) && flags.background)
            declarations.push(
              frameCSS(e, 'frame', {
                variable: flags.button ? 'button-frame' : flags.control ? 'field-frame' : '',
                reset: true
              })
            );
          if (flags.fontSize && Object.hasOwn(values, 'textCase'))
            declarations.push(deviceEffect(elementTextCaseStyle(e.textCase, {reset: true})));
          for (const [key, property] of [
            ['radius', 'border-radius'],
            ['align', 'text-align'],
            ['background', flags.button ? '--button-fill' : flags.control ? '--field-background' : 'background'],
            ['color', flags.control ? '--field-color' : 'color']
          ])
            if (flags[key === 'radius' ? 'corners' : key] && Object.hasOwn(values, key))
              declarations.push(
                `${property}:${key === 'radius' ? (e.type === 'icon' ? 'var(--icon-box-radius,var(--element-radius,0px))' : `${e[key]}px`) : e[key] || (key === 'color' ? 'var(--ink)' : e.type === 'card' || e.type === 'form' ? 'var(--surface)' : 'transparent')}`
              );
          if (
            flags.corners &&
            ['radius', 'radiusMode', 'customRadius', ...cornerNames.map(([corner]) => `radius${corner}`)].some(key =>
              Object.hasOwn(values, key)
            )
          ) {
            declarations.push(
              `--element-radius:${cornerCSS(e)}`,
              `border-radius:${e.type === 'icon' ? 'var(--icon-box-radius,var(--element-radius,0px))' : cornerCSS(e)}`
            );
            if (flags.button)
              declarations.push(
                `--button-radius:${e.customRadius || e.radiusMode === 'individual' ? cornerCSS(e) : 'var(--radius-btn)'}`
              );
            if (flags.control)
              declarations.push(
                `--field-radius:${e.customRadius || e.radiusMode === 'individual' ? cornerCSS(e) : 'var(--radius-btn)'}`
              );
          }
          if (flags.button && Object.hasOwn(values, 'color'))
            declarations.push(`--button-color:${e.color || 'var(--ink)'}`);
          if (flags.button && Object.hasOwn(values, 'align'))
            declarations.push(`align-items:${{left: 'flex-start', center: 'center', right: 'flex-end'}[e.align]}`);
          if (flags.background && !flags.button && !flags.control && Object.hasOwn(values, 'background'))
            declarations.push(`--content-background:${e.background || 'var(--surface)'}`);
          const fontChanged = ['fontSize', 'fontSizeUnit'].some(key => Object.hasOwn(values, key));
          if (flags.control && fontChanged)
            declarations.push(`--field-font-size:${e.fontSize ? elementControlFontSizeCSS(e) : '1rem'}`);
          if (
            isContainer(e) &&
            ['color', 'headingColor', 'linkColor', 'linkHoverColor'].some(key => Object.hasOwn(values, key))
          )
            declarations.push(layoutTextColorStyle(e, true));
          if (declarations.length) block.push(`${selector}{${declarations.join(';')}}`);
          if (Object.hasOwn(values, 'align'))
            block.push(
              `${selector}.element-button{align-items:${{left: 'flex-start', center: 'center', right: 'flex-end'}[e.align]}}`
            );
          const heading = e.type === 'heading' || e.type === 'hero' || /^html-h[1-6]$/.test(e.type);
          if (!isContainer(e) && Object.hasOwn(values, 'color')) {
            if (heading && !e.color) {
              block.push(`${selector} :is(h1,h2,h3,h4,h5,h6){color:var(--heading,var(--ink))}`);
              if (e.type === 'hero') block.push(`${selector} .hero-description{color:var(--muted)}`);
            } else block.push(`${selector} :is(h1,h2,h3,h4,h5,h6,p){color:${e.color ? 'inherit' : 'var(--ink)'}}`);
          }
          if (flags.fontSize && fontChanged) {
            const wrapperSize = e.fontSize ? elementFontSizeCSS(e) : heading ? 'inherit' : 'var(--body-size)';
            const contentSize = e.fontSize ? elementContentFontSizeCSS(e) : heading ? 'var(--design-heading-size)' : 'var(--body-size)';
            block.push(
              `${selector}{font-size:${wrapperSize};--button-size:${e.fontSize ? elementControlFontSizeCSS(e) : 'var(--button-size-default)'}}`
            );
            block.push(
              `${selector}>:is(h1,h2,h3,h4,h5,h6,p),${selector} .hero-title{font-size:${contentSize}}`
            );
          }
          if (flags.divider && Object.keys(values).some(key => key.startsWith('line')))
            block.push(`${selector}>hr{${dividerStyle(e)}}`);
          if (flags.indicator && ['barColor', 'trackColor', 'barHeight'].some(key => Object.hasOwn(values, key)))
            block.push(
              `${selector}>.content-progress{--progress-fill:${e.barColor || 'var(--brand)'};--progress-track:${e.trackColor || 'var(--border)'};--progress-height:${distanceCSS(e, 'barHeight')}}`
            );
          if (isContainer(e))
            for (const cell of layoutCells(original, base.elements)) {
              const ownCell = cell.responsive?.[device] || {};
              const view = e.containerCells.find(c => c.slot === cell.slot) || responsiveValue(cell, device),
                area = gridArea(view, e),
                cellSelector = `${selector} .layout-cell-${e.id}-${cell.slot}`;
              const widthStyle =
                  e.type === 'grid-container'
                    ? view.cellGridWidth !== cell.cellGridWidth ||
                      view.cellGridOffset !== cell.cellGridOffset ||
                      Object.hasOwn(ownCell, 'cellGridWidth') ||
                      Object.hasOwn(ownCell, 'cellGridOffset')
                      ? gridCellWidthStyle(view, true)
                      : ''
                    : flexCellStyle(view, e) !== flexCellStyle(cell, original)
                      ? // The desktop width is an inline style on the cell; the device width must outrank it.
                        deviceEffect(flexCellStyle(view, e, true))
                      : '',
                styled = Object.keys(ownCell).some(key => key !== 'cellFlexWidth');
              if (!styled && !widthStyle) continue;
              let geometry = '';
              if (
                e.type === 'grid-container' &&
                Object.keys(ownCell).some(key => /^cell(Column|Row|Width|Height)$/.test(key))
              )
                geometry = `grid-column:${area.cellColumn}/span ${area.cellWidth}!important;grid-row:${area.cellRow}/span ${area.cellHeight}!important;z-index:${view.cellLayer};align-self:${view.cellSelf};`;
              block.push(
                `${cellSelector}{${styled ? deviceEffect(cellStyle(view)) : ''}${Object.keys(ownCell).some(key => ['cellScroll', 'cellScrollbarColor', 'cellScrollbarTrackColor'].includes(key)) ? deviceEffect(cellScrollStyle(view)) : ''}${widthStyle}${Object.keys(ownCell).some(key => key.startsWith('frame')) ? frameCSS(view, 'frame', {reset: true}) : ''}${Object.keys(ownCell).some(key => key.startsWith('margin')) ? marginCSS(view, {reset: true}) : ''}${Object.hasOwn(ownCell, 'background') ? `background:${view.background || 'transparent'};` : ''}${geometry}}`
              );
            }
          if (isContainer(e))
            for (const cell of layoutCells(original, base.elements))
              if (Object.keys(cell.responsive?.[device] || {}).some(key => Object.hasOwn(shadowFields, key))) {
                const view = e.containerCells.find(c => c.slot === cell.slot) || responsiveValue(cell, device);
                block.push(
                  `${selector} .layout-cell-${e.id}-${cell.slot}{${deviceEffect(shadowStyle(view, {reset: cell.responsive[device]}))}}`
                );
              }
          if (
            isContainer(e) &&
            (e.type === 'flex-container' || Object.keys(values).some(key => key.startsWith('container')))
          )
            block.push(`${selector}>.layout-container{${deviceEffect(containerStyle(e))}}`);
        }
      }
    // Device overrides do not inherit from each other.
    if (block.some(Boolean))
      rules.push(
        `@media ${device === 'tablet' ? '(min-width:761px) and ' : ''}(max-width:${width}px){${block.filter(Boolean).join('\n')}}`
      );
  }
  rules.push(deviceVisibilityCSS(project));
  return rules.join('\n');
}
