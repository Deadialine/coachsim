"""Phase 13 paired frozen-checkpoint inference perturbations; never retraining."""
import argparse,json,sys,time,platform,hashlib
from pathlib import Path
import numpy as np
import h5py
sys.path.insert(0,str(Path(__file__).resolve().parent))
from emg_inference import verify_upstream,load_model,predict_without_targets,validate_window,MODELS
from emg_dataset import external_root,digest,acquire,metadata_index,COMMIT,write_json
DEFAULT_PLAN={'format':'coachsim-ablation-plan-1','seed':13013,'conditions':[
 {'id':'baseline','channels':list(range(16)),'noiseStd':0,'shift':0},
 {'id':'distributed8','channels':list(range(0,16,2)),'noiseStd':0,'shift':0},
 {'id':'adjacent8','channels':list(range(8)),'noiseStd':0,'shift':0},
 {'id':'zero-input','channels':[],'noiseStd':0,'shift':0},
 {'id':'noise-1','channels':list(range(16)),'noiseStd':1,'shift':0},
 {'id':'shift-1','channels':list(range(16)),'noiseStd':0,'shift':1}]}

def validate_plan(plan):
    if plan.get('format')!='coachsim-ablation-plan-1' or type(plan.get('seed')) is not int or not 0<=plan['seed']<2**32:raise ValueError('Invalid plan/seed')
    conditions=plan.get('conditions',[])
    if not 1<=len(conditions)<=32:raise ValueError('Expected 1-32 conditions')
    ids=set()
    for c in conditions:
      name=c.get('id');channels=c.get('channels')
      if not isinstance(name,str) or not name or len(name)>60 or any(x not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_' for x in name) or name in ids:raise ValueError('Invalid/duplicate condition ID')
      ids.add(name)
      if not isinstance(channels,list) or any(type(v)is not int or v<0 or v>15 for v in channels) or len(set(channels))!=len(channels):raise ValueError('Invalid channel subset')
      if type(c.get('noiseStd')) not in (int,float) or not np.isfinite(c['noiseStd']) or not 0<=c['noiseStd']<=100:raise ValueError('Invalid noise scale')
      if type(c.get('shift')) is not int or not -15<=c['shift']<=15:raise ValueError('Invalid circular shift')
    b=conditions[0]
    if b['id']!='baseline' or sorted(b['channels'])!=list(range(16)) or b['noiseStd']!=0 or b['shift']!=0:raise ValueError('First condition must be unchanged baseline')
    return plan

def perturb(emg,condition,seed):
    # C,T input; roll maps original channel c to model input (c + shift) mod 16.
    x=np.asarray(emg,dtype=np.float32)
    if x.ndim!=2 or x.shape[0]!=16 or not np.isfinite(x).all():raise ValueError('Expected finite 16-channel input')
    out=np.roll(x,condition['shift'],axis=0).copy()
    if condition['noiseStd']:
      out+=np.random.default_rng(seed).normal(0,condition['noiseStd'],out.shape).astype(np.float32)
    inactive=sorted(set(range(16))-set(condition['channels']));out[inactive]=0
    return out

def run(upstream,weights,data,output,plan):
    import torch
    plan=validate_plan(plan);upstream=verify_upstream(upstream);weights=external_root(weights);data=external_root(data);output=external_root(output)
    if output.exists() or any(output==p or p in output.parents or output in p.parents for p in [upstream,weights,data]):raise ValueError('Choose a new, separate external output directory')
    torch.set_num_threads(4);torch.manual_seed(plan['seed']);torch.use_deterministic_algorithms(True)
    release=acquire(data);catalog=metadata_index(data/'emg2pose_metadata.csv');results=[]
    output.mkdir(parents=True);(output/'.gitignore').write_text('*\n');write_json(output/'plan.json',plan)
    for name in MODELS:
      model,config,resolved,config_sha=load_model(upstream,weights,name)
      count=int(config.datamodule.val_test_window_length);tracking=name=='tracking_vemg2pose'
      for side in ['left','right']:
        source=next((data/'recordings').glob('*recording-1_'+side+'.hdf5'));metadata=catalog[source.stem];sha=digest(source)
        if metadata['split'] not in ['val','test'] or metadata.get('held_out_user')!='True':raise ValueError('Requires official held-out-user val/test metadata')
        if release['extracted_sha256'][source.name]!=sha:raise ValueError('Source hash mismatch')
        with h5py.File(source,'r') as f:rows=f['emg2pose/timeseries'][:count]
        mask=validate_window(rows,0,count,tracking,model.left_context);lo=model.left_context;hi=count-model.right_context
        emg=rows['emg'].T.copy();target=rows['joint_angles'][lo:hi].astype('float64');valid=mask[lo:hi]
        if not valid.any():raise ValueError('No valid targets')
        initial=torch.from_numpy(rows['joint_angles'][lo].copy()).unsqueeze(0) if tracking else None
        baseline=None
        for condition in plan['conditions']:
          x=perturb(emg,condition,plan['seed']);tensor=torch.from_numpy(x).unsqueeze(0).contiguous()
          begin=time.perf_counter();prediction=predict_without_targets(model,tensor,initial)[0].T.contiguous().numpy();elapsed=time.perf_counter()-begin
          if not np.isfinite(prediction).all():raise ValueError('Nonfinite prediction')
          error=prediction.astype('float64')[valid]-target[valid];mae=float(np.abs(error).mean());rmse=float(np.sqrt((error**2).mean()))
          if baseline is None:
            with torch.inference_mode():official,_,_=model.forward({'emg':tensor,'joint_angles':torch.from_numpy(rows['joint_angles'].copy()).T[None],'no_ik_failure':torch.from_numpy(mask.copy())[None]},tracking)
            parity=float(np.max(np.abs(prediction-official[0].T.numpy())))
            if parity>1e-6:raise ValueError('Baseline official parity failed')
            baseline={'maeRad':mae,'rmseRad':rmse}
          filename=f'{name}-{side}-{condition["id"]}.bin';payload=prediction.astype('<f4').tobytes();(output/filename).write_bytes(payload)
          results.append({'model':name,'side':side,'mode':'tracking-initial-reference' if tracking else 'regression-emg-only','condition':condition,'seed':plan['seed'],'metadata':metadata,'sourceSha256':sha,'checkpointSha256':MODELS[name],'configSha256':config_sha,'inputStart':0,'inputCount':count,'outputStart':lo,'outputCount':len(prediction),'firstTime':float(rows['time'][lo]),'lastTime':float(rows['time'][hi-1]),'initialReferenceIndex':lo if tracking else None,'validRows':int(valid.sum()),'maeRad':mae,'rmseRad':rmse,'deltaMaeRad':mae-baseline['maeRad'],'deltaRmseRad':rmse-baseline['rmseRad'],'perJointMaeRad':np.abs(error).mean(axis=0).tolist(),'inferenceSeconds':elapsed,'predictionFile':filename,'predictionSha256':hashlib.sha256(payload).hexdigest(),'perturbedInputSha256':hashlib.sha256(x.tobytes()).hexdigest(),'baselineOfficialParityMaxRad':parity})
        if digest(source)!=sha:raise ValueError('Source changed')
    report={'format':'coachsim-ablation-results-1','plan':plan,'upstreamCommit':COMMIT,'metadataSha256':digest(data/'emg2pose_metadata.csv'),'runnerSha256':digest(__file__),'software':{'python':platform.python_version(),'numpy':np.__version__,'torch':torch.__version__,'threads':4},'scope':'paired frozen-model inference sensitivity on official held-out-user validation mini windows; not full benchmark or new held-out test','perturbationOrder':'circular shift, additive seeded Gaussian noise in raw units, zero inactive model-input slots; no fitting','retraining':{'status':'not-run','reason':'Local mini contains no official training split; no retrained weights or performance claim'},'limitations':['Index shifts are synthetic displacement proxies, not measured electrode relocation','Masking does not retrain or physically remove sensors','Noise is artificial, not physiological EMG','Tracking uses one valid reference seed; regression does not','No subset selection based on these outcomes; windows differ between model families'],'results':results}
    write_json(output/'ablation-results.json',report);print(json.dumps({'conditions':len(plan['conditions']),'results':len(results),'retraining':'not-run','sourceUnchanged':True}))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for key in ['upstream','weights','data','output']:p.add_argument('--'+key,type=Path,required=True)
    p.add_argument('--plan',type=Path);p.add_argument('--accept-noncommercial',action='store_true',required=True);a=p.parse_args()
    run(a.upstream,a.weights,a.data,a.output,json.loads(a.plan.read_text()) if a.plan else DEFAULT_PLAN)
