import sys,unittest,copy
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parent))
from emg_ablation import DEFAULT_PLAN,validate_plan,perturb
class AblationTests(unittest.TestCase):
 def test_baseline_immutable(self):
  x=np.arange(160,dtype=np.float32).reshape(16,10);before=x.copy();y=perturb(x,DEFAULT_PLAN['conditions'][0],1);np.testing.assert_array_equal(x,y);y[0]=0;np.testing.assert_array_equal(x,before)
 def test_subset_and_shift_order(self):
  x=np.repeat(np.arange(16,dtype=np.float32)[:,None],4,axis=1);c={'channels':[0,2],'shift':1,'noiseStd':0};y=perturb(x,c,1);self.assertEqual(y[0,0],15);self.assertEqual(y[2,0],1);self.assertEqual(np.count_nonzero(y),8)
 def test_noise_seed_and_mask(self):
  x=np.ones((16,20),dtype=np.float32);c={'channels':[0,2],'shift':0,'noiseStd':1};np.testing.assert_array_equal(perturb(x,c,1),perturb(x,c,1));self.assertFalse(np.array_equal(perturb(x,c,1),perturb(x,c,2)));self.assertTrue((perturb(x,c,1)[1]==0).all())
 def test_plan_rejections(self):
  for change in [{'shift':16},{'channels':[1,1]},{'noiseStd':float('nan')},{'id':'../bad'}]:
   p=copy.deepcopy(DEFAULT_PLAN);p['conditions'][1].update(change)
   with self.assertRaises(ValueError):validate_plan(p)
  p=copy.deepcopy(DEFAULT_PLAN);p['conditions'][0]['channels']=[]
  with self.assertRaises(ValueError):validate_plan(p)
if __name__=='__main__':unittest.main()
