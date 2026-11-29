'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {Readable}=require('node:stream');
const {pipeline}=require('node:stream/promises');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.json':'application/json','.geojson':'application/geo+json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav'};
function dataTarget(pathname,search,version){
const origin='https://data.anita.garden';
if(pathname.startsWith('/packs/terrain-world/'))return origin+'/trainworld/terrain-world/v2/'+pathname.slice('/packs/terrain-world/'.length)+search;
if(pathname.startsWith('/packs/'))return origin+'/trainworld/'+encodeURIComponent(version)+'/'+pathname.slice(7)+search;
if(pathname.startsWith('/noritetsu/'))return origin+pathname+search;
return null;}
function reply(res,code,msg){if(res.headersSent){res.destroy();return;}res.writeHead(code,{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'});res.end(msg);}
function makeServer({root,version,fetchImpl=globalThis.fetch,nativeMetadata=null,nativeSkims=null}){
let nativeBusy=false;
const NATIVE_LIMIT=32*1024*1024;
root=path.resolve(root);
if(!/^[a-zA-Z0-9._-]+$/.test(version)||version==='.'||version==='..')throw Error('Invalid data version');
return http.createServer(async(req,res)=>{
try{
const skim=req.url==='/__railworld/native-skims';
const native=skim?nativeSkims:req.url==='/__railworld/native-metadata'?nativeMetadata:null;
if(native&&req.method==='POST'){
 const origin='http://'+req.headers.host;
 if(req.headers.host!=='127.0.0.1:'+req.socket.localPort || req.headers.origin!==origin || req.headers['sec-fetch-site']!=='same-origin' || req.headers['content-type']!=='application/octet-stream'){reply(res,403,'Forbidden');return;}
 const n=Number(req.headers['content-length']);
 if(!Number.isSafeInteger(n)||n<1||n>NATIVE_LIMIT){reply(res,413,'Track too large');return;}
 if(nativeBusy){reply(res,429,'Native bridge busy');return;}
 nativeBusy=true;
 try{
  let total=0;const chunks=[];
  for await(const b of req){total+=b.length;if(total>n||total>NATIVE_LIMIT)throw Error('Invalid body length');chunks.push(b);}
  if(total!==n)throw Error('Truncated body');
  const result=await native(Buffer.concat(chunks,total));
  if(!Buffer.isBuffer(result)||result.length<8||(!skim&&result.length%8)||result.length>NATIVE_LIMIT)throw Error('Invalid native response');
  res.writeHead(200,{'content-type':'application/octet-stream','content-length':result.length,'cache-control':'no-store','x-content-type-options':'nosniff'});res.end(result);
 }finally{nativeBusy=false;}
 return;
}
if(!['GET','HEAD'].includes(req.method)){reply(res,405,'Method not allowed');return;}
const u=new URL(req.url,'http://127.0.0.1'),decoded=decodeURIComponent(u.pathname);
if(decoded.includes('\\')||decoded.includes('\0')||decoded.split('/').some(x=>x==='..'||x==='.')){reply(res,400,'Invalid path');return;}
const file=path.resolve(root,'.'+(decoded==='/'?'/index.html':decoded));
if(!file.startsWith(root+path.sep)){reply(res,403,'Forbidden');return;}
let stat;try{stat=await fs.promises.stat(file);}catch{}
if(stat?.isFile()){
const headers={'cross-origin-opener-policy':'same-origin','cross-origin-embedder-policy':'credentialless','content-type':MIME[path.extname(file)]||'application/octet-stream','accept-ranges':'bytes','cache-control':decoded.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache'};
let a=0,b=stat.size-1,status=200;
const range=req.headers.range;if(range){const m=/^bytes=(\d+)-(\d*)$/.exec(range);
if(!m){res.writeHead(416,{'content-range':'bytes */'+stat.size});res.end();return;}
a=Number(m[1]);b=m[2]?Math.min(Number(m[2]),b):b;
if(a>b||a<0){res.writeHead(416,{'content-range':'bytes */'+stat.size});res.end();return;}
status=206;headers['content-range']='bytes '+a+'-'+b+'/'+stat.size;}
headers['content-length']=Math.max(0,b-a+1);res.writeHead(status,headers);
if(req.method==='HEAD'||stat.size===0){res.end();return;}
await pipeline(fs.createReadStream(file,{start:a,end:b}),res);return;}
const target=dataTarget(u.pathname,u.search,version);if(!target){reply(res,404,'Not found');return;}
const controller=new AbortController();res.once('close',()=>controller.abort());
const headers={};for(const k of ['range','if-none-match','if-modified-since','if-range'])if(req.headers[k])headers[k]=req.headers[k];
const upstream=await fetchImpl(target,{method:req.method,headers,signal:controller.signal,redirect:'follow'});
const h={};for(const k of ['content-type','content-range','accept-ranges','etag','last-modified','cache-control']){const v=upstream.headers.get(k);if(v)h[k]=v;}
if(!upstream.headers.get('content-encoding')&&upstream.headers.get('content-length'))h['content-length']=upstream.headers.get('content-length');
if([200,206,304].includes(upstream.status))h['cache-control']='no-cache';
res.writeHead(upstream.status,h);if(req.method==='HEAD'||!upstream.body){res.end();return;}
await pipeline(Readable.fromWeb(upstream.body),res);
}catch(e){if(!res.destroyed)reply(res,502,'Data or file read failed: '+e.message);}
});}
module.exports={makeServer,dataTarget};
