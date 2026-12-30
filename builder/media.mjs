import {t} from './i18n.mjs';
// Uploads stay on this device. Photos are resized before project storage.
import {safeSVGData} from './core.mjs';

export const imageLimits = {photo: 25 * 1024 * 1024, logo: 8 * 1024 * 1024, svg: 2 * 1024 * 1024, pixels: 50_000_000};
export function fitImage(width, height, maxEdge, {square = false} = {}) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0)
    throw new Error(t('Das Bild hat keine gültigen Abmessungen.'));
  if (width * height > imageLimits.pixels)
    throw new Error(t('Das Bild ist zu groß zum sicheren Verarbeiten. Bitte unter 50 Megapixel verkleinern.'));
  if (square) {
    const scale = maxEdge / Math.max(width, height);
    return {
      width: maxEdge,
      height: maxEdge,
      drawWidth: Math.max(1, Math.round(width * scale)),
      drawHeight: Math.max(1, Math.round(height * scale))
    };
  }
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale))};
}
export function formatBytes(n) {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}
export function readData(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error(t('Die Datei konnte nicht gelesen werden.')));
    r.readAsDataURL(blob);
  });
}
const svgTags = new Set(
  'svg g path rect circle ellipse line polyline polygon text tspan defs lineargradient radialgradient stop clippath mask pattern use symbol title desc filter feblend fecolormatrix fecomponenttransfer fecomposite feconvolvematrix fediffuselighting fedisplacementmap fedistantlight fedropshadow feflood fefunca fefuncb fefuncg fefuncr fegaussianblur femerge femergenode femorphology feoffset fepointlight fespecularlighting fespotlight fetile feturbulence'.split(
    ' '
  )
);
const styleProperties = new Set(
  'fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset opacity color font-family font-size font-weight font-style text-anchor dominant-baseline stop-color stop-opacity clip-path mask filter display visibility paint-order vector-effect'.split(
    ' '
  )
);
function safePaint(value) {
  return (
    !/[<>]|@|\\|expression\s*\(|javascript\s*:/i.test(value) &&
    [...value.matchAll(/url\s*\(([^)]*)\)/gi)].every(m => /^\s*["']?#[\w.-]+["']?\s*$/.test(m[1]))
  );
}
export function sanitizeSVG(source) {
  if (source.length > imageLimits.svg || /<!DOCTYPE|<!ENTITY/i.test(source))
    throw new Error(t('Bitte eine SVG-Datei bis 2 MB ohne externe Dokumentdefinitionen verwenden.'));
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml'),
    root = doc.documentElement;
  if (
    doc.querySelector('parsererror') ||
    root.localName !== 'svg' ||
    root.namespaceURI !== 'http://www.w3.org/2000/svg'
  )
    throw new Error(t('Diese Datei enthält kein gültiges SVG.'));
  // Resolve common exported .class styles to presentation attributes, then remove CSS.
  for (const style of [...root.querySelectorAll('style')]) {
    for (const rule of style.textContent.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = rule[1].trim();
      if (!/^[\w.#\s,>*+~-]+$/.test(selector)) continue;
      let matches = [];
      try {
        matches = [...root.querySelectorAll(selector)];
        if (root.matches(selector)) matches.unshift(root);
      } catch {
        continue;
      }
      for (const el of matches)
        for (const declaration of rule[2].split(';')) {
          const i = declaration.indexOf(':');
          if (i < 0) continue;
          const key = declaration.slice(0, i).trim().toLowerCase(),
            value = declaration.slice(i + 1).trim();
          if (styleProperties.has(key) && safePaint(value)) el.setAttribute(key, value);
        }
    }
    style.remove();
  }
  for (const el of [root, ...root.querySelectorAll('*')]) {
    if (!svgTags.has(el.localName.toLowerCase()) || el.namespaceURI !== 'http://www.w3.org/2000/svg') {
      if (el !== root) el.remove();
      continue;
    }
    const inline = el.getAttribute('style');
    if (inline)
      for (const declaration of inline.split(';')) {
        const i = declaration.indexOf(':');
        if (i < 0) continue;
        const key = declaration.slice(0, i).trim().toLowerCase(),
          value = declaration.slice(i + 1).trim();
        if (styleProperties.has(key) && safePaint(value)) el.setAttribute(key, value);
      }
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase(),
        value = attr.value;
      if (
        name === 'style' ||
        name.startsWith('on') ||
        name === 'src' ||
        (attr.namespaceURI && !['xmlns', 'xmlns:xlink', 'xml:space'].includes(name) && attr.localName !== 'href') ||
        (attr.localName === 'href' && !/^#[\w.-]+$/.test(value)) ||
        (!['xmlns', 'xmlns:xlink'].includes(name) && !safePaint(value))
      )
        el.removeAttributeNode(attr);
    }
  }
  const walker = doc.createTreeWalker(root, 128);
  const comments = [];
  while (walker.nextNode()) comments.push(walker.currentNode);
  comments.forEach(n => n.remove());
  root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const xml = new XMLSerializer().serializeToString(root),
    bytes = new TextEncoder().encode(xml);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const data = 'data:image/svg+xml;base64,' + btoa(binary);
  if (!safeSVGData(data))
    throw new Error(
      t('Das SVG enthält nicht unterstützte aktive oder externe Inhalte. Bitte als einfache Vektorgrafik exportieren.')
    );
  return data;
}
async function decode(blob) {
  if (blob.type !== 'image/svg+xml' && globalThis.createImageBitmap) {
    try {
      return await createImageBitmap(blob, {imageOrientation: 'from-image'});
    } catch {}
  }
  const url = URL.createObjectURL(blob);
  try {
    return await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(t('Dieses Bildformat konnte nicht gelesen werden.')));
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
const toBlob = (canvas, type, quality) =>
  new Promise((resolve, reject) =>
    canvas.toBlob(
      blob => (blob ? resolve(blob) : reject(new Error(t('Das Bild konnte nicht komprimiert werden.')))),
      type,
      quality
    )
  );
// Quarter turn of a picture ("Drehen"). The picture itself is turned, so its shape, frame, crop and
// lightbox stay right. Drawings and animations would lose their nature on a canvas.
export async function rotateImage(source, turn, {fetcher = globalThis.fetch, quality = 92} = {}) {
  if (/^data:image\/(?:gif|svg\+xml)/i.test(source)) throw new Error(t('GIF- und SVG-Bilder lassen sich nur über „Neigung“ drehen.'));
  let blob;
  try {
    const response = await fetcher(source, {credentials: 'omit', signal: globalThis.AbortSignal?.timeout?.(15000)});
    if (!response.ok) throw Error();
    blob = await response.blob();
  } catch {
    throw new Error(t('Das Bild ist nur verlinkt und lässt sich nicht laden. Lade es als Datei hoch, dann kannst du es drehen.'));
  }
  if (/^image\/(?:gif|svg\+xml)/i.test(blob.type)) throw new Error(t('GIF- und SVG-Bilder lassen sich nur über „Neigung“ drehen.'));
  const bitmap = await decode(blob);
  try {
    fitImage(bitmap.width, bitmap.height, Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.height;
    canvas.height = bitmap.width;
    const context = canvas.getContext('2d');
    if (!context) throw new Error(t('Die Bildverarbeitung ist in diesem Browser nicht verfügbar.'));
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate(((turn < 0 ? -90 : 90) * Math.PI) / 180);
    context.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    return await readData(await toBlob(canvas, 'image/webp', quality / 100));
  } finally {
    bitmap.close?.();
  }
}
export async function prepareImage(file, {kind = 'photo', maxWidth = 1920, quality = 82} = {}) {
  const svg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');
  if (svg && kind === 'photo')
    throw new Error(
      t('Für Fotos bitte JPG, PNG, WebP, AVIF oder GIF verwenden. SVG wird für Logos und Icons unterstützt.')
    );
  if (!svg && !/^image\/(png|jpeg|webp|avif|gif)$/.test(file.type))
    throw new Error(t('Bitte eine unterstützte Bilddatei auswählen.'));
  const limit = svg ? imageLimits.svg : kind === 'photo' ? imageLimits.photo : imageLimits.logo;
  if (file.size > limit) throw new Error(t('Diese Datei ist zu groß. Maximal {size} pro Upload.', {size: formatBytes(limit)}));
  if (kind === 'photo' && file.type === 'image/gif')
    return {data: await readData(file), before: file.size, after: file.size, animated: true};
  let source = file,
    svgData = '';
  if (svg) {
    svgData = sanitizeSVG(await file.text());
    if (kind === 'logo')
      return {data: svgData, before: file.size, after: Math.ceil((svgData.split(',')[1].length * 3) / 4), vector: true};
    source = new Blob([new TextDecoder().decode(Uint8Array.from(atob(svgData.split(',')[1]), c => c.charCodeAt(0)))], {
      type: 'image/svg+xml'
    });
  }
  const bitmap = await decode(source);
  try {
    const size = fitImage(bitmap.width, bitmap.height, kind === 'favicon' ? 512 : kind === 'logo' ? 1200 : maxWidth, {
        square: kind === 'favicon'
      }),
      canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error(t('Die Bildverarbeitung ist in diesem Browser nicht verfügbar.'));
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    if (kind === 'favicon')
      context.drawImage(
        bitmap,
        (size.width - size.drawWidth) / 2,
        (size.height - size.drawHeight) / 2,
        size.drawWidth,
        size.drawHeight
      );
    else context.drawImage(bitmap, 0, 0, size.width, size.height);
    const candidate = await toBlob(canvas, kind === 'photo' ? 'image/webp' : 'image/png', quality / 100);
    const useOriginal =
      (kind === 'photo' || (kind === 'logo' && file.type === 'image/png')) &&
      size.width === bitmap.width &&
      size.height === bitmap.height &&
      candidate.size >= file.size;
    const result = useOriginal ? file : candidate;
    return {
      data: await readData(result),
      before: file.size,
      after: result.size,
      width: size.width,
      height: size.height,
      ...(kind === 'favicon' ? {favicon: true} : {})
    };
  } finally {
    bitmap.close?.();
  }
}
export function uploadSummary(results) {
  const before = results.reduce((n, r) => n + r.before, 0),
    after = results.reduce((n, r) => n + r.after, 0),
    saved = Math.max(0, Math.round((1 - after / before) * 100));
  const result = results[0];
  // A favicon is rendered as a 512 px PNG, which is usually larger than a small SVG source: not an "optimisation".
  if (results.length === 1 && result.favicon) return t('Browser-Symbol erstellt · {width} × {height} px', {width: result.width, height: result.height});
  if (results.length === 1 && result.vector) return t('SVG-Logo sicher übernommen · Vektorgrafik bleibt scharf.');
  if (results.length === 1 && result.animated) return t('GIF übernommen · Animation bleibt unverändert.');
  return results.length === 1 && after > before
    ? t('Bild übernommen · {size} · {width} × {height} px', {size: formatBytes(after), width: result.width, height: result.height})
    : (results.length === 1 ? t('Bild optimiert: {before} → {after}', {before: formatBytes(before), after: formatBytes(after)}) : t('Bilder optimiert: {before} → {after}', {before: formatBytes(before), after: formatBytes(after)})) +
        (saved ? ' · ' + t('{percent} % kleiner', {percent: saved}) : '') +
        (results.length === 1 ? ` · ${result.width} × ${result.height} px` : '');
}
