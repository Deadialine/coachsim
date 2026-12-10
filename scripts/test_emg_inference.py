"""Synthetic failure/contract tests; real checkpoint parity lives in phase10 evidence."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import tempfile
import unittest
import numpy as np
from emg_inference import validate_window,load_model,verify_upstream,acquire_models,predict_without_targets
class InferenceTests(unittest.TestCase):
 def rows(self):
  r=np.zeros(8,dtype=[('time','<f8'),('emg','<f4',(16,)),('joint_angles','<f4',(20,))]);r['time']=np.arange(8)*.0005;r['joint_angles'][:,0]=.1;return r
 def test_missing_tracking_seed_not_replaced(self):
  r=self.rows();r['joint_angles'][2]=0
  with self.assertRaisesRegex(ValueError,'initial reference'):validate_window(r,0,8,True,2)
  self.assertFalse(validate_window(r,0,8,False,2)[2])
 def test_gaps_nonfinite_and_incomplete(self):
  r=self.rows()
  with self.assertRaises(ValueError):validate_window(r,0,9,False,0)
  r['time'][3]=r['time'][2]
  with self.assertRaises(ValueError):validate_window(r,0,8,False,0)
  r=self.rows();r['time'][4:]+=.01
  with self.assertRaises(ValueError):validate_window(r,0,8,False,0)
  r=self.rows();r['emg'][0,0]=np.nan
  with self.assertRaises(ValueError):validate_window(r,0,8,False,0)
 def test_checkpoint_rejected_before_pickle(self):
  with tempfile.TemporaryDirectory() as d:
   Path(d,'regression_vemg2pose.ckpt').write_bytes(b'not a pickle')
   with self.assertRaisesRegex(ValueError,'hash mismatch'):load_model(Path(d),Path(d),'regression_vemg2pose')
 def test_corrupt_archive_never_extracted(self):
  with tempfile.TemporaryDirectory() as d:
   Path(d,'checkpoints.tar.gz').write_bytes(b'invalid')
   with self.assertRaisesRegex(ValueError,'archive hash'):acquire_models(d)
   self.assertEqual(len(list(Path(d).iterdir())),1)
 def test_predictor_has_no_target_input(self):
  import torch
  class Model:
   left_context=2;right_context=1
   def _predict_pose(self,emg,initial):return initial[...,None].repeat(1,1,emg.shape[-1]-3)
   def align_predictions(self,p,n):return p
  m=Model();emg=torch.ones(1,16,8)
  self.assertEqual(tuple(predict_without_targets(m,emg).shape),(1,20,5))
  self.assertEqual(float(predict_without_targets(m,emg).abs().sum()),0)
  self.assertEqual(float(predict_without_targets(m,emg,torch.ones(1,20)).sum()),100)
  with self.assertRaises(ValueError):predict_without_targets(m,emg[:,:,:2])
if __name__=='__main__':unittest.main()
