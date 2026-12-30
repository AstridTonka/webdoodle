// Responsive images for the website export: additional image sizes plus srcset/sizes.
// The variants are only created during export in the browser (canvas). Without variants the HTML stays unchanged.
import {scan} from './export-names.mjs';
import {responsiveSection, hasResponsiveGrid} from './responsive.mjs';

export const responsiveImageWidths = [480, 800, 1200, 1600];
// Keys whose images are output as <img>. Backgrounds, logos and icons are left out.
const photoKeys = new Set(['src', 'hoverSrc', 'image', 'textImage']),
  photoArrays = new Set(['slides']);
const raster = /^data:image\/(?:png|jpeg|webp|avif);base64,/i;

const dataToBlob = data => {
  const [head, body] = data.split(','),
    bytes = Uint8Array.from(atob(body), c => c.charCodeAt(0));
  return new Blob([bytes], {type: head.slice(5, head.indexOf(';'))});
};
const measureBlob = async blob => {
  const bitmap = await createImageBitmap(blob);
  try {
    return bitmap.width;
  } finally {
    bitmap.close?.();
  }
};

// Map: Original-Daten-URI -> {width, variants:[{width,data}]}
export async function createImageVariants(
  project,
  {
    prepare,
    measure = measureBlob,
    widths = responsiveImageWidths,
    quality = project.settings?.imageQuality || 82,
    onProgress = () => {}
  } = {}
) {
  const sources = new Set();
  const visit = object => {
    if (!object || typeof object !== 'object') return;
    for (const [key, value] of Object.entries(object)) {
      if (photoKeys.has(key) && typeof value === 'string' && raster.test(value)) sources.add(value);
      else if (photoArrays.has(key) && Array.isArray(value))
        value.forEach((item, index) => {
          if (typeof item === 'string' && raster.test(item) && object.slideCaptions?.[index]?.kind !== 'video')
            sources.add(item);
        });
      else if (value && typeof value === 'object') visit(value);
    }
  };
  visit(project);
  const result = new Map();
  let done = 0;
  for (const source of sources) {
    try {
      const blob = dataToBlob(source),
        width = await measure(blob),
        variants = [];
      // Only clearly smaller sizes are worth it.
      for (const target of widths.filter(target => target < width * 0.9)) {
        const variant = await prepare(blob, {kind: 'photo', maxWidth: target, quality});
        if (
          variant?.data &&
          variant.width &&
          variant.width < width &&
          !variants.some(item => item.width === variant.width)
        )
          variants.push({width: variant.width, data: variant.data});
      }
      if (variants.length) result.set(source, {width, variants});
    } catch {
      /* Unlesbare Bilder bleiben ohne Varianten. */
    }
    onProgress(++done, sources.size);
  }
  return result;
}

const pct = span => Math.round((Math.min(12, Math.max(1, span)) / 12) * 1000) / 10;
// sizes describes how wide the image is shown per device; when in doubt, rather larger.
export function imageSizes(project, section, element) {
  const s = project.settings || {},
    px = s.contentWidthUnit === 'px' ? Number(s.contentWidth) || 1240 : 1240,
    width = s.pageLayout === 'boxed' ? Math.min(px, Number(s.pageWidth) || px) : px;
  let top = element;
  const byId = new Map(section.elements.map(e => [e.id, e]));
  for (let i = 0; top?.parentId && i < 20; i++) top = byId.get(top.parentId) || null;
  if (!top) return `(max-width: 760px) 100vw, ${width}px`;
  const span = device => responsiveSection(section, device).elements.find(e => e.id === top.id)?.span || 12;
  const mobile = hasResponsiveGrid(section, 'mobile') ? pct(span('mobile')) : 100,
    tablet = pct(span('tablet')),
    desktop = pct(span('desktop'));
  return [
    `(max-width: 760px) ${mobile}vw`,
    `(max-width: 1024px) ${tablet}vw`,
    `(max-width: ${width}px) ${desktop}vw`,
    `${Math.ceil((width * desktop) / 100)}px`
  ].join(', ');
}

// Adds srcset and sizes to <img src="data:…"> with existing variants (before the media are moved out).
export function addImageSrcset(html, project, page, variants) {
  if (!variants?.size) return html;
  const elements = new Map();
  for (const section of page.sections) for (const e of section.elements) elements.set(e.id, {section, element: e});
  const edits = [];
  for (const node of scan(html)) {
    if (node.name !== 'img') continue;
    const tag = html.slice(node.start, node.tagEnd),
      src = /\ssrc="([^"]+)"/.exec(tag)?.[1];
    const entry = src && variants.get(src);
    if (!entry || /\ssrcset=/.test(tag)) continue;
    let owner = null;
    for (let current = node.parent; current && !owner; current = current.parent) {
      const id = current.classes.map(c => /^raster-element-(.+)$/.exec(c)?.[1]).find(Boolean);
      if (id) owner = elements.get(id);
    }
    const sizes = owner ? imageSizes(project, owner.section, owner.element) : '100vw';
    const srcset = [`${src} ${entry.width}w`, ...entry.variants.map(v => `${v.data} ${v.width}w`)].join(', ');
    edits.push({at: node.tagEnd, text: ` srcset="${srcset}" sizes="${sizes}"`});
  }
  for (const edit of edits.sort((a, b) => b.at - a.at)) html = html.slice(0, edit.at) + edit.text + html.slice(edit.at);
  return html;
}

// Dateiname einer Variante neben dem Original: assets/images/image-001.webp -> assets/images/image-001-480w.webp
export const variantPath = (path, width, data) =>
  path.replace(/\.[a-z0-9]+$/i, '') +
  `-${width}w.` +
  ({'image/jpeg': 'jpg', 'image/png': 'png', 'image/avif': 'avif'}[/^data:([^;]+)/.exec(data)?.[1]] || 'webp');
