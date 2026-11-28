'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=process.argv[2];if(!root)throw Error('Usage: node patch-game.cjs <trainworld/app>');
const f=path.join(root,'src/map/mapView.ts'),old='...(cappedPixelRatio() !== null ? { pixelRatio: cappedPixelRatio()! } : {}),';
const marker='// RailWorld Mac: optional map resolution';
let s=fs.readFileSync(f,'utf8');
if(!s.includes(marker)){
if(!s.includes(old))throw Error('Upstream mapView.ts changed; review required.');
s=s.replace(old,marker+'\n    ...(new URLSearchParams(location.search).get("macScale") === "1" ? { pixelRatio: 1 } : cappedPixelRatio() !== null ? { pixelRatio: cappedPixelRatio()! } : {}),');
fs.writeFileSync(f,s);}
const flags=fs.readFileSync(path.join(root,'src/perfFlags.ts'),'utf8');
const workers=fs.readFileSync(path.join(root,'src/workers/demandClient.ts'),'utf8');
if(!flags.includes('bands    lines sharing track drawn over each other')||!flags.includes('msaa')||!workers.includes('get("demandWorkers")'))throw Error('Upstream performance flags changed; review required.');
console.log('Map resolution patch and upstream flags verified.');
