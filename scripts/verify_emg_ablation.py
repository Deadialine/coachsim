"""Independent HDF5 checks of exported Phase 13 predictions and rehearsal logs."""
import argparse, hashlib, json
from pathlib import Path
import h5py
import numpy as np

def independent_valid(angles):
    return np.any(np.abs(angles)>1e-8,axis=-1)

def verify(data, output, caches, logs):
    report=json.loads((output/'ablation-results.json').read_text())
    maximum=0.; baselines=0; inputs=0; protocols=[]
    for r in report['results']:
        source=next((data/'recordings').glob('*recording-1_'+r['side']+'.hdf5'))
        assert hashlib.sha256(source.read_bytes()).hexdigest()==r['sourceSha256']
        with h5py.File(source) as f: rows=f['emg2pose/timeseries'][:r['inputCount']]
        lo=r['outputStart']; hi=lo+r['outputCount']
        targets=rows['joint_angles'][lo:hi].astype('float64')
        valid=independent_valid(targets)
        payload=(output/r['predictionFile']).read_bytes()
        assert hashlib.sha256(payload).hexdigest()==r['predictionSha256']
        prediction=np.frombuffer(payload,dtype='<f4').reshape(-1,20).astype('float64')
        error=prediction[valid]-targets[valid]
        values=[np.abs(error).mean(),np.sqrt(np.square(error).mean()),*np.abs(error).mean(axis=0)]
        expected=[r['maeRad'],r['rmseRad'],*r['perJointMaeRad']]
        maximum=max(maximum,float(np.max(np.abs(np.array(values)-expected))))
        assert valid.sum()==r['validRows'] and maximum<1e-10
        c=r['condition']
        if not c['noiseStd']:
            x=np.zeros((16,len(rows)),dtype='<f4')
            for channel in c['channels']: x[channel]=rows['emg'][:,(channel-c['shift'])%16]
            assert hashlib.sha256(x.tobytes()).hexdigest()==r['perturbedInputSha256'];inputs+=1
        if c['id']=='baseline':
            old=(caches/f"v3-{r['model']}-{r['side']}"/'predictions.bin').read_bytes()
            assert payload==old[len(prediction)*8:len(prediction)*88];baselines+=1
    log_files=sorted(logs.glob('*-rehearsal.json'))
    if not log_files: raise ValueError('No rehearsal logs to verify')
    for file in log_files:
        log=json.loads(file.read_text());side=file.name.split('-')[0]
        with h5py.File(next((data/'recordings').glob('*recording-1_'+side+'.hdf5'))) as f: rows=f['emg2pose/timeseries'][:]
        trials=[t for t in log['protocol']['targets'] for _ in range(t['repeats'])]
        trial=0; start=None; until=None; accepted=[]
        for i,row in enumerate(rows):
            if trial==len(trials): break
            time=float(row['time']);t=trials[trial]
            if until is not None:
                if time<until: continue
                until=None
            if i and time-float(rows['time'][i-1])>.002:start=None
            valid=bool(independent_valid(row['joint_angles']))
            error=np.max(np.abs(row['joint_angles'].astype('float64')*180/np.pi-t['anglesDeg']))
            if not valid or error>t['toleranceDeg']: start=None;continue
            if start is None:start=i
            if time-float(rows['time'][start])>=t['holdSec']:
                accepted.append((start,i+1));trial+=1;start=None
                if t['restSec']>0:until=time+t['restSec']
        assert accepted==[(x['start'],x['endExclusive']) for x in log['accepted']]
        assert log['completedTrials']==trial
        assert log['status']==('complete' if trial==len(trials) else 'incomplete')
        protocols.append({'file':file.name,'status':log['status'],'accepted':accepted})
    return {'results':len(report['results']),'maxMetricDifference':maximum,'baselineCachesByteIdentical':baselines,'independentShiftMaskHashes':inputs,'protocols':protocols,'noiseNote':'Seeded Gaussian implementation covered by unit tests; no independent RNG implementation claimed'}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for name in ['data','output','caches','logs']:p.add_argument('--'+name,type=Path,required=True)
    a=p.parse_args(); print(json.dumps(verify(a.data,a.output,a.caches,a.logs),indent=2))
