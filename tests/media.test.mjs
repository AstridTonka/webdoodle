import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {fitImage,prepareImage,sanitizeSVG,uploadSummary} from '../builder/media.mjs';
import {safeUrl,dataBytes} from '../builder/core.mjs';
const dom=new JSDOM();globalThis.DOMParser=dom.window.DOMParser;globalThis.XMLSerializer=dom.window.XMLSerializer;

test('4K photos are downscaled without changing aspect ratio, and small photos stay native',()=>{
 assert.deepEqual(fitImage(3840,2160,1920),{width:1920,height:1080});assert.deepEqual(fitImage(2160,3840,1920),{width:1080,height:1920});assert.deepEqual(fitImage(640,480,1920),{width:640,height:480});assert.deepEqual(fitImage(4000,1000,512,{square:true}),{width:512,height:512,drawWidth:512,drawHeight:128});
 assert.throws(()=>fitImage(0,100,1920));assert.throws(()=>fitImage(30000,30000,1920));
});
test('SVG logos preserve vectors, gradients, internal references and Unicode',()=>{
 const data=sanitizeSVG('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g"><stop offset="0" stop-color="#fff"/></linearGradient></defs><path fill="url(#g)" d="M0 0h100v100z"/><text>Grüße ✦</text></svg>');
 assert.equal(safeUrl(data,true),data);const text=new TextDecoder().decode(dataBytes(data));assert.ok(text.includes('linearGradient'));assert.ok(text.includes('url(#g)'));assert.ok(text.includes('Grüße ✦'));
});
test('SVG cleanup removes active content and resolves ordinary class-based logo styles',()=>{
 const data=sanitizeSVG('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="alert(1)"><style>.brand{fill:#123456;stroke:#abcdef}</style><script>alert(1)</script><foreignObject><div>bad</div></foreignObject><image href="https://bad.test/x"/><path class="brand" d="M0 0h10v10z"/><path fill="url(https://bad.test/x)" d="M1 1"/></svg>');
 const text=new TextDecoder().decode(dataBytes(data));assert.ok(text.includes('fill="#123456"'));assert.ok(text.includes('stroke="#abcdef"'));for(const bad of ['onload','<script','foreignObject','https://bad','<style'])assert.ok(!text.includes(bad));
});
test('invalid SVG and entity-based inputs fail without being stored',()=>{
 assert.throws(()=>sanitizeSVG('not an svg'));assert.throws(()=>sanitizeSVG('<!DOCTYPE svg [<!ENTITY a SYSTEM "file:///secret">]><svg xmlns="http://www.w3.org/2000/svg">&a;</svg>'));assert.throws(()=>sanitizeSVG('<svg xmlns="http://www.w3.org/2000/svg"><g></svg>'));
});
test('SVG logo upload stays vector and needs no raster canvas',async()=>{
 const file=new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg>'],{type:'image/svg+xml'});const result=await prepareImage(file,{kind:'logo'});assert.ok(result.vector);assert.ok(result.data.startsWith('data:image/svg+xml;base64,'));assert.match(uploadSummary([result]),/Vektorgrafik/);
});
test('photo pipeline requests WebP, releases the decoded image, and uses PNG for transparent logos',async()=>{
 const calls=[],originalDocument=globalThis.document,originalBitmap=globalThis.createImageBitmap,originalReader=globalThis.FileReader;
 globalThis.FileReader=class{async readAsDataURL(blob){this.result=`data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`;this.onload();}};
 globalThis.createImageBitmap=async()=>({width:3840,height:2160,close(){calls.push('closed');}});
 globalThis.document={createElement(){const canvas={width:0,height:0,getContext(){return{drawImage(...args){calls.push({draw:args.slice(1),width:canvas.width,height:canvas.height});}};},toBlob(callback,type,quality){calls.push({type,quality});callback(new Blob(['encoded'],{type}));}};return canvas;}};
 try{
  const input=new Blob([new Uint8Array(1000)],{type:'image/jpeg'}),photo=await prepareImage(input,{maxWidth:1920,quality:82});assert.equal(photo.width,1920);assert.equal(photo.height,1080);assert.ok(photo.data.startsWith('data:image/webp;'));assert.ok(calls.includes('closed'));assert.ok(calls.some(c=>c.type==='image/webp'&&c.quality===.82));
  calls.length=0;const logo=await prepareImage(input,{kind:'logo'});assert.ok(logo.data.startsWith('data:image/png;'));assert.equal(logo.width,1200);
  calls.length=0;const icon=await prepareImage(input,{kind:'favicon'});assert.equal(icon.width,512);assert.equal(icon.height,512);assert.ok(icon.data.startsWith('data:image/png;'));assert.ok(calls.some(c=>c.draw?.[0]===0&&c.draw?.[1]>0));
 }finally{globalThis.document=originalDocument;globalThis.createImageBitmap=originalBitmap;globalThis.FileReader=originalReader;}
});
test('upload errors distinguish unsupported formats and size limits',async()=>{
 await assert.rejects(()=>prepareImage(new Blob(['text'],{type:'text/plain'})),/unterstützte Bilddatei/);
 await assert.rejects(()=>prepareImage({type:'image/jpeg',size:26*1024*1024}),/25.0 MB/);
 await assert.rejects(()=>prepareImage(new Blob(['<svg/>'],{type:'image/svg+xml'})),/SVG wird für Logos/);
});

test('upload messages only speak of optimisation when the file got smaller',()=>{
 assert.equal(uploadSummary([{before:2000,after:35000,width:512,height:512,favicon:true}]),'Browser-Symbol erstellt · 512 × 512 px');
 assert.match(uploadSummary([{before:2000,after:9000,width:300,height:200}]),/^Bild übernommen · .* · 300 × 200 px$/);
 assert.match(uploadSummary([{before:900000,after:300000,width:1920,height:1080}]),/^Bild optimiert: .* · 67 % kleiner · 1920 × 1080 px$/);
});
