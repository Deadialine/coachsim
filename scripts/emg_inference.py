"""Phase 10: bounded local official inference. No training, benchmark metrics or deployment."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import subprocess
import sys
import tarfile
import time
import urllib.request
import numpy as np
import h5py
sys.path.insert(0, str(Path(__file__).resolve().parent))
from emg_dataset import acquire, COMMIT, digest, external_root, metadata_index, no_ik_failure, write_json

ARCHIVE_URL='https://fb-ctrl-oss.s3.amazonaws.com/emg2pose/emg2pose_model_checkpoints.tar.gz'
ARCHIVE_SHA='164e0bcbb52c25b116e77b799d8eb81c59994090608c73de3946c87e34c3db66'
ARCHIVE_BYTES=248072445
MODELS={
 'regression_vemg2pose':'748b1d1ef0ce1985f6fc07225d97eebfb370243429af803b4997d28ecce2424e',
 'tracking_vemg2pose':'629783b2b1e8bc1316190fc2a57ba95396dd0d6b59cfbb38543fc6ad8bd61ae5',
 'regression_neuropose':'aa744e1878ace0665859f8bd072f3e451fefaa2ed12d537f51828d216118e3f4',
}
FORMAT='coachsim-predictions-1'
LICENSE='CC-BY-NC-SA-4.0'

def acquire_models(root):
 root=external_root(root);root.mkdir(parents=True,exist_ok=True)
 archive=root/'checkpoints.tar.gz'
 if not archive.exists():
  part=root/'checkpoints.tar.gz.part'
  with urllib.request.urlopen(ARCHIVE_URL,timeout=60) as response,part.open('xb') as out:
   total=0
   while block:=response.read(1024*1024):
    total+=len(block)
    if total>ARCHIVE_BYTES:raise ValueError('Archive exceeds pinned size')
    out.write(block)
  if digest(part)!=ARCHIVE_SHA:raise ValueError('Checkpoint archive hash mismatch')
  part.rename(archive)
 if archive.stat().st_size!=ARCHIVE_BYTES or digest(archive)!=ARCHIVE_SHA:raise ValueError('Checkpoint archive hash mismatch')
 with tarfile.open(archive) as tar:
  for name,sha in MODELS.items():
   entry='emg2pose_model_checkpoints/'+name+'.ckpt';members=[m for m in tar.getmembers() if m.name==entry]
   if len(members)!=1 or not members[0].isfile():raise ValueError('Invalid archive member')
   target=root/(name+'.ckpt')
   if not target.exists():
    content=tar.extractfile(members[0]).read()
    if hashlib.sha256(content).hexdigest()!=sha:raise ValueError('Checkpoint hash mismatch')
    with target.open('xb') as f:f.write(content)
   if digest(target)!=sha:raise ValueError('Existing checkpoint differs; never overwritten')
 return root

def verify_upstream(upstream):
 upstream=external_root(upstream)
 if subprocess.check_output(['git','rev-parse','HEAD'],cwd=upstream,text=True).strip()!=COMMIT:raise ValueError('Upstream commit mismatch')
 if subprocess.check_output(['git','status','--porcelain','--untracked-files=no'],cwd=upstream,text=True).strip():raise ValueError('Upstream tracked files modified')
 sys.path.insert(0,str(upstream))
 return upstream

def load_model(upstream,weights,name):
 import torch
 from hydra import initialize_config_dir,compose
 from hydra.utils import instantiate
 from omegaconf import OmegaConf
 if name not in MODELS:raise ValueError('Unsupported official model')
 checkpoint=Path(weights)/(name+'.ckpt')
 # Check BEFORE pickle loading. Only these exact official publisher bytes are trusted.
 if digest(checkpoint)!=MODELS[name]:raise ValueError('Checkpoint hash mismatch')
 with initialize_config_dir(version_base='1.2',config_dir=str(upstream/'config')):
  config=compose(config_name='base',overrides=['experiment='+name])
 ckpt=torch.load(checkpoint,map_location='cpu',weights_only=False)
 pose_config=OmegaConf.to_container(config.pose_module,resolve=True)
 if OmegaConf.to_container(ckpt['hyper_parameters']['network_conf'],resolve=True)!=pose_config:raise ValueError('Checkpoint/config architecture mismatch')
 tracking=name=='tracking_vemg2pose'
 if bool(config.provide_initial_pos)!=tracking or ckpt['hyper_parameters']['provide_initial_pos']!=tracking:raise ValueError('Initialization mode mismatch')
 model=instantiate(config.pose_module, _convert_="all")
 if any(not k.startswith('model.') for k in ckpt['state_dict']):raise ValueError('Unexpected checkpoint parameter namespace')
 model.load_state_dict({k[6:]:v for k,v in ckpt['state_dict'].items()},strict=True);model.eval()
 cfg=OmegaConf.to_container(config,resolve=True)
 config_bytes=json.dumps(cfg,sort_keys=True,separators=(',',':')).encode()
 return model,config,cfg,hashlib.sha256(config_bytes).hexdigest()

def predict_without_targets(model,emg,initial=None):
 """Only EMG and optional ONE seed pose cross this inference boundary."""
 import torch
 n=emg.shape[-1]-model.left_context-model.right_context
 if n<=0:raise ValueError('Window shorter than model context')
 if initial is None:initial=torch.zeros((emg.shape[0],20),dtype=emg.dtype,device=emg.device)
 if initial.shape!=(emg.shape[0],20) or not torch.isfinite(initial).all():raise ValueError('Invalid initial pose')
 with torch.inference_mode():return model.align_predictions(model._predict_pose(emg,initial),n)

def validate_window(rows,start,count,tracking,left):
 if start<0 or count<=0 or len(rows)!=count:raise ValueError('Incomplete or invalid input interval')
 if not np.isfinite(rows['emg']).all() or not np.isfinite(rows['joint_angles']).all() or not np.isfinite(rows['time']).all():raise ValueError('Nonfinite input')
 dt=np.diff(rows['time'])
 if (dt<=0).any() or (dt>.002).any():raise ValueError('Nonmonotonic or gapped inference input')
 mask=no_ik_failure(rows['joint_angles'])
 if tracking and (left>=len(mask) or not mask[left]):raise ValueError('Tracking initial reference is missing; choose a valid initialization window')
 return mask

def run(upstream,weights,root,recording,name,start,output,report):
 import torch
 torch.set_num_threads(4);torch.manual_seed(42);torch.use_deterministic_algorithms(True)
 upstream=verify_upstream(upstream);weights=external_root(weights);root=external_root(root);output=external_root(output)
 if output.exists():raise ValueError('Choose a new cache directory; never overwrite')
 if any(output==p or p in output.parents or output in p.parents for p in [root,weights,upstream]):raise ValueError('Cache destination must be separate from originals, weights and upstream')
 catalog=metadata_index(root/'emg2pose_metadata.csv')
 if recording not in catalog or Path(recording).name!=recording:raise ValueError('Unknown recording ID')
 metadata=catalog[recording]
 if metadata['split'] not in ('val','test'):raise ValueError('This validation tool permits official val/test only')
 source=root/'recordings'/(recording+'.hdf5');source_sha=digest(source)
 release=acquire(root)
 if release['extracted_sha256'].get(source.name)!=source_sha:raise ValueError('Source differs from pinned mini release')
 model,config,resolved,config_sha=load_model(upstream,weights,name)
 count=int(config.datamodule.val_test_window_length);tracking=name=='tracking_vemg2pose'
 with h5py.File(source,'r') as f:rows=f['emg2pose/timeseries'][start:start+count]
 mask=validate_window(rows,start,count,tracking,model.left_context)
 from emg2pose.transforms import ExtractToTensor
 emg=ExtractToTensor()(rows).T.unsqueeze(0).contiguous()
 angles=torch.from_numpy(rows['joint_angles'].copy()).T.unsqueeze(0)
 initial=angles[...,model.left_context].clone() if tracking else None
 t=time.perf_counter();pred=predict_without_targets(model,emg,initial);elapsed=time.perf_counter()-t
 # Independent official public forward invocation receives original labels/mask.
 batch={'emg':emg,'joint_angles':angles,'no_ik_failure':torch.from_numpy(mask.copy()).unsqueeze(0)}
 with torch.inference_mode():official,_,official_mask=model.forward(batch,tracking)
 maximum=float((pred-official).abs().max())
 if not torch.isfinite(pred).all() or maximum>1e-6:raise ValueError('Official forward parity failed')
 changed=angles+123.0
 if tracking:changed[...,model.left_context]=angles[...,model.left_context]
 with torch.inference_mode():perturbed,_,_=model.forward({**batch,'joint_angles':changed},tracking)
 leakage=float((pred-perturbed).abs().max())
 seed_effect=None
 if tracking:
  seeded=predict_without_targets(model,emg,initial+.25)
  seed_effect=float((pred-seeded).abs().max())
  if seed_effect<=1e-6:raise ValueError('Tracking initial-pose sensitivity check failed')
 if leakage>1e-6:raise ValueError('Unexpected reference dependence beyond allowed seed')
 lo=model.left_context;hi=count-model.right_context;times=rows['time'][lo:hi].astype('<f8');valid=mask[lo:hi].astype('u1')
 if not np.array_equal(official_mask.numpy()[0],valid.astype(bool)):raise ValueError('Official mask mismatch')
 values=pred[0].T.contiguous().numpy().astype('<f4')
 if values.shape!=(len(times),20):raise ValueError('Prediction shape mismatch')
 payload=times.tobytes()+values.tobytes()+valid.tobytes()
 if digest(source)!=source_sha:raise ValueError('Source changed during inference')
 from emg2pose.constants import JOINTS
 manifest={'format':FORMAT,'model':name,'mode':'tracking-initial-reference' if tracking else 'regression-emg-only',
 'upstreamCommit':COMMIT,'checkpointSha256':MODELS[name],'archiveSha256':ARCHIVE_SHA,'configSha256':config_sha,'configJson':json.dumps(resolved,sort_keys=True,separators=(',',':')),
 'sourceSha256':source_sha,'metadataSha256':digest(root/'emg2pose_metadata.csv'),'metadata':metadata,'jointNames':[j.name for j in JOINTS],
 'units':{'time':'unix-seconds','angles':'radians'},'layout':'f64-time,f32-prediction20,u8-reference-valid; little-endian',
 'binary':'predictions.bin','binaryBytes':len(payload),'binarySha256':hashlib.sha256(payload).hexdigest(),
 'count':len(times),'inputStart':start,'inputCount':count,'outputStart':start+lo,'leftContext':lo,'rightContext':model.right_context,
 'firstTime':float(times[0]),'lastTime':float(times[-1]),'initialReferenceIndex':start+lo if tracking else None,
 'preprocessing':'Official ExtractToTensor; raw-as-released, no augmentation, additional scaling, filtering or left sign flip',
 'windowPolicy':'one independent official-length validation window; recurrent state reset; not full benchmark sampling',
 'alignment':'Official linear prediction upsampling to output row count; preserved source timestamps; not a streaming latency claim',
 'license':LICENSE,'attribution':'Meta emg2pose / Salter et al. 2024; https://github.com/facebookresearch/emg2pose',
 'software':{'python':platform.python_version(),'torch':torch.__version__,'numpy':np.__version__,'platform':platform.platform(),'threads':4,'seed':42},
 'runnerSha256':digest(__file__),'inferenceSeconds':elapsed,'officialParityMaxAbsRad':maximum,'labelPerturbationMaxAbsRad':leakage,'initialPosePerturbationMaxAbsRad':seed_effect}
 output.mkdir(parents=True);(output/'.gitignore').write_text('*\n');(output/'predictions.bin').write_bytes(payload);write_json(output/'prediction.json',manifest)
 evidence={k:manifest[k] for k in ['model','mode','checkpointSha256','configSha256','sourceSha256','count','inputStart','inputCount','outputStart','initialReferenceIndex','firstTime','lastTime','software','inferenceSeconds','officialParityMaxAbsRad','labelPerturbationMaxAbsRad','initialPosePerturbationMaxAbsRad','runnerSha256']}
 evidence.update({'recording':recording,'officialSplit':metadata['split'],'invalidReferenceRows':int((valid==0).sum()),'sourceUnchanged':True,'binarySha256':manifest['binarySha256']})
 if report:write_json(Path(report),evidence)
 print(json.dumps(evidence));return manifest

if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--accept-noncommercial',action='store_true',required=True)
 p.add_argument('--weights',type=Path,required=True);p.add_argument('--acquire',action='store_true');p.add_argument('--upstream',type=Path);p.add_argument('--root',type=Path);p.add_argument('--recording');p.add_argument('--model',choices=MODELS);p.add_argument('--start',type=int,default=0);p.add_argument('--output',type=Path);p.add_argument('--report',type=Path)
 a=p.parse_args()
 if a.acquire:acquire_models(a.weights)
 if a.model:run(a.upstream,a.weights,a.root,a.recording,a.model,a.start,a.output,a.report)
 elif not a.acquire:p.error('Choose --acquire or --model')
