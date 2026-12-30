import {t} from './i18n.mjs';
// Shared by rendering and font collection so preview and export use the same icons.
export const chromeFlags = [
  ['de', 'Deutsch · Deutschland'],
  ['at', 'Deutsch · Österreich'],
  ['ch', 'Deutsch · Schweiz'],
  ['gb', 'English · UK'],
  ['us', 'English · USA'],
  ['fr', 'Français'],
  ['es', 'Español'],
  ['it', 'Italiano'],
  ['nl', 'Nederlands'],
  ['pl', 'Polski'],
  ['pt', 'Português']
].map(([id, label]) => ['flag:' + id, label]);
export const chromeLinkIcons = [
  ['auto', t('Automatisch erkennen')],
  ['none', t('Kein Icon')],
  ...[
    ['instagram', 'Instagram'],
    ['facebook', 'Facebook'],
    ['linkedin', 'LinkedIn'],
    ['youtube', 'YouTube'],
    ['whatsapp', 'WhatsApp'],
    ['pinterest', 'Pinterest'],
    ['tiktok', 'TikTok'],
    ['twitter', 'X / Twitter'],
    ['github', 'GitHub'],
    ['vimeo-v', 'Vimeo'],
    ['spotify', 'Spotify'],
    ['telegram', 'Telegram']
  ].map(([name, label]) => ['awesome:brands:' + name, label]),
  ['mail', t('E-Mail')],
  ['phone', t('Telefon')],
  ['external', 'Website / Link'],
  ['file', t('Seite')],
  ...chromeFlags
];
const hosts = [
  ['instagram.com', 'instagram'],
  ['facebook.com', 'facebook'],
  ['fb.com', 'facebook'],
  ['linkedin.com', 'linkedin'],
  ['youtube.com', 'youtube'],
  ['youtu.be', 'youtube'],
  ['wa.me', 'whatsapp'],
  ['whatsapp.com', 'whatsapp'],
  ['pinterest.com', 'pinterest'],
  ['tiktok.com', 'tiktok'],
  ['twitter.com', 'twitter'],
  ['x.com', 'twitter'],
  ['github.com', 'github'],
  ['vimeo.com', 'vimeo-v'],
  ['spotify.com', 'spotify'],
  ['t.me', 'telegram'],
  ['telegram.me', 'telegram']
];
export const normalizeChromeLinkIcon = value => (chromeLinkIcons.some(([id]) => id === value) ? value : 'auto');
export function chromeLinkIcon(entry) {
  const selected = normalizeChromeLinkIcon(entry.icon);
  if (selected === 'none') return '';
  if (selected !== 'auto') return selected;
  const href = String(entry.href || '');
  if (!href) return '';
  if (/^mailto:/i.test(href)) return 'mail';
  if (/^tel:/i.test(href)) return 'phone';
  try {
    const host = new URL(href).hostname.toLowerCase(),
      brand = hosts.find(([domain]) => host === domain || host.endsWith('.' + domain));
    if (brand) return 'awesome:brands:' + brand[1];
  } catch {}
  return /^https?:/i.test(href) ? 'external' : 'file';
}
