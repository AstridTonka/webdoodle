import {googleFontFamily} from './google-fonts.mjs';
import {findCustomFont, customFontFamily} from './custom-fonts.mjs';

export const fonts = {
  modern: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  editorial: 'Georgia, "Times New Roman", serif',
  clean: 'Arial, Helvetica, sans-serif',
  mono: '"Courier New", monospace',
  custom: '"RasterCustom", ui-sans-serif, system-ui, sans-serif'
};
export function fontStack(key, s) {
  if (key === 'inherit') return fontStack(s.font, s);
  const custom = findCustomFont(key, s);
  if (custom) return `"${customFontFamily(custom.id)}", ui-sans-serif, system-ui, sans-serif`;
  const family = String(key).startsWith('google-') ? googleFontFamily(key.slice(7)) : '';
  return family ? `"${family}", ui-sans-serif, system-ui, sans-serif` : fonts[key] || fonts[s.font] || fonts.modern;
}
