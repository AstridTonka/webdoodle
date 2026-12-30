import test from 'node:test';
import assert from 'node:assert/strict';
import {pageFilename} from '../builder/page-address.mjs';

test('page filenames transliterate names and stay unique within the filename limit',()=>{
 assert.equal(pageFilename('Über uns & Grüße!'),'ueber-uns-gruesse');
 assert.equal(pageFilename('  Café Studio  '),'cafe-studio');
 assert.equal(pageFilename('Unser Team',[{id:'a',slug:'unser-team'},{id:'b',slug:'unser-team-2'}]),'unser-team-3');
 assert.equal(pageFilename('Unser Team',[{id:'a',slug:'unser-team'}],'a'),'unser-team');
 const name='a'.repeat(60),slug=pageFilename(name,[{slug:name}]);assert.equal(slug.length,60);assert.ok(slug.endsWith('-2'));
});
