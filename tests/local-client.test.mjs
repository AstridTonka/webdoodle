import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalClient} from '../builder/local-client.mjs';
import {supportedNode} from '../scripts/run.mjs';
const location={href:'http://127.0.0.1:4173/'},token='a'.repeat(64),previewOrigin='http://127.0.0.1:50000';
const response=value=>({ok:true,json:async()=>value});
test('local client refuses untrusted preview configuration before sending credentials',async()=>{
 for(const origin of ['https://example.org','http://127.0.0.1:4173','http://localhost:50000','file:///tmp/test']){
  let calls=0;const client=createLocalClient({location,fetcher:async()=>{calls++;return response({previewOrigin:origin,token});}});
  await assert.rejects(client.publish('PRIVATE'));assert.equal(calls,1);
 }
});
test('local client refuses redirected preview addresses and authenticates only the editor API',async()=>{
 for(const url of ['http://evil.invalid/p/'+ 'b'.repeat(48),previewOrigin+'/p/'+ 'b'.repeat(48)+'?secret=1',previewOrigin+'/__local/config']){
  const requests=[],client=createLocalClient({location,fetcher:async(url,options)=>{requests.push({url:String(url),options});return response(requests.length===1?{previewOrigin,token}:{url});}});
  await assert.rejects(client.publish('PRIVATE'));
  assert.equal(requests[1].url,location.href+'__local/preview');assert.equal(requests[1].options.headers.Authorization,'Bearer '+token);
 }
});
test('local client accepts navigation only from the current preview window and exact origin',async()=>{
 const client=createLocalClient({location,fetcher:async()=>response({previewOrigin,token})}),contentWindow={},frame={contentWindow};
 assert.equal(await client.acceptsMessage({source:contentWindow,origin:previewOrigin},frame),true);
 for(const event of [{source:{},origin:previewOrigin},{source:contentWindow,origin:'null'},{source:contentWindow,origin:location.href.slice(0,-1)}])assert.equal(await client.acceptsMessage(event,frame),false);
});
test('local client refuses traversal in backup names without making an HTTP request',async()=>{
 let calls=0;const client=createLocalClient({location,fetcher:async()=>{calls++;throw Error('unexpected request');}});
 await assert.rejects(client.readBackup('../../package.json'));assert.equal(calls,0);
});
test('runtime guard rejects obsolete versions and accepts patched Node 24 only',()=>{
 for(const version of ['20.10.0','22.22.0','24.22.1','garbage'])assert.equal(supportedNode(version),false,version);
 for(const version of ['24.22.2','24.22.3','24.23.0','26.0.0'])assert.equal(supportedNode(version),true,version);
});
