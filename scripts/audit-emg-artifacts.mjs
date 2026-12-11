import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [build,upstream,out]=process.argv.slice(2);
const sha=b=>createHash('sha256').update(b).digest('hex');
const tracked=execFileSync('git',['ls-files'],{encoding:'utf8'}).trim().split(/\r?\n/);
const restricted=/(?:\.hdf5|\.ckpt|\.pth|\.pt|\.pose\.bin|predictions\.bin|generic_hand_model\.json|emg2pose_dataset.*\.tar|emg2pose_model_checkpoints.*\.gz)$/i;
async function inventory(dir,prefix=''){
 const result=[];
 for(const e of await fs.readdir(dir,{withFileTypes:true})){
  const name=prefix+e.name,full=path.join(dir,e.name);
  if(e.isDirectory())result.push(...await inventory(full,name+'/'));
  else{const b=await fs.readFile(full);result.push({name,bytes:b.length,sha256:sha(b)});}
 }return result;
}
const built=await inventory(build),trackedRestricted=tracked.filter(x=>restricted.test(x)),builtRestricted=built.filter(x=>restricted.test(x.name));
assert.deepEqual(trackedRestricted,[]);assert.deepEqual(builtRestricted,[]);
const seen=new Set(),packages=new Set();
async function visit(file){
 file=path.resolve(file);if(seen.has(file))return;seen.add(file);
 const text=await fs.readFile(file,'utf8');
 for(const m of text.matchAll(/\b(?:import|export)\s+(?:[^;]*?\s+from\s*)?["']([^"']+)["']/g)){
  const spec=m[1];if(!spec.startsWith('.')){packages.add(spec);continue;}
  let next=path.resolve(path.dirname(file),spec);
  if(!path.extname(next)){for(const ext of ['.mjs','.jsx','.js']){try{await fs.access(next+ext);next+=ext;break;}catch{}}}
  await visit(next);
 }
}
await visit('coach_sim/src/emg/RecordedHandViewport.jsx');
assert.ok(![...seen,...packages].some(x=>/rapier|physics\.mjs|physicsSceneSource/i.test(x)));
const licenses=[];
for(const file of ['LICENSE','emg2pose/UmeTrack/LICENSE']){
 const b=await fs.readFile(path.join(upstream,file));licenses.push({file,sha256:sha(b),title:b.toString('utf8').split(/\r?\n/)[0]});
}
const commit=execFileSync('git',['-C',upstream,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.equal(commit,'5f6f62b1a0a08426adffe55900842e75a8adb38c');
assert.equal(execFileSync('git',['-C',upstream,'diff','--name-only'],{encoding:'utf8'}).trim(),'');
const report={upstreamCommit:commit,licenses,trackedFiles:tracked.length,trackedRestricted,builtRestricted,buildFiles:built,recordedStaticImportGraph:[...seen].map(x=>path.relative(process.cwd(),x).replaceAll('\\','/')).sort(),recordedPackages:[...packages].sort(),rapierInRecordedGraph:false,scope:'Filename-based artifact inventory plus static literal import graph; not a complete content/DLP scan or legal redistribution clearance',netlify:await fs.readFile('netlify.toml','utf8')};
await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2));
console.log(JSON.stringify({trackedFiles:tracked.length,builtFiles:built.length,restrictedFiles:0,recordedModules:seen.size,rapierInRecordedGraph:false,licenses}));
