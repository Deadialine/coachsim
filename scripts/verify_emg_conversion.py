"""Compare all converted rows to original HDF5; raw probe output stays local."""
import argparse
import hashlib
import json
from pathlib import Path
import h5py
import numpy as np
from emg_dataset import digest, external_root, no_ik_failure, write_json


def verify(root, package, report, probes):
    probes = external_root(probes)  # Never emit raw acceptance samples into the checkout.
    root, package, report = Path(root).resolve(), Path(package).resolve(), Path(report).resolve()
    if report == probes or any(output == base or base in output.parents
                              for output in (report, probes) for base in (root, package)):
        raise ValueError('Evidence outputs must be distinct and outside original/converted directories')
    results=[];samples=[]
    for path in sorted(package.glob('*.pose.json')):
        m=json.loads(path.read_text());source=root/'recordings'/(m['metadata']['filename']+'.hdf5')
        before=digest(source)
        if before!=m['sourceSha256']:raise ValueError('Source hash mismatch')
        with h5py.File(source,'r') as f,(package/m['binary']).open('rb') as binary:
            ds=f['emg2pose/timeseries'];count=0
            for c in m['chunks']:
                binary.seek(c['offset']);b=binary.read(c['bytes']);n=c['count'];a=ds[c['start']:c['start']+n]
                if hashlib.sha256(b).hexdigest()!=c['sha256']:raise ValueError('Chunk hash mismatch')
                for actual,expected in [
                    (np.frombuffer(b,dtype='<f8',count=n),a['time']),
                    (np.frombuffer(b,dtype='<f4',count=n*16,offset=n*8).reshape(n,16),a['emg']),
                    (np.frombuffer(b,dtype='<f4',count=n*20,offset=n*72).reshape(n,20),a['joint_angles']),
                    (np.frombuffer(b,dtype='u1',count=n,offset=n*152),no_ik_failure(a['joint_angles']))]:
                    np.testing.assert_array_equal(actual,expected)
                count+=n
            if count!=len(ds):raise ValueError('Incomplete roundtrip')
            indices=sorted({0,len(ds)//2,len(ds)-1,8191,8192})
            for i in indices:
                a=ds[i];samples.append({'id':m['metadata']['filename'],'index':i,'time':float(a['time']),
                                       'emg':a['emg'].tolist(),'angles':a['joint_angles'].tolist(),'valid':int(no_ik_failure(a['joint_angles']))})
        if digest(source)!=before:raise ValueError('Original modified')
        results.append({'id':m['metadata']['filename'],'samples':count,'chunks':len(m['chunks']),'sourceSha256':before,
                        'allRowsExact':True,'sourceUnchanged':True,'probeIndices':indices})
    if not results:raise ValueError('No converted recordings')
    write_json(report,{'records':results,'totalRows':sum(r['samples'] for r in results)})
    write_json(probes,samples)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for key in ['root','package','report','probes']:p.add_argument('--'+key,type=Path,required=True)
    a=p.parse_args();verify(a.root,a.package,a.report,a.probes)
