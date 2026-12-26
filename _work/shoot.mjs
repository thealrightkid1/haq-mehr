// node shoot.mjs jobs.json  | jobs: [{q:"w=sky&n=30", s:[1440,900], out:"a.png", dpr:1, js:"expr"}]   drives headless Edge over CDP
import {spawn} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
const here=path.dirname(process.argv[1]);const sleep=ms=>new Promise(r=>setTimeout(r,ms)), pf=path.join(here,'shots','.edge.json');
let st=null;try{st=JSON.parse(fs.readFileSync(pf,'utf8'));await fetch(`http://127.0.0.1:${st.port}/json/version`)}catch{st=null}
if(process.argv[2]==='--stop'){if(st)process.kill(st.pid);try{fs.unlinkSync(pf)}catch{};process.exit(0)}
const jobs=JSON.parse(process.argv[2].trim().startsWith('[')?process.argv[2]:fs.readFileSync(process.argv[2],'utf8'));
if(!st){const port=9300+Math.floor(Math.random()*400), prof=fs.mkdtempSync(path.join(os.tmpdir(),'shoot-'));
const e=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--remote-debugging-port='+port,'--user-data-dir='+prof,'--no-first-run','--disable-extensions','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu','--disable-gpu-vsync','--hide-scrollbars','about:blank'],{stdio:'ignore',detached:true});e.unref();st={port,pid:e.pid};fs.writeFileSync(pf,JSON.stringify(st))}
const port=st.port;let v;for(let i=0;i<240;i++){try{v=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();if(v.webSocketDebuggerUrl)break}catch{}await sleep(250)}
const ws=new WebSocket(v.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const wait=new Map();let logs=[];
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){wait.get(d.id)?.(d);wait.delete(d.id)}else if(d.method==='Runtime.exceptionThrown')logs.push('EXC '+(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text));else if(d.method==='Runtime.consoleAPICalled')logs.push(d.params.type+' '+d.params.args.map(a=>a.value??a.description).join(' '));else if(d.method==='Log.entryAdded'&&d.params.entry.level==='error')logs.push('LOG '+d.params.entry.text)};
const send=(method,params={})=>new Promise(r=>{const i=++id;wait.set(i,r);ws.send(JSON.stringify({id:i,method,params}))});
const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});return r.result?.exceptionDetails?'ERR '+(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text):r.result?.result?.value};
await send('Page.enable');await send('Runtime.enable');await send('Log.enable');await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});
for(const j of jobs){const[w,h]=j.s||[1440,900];logs=[];await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:j.dpr||1,mobile:false});
 await send('Page.navigate',{url:`http://localhost:8791/dev/worlds.html?still=1&ui=0&${j.q}`});let ok=false;for(let i=0;i<160;i++){await sleep(125);if(await ev('window.ready===true')===true){ok=true;break}if(logs.some(l=>l.startsWith('EXC')))break}
 let extra='';if(j.js)extra=JSON.stringify(await ev(j.js));await sleep(j.wait||150);
 if(j.out){const c=j.clip?{clip:{x:j.clip[0],y:j.clip[1],width:j.clip[2],height:j.clip[3],scale:j.clip[4]||1}}:{};const r=await send('Page.captureScreenshot',{format:'png',...c});if(r.result)fs.writeFileSync(path.join(here,'shots',j.out),Buffer.from(r.result.data,'base64'))}
 console.log(j.out||j.q,ok?'ok':'NOT READY',extra,logs.slice(0,6).join('\n').slice(0,1800));}
await send('Page.close');ws.close();process.exit(0);
