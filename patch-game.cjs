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

function change(rel, pairs, tag){
 const f=path.join(root,rel);let s=fs.readFileSync(f,'utf8');
 if(s.includes(tag))return;
 for(const [a,b] of pairs){if(!s.includes(a))throw Error('Upstream changed: '+rel+' / '+a);s=s.replace(a,b);}
 fs.writeFileSync(f,s);
}
change('src/game/ui.ts',[
 ['export const display = signal<DisplaySettings>({ ...DEFAULT_DISPLAY, ...migratedDisplay, modeShapes, trackColour, ...(VIDEO ? VIDEO_DISPLAY : {}) });',
  'const macLean = new URLSearchParams(location.search).get("macLean") === "1"; // RailWorld Mac national preset\nconst macLocal = new URLSearchParams(location.search).get("macLocal") === "1";\nconst macDisplay: Partial<DisplaySettings> = macLean ? { trains: false, stationNames: false, capacity: false, fullMarks: false, flatMarks: false, rampMarks: false, basemapLabels: false, realNetwork: "none", realStations: false, stationUse: "none", faces: false, sound: false, hillshade: false, recalcWhilePaused: false } : {};\nexport const display = signal<DisplaySettings>({ ...DEFAULT_DISPLAY, ...migratedDisplay, modeShapes, trackColour, ...(VIDEO ? VIDEO_DISPLAY : {}), ...macDisplay, ...(macLocal ? { intercityTrips: false, coarseDemand: true } : {}) });']
 ],'RailWorld Mac national preset');
change('src/ui/LinesTab.tsx',[
 ['const [creating, setCreating] = useState(false);','const [creating, setCreating] = useState(false);\n  const macLean = new URLSearchParams(location.search).get("macLean") === "1"; // RailWorld Mac paged list\n  const [macPage, setMacPage] = useState(0);'],
 ['const crowdLines = (w ? listedLines(w) : []).filter','const crowdLines = (!macLean && w ? listedLines(w) : []).filter'],
 ['const rowList: Row[] = items.flatMap((it) => rowsOf(it, 0, 0));','const rowList: Row[] = items.flatMap((it) => rowsOf(it, 0, 0));\n  const macPages = Math.max(1, Math.ceil(rowList.length / 60));\n  const macAt = Math.min(macPage, macPages - 1);'],
 ['const groupRows = (it: Item, depth: number): JSX.Element => {','const groupRows = (it: Item, depth: number, children = true): JSX.Element => {'],
 ['{isOpen && kidsShown(it).map','{children && isOpen && kidsShown(it).map'],
 ['{items.map((it) => (it.g ? groupRows(it, 0) : lineRow(it.ls[0], 0)))}','{macLean ? rowList.slice(macAt * 60, (macAt + 1) * 60).map((r) => r.line ? lineRow(r.line, r.depth) : groupRows(r.it, r.depth, false)) : items.map((it) => (it.g ? groupRows(it, 0) : lineRow(it.ls[0], 0)))}'],
 ['      </ul>','      </ul>\n      {macLean && macPages > 1 && <div class="line-list-actions" style={{padding:"6px"}}><button class="btn text" disabled={macAt === 0 || !!drag} onClick={() => setMacPage(macAt - 1)}>前へ</button><span>{macAt + 1} / {macPages} ({rowList.length})</span><button class="btn text" disabled={macAt + 1 >= macPages || !!drag} onClick={() => setMacPage(macAt + 1)}>次へ</button></div>}']
 ],'RailWorld Mac paged list');
change('src/map/rendererStrokes.ts',[
 ['const SLICE = 16384;','const SLICE = new URLSearchParams(location.search).get("macLean") === "1" ? 4096 : 16384; // RailWorld Mac slice budget'],
 ['while (!done && performance.now() - t1 < 8) done = step();','while (!done && performance.now() - t1 < (new URLSearchParams(location.search).get("macLean") === "1" ? 3 : 8)) done = step();'],
 ['st.sig, st.sigAt, t0 + 8);','st.sig, st.sigAt, t0 + (new URLSearchParams(location.search).get("macLean") === "1" ? 3 : 8));']
 ],'RailWorld Mac slice budget');
console.log('National-mode display, paged line list, and LOD slice budgets patched.');
