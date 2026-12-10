import fs from 'node:fs/promises';
import path from 'node:path';
import {neighbors} from '../coach_sim/src/emg/postureResearch.mjs';
const root=process.argv[2],results=[];
for(const side of ['left','right']){
 const report=JSON.parse(await fs.readFile(path.join(root,side+'-1.json'),'utf8'));
 const searches=['pose','emg'].map(direction=>{
  const pairs=report.windows.flatMap(w=>neighbors(report,{queryStart:w.start,direction,limit:1}).pairs);
  const secondary=direction==='pose'?'emgDistance':'poseDistanceDeg';
  pairs.sort((a,b)=>b[secondary]-a[secondary]||a.queryStart-b.queryStart);
  return {direction,queryWindows:report.windows.length,queriesWithEligibleNeighbor:pairs.length,selection:'largest secondary distance among per-query nearest neighbors; descriptive selected example, not an independent sample or identical pose/EMG',example:pairs[0]??null};
 });
 const relaxed=JSON.parse(await fs.readFile(path.join(root,side+'-relaxed-browser.json'),'utf8'));
 results.push({side,sourceSha256:report.source.sha256,defaultCounts:report.counts,relaxedThresholds:relaxed.thresholds,relaxedStationaryIntervals:relaxed.windows.filter(w=>w.stationary).map(w=>({start:w.start,endExclusive:w.endExclusive,startTime:w.startTime,endTime:w.endTime,maxSpeedDeg:w.maxSpeedDeg,maxSdDeg:Math.max(...w.sdDeg)})),searches});
}
const output={scope:'two movement recordings; one subject/session; same recording/side and 1 s temporal guard; raw RMS, no fitting or cross-subject comparison',results};
await fs.writeFile('docs/emg-hand-pose/evidence/phase12/illustrative-findings.json',JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({records:results.length,queryWindows:results.reduce((s,r)=>s+r.defaultCounts.windows,0),output:'illustrative-findings.json'}));
