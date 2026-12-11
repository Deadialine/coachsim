"""Synthetic malformed fixtures only; no participant data in tests or repository."""
import io
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch
import h5py
import numpy as np
import emg_dataset as audit


class ExtractionTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def archive(self, names, kind=tarfile.REGTYPE):
        path = self.root/'fixture.tar'
        with tarfile.open(path, 'w') as t:
            for name in names:
                member = tarfile.TarInfo(name)
                member.type = kind
                member.linkname = '../../outside'
                member.size = 3 if kind == tarfile.REGTYPE else 0
                t.addfile(member, io.BytesIO(b'abc') if member.size else None)
        return path

    def test_regular_extraction_and_no_overwrite(self):
        p = self.archive(['emg2pose_dataset_mini/a.hdf5', 'emg2pose_dataset_mini/metadata.csv'])
        audit.safe_extract(p, self.root/'out')
        self.assertEqual((self.root/'out/a.hdf5').read_bytes(), b'abc')
        with self.assertRaises(ValueError): audit.safe_extract(p, self.root/'out')

    def test_unsafe_paths_rejected_before_any_write(self):
        for name in ['../a.hdf5', '/emg2pose_dataset_mini/a.hdf5', 'C:/a.hdf5',
                     'emg2pose_dataset_mini/../a.hdf5', 'emg2pose_dataset_mini/a\\b.hdf5',
                     'emg2pose_dataset_mini/a.hdf5:stream', 'emg2pose_dataset_mini/run.py',
                     'emg2pose_dataset_mini/CON.hdf5']:
            with self.subTest(name=name):
                p = self.archive(['emg2pose_dataset_mini/good.hdf5', name])
                with self.assertRaises(ValueError): audit.safe_extract(p, self.root/'out')
                self.assertFalse((self.root/'out').exists())

    def test_links_and_devices_rejected(self):
        for kind in [tarfile.SYMTYPE, tarfile.LNKTYPE, tarfile.FIFOTYPE, tarfile.CHRTYPE]:
            with self.assertRaises(ValueError):
                audit.safe_extract(self.archive(['emg2pose_dataset_mini/a.hdf5'], kind), self.root/'out')

    def test_duplicate_casefold_and_limits(self):
        with self.assertRaises(ValueError):
            audit.safe_extract(self.archive(['emg2pose_dataset_mini/a.hdf5', 'emg2pose_dataset_mini/A.hdf5']), self.root/'out')
        p = self.archive(['emg2pose_dataset_mini/a.hdf5'])
        with self.assertRaises(ValueError): audit.safe_extract(p, self.root/'out', max_bytes=2)
        with self.assertRaises(ValueError): audit.safe_extract(p, self.root/'out', max_members=0)

    def test_truncated_tar_and_corrupt_cached_download(self):
        p = self.root/'bad.tar'; p.write_bytes(b'not a tar')
        with self.assertRaises(tarfile.ReadError): audit.safe_extract(p, self.root/'out')
        (self.root/'emg2pose_metadata.csv').write_bytes(b'bad')
        with self.assertRaises(ValueError): audit.download(self.root, 'emg2pose_metadata.csv')
        self.assertEqual((self.root/'emg2pose_metadata.csv').read_bytes(), b'bad')

    def test_download_checksum_and_size_enforced(self):
        with patch.object(audit, 'RELEASE', {'test': (3, '0'*64)}), patch.object(audit.urllib.request, 'urlopen', return_value=io.BytesIO(b'abc')):
            with self.assertRaises(ValueError): audit.download(self.root, 'test')
        self.assertFalse((self.root/'test').exists())
        with patch.object(audit, 'RELEASE', {'overflow': (2, '0'*64)}), patch.object(audit.urllib.request, 'urlopen', return_value=io.BytesIO(b'abc')):
            with self.assertRaises(ValueError): audit.download(self.root, 'overflow')

    def test_repository_data_root_rejected(self):
        with self.assertRaises(ValueError): audit.external_root(audit.ROOT/'public/data')


class SchemaTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name)/'synthetic.hdf5'
        self.meta = {'side': 'right', 'user': 'SYNTHETIC', 'session': 'fixture', 'stage': 'test',
                     'filename': 'synthetic', 'split': 'val', 'generalization': 'user',
                     'moving_hand': 'both', 'held_out_user': 'True', 'held_out_stage': 'False',
                     'start': '0', 'end': '1'}

    def fixture(self, channels=16, times=None, nan=False, omit=False):
        dt = np.dtype([('emg', '<f4', (channels,)), ('joint_angles', '<f8', (20,)), ('time', '<f8')])
        a = np.zeros(4, dtype=dt); a['time'] = times if times is not None else np.arange(4)*.0005
        a['joint_angles'][1:, 0] = .1
        if nan: a['emg'][2, 0] = np.nan
        with h5py.File(self.path, 'w') as f:
            g = f.create_group('emg2pose')
            if not omit: g.create_dataset('timeseries', data=a)
            g.attrs.update(self.meta); g.attrs.update(num_channels=16, sample_rate=2000)
            g.attrs.update(held_out_user=True, held_out_stage=False, start=0., end=1.)

    def test_counts_and_sample_interval(self):
        self.fixture(); r = audit.inspect_file(self.path, self.meta)
        self.assertEqual((r['samples'], r['invalid_ik_rows'], r['valid_ik_rows']), (4, 1, 3))
        self.assertAlmostEqual(r['mean_interval_s'], .0005)

    def test_wrong_shape_missing_dataset_and_nonfinite(self):
        for kwargs in [{'channels': 15}, {'omit': True}, {'nan': True}]:
            self.fixture(**kwargs)
            with self.assertRaises(ValueError): audit.inspect_file(self.path, self.meta)

    def test_decreasing_time_rejected_duplicates_and_gaps_reported(self):
        self.fixture(times=[0, .001, .0005, .002])
        with self.assertRaises(ValueError): audit.inspect_file(self.path, self.meta)
        self.fixture(times=[0, .0005, .0005, .002])
        r = audit.inspect_file(self.path, self.meta)
        self.assertEqual((r['duplicate_timestamps'], r['gaps_over_0_75ms']), (1, 1))

    def test_side_mismatch_rejected(self):
        self.fixture()
        with self.assertRaises(ValueError): audit.inspect_file(self.path, {**self.meta, 'side':'left'})

    def test_external_link_rejected(self):
        with h5py.File(self.path, 'w') as f:
            f['emg2pose'] = h5py.ExternalLink('outside.hdf5', '/')
        with self.assertRaises(ValueError): audit.inspect_file(self.path, self.meta)

    def test_split_identity_and_bounds_mismatch_rejected(self):
        self.fixture()
        for key, value in [('split', 'train'), ('filename', 'different'), ('held_out_user', 'False'), ('end', '.001')]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                audit.inspect_file(self.path, {**self.meta, key: value})

    def test_near_zero_mask_not_per_joint_zero_mask(self):
        a = np.zeros((4, 20)); a[1,0] = 1e-9; a[2,0] = 1e-7; a[3,19] = .5
        np.testing.assert_array_equal(audit.no_ik_failure(a), [False, False, True, True])

    def test_metadata_missing_columns_duplicate_and_bad_side(self):
        path = self.path.with_suffix('.csv')
        for content in ['filename\na\n',
                        'filename,user,session,stage,side,split,generalization\na,u,s,t,bad,train,\n',
                        'filename,user,session,stage,side,split,generalization\na,u,s,t,right,train,\na,u,s,t,right,train,\n']:
            path.write_text(content, encoding='utf-8')
            with self.assertRaises(ValueError): audit.metadata_index(path)


if __name__ == '__main__':
    unittest.main()
