"""Phase 01 only: pinned mini acquisition, safe extraction and read-only audit.

No conversion, inference, browser adapter or participant upload.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
COMMIT = '5f6f62b1a0a08426adffe55900842e75a8adb38c'
BASE = 'https://fb-ctrl-oss.s3.amazonaws.com/emg2pose/'
RELEASE = {
    'emg2pose_metadata.csv': (5674462, '0e7ad04a79a0f162385d22ec8d6f43af9b8360978ca11ef9d601bbf9594b09e6'),
    'emg2pose_dataset_mini.tar': (647198208, 'd7400e98508ccbb2139c2d78e552867b23501f637456546fd6680f3fe7fec50d'),
}


def digest(path):
    with Path(path).open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def write_json(path, value):
    Path(path).write_text(json.dumps(value, indent=2, allow_nan=False) + '\n', encoding='utf-8')


def external_root(path):
    path = Path(path).resolve()
    if path == ROOT or ROOT in path.parents:
        raise ValueError('Data root must be outside the CoachSim repository')
    if any(p.lower().startswith(('onedrive', 'dropbox')) for p in path.parts):
        raise ValueError('Choose a nonsynced local data root')
    return path


def download(root, name):
    size, sha = RELEASE[name]
    target = root / name
    if target.exists():
        if target.stat().st_size != size or digest(target) != sha:
            raise ValueError(f'Existing release file differs: {name}; never overwritten')
        return
    temporary = target.with_suffix(target.suffix + '.part')
    if temporary.exists():
        raise ValueError(f'Interrupted download exists: {temporary}; move it aside before retry')
    with urllib.request.urlopen(BASE + name, timeout=60) as response, temporary.open('xb') as out:
        total = 0
        while block := response.read(1024 * 1024):
            total += len(block)
            if total > size:
                raise ValueError('Download exceeds pinned size')
            out.write(block)
    if temporary.stat().st_size != size or digest(temporary) != sha:
        raise ValueError(f'Download checksum mismatch: {name}')
    temporary.rename(target)


def safe_extract(archive, destination, max_bytes=700 * 1024**2, max_members=100):
    """Validate ALL members before writing into a fresh private staging directory."""
    destination = Path(destination)
    if destination.exists():
        raise ValueError('Extraction destination already exists; refusing to overwrite')
    with tarfile.open(archive, 'r:') as tar:
        members, seen, total = [], set(), 0
        for member in tar:
            parts = PurePosixPath(member.name).parts
            if (not parts or parts[0] != 'emg2pose_dataset_mini'
                    or '..' in parts or '\\' in member.name or ':' in member.name
                    or member.name.startswith('/') or len(parts) > 2
                    or str(PurePosixPath(member.name)) != member.name.rstrip('/')):
                raise ValueError(f'Unsafe archive path: {member.name}')
            key = member.name.rstrip('/').casefold()
            if key in seen:
                raise ValueError('Duplicate archive member')
            seen.add(key)
            if member.isdir():
                if len(parts) != 1:
                    raise ValueError('Unexpected archive directory')
            elif member.isfile() and not member.issparse():
                if len(parts) != 2 or not (parts[1].endswith('.hdf5') or parts[1] == 'metadata.csv'):
                    raise ValueError('Unexpected archive file')
                if parts[1].rstrip(' .') != parts[1]:
                    raise ValueError('Ambiguous Windows path')
                stem = parts[1].split('.')[0].upper()
                if stem in {'CON', 'PRN', 'AUX', 'NUL', *[f'COM{i}' for i in range(1, 10)], *[f'LPT{i}' for i in range(1, 10)]}:
                    raise ValueError('Reserved Windows filename')
            else:
                raise ValueError('Links, sparse files and special members are forbidden')
            total += member.size
            members.append(member)
            if len(members) > max_members or total > max_bytes or member.size < 0:
                raise ValueError('Archive extraction limit exceeded')
        destination.parent.mkdir(parents=True, exist_ok=True)
        stage = Path(tempfile.mkdtemp(prefix='.emg-extract-', dir=destination.parent))
        try:
            for member in members:
                if member.isfile():
                    with tar.extractfile(member) as source, (stage / PurePosixPath(member.name).name).open('xb') as out:
                        shutil.copyfileobj(source, out, 1024 * 1024)
            stage.rename(destination)
        except BaseException:
            assert stage.resolve().parent == destination.parent.resolve()
            shutil.rmtree(stage)  # only the fresh, private staging directory
            raise


def acquire(root):
    root = external_root(root)
    root.mkdir(parents=True, exist_ok=True)
    ignore = root / '.gitignore'
    if not ignore.exists():
        ignore.write_text('*\n', encoding='utf-8')
    for name in RELEASE:
        download(root, name)
    extracted = root / 'recordings'
    manifest_path = root / 'release-manifest.json'
    if extracted.exists():
        if not manifest_path.exists():
            raise ValueError('Existing extraction has no manifest')
        if extracted.is_symlink() or any(p.is_symlink() or not p.is_file() for p in extracted.iterdir()):
            raise ValueError('Unexpected extraction links/directories')
        manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
        actual = {p.name: digest(p) for p in extracted.iterdir() if p.is_file()}
        if actual != manifest['extracted_sha256']:
            raise ValueError('Extracted originals changed')
    else:
        safe_extract(root / 'emg2pose_dataset_mini.tar', extracted)
        if digest(extracted / 'metadata.csv') != RELEASE['emg2pose_metadata.csv'][1]:
            raise ValueError('Bundled and standalone metadata differ')
        manifest = {'schema': 'coachsim-emg-release-audit-1', 'upstream_commit': COMMIT,
                    'license': 'CC-BY-NC-SA-4.0',
                    'artifacts': {n: {'url': BASE+n, 'bytes': s, 'sha256': h} for n, (s, h) in RELEASE.items()},
                    'extracted_sha256': {p.name: digest(p) for p in sorted(extracted.iterdir())}}
        write_json(manifest_path, manifest)
    return manifest


def metadata_index(path):
    with Path(path).open(encoding='utf-8', newline='') as f:
        reader = csv.DictReader(f)
        required = {'filename', 'user', 'session', 'stage', 'side', 'split', 'generalization'}
        if not required.issubset(reader.fieldnames or []):
            raise ValueError('Missing metadata columns')
        result = {}
        for row in reader:
            key = row['filename']
            if not key or key in result or row['side'] not in ('left', 'right') or row['split'] not in ('train', 'val', 'test'):
                raise ValueError('Invalid or duplicate metadata row')
            result[key] = row
        return result


def no_ik_failure(angles):
    import numpy as np
    return ~np.all(np.isclose(angles, 0, rtol=1e-5, atol=1e-8), axis=-1)


def inspect_file(path, metadata, official=None):
    import h5py
    import numpy as np
    path = Path(path)
    with h5py.File(path, 'r') as f:
        # Refuse external/soft links and virtual/external datasets before dereference.
        if not isinstance(f.get('emg2pose', getlink=True), h5py.HardLink):
            raise ValueError('Missing/local emg2pose group required')
        group = f['emg2pose']
        if not isinstance(group, h5py.Group) or not isinstance(group.get('timeseries', getlink=True), h5py.HardLink):
            raise ValueError('Missing/local timeseries dataset required')
        ds = group['timeseries']
        if not isinstance(ds, h5py.Dataset) or ds.is_virtual or ds.external:
            raise ValueError('External/virtual dataset forbidden')
        if ds.ndim != 1 or not 2 <= len(ds) <= 10_000_000 or set(ds.dtype.names or ()) != {'emg', 'joint_angles', 'time'}:
            raise ValueError('Invalid compound timeseries schema')
        for field, shape in [('emg', (16,)), ('joint_angles', (20,)), ('time', ())]:
            dt = ds.dtype.fields[field][0]
            if dt.shape != shape or dt.base.kind != 'f':
                raise ValueError(f'Invalid {field} shape/type')
        attrs = {k: v.item() if isinstance(v, np.generic) else v for k, v in group.attrs.items()}
        for key in ('filename', 'side', 'user', 'session', 'stage', 'split', 'generalization', 'moving_hand'):
            if attrs.get(key) != metadata[key]:
                raise ValueError(f'Metadata disagreement: {key}')
        if attrs['filename'] != path.stem:
            raise ValueError('Filename disagrees with recording identity')
        for key in ('held_out_user', 'held_out_stage'):
            if metadata[key] not in ('True', 'False') or attrs.get(key) != (metadata[key] == 'True'):
                raise ValueError(f'Metadata disagreement: {key}')
        for key in ('start', 'end'):
            if not np.isfinite(float(metadata[key])) or attrs.get(key) != float(metadata[key]):
                raise ValueError(f'Metadata disagreement: {key}')
        if attrs.get('num_channels') != 16 or attrs.get('sample_rate') != 2000:
            raise ValueError('Unexpected acquisition metadata')
        previous = None
        invalid = count = duplicates = gaps = 0
        dt_min, dt_max = float('inf'), 0.0
        first, last = None, None
        low = np.full(36, np.inf); high = -low
        for offset in range(0, len(ds), 65536):
            a = ds[offset:offset+65536]
            if any(not np.isfinite(a[k]).all() for k in ds.dtype.names):
                raise ValueError('Nonfinite samples')
            t = a['time']
            delta = np.diff(t if previous is None else np.concatenate(([previous], t)))
            if (delta < 0).any():
                raise ValueError('Decreasing timestamps')
            duplicates += int((delta == 0).sum())
            gaps += int((delta > 1.5 / 2000).sum())
            dt_min = min(dt_min, float(delta.min()))
            dt_max = max(dt_max, float(delta.max()))
            if first is None: first = float(t[0])
            previous = last = float(t[-1])
            invalid += int((~no_ik_failure(a['joint_angles'])).sum())
            count += len(a)
            values = np.concatenate((a['emg'], a['joint_angles']), axis=1)
            low = np.minimum(low, values.min(axis=0)); high = np.maximum(high, values.max(axis=0))
        probes = [0, len(ds)//2, len(ds)-1]
        if not attrs['start'] <= first <= last <= attrs['end']:
            raise ValueError('Samples outside metadata interval')
        parity = None
        if official:
            with official(path) as ref:
                for i in probes:
                    if not np.array_equal(ref[i:i+1], ds[i:i+1]):
                        raise ValueError('Official loader sample mismatch')
                mask = ref.no_ik_failure
                for offset in range(0, len(ds), 65536):
                    if not np.array_equal(mask[offset:offset+65536], no_ik_failure(ds[offset:offset+65536]['joint_angles'])):
                        raise ValueError('Official mask mismatch')
                parity = {'probe_indices': probes, 'samples_equal': True, 'full_mask_equal': True}
        return {'file_id': path.stem, 'sha256': digest(path), 'samples': count,
                'dtype': ds.dtype.descr, 'itemsize': ds.dtype.itemsize, 'attributes': attrs,
                'source_metadata': metadata, 'first_time': first, 'last_time': last,
                'duration_s': last-first, 'mean_interval_s': (last-first)/(count-1),
                'min_interval_s': dt_min, 'max_interval_s': dt_max,
                'duplicate_timestamps': duplicates, 'gaps_over_0_75ms': gaps,
                'invalid_ik_rows': invalid, 'valid_ik_rows': count-invalid,
                'finite_rows': count, 'emg_min': low[:16].tolist(), 'emg_max': high[:16].tolist(),
                'angle_min_rad': low[16:].tolist(), 'angle_max_rad': high[16:].tolist(),
                'official_loader_parity': parity, 'root_members': list(f), 'group_members': list(group)}


def load_official(path):
    path = Path(path).resolve()
    if subprocess.check_output(['git', '-C', str(path), 'rev-parse', 'HEAD'], text=True).strip() != COMMIT:
        raise ValueError('Official source commit mismatch')
    if subprocess.check_output(['git', '-C', str(path), 'status', '--porcelain'], text=True).strip():
        raise ValueError('Official source checkout is dirty')
    sys.path.insert(0, str(path))
    from emg2pose.data import Emg2PoseSessionData
    return Emg2PoseSessionData


def inspect(root, upstream, output):
    import numpy as np
    import h5py
    import yaml
    from collections import Counter
    manifest = acquire(root)  # verifies cached originals; no overwrite
    root = Path(root)
    official = load_official(upstream)
    index = metadata_index(root / 'emg2pose_metadata.csv')
    split = yaml.safe_load((Path(upstream)/'config/data_split/mini_split.yaml').read_text())
    mini = {name: key for key, names in split.items() for name in names}
    files = []
    for path in sorted((root/'recordings').glob('*.hdf5')):
        if path.stem not in index: raise ValueError('Recording absent from catalog')
        record = inspect_file(path, index[path.stem], official)
        record['mini_smoke_split'] = mini.get(path.stem)
        files.append(record)
        print(f'Inspected {path.name}: {record["samples"]} rows', flush=True)
    if set(mini) - {f['file_id'] for f in files}: raise ValueError('Missing mini split recordings')
    report = {'schema': 'coachsim-emg-inspection-1', 'upstream_commit': COMMIT,
              'numpy': np.__version__, 'h5py': h5py.__version__, 'release': manifest,
              'catalog_recordings': len(index), 'local_recordings': len(files),
              'metadata_only_recordings': len(index)-len(files),
              'stages': dict(Counter(f['attributes']['stage'] for f in files)),
              'sides': dict(Counter(f['attributes']['side'] for f in files)),
              'catalog_splits': dict(Counter(f['source_metadata']['split'] for f in files)),
              'mini_smoke_splits': dict(Counter(f['mini_smoke_split'] or 'unassigned' for f in files)),
              'total_samples': sum(f['samples'] for f in files),
              'invalid_ik_rows': sum(f['invalid_ik_rows'] for f in files),
              'emg_units': 'raw-as-released; physical scaling not established by loader',
              'angle_units': 'radians per official FK contract; no per-field unit attribute assumed',
              'files': files}
    write_json(output, report)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['acquire', 'inspect'])
    parser.add_argument('--root', type=Path, required=True)
    parser.add_argument('--upstream', type=Path)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    if args.command == 'inspect':
        if not args.upstream or not args.output: parser.error('inspect requires --upstream and --output')
        inspect(args.root, args.upstream, args.output)
    else:
        acquire(args.root)
