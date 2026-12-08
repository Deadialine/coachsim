"""Phase 02: lossless local mini recording conversion; never modifies originals."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import tempfile
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
import h5py
import numpy as np
from emg_dataset import acquire, digest, external_root, inspect_file, metadata_index, no_ik_failure, write_json, COMMIT

VERSION = 'coachsim-emg-chunks-1'
CHUNK_ROWS = 8192


def convert(root, destination, ids):
    root = external_root(root)
    destination = external_root(destination)
    if destination.exists() or root == destination or root in destination.parents or destination in root.parents:
        raise ValueError('Choose a new output directory separate from originals')
    release = acquire(root)
    catalog = metadata_index(root/'emg2pose_metadata.csv')
    if not ids or len(ids) != len(set(ids)):
        raise ValueError('Select unique recording IDs')
    for name in ids:
        if name not in catalog or name + '.hdf5' not in release['extracted_sha256']:
            raise ValueError('Selected recording is not locally available: ' + name)
    destination.parent.mkdir(parents=True, exist_ok=True)
    stage = Path(tempfile.mkdtemp(prefix='.emg-convert-', dir=destination.parent))
    try:
        (stage/'.gitignore').write_text('*\n', encoding='utf-8')
        write_json(stage/'catalog.json', {'format': VERSION, 'upstreamCommit': COMMIT,
                   'metadataSha256': digest(root/'emg2pose_metadata.csv'), 'records': list(catalog.values())})
        for name in ids:
            path = root/'recordings'/(name+'.hdf5')
            audit = inspect_file(path, catalog[name])
            before = digest(path)
            chunks = []
            binary = stage/(name+'.pose.bin')
            with h5py.File(path, 'r') as source, binary.open('xb') as target:
                ds = source['emg2pose/timeseries']
                expected = np.dtype([('time','<f8'), ('joint_angles','<f4',(20,)), ('emg','<f4',(16,))])
                if ds.dtype != expected:
                    raise ValueError('Source dtype differs from pinned lossless contract')
                for start in range(0, len(ds), CHUNK_ROWS):
                    rows = ds[start:start+CHUNK_ROWS]
                    n = len(rows)
                    payload = b''.join([rows['time'].astype('<f8').tobytes(), rows['emg'].astype('<f4').tobytes(),
                                        rows['joint_angles'].astype('<f4').tobytes(), no_ik_failure(rows['joint_angles']).astype('u1').tobytes()])
                    payload += bytes((-len(payload)) % 8)
                    chunks.append({'start':start, 'count':n, 'offset':target.tell(), 'bytes':len(payload),
                                   'firstTime':float(rows['time'][0]), 'lastTime':float(rows['time'][-1]),
                                   'sha256':hashlib.sha256(payload).hexdigest()})
                    target.write(payload)
            if digest(path) != before or before != release['extracted_sha256'][path.name]:
                raise ValueError('Original changed during conversion')
            write_json(stage/(name+'.pose.json'), {
                'format':VERSION, 'converter':'emg_convert.py/1', 'upstreamCommit':COMMIT,
                'converterSha256':digest(__file__), 'sourceSha256':before,
                'metadataSha256':digest(root/'emg2pose_metadata.csv'),
                'license':'CC-BY-NC-SA-4.0', 'attribution':'Meta emg2pose; https://github.com/facebookresearch/emg2pose',
                'metadata':catalog[name], 'samples':audit['samples'], 'invalidRows':audit['invalid_ik_rows'],
                'units':{'time':'unix-seconds', 'emg':'raw-as-released', 'angles':'radians'},
                'mask':'valid = not all(abs(angle) <= 1e-8); official NumPy isclose-to-zero rule',
                'layout':'f64-time,f32-emg16,f32-angles20,u8-valid; little-endian; zero-pad-to-8',
                'binary':binary.name, 'binaryBytes':binary.stat().st_size, 'chunks':chunks})
            print(json.dumps({'recording':name, 'samples':audit['samples'], 'chunks':len(chunks), 'sourceUnchanged':True}), flush=True)
        stage.rename(destination)
    except BaseException:
        assert stage.resolve().parent == destination.parent.resolve()
        shutil.rmtree(stage)
        raise


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--recording', action='append', required=True)
    args = parser.parse_args()
    convert(args.root, args.output, args.recording)
