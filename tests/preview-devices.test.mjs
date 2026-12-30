import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {newProject} from '../builder/core.mjs';
import {createPreview} from '../builder/preview-ui.mjs';

test('the live preview switches between desktop, tablet and mobile without closing', async () => {
  const dom = new JSDOM('<div id="modal"></div>', {url: 'http://127.0.0.1/'}),
    {window} = dom,
    doc = window.document,
    modalRoot = doc.querySelector('#modal'),
    project = newProject();
  let editorDevice = 'mobile';
  const preview = createPreview({
    window,
    document: doc,
    modalRoot,
    getProject: () => project,
    getPage: () => project.pages[0],
    getDevice: () => editorDevice,
    openModal: html => (modalRoot.innerHTML = `<div class="preview-modal">${html}</div>`),
    toast: () => {},
    localClient: {assetOptions: async () => ({}), publish: async () => 'http://127.0.0.1/p/vorschau', acceptsMessage: async () => true},
    siteCSS: '',
    runtime: ''
  });
  preview.open();
  const frame = () => modalRoot.querySelector('#preview-frame'),
    pressed = () => [...modalRoot.querySelectorAll('[data-preview-device]')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.previewDevice);
  assert.deepEqual([...modalRoot.querySelectorAll('[data-preview-device]')].map(b => b.dataset.previewDevice), ['desktop', 'tablet', 'mobile']);
  assert.equal(modalRoot.querySelector('[data-device]'), null, 'no editor device buttons (they would switch the editor)');
  assert.deepEqual(pressed(), ['mobile'], 'starts with the device of the editor');
  assert.equal(frame().style.width, '390px');
  assert.equal(modalRoot.querySelector('[data-preview-width]').textContent, '390 px');
  modalRoot.querySelector('[data-preview-device="tablet"]').click();
  assert.equal(frame().style.width, '768px');assert.deepEqual(pressed(), ['tablet']);
  modalRoot.querySelector('[data-preview-device="desktop"]').click();
  assert.equal(frame().style.width, `${project.settings.pageLayout === 'boxed' ? project.settings.pageWidth + 100 : project.settings.desktopViewport || 1120}px`);
  assert.equal(editorDevice, 'mobile', 'the editor keeps its device');
  editorDevice = 'tablet';
  preview.open();
  assert.deepEqual(pressed(), ['tablet'], 'opening again follows the editor');
  await new Promise(resolve => setTimeout(resolve, 20));
  window.close();
});
