import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createLocalClient} from '../scripts/online/client.mjs';
import {createProjectLibrary} from '../builder/project-library.mjs';
import {createBackupUI} from '../builder/backup-ui.mjs';
import {newProject} from '../builder/core.mjs';
import {importLimits} from '../builder/project-import.mjs';

test('online preview uses a fresh opaque sandbox and an authenticated one-use channel', async () => {
  const {window} = new JSDOM('<iframe sandbox="allow-same-origin allow-scripts"></iframe>');
  const frame = window.document.querySelector('iframe');
  const client = createLocalClient(), sent = [];
  const ready = client.mount(frame, 'private example');
  assert.equal(frame.getAttribute('sandbox'), 'allow-scripts');
  const nonce = new URL(frame.src).hash.slice(1);
  assert.match(nonce, /^[a-f0-9-]{36}$/);
  const event = {origin: 'null', source: frame.contentWindow, data: nonce, ports: [{postMessage: value => sent.push(value), close() {}}]};
  const post = overrides => {
    const message = new window.Event('message');
    Object.assign(message, event, overrides);
    window.dispatchEvent(message);
  };
  post({origin: 'https://example.org'});
  post({source: window});
  post({data: 'stale'});
  assert.deepEqual(sent, []);
  post({});
  await ready;
  post({});
  assert.deepEqual(sent, ['private example']);
  assert.ok(client.acceptsMessage(event, frame));
  assert.ok(!client.acceptsMessage({...event, source: window}, frame));
  assert.ok(!client.acceptsMessage({...event, origin: 'https://example.org'}, frame));
  assert.equal(client.backup, undefined);
  window.close();
});

test('exceeding the import budget preserves the previous browser project and prevents a file write', async () => {
  const project = newProject('blank'), library = createProjectLibrary({indexedDB: null, storage: null});
  await library.save({id: 'demo', project});
  project.extra = Array(importLimits.nodes + 1).fill(0);
  assert.throws(() => library.save({id: 'demo', project}), /Projektstruktur/);
  assert.deepEqual((await library.get('demo')).project, newProjectSnapshot(project));
  let written = false, message;
  const ui = createBackupUI({
    window: {Blob}, getProject: () => project, getProjectID: () => 'demo', isUploadBusy: () => false,
    beforeSave() {}, localClient: createLocalClient(), toast: value => { message = value; },
    projectFiles: {async save({serialize}) { await serialize(); written = true; }}
  });
  await ui.saveProject();
  assert.equal(written, false);
  assert.match(message, /Projektstruktur/);

  function newProjectSnapshot({extra, ...before}) { return before; }
});
