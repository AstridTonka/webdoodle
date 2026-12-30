import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {JSDOM} from 'jsdom';
import {applyTheme, toggleTheme, themeToggleButton, storedTheme} from '../builder/theme-mode.mjs';

const make = (systemDark = false) => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {url: 'http://127.0.0.1/'});
  dom.window.matchMedia = query => ({matches: systemDark && query.includes('dark'), addEventListener() {}});
  return dom.window.document;
};

test('editor follows the system setting until an own choice is stored', () => {
  assert.equal(applyTheme(make(true)), 'dark');
  assert.equal(applyTheme(make(false)), 'light');
  const doc = make(true);
  applyTheme(doc);
  doc.body.innerHTML = themeToggleButton(doc);
  assert.equal(doc.querySelector('[data-action="toggle-theme"]').getAttribute('aria-pressed'), 'true');
  assert.equal(toggleTheme(doc), 'light');
  assert.equal(storedTheme(doc.defaultView), 'light');
  const button = doc.querySelector('[data-action="toggle-theme"]');
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  assert.equal(button.getAttribute('aria-label'), 'Dunkles Design verwenden');
  assert.equal(button.textContent, 'dark_mode');
});

test('dark palette overrides every light editor colour and leaves the website styles alone', () => {
  const css = fs.readFileSync(new URL('../builder/studio.css', import.meta.url), 'utf8');
  const block = selector => {
    const start = css.indexOf(selector + '{');
    return css.slice(start, css.indexOf('}', start));
  };
  const names = text => [...text.matchAll(/(--ui-[a-z0-9-]+):/g)].map(match => match[1]).sort();
  const light = names(block(':root')), dark = names(block(":root[data-theme=dark]"));
  assert.ok(light.length >= 30, 'Palette vorhanden');
  assert.deepEqual(dark, light, 'jede helle Farbe hat einen dunklen Wert');
  assert.match(css, /prefers-color-scheme:\s*dark/);
  // Website output never depends on the editor palette.
  assert.doesNotMatch(fs.readFileSync(new URL('../builder/site.css', import.meta.url), 'utf8'), /--ui-/);
});
