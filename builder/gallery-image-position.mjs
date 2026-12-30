const devices = ['desktop', 'tablet', 'mobile'];
const percent = value => Math.round(Math.max(0, Math.min(100, value)) * 100) / 100;
export function normalizeImagePositions(input) {
  const out = {};
  for (const device of devices) {
    const value = input?.[device];
    if (Number.isFinite(value?.x) && Number.isFinite(value?.y))
      out[device] = {x: percent(value.x), y: percent(value.y)};
  }
  return out;
}
export function galleryImagePosition(caption, device = 'desktop', base = {}) {
  const positions = normalizeImagePositions(caption?.imagePositions),
    order = devices.slice(0, devices.indexOf(device) + 1).reverse();
  return (
    order.map(key => positions[key]).find(Boolean) || {x: base.objectPositionX ?? 50, y: base.objectPositionY ?? 50}
  );
}
export function galleryImagePositionStyle(caption) {
  return Object.entries(normalizeImagePositions(caption?.imagePositions))
    .map(([device, p]) => `--gallery-image-${device}-position:${p.x}% ${p.y}%`)
    .join(';');
}
export function dragImagePosition({width, height, naturalWidth, naturalHeight, fit = 'cover', start, dx = 0, dy = 0}) {
  if (!(width > 0 && height > 0 && naturalWidth > 0 && naturalHeight > 0)) return {...start, movable: false};
  const contain = Math.min(width / naturalWidth, height / naturalHeight),
    scale =
      fit === 'contain'
        ? contain
        : fit === 'none'
          ? 1
          : fit === 'scale-down'
            ? Math.min(1, contain)
            : Math.max(width / naturalWidth, height / naturalHeight);
  const spaceX = fit === 'fill' ? 0 : width - naturalWidth * scale,
    spaceY = fit === 'fill' ? 0 : height - naturalHeight * scale;
  return {
    x: Math.abs(spaceX) > 0.5 ? percent(start.x + (dx / spaceX) * 100) : start.x,
    y: Math.abs(spaceY) > 0.5 ? percent(start.y + (dy / spaceY) * 100) : start.y,
    movable: Math.abs(spaceX) > 0.5 || Math.abs(spaceY) > 0.5
  };
}
