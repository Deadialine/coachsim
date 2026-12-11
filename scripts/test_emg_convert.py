"""Synthetic tests of converter errors/atomicity; not scientific fixtures."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import h5py
import numpy as np
import emg_convert as convert
from emg_dataset import digest

class ConverterTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)/'source';(self.root/'recordings').mkdir(parents=True)
        self.output=Path(self.temp.name)/'converted'
        self.path=self.root/'recordings'/'synthetic.hdf5'
        self.meta={'filename':'synthetic','user':'fixture','session':'fixture','stage':'test','side':'right','split':'val','generalization':'user','moving_hand':'both','held_out_user':'True','held_out_stage':'False','start':'0','end':'10'}
        (self.root/'emg2pose_metadata.csv').write_text(','.join(self.meta)+'\n'+','.join(self.meta.values())+'\n')
        self.rows=np.zeros(8201,dtype=[('time','<f8'),('joint_angles','<f4',(20,)),('emg','<f4',(16,))])
        self.rows['time']=np.arange(8201)*.0005;self.rows['joint_angles'][1:,0]=.2;self.rows['emg'][:,0]=np.arange(8201)
        with h5py.File(self.path,'w') as f:
            g=f.create_group('emg2pose');g.create_dataset('timeseries',data=self.rows);g.attrs.update(self.meta)
            g.attrs.update(start=0.,end=10.,held_out_user=True,held_out_stage=False,num_channels=16,sample_rate=2000)
        self.original=digest(self.path)
        self.mock=patch.object(convert,'acquire',return_value={'extracted_sha256':{self.path.name:self.original}});self.mock.start();self.addCleanup(self.mock.stop)
    def test_roundtrip_all_rows_and_original_unchanged(self):
        convert.convert(self.root,self.output,['synthetic'])
        manifest=json.loads((self.output/'synthetic.pose.json').read_text())
        with (self.output/'synthetic.pose.bin').open('rb') as f:
            for c in manifest['chunks']:
                b=f.read(c['bytes']);n=c['count'];a=self.rows[c['start']:c['start']+n]
                np.testing.assert_array_equal(np.frombuffer(b,dtype='<f8',count=n),a['time'])
                np.testing.assert_array_equal(np.frombuffer(b,dtype='<f4',count=n*16,offset=n*8).reshape(n,16),a['emg'])
                np.testing.assert_array_equal(np.frombuffer(b,dtype='<f4',count=n*20,offset=n*72).reshape(n,20),a['joint_angles'])
                np.testing.assert_array_equal(np.frombuffer(b,dtype='u1',count=n,offset=n*152),convert.no_ik_failure(a['joint_angles']))
        self.assertEqual(digest(self.path),self.original)
        with self.assertRaises(ValueError):convert.convert(self.root,self.output,['synthetic'])
    def test_missing_duplicate_and_source_destination_rejected(self):
        for ids in [[],['missing'],['synthetic','synthetic']]:
            with self.assertRaises(ValueError):convert.convert(self.root,self.output,ids)
        with self.assertRaises(ValueError):convert.convert(self.root,self.root/'derived',['synthetic'])
        self.assertFalse(self.output.exists())
    def test_wrong_dtype_leaves_no_partial_package(self):
        with h5py.File(self.path,'r+') as f:
            del f['emg2pose/timeseries'];f['emg2pose'].create_dataset('timeseries',data=self.rows.astype([('time','<f8'),('joint_angles','<f8',(20,)),('emg','<f4',(16,))]))
        with self.assertRaises(ValueError):convert.convert(self.root,self.output,['synthetic'])
        self.assertFalse(self.output.exists());self.assertFalse(list(self.output.parent.glob('.emg-convert-*')))

if __name__=='__main__':unittest.main()
