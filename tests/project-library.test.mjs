import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory} from 'fake-indexeddb';
import {createProjectLibrary} from '../builder/project-library.mjs';
import {newProject} from '../builder/core.mjs';

test('local projects retain independent snapshots, names and assets after reopening the database',async()=>{
 const indexedDB=new IDBFactory(),library=createProjectLibrary({indexedDB}),project=newProject();project.pages[0].sections[0].elements[0].text='Projekt A';project.pages[0].sections[0].elements[0].documentSrc='asset:abcdefghijk';const saving=library.save({id:'a',name:'Website A',project});project.settings.brand='Website B';await saving;await library.save({id:'b',name:'Website B',project});await library.save({id:'b',project});assert.equal((await library.list()).length,2);assert.equal((await library.get('a')).project.settings.brand,newProject().settings.brand);assert.equal((await library.get('a')).project.pages[0].sections[0].elements[0].documentSrc,'asset:abcdefghijk');assert.equal((await library.get('b')).name,'Website B');await library.close();const reopened=createProjectLibrary({indexedDB});assert.equal((await reopened.get('a')).name,'Website A');const record=await reopened.get('a');record.project.settings.brand='Uncommitted';assert.notEqual((await reopened.get('a')).project.settings.brand,'Uncommitted');await reopened.close();
});
test('fallback quota failure preserves saved projects, rejects switching flush and permits later recovery',async()=>{
 const values=new Map();let full=false;const storage={getItem:key=>values.get(key)||null,setItem(key,value){if(full)throw Error('Quota');values.set(key,value);}},library=createProjectLibrary({indexedDB:null,storage});await library.save({id:'a',name:'A',project:newProject()});full=true;await assert.rejects(library.save({id:'b',project:newProject()}),/Quota/);await assert.rejects(library.flush(),/Quota/);assert.equal(JSON.parse([...values.values()][0]).length,1);full=false;await library.save({id:'b',project:newProject()});assert.equal((await library.list()).length,2);
});
