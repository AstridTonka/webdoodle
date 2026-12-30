// Inline flags also work offline and on systems without flag emoji support.
const horizontal = (a, b, c) =>
  `<path fill="${a}" d="M0 0h30v6.67H0z"/><path fill="${b}" d="M0 6.67h30v6.66H0z"/><path fill="${c}" d="M0 13.33h30V20H0z"/>`;
const vertical = (a, b, c) =>
  `<path fill="${a}" d="M0 0h10v20H0z"/><path fill="${b}" d="M10 0h10v20H10z"/><path fill="${c}" d="M20 0h10v20H20z"/>`;
const flags = {
  de: horizontal('#000', '#d00', '#ffce00'),
  at: horizontal('#ed2939', '#fff', '#ed2939'),
  nl: horizontal('#ae1c28', '#fff', '#21468b'),
  fr: vertical('#002395', '#fff', '#ed2939'),
  it: vertical('#009246', '#fff', '#ce2b37'),
  es: '<path fill="#aa151b" d="M0 0h30v20H0z"/><path fill="#f1bf00" d="M0 5h30v10H0z"/>',
  pl: '<path fill="#fff" d="M0 0h30v10H0z"/><path fill="#dc143c" d="M0 10h30v10H0z"/>',
  ch: '<path fill="#d52b1e" d="M0 0h30v20H0z"/><path fill="#fff" d="M12 3h6v4h4v6h-4v4h-6v-4H8V7h4z"/>',
  gb: '<path fill="#012169" d="M0 0h30v20H0z"/><path stroke="#fff" stroke-width="5" d="m0 0 30 20M30 0 0 20"/><path stroke="#c8102e" stroke-width="2" d="m0 0 30 20M30 0 0 20"/><path stroke="#fff" stroke-width="7" d="M15 0v20M0 10h30"/><path stroke="#c8102e" stroke-width="4" d="M15 0v20M0 10h30"/>',
  us:
    '<path fill="#fff" d="M0 0h30v20H0z"/>' +
    Array.from({length: 7}, (_, i) => `<path fill="#b22234" d="M0 ${(i * 40) / 13}h30v${20 / 13}H0z"/>`).join('') +
    '<path fill="#3c3b6e" d="M0 0h13v10.77H0z"/><path fill="#fff" d="m6.5 2 1 2.3H10L8 6l.8 2.5-2.3-1.4-2.3 1.4L5 6 3 4.3h2.5z"/>',
  pt: '<path fill="#006600" d="M0 0h12v20H0z"/><path fill="#f00" d="M12 0h18v20H12z"/><circle cx="12" cy="10" r="4" fill="#ff0"/><path fill="#fff" stroke="#d00" stroke-width="1.5" d="M10 7h4v5l-2 1-2-1z"/>'
};
export function renderChromeFlag(value) {
  const body = flags[String(value).replace(/^flag:/, '')];
  return body
    ? `<svg class="chrome-flag" viewBox="0 0 30 20" width="30" height="20" aria-hidden="true" focusable="false">${body}</svg>`
    : '';
}
