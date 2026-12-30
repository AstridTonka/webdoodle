// Geometry tools need used pixel distances, while authored CSS keeps its units.
export function gapPixels(node, axis = 'column', fallback = '0px') {
  const win = node.ownerDocument.defaultView,
    style = win.getComputedStyle(node),
    value = axis === 'row' ? style.rowGap : style.columnGap;
  const parse = value =>
    String(value || '')
      .trim()
      .match(/^(-?\d+(?:\.\d+)?)(px|rem|em|vw|vh|vmin|vmax|%)?$/);
  const match = parse(value) || parse(fallback);
  if (!match) return 0;
  const amount = Number(match[1]),
    unit = match[2] || 'px',
    rect = node.getBoundingClientRect(),
    font = parseFloat(style.fontSize) || 16,
    rootFont = parseFloat(win.getComputedStyle(node.ownerDocument.documentElement).fontSize) || 16;
  const content =
    axis === 'row'
      ? Math.max(
          0,
          (node.clientHeight || rect.height) -
            (parseFloat(style.paddingTop) || 0) -
            (parseFloat(style.paddingBottom) || 0)
        )
      : Math.max(
          0,
          (node.clientWidth || rect.width) -
            (parseFloat(style.paddingLeft) || 0) -
            (parseFloat(style.paddingRight) || 0)
        );
  const factor = {
    px: 1,
    rem: rootFont,
    em: font,
    vw: win.innerWidth / 100,
    vh: win.innerHeight / 100,
    vmin: Math.min(win.innerWidth, win.innerHeight) / 100,
    vmax: Math.max(win.innerWidth, win.innerHeight) / 100,
    '%': content / 100
  }[unit];
  return Math.max(0, amount * factor);
}
