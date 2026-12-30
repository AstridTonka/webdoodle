// Reads the pixel size from the header of an embedded image, without decoding the picture.
const ascii = (bytes, start, end) => String.fromCharCode(...bytes.subarray(start, end));
function svgSize(bytes) {
  const tag = new TextDecoder().decode(bytes.subarray(0, 20000)).match(/<svg\b[^>]*>/i)?.[0] || '',
    box = tag.match(/\sviewBox\s*=\s*["']\s*([^"']+)/i)?.[1].trim().split(/[\s,]+/).map(Number),
    length = name => Number(tag.match(new RegExp(`\\s${name}\\s*=\\s*["']([\\d.]+)(?:px)?["']`, 'i'))?.[1]);
  return length('width') > 0 && length('height') > 0 ? [length('width'), length('height')] : box?.length === 4 ? [box[2], box[3]] : null;
}
function jpegSize(bytes, view) {
  for (let at = 2; at + 9 < bytes.length && bytes[at] === 0xff; ) {
    const marker = bytes[at + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [view.getUint16(at + 7), view.getUint16(at + 5)];
    // EXIF can turn the picture on its side; leave those without a size rather than give a wrong one.
    if (marker === 0xe1 && ascii(bytes, at + 4, at + 8) === 'Exif') return null;
    at += 2 + view.getUint16(at + 2);
  }
  return null;
}
function webpSize(bytes, view) {
  const kind = ascii(bytes, 12, 16),
    u24 = at => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
  if (kind === 'VP8X') return [u24(24) + 1, u24(27) + 1];
  if (kind === 'VP8 ') return [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff];
  if (kind === 'VP8L') {
    const bits = view.getUint32(21, true);
    return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
  }
  return null;
}
export function imageDimensions(bytes, extension) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let size = null;
  try {
    if (extension === 'svg') size = svgSize(bytes);
    else if (extension === 'png' && ascii(bytes, 12, 16) === 'IHDR') size = [view.getUint32(16), view.getUint32(20)];
    else if (extension === 'gif' && ascii(bytes, 0, 3) === 'GIF') size = [view.getUint16(6, true), view.getUint16(8, true)];
    else if (extension === 'jpg') size = jpegSize(bytes, view);
    else if (extension === 'webp') size = webpSize(bytes, view);
  } catch {
    return null;
  }
  return size?.every(value => Number.isFinite(value) && value > 0) ? size : null;
}
// Reserves the space of pictures that load later, so the page does not move while scrolling or jumping to an anchor.
// `:where` has no weight: every size chosen in the editor wins. `auto` keeps the real proportions once loaded.
export function imageRatioCSS(files, html) {
  return Object.entries(files)
    .map(([path, bytes]) => {
      const extension = path.match(/^assets\/images\/[\w.-]+\.(\w+)$/)?.[1],
        size = extension && bytes instanceof Uint8Array && html.includes(`src="${path}"`) && imageDimensions(bytes, extension);
      return size ? `:where(img[src$="${path}"]) {\n  aspect-ratio: auto ${size[0]} / ${size[1]};\n}` : '';
    })
    .filter(Boolean)
    .join('\n\n');
}
