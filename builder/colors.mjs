const limit = (value, min, max) => Math.min(max, Math.max(min, value));
const byte = value => Math.round(limit(value, 0, 255));
const hexByte = value => byte(value).toString(16).padStart(2, '0');
export function parseColor(value) {
  const text = String(value ?? '').trim();
  if (text.toLowerCase() === 'transparent') return {r: 0, g: 0, b: 0, a: 0};
  const hex = text.match(/^#([a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/i);
  if (hex) {
    const full = hex[1].length < 5 ? [...hex[1]].map(c => c + c).join('') : hex[1];
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
      a: full.length === 8 ? parseInt(full.slice(6), 16) / 255 : 1
    };
  }
  const rgba = text.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*((?:\d+(?:\.\d*)?|\.\d+)%?))?\s*\)$/i
  );
  if (!rgba) return null;
  const [r, g, b] = rgba.slice(1, 4).map(Number),
    a = rgba[4] === undefined ? 1 : parseFloat(rgba[4]) / (rgba[4].endsWith('%') ? 100 : 1);
  return [r, g, b].some(c => c > 255) || a > 1 || a < 0 ? null : {r, g, b, a};
}
export function hexColor(value, fallback = '#7160e8') {
  const rgba = typeof value === 'object' && value ? value : parseColor(value);
  if (!rgba) return fallback;
  return `#${hexByte(rgba.r)}${hexByte(rgba.g)}${hexByte(rgba.b)}${rgba.a < 1 ? hexByte(rgba.a * 255) : ''}`;
}
export function rgbHex(value, fallback = '#7160e8') {
  const rgba = parseColor(value) || parseColor(fallback);
  return hexColor({...rgba, a: 1});
}
export function formatColor(value, format = 'hex') {
  const rgba = parseColor(value);
  if (!rgba) return '';
  if (format === 'hsla') {
    const {h, s, v} = toHSV(value),
      l = v * (1 - s / 2),
      saturation = l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l);
    return `hsla(${Math.round(h) % 360}, ${Math.round(saturation * 100)}%, ${Math.round(l * 100)}%, ${Math.round(rgba.a * 1000) / 1000})`;
  }
  return format === 'rgba'
    ? `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${Math.round(rgba.a * 1000) / 1000})`
    : hexColor(rgba);
}
// What people type or paste: everything parseColor knows plus HSL(A). Returns a stored value or ''.
export function readColorInput(value) {
  const text = String(value ?? '').trim();
  if (parseColor(text)) return hexColor(text);
  const hsla = text.match(
    /^hsla?\(\s*(\d+(?:\.\d+)?)(?:deg)?\s*[,\s]\s*(\d+(?:\.\d+)?)%\s*[,\s]\s*(\d+(?:\.\d+)?)%(?:\s*[,/]\s*((?:\d+(?:\.\d*)?|\.\d+)%?))?\s*\)$/i
  );
  if (!hsla) return '';
  const h = Number(hsla[1]),
    s = Number(hsla[2]) / 100,
    l = Number(hsla[3]) / 100,
    a = hsla[4] === undefined ? 1 : parseFloat(hsla[4]) / (hsla[4].endsWith('%') ? 100 : 1);
  if (h > 360 || s > 1 || l > 1 || a > 1) return '';
  const v = l + s * Math.min(l, 1 - l);
  return fromHSV({h, s: v === 0 ? 0 : 2 * (1 - l / v), v, a});
}
export function withAlpha(value, alpha) {
  return hexColor({...parseColor(value), a: limit(alpha, 0, 1)});
}
export function compositeColor(value, background = '#ffffff') {
  const fg = parseColor(value) || parseColor('#ffffff'),
    bg = parseColor(background) || parseColor('#ffffff');
  const under = {
    r: bg.r * bg.a + 255 * (1 - bg.a),
    g: bg.g * bg.a + 255 * (1 - bg.a),
    b: bg.b * bg.a + 255 * (1 - bg.a)
  };
  return hexColor({
    r: fg.r * fg.a + under.r * (1 - fg.a),
    g: fg.g * fg.a + under.g * (1 - fg.a),
    b: fg.b * fg.a + under.b * (1 - fg.a),
    a: 1
  });
}
export function mixColor(a, b, amount) {
  const x = parseColor(a),
    y = parseColor(b);
  return hexColor({
    r: x.r * amount + y.r * (1 - amount),
    g: x.g * amount + y.g * (1 - amount),
    b: x.b * amount + y.b * (1 - amount),
    a: x.a * amount + y.a * (1 - amount)
  });
}
export function toHSV(value) {
  const {r, g, b, a} = parseColor(value),
    [red, green, blue] = [r, g, b].map(c => c / 255),
    max = Math.max(red, green, blue),
    min = Math.min(red, green, blue),
    d = max - min;
  let h =
    d === 0 ? 0 : max === red ? ((green - blue) / d) % 6 : max === green ? (blue - red) / d + 2 : (red - green) / d + 4;
  return {h: (h * 60 + 360) % 360, s: max === 0 ? 0 : d / max, v: max, a};
}
export function fromHSV({h, s, v, a = 1}) {
  const hue = ((h % 360) + 360) % 360,
    c = v * s,
    x = c * (1 - Math.abs(((hue / 60) % 2) - 1)),
    m = v - c;
  const [r, g, b] =
    hue < 60
      ? [c, x, 0]
      : hue < 120
        ? [x, c, 0]
        : hue < 180
          ? [0, c, x]
          : hue < 240
            ? [0, x, c]
            : hue < 300
              ? [x, 0, c]
              : [c, 0, x];
  return hexColor({r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255, a});
}

export function contrastText(hex, background = '#ffffff') {
  const c = compositeColor(hex, background)
      .slice(1)
      .match(/../g)
      .map(v => parseInt(v, 16) / 255)
      .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)),
    l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return (l + 0.05) / 0.05 >= 1.05 / (l + 0.05) ? '#171923' : '#ffffff';
}
