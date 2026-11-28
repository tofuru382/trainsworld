'use strict';
const {app,BrowserWindow,Menu,dialog,shell,session}=require('electron');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {makeServer}=require('./server.cjs');
const PORT=38741, BASE='http://127.0.0.1:'+PORT;
const HOME=path.join(app.getPath('appData'),'RailWorldMac');
fs.mkdirSync(HOME,{recursive:true});app.setPath('userData',HOME);
app.commandLine.appendSwitch('disk-cache-size',String(2*1024*1024*1024));
const prefsFile=path.join(HOME,'mac-settings.json');
const perfLog=path.join(HOME,'performance.log');
try{if(fs.statSync(perfLog).size>2*1024*1024)fs.renameSync(perfLog,perfLog+'.old');}catch{}
function logPerf(s){fs.appendFile(perfLog,new Date().toISOString()+' '+String(s).slice(0,1000)+'\n',()=>{});}
const modes={national:{label:'全国版・操作優先（推奨）',q:'macLean=1&macScale=1&perfOff=bands,msaa,labels,shadow,markers,marks'},local:{label:'全国版・都市内需要のみ（実験）',q:'macLean=1&macLocal=1&macScale=1&perfOff=bands,msaa,labels,shadow,markers,marks&demandWorkers=1'},standard:{label:'標準（自動メモリ管理）',q:''},compact:{label:'大規模ネットワーク（推奨）',q:'macScale=1&perfOff=bands,msaa'},memory:{label:'省メモリ（需要計算1ワーカー）',q:'macScale=1&perfOff=bands,msaa&demandWorkers=1'},fast:{label:'需要計算3ワーカー（実験）',q:'macScale=1&perfOff=bands,msaa&demandWorkers=3'}};
let pref='national';try{const p=JSON.parse(fs.readFileSync(prefsFile,'utf8'));if(Object.hasOwn(modes,p.mode))pref=p.mode;}catch{}
let win,server,runningMode=pref;
function saveMode(mode){pref=mode;fs.writeFileSync(prefsFile+'.tmp',JSON.stringify({mode},null,2));fs.renameSync(prefsFile+'.tmp',prefsFile);}
function menu(){
const template=[{role:'appMenu'},{label:'ファイル',submenu:[{label:'ゲームの保存先フォルダを開く',click:()=>shell.openPath(HOME)},{label:'ダウンロードフォルダを開く',click:()=>shell.openPath(app.getPath('downloads'))},{type:'separator'},{role:'close'}]},{role:'editMenu'},{label:'パフォーマンス',submenu:[...Object.entries(modes).map(([id,m])=>({label:m.label,type:'radio',checked:pref===id,click:()=>{saveMode(id);dialog.showMessageBox(win,{type:'info',message:'設定を保存しました',detail:'次回起動時に適用されます。ゲームを保存してからアプリを終了・再起動してください。'+(id==='fast'?'\n3ワーカーはメモリ自動制限を上書きします。メモリ不足時は標準に戻してください。':'')});}})),{type:'separator'},{label:'診断ログを開く',click:()=>{if(fs.existsSync(perfLog))shell.openPath(perfLog);else dialog.showMessageBox(win,{message:'診断ログはまだありません。'});}},{label:'現在の使用状況',click:async()=>{const mem=app.getAppMetrics().reduce((s,m)=>s+(m.memory?.workingSetSize||0),0)/1024;const gpu=app.getGPUFeatureStatus();await dialog.showMessageBox(win,{title:'パフォーマンス',message:'現在の実行状況',detail:['実行モード: '+modes[runningMode].label,'次回: '+modes[pref].label,'アーキテクチャ: '+process.arch,'論理CPU: '+os.cpus().length,'システムメモリ: '+(os.totalmem()/2**30).toFixed(1)+' GB','アプリプロセスRSS合計: '+mem.toFixed(0)+' MB（共有分の重複含む）','WebGL: '+(gpu.webgl||'unknown'),'WebGL2: '+(gpu.webgl2||'unknown')].join('\n')});}},{label:'再読み込み（保存後）',click:async()=>{const r=await dialog.showMessageBox(win,{type:'warning',buttons:['キャンセル','再読み込み'],defaultId:0,cancelId:0,message:'ゲームを保存しましたか？',detail:'保存されていない進捗は失われることがあります。'});if(r.response===1){runningMode=pref;await win.loadURL(BASE+'/?'+modes[runningMode].q);}}}]},{role:'windowMenu'},{label:'ヘルプ',submenu:[{label:'公式ソースコード（GitHub）',click:()=>shell.openExternal('https://github.com/circularsquare/trainsworld')},{label:'Mac版ソースコード',click:()=>shell.openExternal('https://github.com/tofuru382/trainsworld')},{label:'ライセンス・出典',click:()=>shell.openPath(path.join(__dirname,'NOTICE.txt'))}]}];
Menu.setApplicationMenu(Menu.buildFromTemplate(template));}
async function createWindow(){
runningMode=pref;win=new BrowserWindow({width:1440,height:900,minWidth:900,minHeight:600,title:'RailWorld Mac — 非公式試作版',backgroundColor:'#f6f4ed',webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,backgroundThrottling:true,spellcheck:false}});
const local=url=>{try{return new URL(url).origin===BASE;}catch{return false;}};
win.webContents.setWindowOpenHandler(({url})=>{if(/^https:\/\//i.test(url))shell.openExternal(url).catch(()=>{});return{action:'deny'};});
win.webContents.on('will-navigate',(e,url)=>{if(!local(url)){e.preventDefault();if(/^https:\/\//i.test(url))shell.openExternal(url).catch(()=>{});}});
win.webContents.on('render-process-gone',(_e,d)=>dialog.showErrorBox('ゲーム画面が停止しました',d.reason+'\n省メモリモードを選び、再起動してください。'));
win.webContents.on('console-message',(_e,details,legacyMessage)=>{const msg=typeof details==='object'?details.message:legacyMessage;if(typeof msg==='string'&&msg.startsWith('[RailWorldPerf]'))logPerf(msg);});
win.webContents.on('dom-ready',()=>{win.webContents.executeJavaScript("(()=>{if(window.__railPerfInstalled)return;window.__railPerfInstalled=true;let frames=0,last=performance.now(),maxGap=0,maxTask=0,tasks=0,prev=last;const report=()=>{if(document.hidden)return;const now=performance.now();console.info('[RailWorldPerf] '+JSON.stringify({fps:Math.round(frames*1000/Math.max(1,now-last)),frameGapMs:Math.round(maxGap),longTaskMs:Math.round(maxTask),longTasks:tasks}));frames=0;last=now;maxGap=0;maxTask=0;tasks=0;};function frame(t){if(!document.hidden){frames++;maxGap=Math.max(maxGap,t-prev);}prev=t;requestAnimationFrame(frame);}requestAnimationFrame(frame);setInterval(report,5000);try{new PerformanceObserver(l=>{for(const e of l.getEntries()){tasks++;maxTask=Math.max(maxTask,e.duration);}}).observe({type:'longtask',buffered:true});}catch{}try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.duration>=100)console.info('[RailWorldPerf] input '+JSON.stringify({type:e.name,ms:Math.round(e.duration),delay:Math.round(e.processingStart-e.startTime)}));}).observe({type:'event',durationThreshold:100,buffered:true});}catch{}document.addEventListener('visibilitychange',()=>{last=prev=performance.now();frames=0;maxGap=0;maxTask=0;tasks=0;});})()").catch(e=>logPerf('probe unavailable: '+e.message));});
win.on('unresponsive',()=>logPerf('renderer unresponsive'));win.on('responsive',()=>logPerf('renderer responsive'));
win.on('closed',()=>{win=null;});menu();await win.loadURL(BASE+'/?'+modes[runningMode].q);}
if(!app.requestSingleInstanceLock()){app.quit();}else{
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus();}});
app.whenReady().then(async()=>{
session.defaultSession.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false));
const version=fs.readFileSync(path.join(__dirname,'data-version.txt'),'utf8').trim();
server=makeServer({root:path.join(__dirname,'game'),version});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(PORT,'127.0.0.1',resolve);});
await createWindow();app.on('activate',()=>{if(!win)createWindow().catch(e=>dialog.showErrorBox('起動エラー',String(e)));});
}).catch(e=>{dialog.showErrorBox('起動エラー',e.message+'\nポート'+PORT+'が使用中の場合は他のアプリを終了してください。');app.quit();});
app.on('window-all-closed',()=>app.quit());app.on('before-quit',()=>server?.close());
}
