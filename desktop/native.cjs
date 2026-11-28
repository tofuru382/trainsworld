'use strict';
const {spawn}=require('node:child_process');
const LIMIT=32*1024*1024;
function readMetadata(executable,bytes){
 return new Promise((resolve,reject)=>{
 const child=spawn(executable,[],{stdio:['pipe','pipe','ignore'],shell:false});
 let settled=false,total=0;const chunks=[];
 const finish=(err,result)=>{if(settled)return;settled=true;clearTimeout(timer);if(err){child.kill('SIGKILL');reject(err);}else resolve(result);};
 const timer=setTimeout(()=>finish(new Error('native metadata timeout')),15000);
 child.on('error',e=>finish(e));
 child.stdin.on('error',e=>finish(e));
 child.stdout.on('error',e=>finish(e));
 child.stdout.on('data',b=>{total+=b.length;if(total>LIMIT)finish(new Error('native output too large'));else if(!settled)chunks.push(b);});
 child.on('close',code=>{if(code!==0||total<8||total%8!==0)finish(new Error('native metadata failed'));else finish(null,Buffer.concat(chunks,total));});
 child.stdin.end(bytes);
 });
}
module.exports={readMetadata,LIMIT};
