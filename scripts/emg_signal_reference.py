"""Independent NumPy/HDF5 signal fixtures. Output must remain external."""
import argparse, json
from pathlib import Path
import numpy as np
import h5py
from emg_dataset import external_root, digest

def main():
    p=argparse.ArgumentParser();p.add_argument("--root",required=True);p.add_argument("--converted",required=True);p.add_argument("--output",required=True);a=p.parse_args()
    out=external_root(a.output); records=[]
    for manifest in sorted(Path(a.converted).glob("*.pose.json")):
        m=json.loads(manifest.read_text()); path=Path(a.root)/"recordings"/(m["metadata"]["filename"]+".hdf5")
        before=digest(path)
        if before!=m["sourceSha256"]:raise ValueError("Source hash mismatch")
        with h5py.File(path,"r") as f:
            rows=f["emg2pose/timeseries"][:]; t=rows["time"];x=rows["emg"].astype(np.float64)
            probes=[]
            for i in [0,8191,8192,len(t)//2,len(t)-1]:
                rms={}
                for width in [.05,.1,.25]:
                    lo=int(np.searchsorted(t,t[i]-width,side="left"))
                    gaps=np.flatnonzero(np.diff(t[lo:i+1])>.002)
                    if len(gaps):lo+=int(gaps[-1])+1
                    rms[str(width)]=np.sqrt(np.mean(x[lo:i+1]**2,axis=0)).tolist()
                probe={"index":i,"time":float(t[i]),"raw":x[i].tolist(),"rms":rms}
                if i>=255:
                    times=t[i-255:i+1];fs=255/(times[-1]-times[0]);w=.5-.5*np.cos(2*np.pi*np.arange(256)/256)
                    y=x[i-255:i+1,3];y=(y-y.mean())*w
                    power=np.abs(np.fft.rfft(y))**2/(fs*np.sum(w*w));power[1:-1]*=2
                    probe["spectrum"]={"frequency":(np.arange(129)*fs/256).tolist(),"power":power.tolist()}
                probes.append(probe)
        if digest(path)!=before:raise ValueError("Source changed")
        records.append({"id":m["metadata"]["filename"],"sourceSha256":before,"probes":probes})
    Path(out).write_text(json.dumps(records))
    print(json.dumps({"records":len(records),"probes":sum(len(r["probes"]) for r in records),"sourceUnchanged":True,"numpy":np.__version__}))
if __name__=="__main__":main()
