'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=process.argv[2];if(!root)throw Error('Usage: node patch-game.cjs <trainworld/app>');
function change(rel, pairs, tag){
 const f=path.join(root,rel);let s=fs.readFileSync(f,'utf8');
 const crlf=s.includes('\r\n'); s=s.replace(/\r\n/g,'\n');
 if(s.includes(tag))return;
 for(const [a,b] of pairs){if(!s.includes(a))throw Error('Upstream changed: '+rel+' / '+a);s=s.replace(a,b);}
 fs.writeFileSync(f,crlf?s.replace(/\n/g,'\r\n'):s);
}
change('src/ui/LinesTab.tsx',[
 ['const [creating, setCreating] = useState(false);','const [creating, setCreating] = useState(false);\n  // RailWorld Mac paged list\n  const [macPage, setMacPage] = useState(0);'],
 ['const rowList: Row[] = items.flatMap((it) => rowsOf(it, 0, 0));','const rowList: Row[] = items.flatMap((it) => rowsOf(it, 0, 0));\n  const macPages = Math.max(1, Math.ceil(rowList.length / 60));\n  const macAt = Math.min(macPage, macPages - 1);'],
 ['const groupRows = (it: Item, depth: number): JSX.Element => {','const groupRows = (it: Item, depth: number, children = true): JSX.Element => {'],
 ['{isOpen && kidsShown(it).map','{children && isOpen && kidsShown(it).map'],
 ['{items.map((it) => (it.g ? groupRows(it, 0) : lineRow(it.ls[0], 0)))}','{rowList.length > 60 ? rowList.slice(macAt * 60, (macAt + 1) * 60).map((r) => r.line ? lineRow(r.line, r.depth) : groupRows(r.it, r.depth, false)) : items.map((it) => (it.g ? groupRows(it, 0) : lineRow(it.ls[0], 0)))}'],
 ['      </ul>','      </ul>\n      {macPages > 1 && <div class="line-list-actions" style={{padding:"6px"}}><button class="btn text" disabled={macAt === 0 || !!drag} onClick={() => setMacPage(macAt - 1)}>前へ</button><span>{macAt + 1} / {macPages} ({rowList.length})</span><button class="btn text" disabled={macAt + 1 >= macPages || !!drag} onClick={() => setMacPage(macAt + 1)}>次へ</button></div>}']
 ],'RailWorld Mac paged list');
change('src/map/rendererStrokes.ts',[
 ['const SLICE = 16384;','const SLICE = 4096; // RailWorld Mac slice budget'],
 ['while (!done && performance.now() - t1 < 8) done = step();','while (!done && performance.now() - t1 < 3) done = step();'],
 ['st.sig, st.sigAt, t0 + 8);','st.sig, st.sigAt, t0 + 3);']
 ],'RailWorld Mac slice budget');
console.log('Automatic paged line list and LOD slice budgets patched.');

change('src/ui/LinesTab.tsx',[
 ['const kindOf = (l: LineInput) => kindIn(lineCountry(l.stops), Math.floor(lineSeconds(w!.lineStats[l.id]) / 86400));',
  'const macKinds = new Map<string, ReturnType<typeof kindIn>>(); // RailWorld Mac day-kind memo\n  const kindOf = (l: LineInput) => { let k = macKinds.get(l.id); if (k === undefined) { k = kindIn(lineCountry(l.stops), Math.floor(lineSeconds(w!.lineStats[l.id]) / 86400)); macKinds.set(l.id, k); } return k; };']
 ],'RailWorld Mac day-kind memo');

