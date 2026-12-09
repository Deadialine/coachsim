export const LAB_SOURCE =
  "https://proceedings.nips.cc/paper_files/paper/2024/file/64f8884f6ba3d9ace5bb647c4f917896-Paper-Datasets_and_Benchmarks_Track.pdf";
// Positions are authored display coordinates in metres, never camera extrinsics.
export const CAMERA_SITES = Object.freeze(
  Array.from({ length: 26 }, (_, i) => {
    const angle = ((i % 13) * Math.PI * 2) / 13 + (i >= 13 ? Math.PI / 13 : 0);
    return Object.freeze({
      id: `camera-${i + 1}`,
      position: Object.freeze([
        2.4 * Math.cos(angle),
        i < 13 ? 1.05 : 2.35,
        2.4 * Math.sin(angle),
      ]),
    });
  }),
);
export const EQUIPMENT = [
  {
    id: "participant",
    title: "Participant",
    fact: "Standing or seated on a tall stool (B.2.1).",
    limit:
      "Generic standing mannequin; body dimensions and pose are illustrative.",
  },
  {
    id: "cameras",
    title: "26 optical cameras",
    fact: "OptiTrack Prime13W array, 60 Hz (B.2).",
    limit:
      "Two rings are an authored layout. Original camera extrinsics, lens calibration and room dimensions are not established.",
  },
  {
    id: "bands",
    title: "Two wristbands",
    fact: "One sEMG-RD band per wrist; 16 differential channels each (B.1–B.2).",
    limit:
      "Reused schematic bands; size and placement are representative. No signal activity is generated here.",
  },
  {
    id: "volume",
    title: "Capture volume",
    fact: "Participants varied hand position across the capture area (B.2.1).",
    limit:
      "Translucent box is illustrative, not measured coverage or an occlusion model.",
  },
  {
    id: "display",
    title: "Instruction display",
    fact: "Participants followed example movement videos (B.2.1).",
    limit:
      "Screen geometry and placement are representative; original videos are not reproduced.",
  },
  {
    id: "workstation",
    title: "Acquisition workstation",
    fact: "Bluetooth sEMG and Ethernet/Motive2 optical streams entered a common pipeline (B.2).",
    limit:
      "Computer location and appearance are representative, not a live acquisition connection.",
  },
];
export const LAB_STEPS = [
  {
    title: "Prepare capture area",
    equipment: "cameras",
    text: "Inspect the documented 26-camera array. This model does not calibrate cameras or certify optical coverage.",
  },
  {
    title: "Fit both wristbands",
    equipment: "bands",
    text: "The study used three band sizes and an ulnar gap between channels 0 and 15. Fit and orientation here are schematic; no participant sizing is inferred.",
  },
  {
    title: "Calibrate hands",
    equipment: "participant",
    text: "The study used 17 gestures per hand to estimate personalized geometry. Their exact sequence is not established here; this step performs no calibration. Marker attachments can be inspected on the real-data hand; their coordinates are representative.",
  },
  {
    title: "Follow stage cues",
    equipment: "display",
    text: "The study used video-guided stages, typically 45–60 seconds, with freeform stages lasting 60–120 seconds. Move through varied hand positions. This is a protocol summary, not an original instruction video.",
  },
  {
    title: "Collect synchronized streams",
    equipment: "workstation",
    text: "EMG at 2 kHz and optical capture at 60 Hz used software arrival timestamps. Reported internal relative-path latency was below 10 ms, not exact hardware synchronization. No recording is started here.",
  },
  {
    title: "Review local recording",
    equipment: "volume",
    text: "Switch to Recorded playback to import actual data. The reconstruction has no recording clock, generated EMG, measured body trajectory or physics solver.",
  },
];
