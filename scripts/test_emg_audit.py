"""Synthetic boundary checks for the independent audit oracle."""
import unittest
import numpy as np
from verify_emg_ablation import independent_valid
class AuditMaskTests(unittest.TestCase):
    def test_official_near_zero_sentinel(self):
        rows=np.zeros((4,20),dtype=np.float64)
        rows[1,0]=0.5e-8
        rows[2,0]=1e-8
        rows[3,19]=-1.01e-8
        np.testing.assert_array_equal(independent_valid(rows),[False,False,False,True])
if __name__=='__main__': unittest.main()
