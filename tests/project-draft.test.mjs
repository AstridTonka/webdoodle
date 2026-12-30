import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,normalizeProject} from '../builder/core.mjs';
import {decodeProjectDraft,encodeProjectDraft,preferLocalDraft} from '../builder/project-draft.mjs';
import {createProjectLibrary} from '../builder/project-library.mjs';

test('local drafts read legacy projects and keep revision and project identity atomic',()=>{
 const p=newProject(),legacy=decodeProjectDraft(JSON.stringify(p),normalizeProject);assert.deepEqual(legacy.project,p);assert.equal(legacy.updatedAt,0);
 const draft=decodeProjectDraft(encodeProjectDraft(p,'project-a',200),normalizeProject);assert.equal(draft.id,'project-a');assert.equal(draft.updatedAt,200);assert.deepEqual(draft.project,p);
 assert.equal(preferLocalDraft(draft,{project:p,updatedAt:100}),true);assert.equal(preferLocalDraft(draft,{project:p,updatedAt:300}),false);assert.equal(preferLocalDraft(legacy,{project:p,updatedAt:100}),false);
 assert.equal(decodeProjectDraft(encodeProjectDraft(p,'bad/id',-1),normalizeProject).id,'');
});

test('queued archive writes retain snapshot time rather than their later execution time',async()=>{
 let clock=100;const library=createProjectLibrary({indexedDB:null,storage:null,now:()=>clock}),p=newProject();
 const first=library.save({id:'a',project:p});clock=500;await first;assert.equal((await library.get('a')).updatedAt,100);
 await library.save({id:'a',project:p,updatedAt:700});assert.equal((await library.get('a')).updatedAt,700);await library.close();
});
