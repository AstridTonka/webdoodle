import test from 'node:test';
import assert from 'node:assert/strict';
import {websiteBasename} from '../builder/project-files.mjs';

test('website filenames use the company name and normalize unsafe characters',()=>{
 assert.equal(websiteBasename('Meine Testfirma'),'meine-testfirma-website');
 assert.equal(websiteBasename(' Müller & Söhne / Größe GmbH '),'mueller-soehne-groesse-gmbh-website');
 assert.equal(websiteBasename('Café Design'),'cafe-design-website');
 assert.equal(websiteBasename('../Firma: Test?'),'firma-test-website');
 assert.equal(websiteBasename(''),'firmenname-website');
 assert.equal(websiteBasename(' / '),'firmenname-website');
 assert.ok(websiteBasename('A'.repeat(200)).length<=108);
});
