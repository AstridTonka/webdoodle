import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp,mkdir,writeFile,symlink,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createStaticServer} from '../scripts/serve.mjs';
import {editorCSP} from '../scripts/static-server.mjs';

test('local server restricts hosts, methods, private files and symlink escapes',async t=>{
 const workspace=path.resolve(fileURLToPath(new URL('../',import.meta.url))),temporary=path.join(workspace,'.tmp');await mkdir(temporary,{recursive:true});
 const fixture=await mkdtemp(path.join(temporary,'server-security-')),root=path.join(fixture,'public');
 t.after(async()=>{if(!path.resolve(fixture).startsWith(temporary+path.sep))throw Error('Unsafe test cleanup');await rm(fixture,{recursive:true,force:true});});
 await mkdir(path.join(root,'builder'),{recursive:true});await mkdir(path.join(fixture,'private'));await writeFile(path.join(root,'index.html'),'<h1>Studio</h1>');await writeFile(path.join(root,'builder','app.mjs'),'export const ready=true;');await writeFile(path.join(fixture,'private','secret.json'),'PRIVATE');
 const server=createStaticServer({root});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
 const request=(pathname,headers={},method='GET')=>new Promise((resolve,reject)=>{const req=http.request({hostname:'127.0.0.1',port:server.address().port,path:pathname,headers,method,agent:false},res=>{let body='';res.setEncoding('utf8');res.on('data',chunk=>body+=chunk);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body}));});req.on('error',reject);req.end();});
 const index=await request('/');assert.equal(index.status,200);assert.match(index.body,/Studio/);assert.equal(index.headers['x-content-type-options'],'nosniff');assert.equal(index.headers['content-security-policy'],editorCSP);assert.ok(!editorCSP.includes('unsafe-inline'));
 assert.equal((await request('/builder/app.mjs')).status,200);assert.equal((await request('/',{},'HEAD')).body,'');
 for(const url of ['/package-lock.json','/scripts/serve.mjs','/tests/core.test.mjs','/.tmp/project.json','/builder/%2e%2e/%2e%2e/private/secret.json','/builder/app.mjs::$DATA'])assert.notEqual((await request(url)).status,200,url);
 assert.equal((await request('/',{Host:'attacker.example'})).status,403);assert.equal((await request('/',{'Sec-Fetch-Site':'cross-site'})).status,403);assert.equal((await request('/',{},'POST')).status,405);assert.equal((await request('/%not-encoded')).status,400);
 try{await symlink(path.join(fixture,'private'),path.join(root,'builder','outside'),process.platform==='win32'?'junction':'dir');}catch(error){if(!['EPERM','EACCES'].includes(error.code))throw error;t.diagnostic('Symlink test unavailable on this system');return;}
 assert.equal((await request('/builder/outside/secret.json')).status,403);
});
