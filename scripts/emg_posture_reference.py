"""Independent NumPy posture/feature validation on immutable local HDF5 files."""
import argparse,json,sys
from pathlib import Path
import numpy as np
import h5py
sys.path.insert(0,str(Path(__file__).resolve().parent))
from emg_dataset import external_root,digest,no_ik_failure

def analyze(rows,duration):
    times=rows['time'];valid=no_ik_failure(rows['joint_angles']);gap=np.r_[False,np.diff(times)>.002]
    boundaries=np.flatnonzero(np.r_[True,(valid[1:]!=valid[:-1])|gap[1:],True])
    windows=[];used=0
    for lo,hi in zip(boundaries[:-1],boundaries[1:]):
      if not valid[lo]:continue
      start=int(lo)
      while start<hi:
        end=int(np.searchsorted(times,times[start]+duration,side='left'))
        if end>=hi:break
        q=rows['joint_angles'][start:end+1].astype('float64');emg=rows['emg'][start:end+1].astype('float64');t=times[start:end+1];n=len(t);span=float(t[-1]-t[0]);deg=q*(180/np.pi)
        sd=deg.std(axis=0);speed=float(np.max(np.abs(np.diff(q,axis=0))*(180/np.pi)/np.diff(t)[:,None]))
        spectral=[]
        for ch in range(16):
          ts=t[-256:];x=emg[-256:,ch]
          if len(ts)<256:spectral.append({'available':False});continue
          dt=(ts[-1]-ts[0])/255
          if np.max(np.abs(np.diff(ts)/dt-1))>.01:spectral.append({'available':False});continue
          taper=.5-.5*np.cos(2*np.pi*np.arange(256)/256);p=np.abs(np.fft.rfft((x-x.mean())*taper))**2/((1/dt)*np.sum(taper*taper));p[1:-1]*=2;freq=np.fft.rfftfreq(256,dt)
          if p.sum()==0:spectral.append({'available':False});continue
          spectral.append({'available':True,'meanHz':float(np.sum(freq*p)/p.sum()),'medianHz':float(freq[np.searchsorted(np.cumsum(p),p.sum()/2)]),'startTime':float(ts[0]),'endTime':float(ts[-1])})
        windows.append({'start':start,'endExclusive':end+1,'startTime':float(t[0]),'endTime':float(t[-1]),'rows':n,'durationSec':span,'validFraction':1,'meanDeg':deg.mean(axis=0).tolist(),'sdDeg':sd.tolist(),'maxSpeedDeg':speed,'stationary':bool(speed<=3 and sd.max()<=1),
          'emg':{'rms':np.sqrt((emg**2).mean(axis=0)).tolist(),'mav':np.abs(emg).mean(axis=0).tolist(),'waveformLengthPerSec':(np.abs(np.diff(emg,axis=0)).sum(axis=0)/span).tolist(),'logVariance':np.log(np.maximum(emg.var(axis=0),1e-12)).tolist(),'spectral':spectral}})
        used+=n;start=end+1
    counts={'rows':len(rows),'invalidRows':int((~valid).sum()),'gaps':int(gap.sum()),'incompleteValidRows':int(valid.sum()-used),'windows':len(windows),'stationaryWindows':sum(w['stationary'] for w in windows),'dynamicWindows':sum(not w['stationary'] for w in windows)}
    return {'counts':counts,'windows':windows}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--data',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
    out=external_root(a.output);out.mkdir(parents=True,exist_ok=False)
    summary=[]
    for side in ['left','right']:
      source=next((a.data/'recordings').glob('*recording-1_'+side+'.hdf5'));sha=digest(source)
      with h5py.File(source,'r') as f:rows=f['emg2pose/timeseries'][:]
      for duration in [.5,1,2]:
        report=analyze(rows,duration);report['sourceSha256']=sha
        (out/f'{side}-{duration:g}.json').write_text(json.dumps(report,allow_nan=False),encoding='utf-8')
        summary.append({'side':side,'durationSec':duration,**report['counts']})
      assert digest(source)==sha
    print(json.dumps({'results':summary,'sourceUnchanged':True}))
