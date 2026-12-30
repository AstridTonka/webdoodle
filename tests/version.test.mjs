import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {studioVersion} from '../builder/version.mjs';
const text = name => readFile(new URL('../' + name, import.meta.url), 'utf8');
test('Studio, package.json und Changelog nennen dieselbe Version', async () => {
  assert.equal(JSON.parse(await text('package.json')).version, studioVersion);
  assert.equal(JSON.parse(await text('package-lock.json')).version, studioVersion);
  assert.ok((await text('CHANGELOG.md')).includes(`## ${studioVersion}`));
});
