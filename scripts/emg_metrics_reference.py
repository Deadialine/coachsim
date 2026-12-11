"""Phase 11: external real-data fixtures from actual official metrics and NumPy.
No participant arrays are written to the repository.
"""
import argparse, json, sys, importlib.util, __future__
from pathlib import Path
import numpy as np
import h5py
import torch
sys.path.insert(0,str(Path(__file__).resolve().parent))
from emg_inference import verify_upstream
from emg_dataset import external_root,digest,no_ik_failure

def generate(upstream,data,caches,output):
    upstream=verify_upstream(upstream); output=external_root(output)
    if output.exists(): raise ValueError('Choose a new external fixture directory')
    # Existing Phase 04 Python 3.12 compatibility: defer annotations, no numeric edits.
    spec=importlib.util.spec_from_file_location('emg2pose.kinematics',upstream/'emg2pose/kinematics.py')
    module=importlib.util.module_from_spec(spec);sys.modules[spec.name]=module
    exec(compile(Path(spec.origin).read_text(),spec.origin,'exec',flags=__future__.annotations.compiler_flag),module.__dict__)
    from emg2pose.metrics import get_default_metrics
    geometry=upstream/'emg2pose/UmeTrack/dataset/generic_hand_model.json'
    assert digest(geometry)=='96649ddf7d036be3357dadd7c13db325a18638c6713583fbbbdd71446ce07564'
    torch.set_num_threads(4)
    fixtures=[]
    for side in ['left','right']:
      for model in ['regression_vemg2pose','tracking_vemg2pose','regression_neuropose']:
        name=f'v3-{model}-{side}';cache=caches/name
        m=json.loads((cache/'prediction.json').read_text()); n=m['count']
        assert digest(cache/'predictions.bin')==m['binarySha256']
        source=data/'recordings'/(m['metadata']['filename']+'.hdf5')
        # Catalog filenames already include the extension in some versions.
        if not source.exists():source=data/'recordings'/m['metadata']['filename']
        assert digest(source)==m['sourceSha256']
        with h5py.File(source,'r') as f: rows=f['emg2pose/timeseries'][m['outputStart']:m['outputStart']+n]
        raw=(cache/'predictions.bin').read_bytes()
        times=np.frombuffer(raw,dtype='<f8',count=n)
        pred=np.frombuffer(raw,dtype='<f4',count=n*20,offset=n*8).reshape(n,20).copy()
        mask=np.frombuffer(raw,dtype='u1',count=n,offset=n*88).astype(bool)
        assert np.array_equal(times,rows['time']) and np.array_equal(mask,no_ik_failure(rows['joint_angles']))
        target=rows['joint_angles'].copy();p=torch.tensor(pred.T[None],dtype=torch.float64);t=torch.tensor(target.T[None],dtype=torch.float64);v=torch.tensor(mask[None])
        official={}
        with torch.inference_mode():
          for metric in get_default_metrics():
            if hasattr(metric,'hand_model'):metric.hand_model.double()
            official.update({k.removeprefix('val_'):float(x) for k,x in metric(p,t,v,'val').items()})
        e=pred.astype('float64')[mask]-target.astype('float64')[mask]
        expected={'official':official,'rmseRad':float(np.sqrt(np.mean(e**2))),
          'jointMAE':np.abs(e).mean(axis=0).tolist(),'jointRMSE':np.sqrt((e**2).mean(axis=0)).tolist(),
          'fingerRMSE':np.sqrt((e**2).reshape(-1,5,4).mean(axis=(0,2))).tolist(),
          'validRows':int(mask.sum()),'positionalRows':int(mask[::40].sum()),'geometrySha256':digest(geometry),
          'sourceSha256':digest(source),'binarySha256':m['binarySha256'],'precision':'float64 official metrics on original float32 angles',
          'metricsSourceSha256':digest(upstream/'emg2pose/metrics.py')}
        fixtures.append((name,target.astype('<f4').tobytes(),expected))
    output.mkdir(parents=True)
    for name,target,expected in fixtures:
      (output/(name+'.targets.bin')).write_bytes(target)
      (output/(name+'.json')).write_text(json.dumps(expected,allow_nan=False,indent=2),encoding='utf-8')
    print(json.dumps({'fixtures':len(fixtures),'output':str(output),'rows':sum(len(x[1])//80 for x in fixtures),'geometrySha256':digest(geometry)}))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for key in ['upstream','data','caches','output']:p.add_argument('--'+key,type=Path,required=True)
    a=p.parse_args();generate(a.upstream,a.data,a.caches,a.output)