change("../sim/src/track/wasm.rs",[["    pub fn save_stations(bytes: &[u8]) -> Vec<f64> {\n        let Ok(net) = save::decode(bytes) else { return vec![] };","    /// RailWorld Mac: read compatibility and built-station coordinates from a single decode.\n    /// First item is unread byte count; remaining items match save_stations.\n    /// As before, a damaged body is left for the real load to reject.\n    pub fn save_metadata(bytes: &[u8]) -> Vec<f64> {\n        let (body, _) = split_eras(bytes);\n        let Ok((net, unread)) = save::decode_read(body) else { return vec![0.0] };\n        let mut out = Vec::with_capacity(4 + 2 * net.node_count());\n        out.extend([unread as f64, net.frame_kind as u8 as f64, net.origin_lon, net.origin_lat]);\n        for k in 0..net.node_count() as u32 {\n            let i = k as usize;\n            if net.node_ok(k) && net.node_platform[i] > 0 && net.node_built[i] {\n                out.extend([net.node_x[i], net.node_y[i]]);\n            }\n        }\n        out\n    }\n    pub fn save_stations(bytes: &[u8]) -> Vec<f64> {\n        let Ok(net) = save::decode(bytes) else { return vec![] };"]],"RailWorld Mac: read compatibility and built-station coordinates from a single decode.");

change("../sim/src/track/save.rs",[["        for _ in 0..r.u()? {\n            let (g, s) = (r.u()? as u32, r.s()?);\n            for i in 0..n_lines {\n                if g != 0 && net.line_group[i] == g { net.line_group_name[i] = s.clone(); }\n            }\n        }","        // RailWorld Mac: each group record is read once; the last record wins as before.\n        let mut names = std::collections::BTreeMap::new();\n        for _ in 0..r.u()? {\n            let (g, s) = (r.u()? as u32, r.s()?);\n            if g != 0 { names.insert(g, s); }\n        }\n        for i in 0..n_lines {\n            if let Some(s) = names.get(&net.line_group[i]) { net.line_group_name[i] = s.clone(); }\n        }"],["        for _ in 0..r.u()? {\n            let (g, symbol, c) = (r.u()? as u32, r.s()?, r.u()?);\n            let look = GroupLook { symbol, colour: c.checked_sub(1).map(|c| (c as u32) & 0xff_ffff) };\n            for i in 0..n_lines {\n                if g != 0 && net.line_group[i] == g { net.line_group_look[i] = look.clone(); }\n            }\n        }","        let mut looks = std::collections::BTreeMap::new();\n        for _ in 0..r.u()? {\n            let (g, symbol, c) = (r.u()? as u32, r.s()?, r.u()?);\n            let look = GroupLook { symbol, colour: c.checked_sub(1).map(|c| (c as u32) & 0xff_ffff) };\n            if g != 0 { looks.insert(g, look); }\n        }\n        for i in 0..n_lines {\n            if let Some(look) = looks.get(&net.line_group[i]) { net.line_group_look[i] = look.clone(); }\n        }"],["    /// T-2820: a line whose track was deleted with no way round keeps its path on the dead edge (a","    #[cfg(feature = \"track-api\")]\n    #[test]\n    fn mac_save_metadata_matches_previous_api() {\n        use super::super::wasm::TrackApi;\n        let clean = sample();\n        let mut unknown = clean.clone();\n        unknown.extend_from_slice(b\"ZZZ1\");\n        for bytes in [&clean[..], &unknown[..], &clean[..5]] {\n            let got = TrackApi::save_metadata(bytes);\n            assert_eq!(got[0], TrackApi::save_unread(bytes) as f64);\n            assert_eq!(&got[1..], TrackApi::save_stations(bytes).as_slice());\n        }\n    }\n\n    /// T-2820: a line whose track was deleted with no way round keeps its path on the dead edge (a"]],"RailWorld Mac: each group record is read once; the last record wins as before.");

change("src/workers/clock.worker.ts",[["  if (TrackApi.save_unread(track) > 0) throw new Error(SAVE_NEWER);","  // RailWorld Mac: share one Rust decode for compatibility and station metadata.\n  const macMetadata = TrackApi.save_metadata(track);\n  if (macMetadata[0] > 0) throw new Error(SAVE_NEWER);"],["  const st = TrackApi.save_stations(net);","  const st = converted ? TrackApi.save_stations(net) : macMetadata.subarray(1);"]],"RailWorld Mac: share one Rust decode for compatibility and station metadata.");
