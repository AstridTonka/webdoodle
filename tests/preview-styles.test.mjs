import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {newProject, makeElement, makeSection, normalizeProject, makeHTML} from '../builder/core.mjs';
import {ensureCell} from '../builder/layout-containers.mjs';
import {moveInlineStyles} from '../builder/export-format.mjs';

test('moving inline styles keeps scripts, shares equal styles and scopes the surrounding area', () => {
  const {html, css} = moveInlineStyles(
    '<div class="site-surround" style="background:red"><div id="website-root" class="site-root" style="--a:1"><p style="color:red">x</p><script>var s="<b style=\\"x\\">";</script><span style="color:red">y</span></div></div>'
  );
  assert.doesNotMatch(html.replace(/<script[\s\S]*?<\/script>/, ''), /style=/);
  assert.match(html, /<script>var s="<b style=\\"x\\">";<\/script>/);
  assert.match(html, /<p class="raster-style-3">x<\/p>.*<span class="raster-style-3">y<\/span>/s);
  assert.match(css, /^\.raster-style-1\{background:red\}$/m);
  assert.match(css, /#website-root\.raster-style-2,#website-root \.raster-style-2\{--a:1\}/);
});

test('the preview page has no inline styles and orders their rules like the export', () => {
  const p = newProject(),
    flex = makeElement('flex-container', {containerColumns: 2});
  p.pages[0].sections = [makeSection('Spalten', {elements: [flex, makeElement('text', {parentId: flex.id, slot: 0, text: 'Eule'}), makeElement('text', {parentId: flex.id, slot: 1, text: 'Text'})]})];
  ensureCell(flex, 0).cellFlexWidth = 42;
  ensureCell(flex, 1).cellFlexWidth = 58;
  const project = normalizeProject(p),
    preview = makeHTML(project, project.pages[0], '.base{}', '', {externalStyles: true}),
    doc = new JSDOM(preview).window.document,
    style = doc.querySelector('style').textContent;
  assert.equal(doc.querySelectorAll('body [style]').length, 0);
  // Element rules follow the base styles and come before the tablet/mobile rules, as in styles.css.
  const base = style.indexOf('.base{}'),
    element = style.indexOf('.raster-style-'),
    mobile = style.indexOf('(max-width:760px)');
  assert.ok(base >= 0 && element > base && mobile > element);
  // The editor canvas keeps inline styles for instant updates.
  assert.ok(new JSDOM(makeHTML(project, project.pages[0], '', '')).window.document.querySelectorAll('body [style]').length > 0);
});

test('website CSS hooks use classes instead of inline style attributes', async () => {
  const {renderHTMLEmbed} = await import('../builder/html-embed.mjs');
  assert.match(renderHTMLEmbed({type: 'embed', embedRatio: '16/9', htmlContent: '<p>x</p>'}), /class="content-html-embed has-ratio"/);
  assert.match(renderHTMLEmbed({type: 'embed', htmlContent: '<p>x</p>'}), /class="content-html-embed"/);
  const p = newProject(),
    flex = makeElement('flex-container', {containerColumns: 2});
  p.pages[0].sections = [makeSection('Spalten', {elements: [flex]})];
  ensureCell(flex, 0).cellDirection = 'row';
  const project = normalizeProject(p),
    doc = new JSDOM(makeHTML(project, project.pages[0], '', '', {externalStyles: true})).window.document,
    cells = [...doc.querySelectorAll('.layout-cell')];
  assert.equal(cells.length, 2);
  assert.ok(cells[0].classList.contains('cell-row'));
  assert.ok(!cells[1].classList.contains('cell-row'));
  // The exported stylesheet must not depend on style attributes the export removes.
  const {readFileSync} = await import('node:fs');
  assert.doesNotMatch(readFileSync(new URL('../builder/site.css', import.meta.url), 'utf8').replace(/\.element-button\[style\*="text-align:(center|right)"\]/g, ''), /\[style\*=/);
});
