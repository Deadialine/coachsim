"""Generate local official FK fixtures; no geometry/recordings copied into Git."""
import argparse,json,sys,hashlib
from pathlib import Path
import numpy as np
import torch
import h5py
sys.path.insert(0,str(Path(__file__).resolve().parent))
from emg_dataset import COMMIT,external_root,digest,no_ik_failure
import subprocess
p=argparse.ArgumentParser()
p.add_argument('--upstream',type=Path,required=True);p.add_argument('--data',type=Path,required=True);p.add_argument('--output',type=Path,required=True)
a=p.parse_args();out=external_root(a.output)
assert subprocess.check_output(['git','-C',str(a.upstream),'rev-parse','HEAD'],text=True).strip()==COMMIT
assert not subprocess.check_output(['git','-C',str(a.upstream),'status','--porcelain'],text=True).strip()
sys.path.insert(0,str(a.upstream))
# Upstream NamedTuple | Any annotation raises on Python 3.12. Defer annotations
# without editing the checkout or replacing any numerical implementation.
import __future__,importlib.util
spec=importlib.util.spec_from_file_location('emg2pose.kinematics',a.upstream/'emg2pose/kinematics.py')
module=importlib.util.module_from_spec(spec);sys.modules[spec.name]=module
exec(compile(Path(spec.origin).read_text(),spec.origin,'exec',flags=__future__.annotations.compiler_flag),module.__dict__)
from emg2pose.kinematics import load_default_hand_model,_batched_forward_kinematics,broadcast_hand_model_to
from emg2pose.UmeTrack.lib.common.hand import mirrored_hand_model
from emg2pose.UmeTrack.lib.common.hand_skinning import _hand_skinning_transform
source=a.upstream/'emg2pose/UmeTrack/dataset/generic_hand_model.json'
m=json.loads(source.read_text());minimal={k:m[k] for k in ['joint_rotation_axes','joint_rest_positions','landmark_rest_positions','landmark_rest_bone_indices','landmark_rest_bone_weights']}
cases=[('neutral',[0.]*20)]
for i in range(20):
 for value in [-.4,.001,.4]:
  angles=[0.]*20;angles[i]=value;cases.append((f'joint-{i}-{value}',angles))
cases.append(('combined',[.4,.5,.3,.7]+[.1,.8,.7,.5]*4))
rng=np.random.default_rng(4004)
source_records=[]
for side in ['left','right']:
 file=next((a.data/'recordings').glob('*recording-1_'+side+'.hdf5'))
 source_records.append({'file':file.name,'sha256':digest(file)})
 with h5py.File(file,'r') as f:
  ds=f['emg2pose/timeseries'];valid=np.flatnonzero(no_ik_failure(ds['joint_angles']))
  for i in rng.choice(valid,16,replace=False):cases.append((f'real-{side}-{int(i)}',ds[int(i)]['joint_angles'].astype(float).tolist()))
model=load_default_hand_model()
model=model._replace(**{k:v.double() for k,v in model._asdict().items() if isinstance(v,torch.Tensor) and v.is_floating_point()})
fixtures=[]
for side in ['left','right']:
 for label,angles in cases:
  q=torch.tensor([angles+[0.,0.]],dtype=torch.float64)
  hm=broadcast_hand_model_to(model,(1,))
  if side=='right':hm=mirrored_hand_model(hm,torch.tensor([True]))
  landmarks=_batched_forward_kinematics(q,hm)[0]
  transforms=_hand_skinning_transform(hm.joint_rotation_axes,hm.joint_rest_positions,q,torch.eye(4,dtype=torch.float64)[None])[0]
  fixtures.append({'label':label,'mirrored':side=='right','angles':angles,'landmarks':landmarks.tolist(),'transforms':transforms.tolist()})
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(json.dumps({'upstreamCommit':COMMIT,'geometrySha256':digest(source),'model':minimal,'sourceRecords':source_records,'fixtures':fixtures},allow_nan=False))
print(json.dumps({'fixtures':len(fixtures),'syntheticPerVariant':62,'realPerVariant':32,'sourceRecords':source_records,'geometrySha256':digest(source),'upstreamCommit':COMMIT}))
