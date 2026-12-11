import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const [toolsRoot,folder,geometry,out]=process.argv.slice(2);
const {chromium}=await import(pathToFileURL(path.join(toolsRoot,'playwright/index.mjs')));
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
 const page=await browser.newPage({viewport:{width:1500,height:1100}}),errors=[],network=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>network.push({url:r.url(),method:r.method()}));
 await page.addInitScript(()=>{
  const a=window.__audit={workers:0,raf:new Set(),frames:new Set(),capture:false,stamp:null};
  const NativeWorker=window.Worker;
  window.Worker=class extends NativeWorker {
   constructor(...args){super(...args);a.workers++;this.auditLive=true;}
   terminate(){if(this.auditLive){a.workers--;this.auditLive=false;}return super.terminate();}
  };
  const request=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>{const id=request(t=>{a.raf.delete(id);a.stamp=t;try{fn(t);}finally{a.stamp=null;}});a.raf.add(id);return id;};
  window.cancelAnimationFrame=id=>{a.raf.delete(id);cancel(id);};
  for(const klass of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){
   for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    if(!klass?.prototype[name])continue;
    const original=klass.prototype[name];klass.prototype[name]=function(...args){if(a.capture&&a.stamp!==null)a.frames.add(a.stamp);return original.apply(this,args);};
   }
  }
 });
 await page.route('https://**/*',route=>route.abort());
 await page.goto('http://127.0.0.1:5179/?view=emg');
 const panel=page.getByRole('region',{name:'EMG Hand Pose · Local recordings',exact:true});
 await panel.waitFor();
 const snapshot=()=>page.evaluate(()=>({workers:__audit.workers,pendingRaf:__audit.raf.size,canvases:document.querySelectorAll('canvas').length}));
 const baseline=await snapshot(),cycles=[],seekMs=[];
 const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
 const heap=async()=>{await cdp.send('HeapProfiler.collectGarbage');return (await cdp.send('Performance.getMetrics')).metrics.find(x=>x.name==='JSHeapUsedSize').value;};
 const baselineHeap=await heap();let rendering,gpu;
 for(let cycle=0;cycle<3;cycle++){
  await panel.getByLabel('Choose converted folder').setInputFiles(folder);
  await panel.getByRole('button',{name:'Open playback'}).first().click();
  const play=panel.getByRole('region',{name:'Real-data hand playback'});
  await play.getByLabel('Local reference geometry',{exact:true}).setInputFiles(geometry);
  await play.getByText('Geometry verified · generic, not participant-calibrated',{exact:true}).waitFor();
  for(const index of [1000,10000,20000,1000]){
   await play.getByLabel('Playback sample index').fill(String(index));const begin=performance.now();
   await play.getByRole('button',{name:'Go to sample',exact:true}).click();
   await page.waitForFunction(i=>document.querySelector('[data-testid="playback-sample"]')?.dataset.index===String(i),index);
   seekMs.push(performance.now()-begin);
  }
  if(cycle===0){
   gpu=await page.evaluate(()=>{const c=document.querySelector('.emg-hand-canvas canvas'),g=c.getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'unavailable';});
   await play.getByRole('button',{name:'Play',exact:true}).click();
   await page.evaluate(()=>{__audit.frames.clear();__audit.capture=true;});
   const start=performance.now();await page.waitForTimeout(4000);const elapsed=performance.now()-start;
   const frames=await page.evaluate(()=>{__audit.capture=false;return [...__audit.frames].sort((a,b)=>a-b);});
   assert.ok(frames.length>1,'No real WebGL draw submissions observed');
   const intervals=frames.slice(1).map((x,i)=>x-frames[i]).sort((a,b)=>a-b);
   rendering={observedMs:elapsed,uniqueRafDrawFrames:frames.length,drawSubmissionFramesPerSecond:frames.length*1000/elapsed,medianIntervalMs:intervals[Math.floor(intervals.length*.5)],p95IntervalMs:intervals[Math.floor(intervals.length*.95)],scope:'Unique requestAnimationFrame timestamps with actual WebGL draw calls; not compositor/GPU presentation FPS or sensor latency'};
   await play.getByRole('button',{name:'Pause',exact:true}).click();
   await page.screenshot({path:path.join(out,'production-playback.png')});
  }
  await panel.getByRole('button',{name:'Disconnect',exact:true}).click();await page.waitForTimeout(100);
  const after=await snapshot();assert.deepEqual(after,baseline);cycles.push({...after,mainPageJsHeapAfterGc:await heap()});
 }
 assert.deepEqual(errors,[]);assert.ok(network.every(x=>x.method==='GET'&&['127.0.0.1','fonts.googleapis.com','fonts.gstatic.com'].includes(new URL(x.url).hostname)));
 const sorted=[...seekMs].sort((a,b)=>a-b);
 const report={browser:browser.version(),platform:os.platform(),cpu:os.cpus()[0].model,logicalCpus:os.cpus().length,totalSystemMemoryBytes:os.totalmem(),gpu,headless:true,viewport:[1500,1100],rendering,seek:{observationsMs:seekMs,medianMs:sorted[Math.floor(sorted.length/2)],maxMs:Math.max(...sorted),scope:'Playwright click through published matching source index; includes automation overhead, not sensor-to-display latency'},cleanup:{baseline,baselineMainPageJsHeapAfterGc:baselineHeap,cycles,scope:'Explicit worker termination, pending RAF and DOM canvases return to baseline; JS heap excludes workers/GPU/native allocations, not proof of zero memory leak'},pageErrors:errors,nonGetRequests:network.filter(x=>x.method!=='GET').length,blockedExternalRequests:network.filter(x=>new URL(x.url).hostname!=='127.0.0.1'),offlineScope:'HTTPS requests intercepted and aborted; optional existing Google Fonts blocked, local playback remains functional'};
 await fs.writeFile(path.join(out,'runtime.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
