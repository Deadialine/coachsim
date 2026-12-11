export const ACQUISITION_STAGES = [
  {
    title: "Hand calibration",
    equipment: "participant",
    text: "Published procedure: 17 gestures per hand estimate personalized geometry and marker attachments. This view does not perform calibration or invent the gesture sequence.",
  },
  {
    title: "Optical capture - 60 Hz",
    equipment: "cameras",
    text: "The 26-camera system tracks reflective markers. Reconstructed marker overlays in Recorded playback use released angles and representative attachments, not original camera frames or marker trajectories.",
  },
  {
    title: "EMG capture - 2 kHz",
    equipment: "bands",
    text: "Each wrist supplies 16 differential channels. Source EMG remains separate from optical markers; no angle-to-EMG generation is performed.",
  },
  {
    title: "Software timestamp alignment",
    equipment: "workstation",
    text: "Bluetooth EMG and Ethernet optical streams receive arrival timestamps in a shared pipeline. The paper reports internal relative-path latency below 10 ms. Exact per-session delay and hardware synchronization are not established.",
  },
  {
    title: "Marker labels and inverse kinematics",
    equipment: "workstation",
    text: "The published pipeline labels markers, registers them to calibrated geometry and solves joint angles. CoachSim does not rerun that solver. Released missing-reference rows remain missing; synthetic visibility never changes their validity.",
  },
  {
    title: "Filtering and interpolation",
    equipment: "workstation",
    text: "Published angles were low-pass filtered at 15 Hz and upsampled to EMG timestamps. The 2 kHz angle rows are not independent 2 kHz optical observations. CoachSim playback reads stored rows without filtering or interpolation.",
  },
  {
    title: "Released recording and validity",
    equipment: "workstation",
    text: "Local files supply time, 16 EMG values and 20 angles per row. The pinned loader treats an all-near-zero angle vector as missing IK. Use Find next invalid reference in Recorded playback to inspect a real example, while its EMG remains available.",
  },
];
export function illustrativeTiming(offsetMs = 0) {
  if (!Number.isFinite(offsetMs) || offsetMs < 0 || offsetMs > 9)
    throw Error("Invalid illustrative offset");
  return {
    optical: Array.from({ length: 7 }, (_, i) => (i * 1000) / 60),
    emg: Array.from({ length: 201 }, (_, i) => i * 0.5 + offsetMs).filter(
      (t) => t <= 100,
    ),
  };
}
