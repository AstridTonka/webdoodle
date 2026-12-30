import {imageFilterStyle} from './image-filters.mjs';
import {hasTextEffects, textEffectStyle} from './text-effects.mjs';
import {htmlDefinition} from './html-elements.mjs';
import {elementTextCaseStyle, elementFontSizeCSS, elementControlFontSizeCSS} from './typography.mjs';
import {hexColor} from './colors.mjs';
import {cornerCSS} from './corners.mjs';
import {isContainer, layoutTextColorStyle} from './layout-containers.mjs';
import {frameCSS, paddingCSS, marginCSS} from './box-model.mjs';
import {spacerStyle} from './spacer.mjs';
import {shadowStyle, mediaStyle} from './visual-effects.mjs';
import {mediaPlayerStyle} from './media-player.mjs';
import {contentStyle} from './content-blocks.mjs';
import {newsStyle} from './news.mjs';
import {formAreaStyle} from './form-area.mjs';
import {elementHeightStyle} from './element-height.mjs';

// Describe the rendered content, rather than offering every CSS control on its wrapper.
export function elementStyleCapabilities(e) {
  const tag = htmlDefinition(e.type)?.tag;
  if (e.type === 'pdf') return {corners: true};
  if (e.type === 'download')
    return {button: true, background: true, color: true, fontSize: true, corners: true, align: true};
  if (e.type === 'icon') return {background: true, color: true, padding: true, corners: true, align: true};
  if (isContainer(e)) return {container: true, color: true, background: true, padding: true, corners: true};
  if (e.type === 'html-hr') return {divider: true};
  if (e.type === 'text' && e.textMode === 'html') return {background: true, padding: true, corners: true};
  if (e.type === 'spacer' || e.type === 'input-hidden' || ['br', 'wbr'].includes(tag)) return {};
  if (['progress', 'meter'].includes(tag)) return {indicator: true, color: true, fontSize: true, align: true};
  if (e.type === 'button' || tag === 'button' || /^input-(submit|reset|button)$/.test(e.type))
    return {button: true, background: true, color: true, fontSize: true, corners: true, align: true};
  if (e.type === 'image' && e.imageCaptionEnabled) return {corners: true, color: true, fontSize: true, align: true};
  const visual =
    e.type === 'image' ||
    e.type === 'slider' ||
    e.type === 'scene' ||
    [
      'picture',
      'svg',
      'video',
      'audio',
      'iframe',
      'canvas',
      'embed',
      'object',
      'source',
      'track',
      'map',
      'area'
    ].includes(tag) ||
    e.type === 'input-image';
  if (visual) return {corners: tag !== 'audio', background: e.type === 'scene'};
  if (/^input-(checkbox|radio|range|color|file)$/.test(e.type)) return {color: true, fontSize: true};
  const control = tag === 'input' || ['textarea', 'select', 'option', 'optgroup', 'datalist'].includes(tag);
  if (control) return {control: true, background: true, color: true, fontSize: true, corners: true};
  return {background: true, color: true, padding: true, corners: true, fontSize: true, align: true};
}

export function elementBoxStyle(e, settings) {
  if (e.type === 'spacer') return spacerStyle(e) + marginCSS(e) + shadowStyle(e);
  const flags = elementStyleCapabilities(e),
    styles = [newsStyle(e), mediaPlayerStyle(e, settings), contentStyle(e), formAreaStyle(e), elementHeightStyle(e)];
  if (flags.fontSize) styles.push(elementTextCaseStyle(e.textCase));
  if (hasTextEffects(e)) styles.push(textEffectStyle(e));
  if (flags.background && e.background) {
    styles.push(
      `${flags.button ? '--button-fill' : flags.control ? '--field-background' : 'background'}:${hexColor(e.background)}`
    );
    if (!flags.button && !flags.control) styles.push(`--content-background:${hexColor(e.background)}`);
  }
  if (flags.color && e.color) {
    styles.push(`color:${hexColor(e.color)}`);
    if (flags.button) styles.push(`--button-color:${hexColor(e.color)}`);
    if (flags.control) styles.push(`--field-color:${hexColor(e.color)}`);
  }
  if (flags.container) styles.push(layoutTextColorStyle(e));
  if (flags.padding) styles.push(`padding:${paddingCSS(e)}`);
  styles.push(
    marginCSS(e),
    shadowStyle(e, {surface: flags.button || flags.control}),
    mediaStyle(e),
    imageFilterStyle(e)
  );
  if (flags.background)
    styles.push(frameCSS(e, 'frame', {variable: flags.button ? 'button-frame' : flags.control ? 'field-frame' : ''}));
  if (flags.corners) {
    styles.push(`--element-radius:${cornerCSS(e)}`);
    if (!flags.button && !flags.control)
      styles.push(
        `border-radius:${e.type === 'icon' ? 'var(--icon-box-radius,var(--element-radius,0px))' : cornerCSS(e)}`
      );
    if ((flags.button || flags.control) && (e.customRadius || e.radiusMode === 'individual'))
      styles.push(`${flags.button ? '--button-radius' : '--field-radius'}:${cornerCSS(e)}`);
  }
  if (flags.align) {
    const align = ['left', 'center', 'right'].includes(e.align) ? e.align : 'left';
    styles.push(`text-align:${align}`);
    if (flags.button) styles.push(`align-items:${{left: 'flex-start', center: 'center', right: 'flex-end'}[align]}`);
  }
  if (flags.fontSize && e.fontSize) {
    const size = elementFontSizeCSS(e),
      control = elementControlFontSizeCSS(e);
    styles.push(`font-size:${size}`, `--button-size:${control}`);
    if (flags.control) styles.push(`--field-font-size:${control}`);
  }
  return (
    styles
      .filter(Boolean)
      .map(style => style.replace(/;+$/, ''))
      .join(';') + (styles.some(Boolean) ? ';' : '')
  );
}
