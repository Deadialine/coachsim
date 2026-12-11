// Read-only inventory of the existing engineering rig; no emg2pose mapping/FK.
import {initPhysics,createHand,jointAngle} from '../coach_sim/src/hand/physics.mjs';
import {createDigitSurface} from '../coach_sim/src/hand/digitSurface.mjs';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
await initPhysics();
const model=createHand();
try {
  assert.equal(model.links.length,25);
  const joints=model.links.map(l=>({id:l.id,parent:model.links.find(p=>p.body===l.parent)?.id??'base',kind:l.kind,
    parentLocalAnchorM:l.anchor,localAxis:l.axis,axisLength:Math.hypot(l.axis.x,l.axis.y,l.axis.z),
    rangeDeg:l.range,shape:l.shape,initialWorldCenterM:{...l.body.translation()},initialWorldRotation:{...l.body.rotation()},initialRelativeAngleDeg:jointAngle(l)}));
  assert.equal(new Set(joints.map(j=>j.id)).size,25);
  const skins=[];
  for(const digit of ['index','middle','ring','little','thumb']) {
    const ids=digit==='thumb'?['thumb_CMC','thumb_MCP','thumb_IP']:['MCP','PIP','DIP'].map(j=>digit+'_'+j);
    const surface=createDigitSurface(ids.map(id=>model.links.find(l=>l.id===id)));
    const positions=surface.geometry.getAttribute('position').array;
    assert.ok(Array.from(positions).every(Number.isFinite));
    skins.push({digit,linkIds:ids,parentId:joints.find(j=>j.id===ids[0]).parent,vertices:positions.length/3,triangles:surface.geometry.index.count/3,bind:surface.bind});
    surface.geometry.dispose();
  }
  const files=['physics.mjs','scene.mjs','HandViewport.jsx','digitSurface.mjs','palmSurface.mjs','skinning.mjs','frames.mjs','jointGizmo.mjs','controls.mjs'];
  const hashes={};for(const name of files){const p='coach_sim/src/hand/'+name;hashes[p]=createHash('sha256').update(await fs.readFile(p)).digest('hex');}
  await fs.writeFile('docs/emg-hand-pose/evidence/phase03/rig-inventory.json',JSON.stringify({kind:'existing-engineering-rig-audit',physicsSteps:0,basePositionM:{...model.bodies.base.translation()},baseRotation:{...model.bodies.base.rotation()},jointCount:joints.length,joints,skins,sourceSha256:hashes},null,2)+'\n');
  console.log('25 unique joints and 5 finite bind-pose digit meshes inventoried; no simulation steps or recorded FK.');
}finally{model.dispose();}
