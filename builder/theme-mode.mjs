import {t} from './i18n.mjs';
// Light or dark editor theme. Without a choice of its own, the editor follows the system setting.
// The colors live in assets/scss/builder/_studio-tokens.scss; only data-theme is set here.
const storageKey = 'webdoodle-theme';

export function storedTheme(win = globalThis) {
  try {
    const value = win.localStorage?.getItem(storageKey);
    return value === 'dark' || value === 'light' ? value : '';
  } catch {
    return '';
  }
}
export const systemTheme = (win = globalThis) =>
  win.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
export const currentTheme = (doc = document) => (doc.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

const toggleState = theme =>
  theme === 'dark'
    ? {icon: 'light_mode', label: t('Helles Design verwenden')}
    : {icon: 'dark_mode', label: t('Dunkles Design verwenden')};

export function themeToggleButton(doc = document) {
  const theme = currentTheme(doc),
    {icon, label} = toggleState(theme);
  return `<button type="button" class="btn btn-quiet theme-toggle" data-action="toggle-theme" title="${label}" aria-label="${label}" aria-pressed="${theme === 'dark'}"><span class="material-icons-outlined" aria-hidden="true">${icon}</span></button>`;
}
function syncToggles(doc) {
  const theme = currentTheme(doc),
    {icon, label} = toggleState(theme);
  for (const button of doc.querySelectorAll('[data-action="toggle-theme"]')) {
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(theme === 'dark'));
    const symbol = button.querySelector('.material-icons-outlined');
    if (symbol) symbol.textContent = icon;
  }
}
export function applyTheme(doc = document, theme = storedTheme(doc.defaultView) || systemTheme(doc.defaultView)) {
  doc.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
  syncToggles(doc);
  return doc.documentElement.dataset.theme;
}
export function toggleTheme(doc = document) {
  const next = currentTheme(doc) === 'dark' ? 'light' : 'dark';
  try {
    doc.defaultView.localStorage.setItem(storageKey, next);
  } catch {
    // Without storage the choice simply lasts until the page is reloaded.
  }
  return applyTheme(doc, next);
}
// Follows a changed system setting as long as no own choice was made.
export function watchSystemTheme(doc = document) {
  const query = doc.defaultView.matchMedia?.('(prefers-color-scheme: dark)');
  query?.addEventListener?.('change', () => {
    if (!storedTheme(doc.defaultView)) applyTheme(doc);
  });
}
// The editor logo in both variants; CSS shows the one that fits the current design.
export const brandLogo = () =>
  '<img class="brand-logo-light" src="img/logo-webdoodle.svg" alt="webdoodle" width="500" height="100">' +
  '<img class="brand-logo-dark" src="img/logo-webdoodle_invers.svg" alt="webdoodle" width="500" height="100">';
