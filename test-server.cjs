'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {makeServer}=require('./desktop/server.cjs');
(async()=>{
const root=fs.mkdtempSync(path.join(os.tmpdir(),'railworld-test-'));fs.writeFileSync(path.join(root,'index.html'),'<h1>test</h1>');fs.writeFileSync(path.join(root,'a.wasm'),Buffer.from([0,1,2,3,4]));
let last;const server=makeServer({root,version:'2026-11-25',fetchImpl:async(url,options)=>{last={url,options};return new Response(new Uint8Array([5,6,7]),{status:options.headers.range?206:200,headers:{'content-type':'application/octet-stream',...(options.headers.range?{'content-range':'bytes 5-7/10'}:{})}});}});
try{
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
let r=await fetch(url+'/');assert.equal(r.status,200);assert.equal(await r.text(),'<h1>test</h1>');
r=await fetch(url+'/a.wasm',{headers:{Range:'bytes=1-3'}});assert.equal(r.status,206);assert.equal(r.headers.get('content-type'),'application/wasm');assert.equal(r.headers.get('content-range'),'bytes 1-3/5');assert.deepEqual([...new Uint8Array(await r.arrayBuffer())],[1,2,3]);
r=await fetch(url+'/a.wasm',{headers:{Range:'bytes=99-'}});assert.equal(r.status,416);
r=await fetch(url+'/a.wasm',{method:'HEAD'});assert.equal(r.headers.get('content-length'),'5');assert.equal((await r.arrayBuffer()).byteLength,0);
r=await fetch(url+'/missing');assert.equal(r.status,404);
r=await fetch(url+'/packs/test.bin',{headers:{Range:'bytes=5-7'}});assert.equal(r.status,206);assert.equal(last.url,'https://data.anita.garden/trainworld/2026-11-25/test.bin');assert.equal(last.options.headers.range,'bytes=5-7');assert.deepEqual([...new Uint8Array(await r.arrayBuffer())],[5,6,7]);
r=await fetch(url+'/packs/terrain-world/a.bin');assert.equal(r.status,200);assert.equal(last.url,'https://data.anita.garden/trainworld/terrain-world/v2/a.bin');await r.arrayBuffer();
r=await fetch(url+'/noritetsu/test');assert.equal(r.status,200);assert.equal(last.url,'https://data.anita.garden/noritetsu/test');await r.arrayBuffer();
r=await fetch(url+'/packs/%2e%2e%2fsecret');assert.equal(r.status,400);
r=await fetch(url+'/',{method:'POST'});assert.equal(r.status,405);
console.log('PASS: static, MIME, ranges, HEAD, 404, data proxy, terrain, real network, traversal, POST');
}finally{await new Promise(r=>server.close(r));fs.rmSync(root,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
