# Phase 03 — Existing hand asset and rig audit

Audit date: 2026-12-07. Baseline `803cb4a` on `docs/emg-hand-pose-lab`, initially clean. Phases 00–02 are complete; their architecture, source/data pins, exact conversion results and browser evidence were read before this audit. **This is an inventory and proposed contract, not an implemented emg2pose mapping or FK.** Production hand, robotics, import and rendering code is unchanged.

## Evidence and source authority

- [rig-inventory.json](evidence/phase03/rig-inventory.json): actual `createHand()` output before any simulation steps, all 25 parent/axis/anchor/shape/range records, default world centers/quaternions, five digit-surface bind arrays and hashes of nine inspected source files. Reproduce with `node scripts/audit-hand-rig.mjs` from repository root.
- [Visual report](evidence/phase03/visual.json): three actual existing-UI states in Edge; screenshots below were inspected, not generated illustrations.
- [Validation results](VALIDATION_RESULTS.md): existing tests/build and audit checks, including limitations.
- Official naming/order authority: Meta [constants.py at pinned commit](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/constants.py). Local upstream checkout was verified clean at that commit and the constants were read directly. [kinematics.py](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/kinematics.py) was inspected for the wrapper contract, not executed as a new reference comparison. Component licenses and scientific limitations remain in UPSTREAM_REVIEW.

Paths below are repository-relative. Line numbers describe the audited baseline, not promises about later edits.

## Coordinate, rest and geometry contract observed

`coach_sim/src/hand/physics.mjs:47` creates a right-hand engineering model in metres, kilograms and seconds. Finger length direction is +Y; thumb side is +X; dorsal is +Z. UI targets and stored limits are degrees; Rapier revolute limits/motors use radians (`RAD` at line 7). emg2pose angles remain radians and must never be interpreted as those UI degrees.

Default fixed support is `(0,-0.24,0)` with identity rotation. `link` at line 75 places the new body origin at the parent's transformed anchor and copies the parent rotation. Child joint anchor is zero. Thus the **body origin is the joint center**, not the capsule/cuboid center: collider offsets, rotations and lengths are separate local geometry. Before any simulation step all body rotations are identity and relative joint angles zero; default wrist/palm origin is approximately world `(0,0,0)` (Rapier float precision). Exact runtime values are retained in the inventory rather than rounded into a fake measurement.

Zero here means engineering construction/bind pose, not physiological neutral and not a valid all-zero emg2pose sample. Default gravity/motors advance after UI construction, so the screenshots are solved display states, not exact bind snapshots. `controls.mjs:2` defaults cannot replace the zero-step bind definition.

`frames.mjs` uses active local-to-world `{x,y,z,w}` quaternions, Hamilton multiplication, normalized rotations; `fromEuler` composes `Rz(yaw) Ry(pitch) Rx(roll)` from degree inputs. Its conjugate `inverse` assumes unit quaternions. `physics.mjs:430` interpolates solver positions and normalized sign-correct quaternion blends; this is not a source-time pose reconstruction.

## All 25 axes and centers

Anchors are **parent-local metres**; axes are parent/local rest-frame vectors used by the revolute construction. Successive axes move with their parents. Limits below describe existing physics only, never an authorized clipping rule for recorded labels. Full shape lengths, offsets and current default world centers are in the machine-readable inventory.

| ID | Parent | Parent-local joint center | Axis | Existing limits (degrees) |
| --- | --- | --- | --- | --- |
| rotation | base | (0,0,0) | (0,1,0) | -80…80 |
| flex | rotation | (0,.24,0) | (-1,0,0) | -70…70 |
| deviation | flex | (0,0,0) | (0,0,-1) | -35…20 |
| index_spread | deviation | (.026,.080,0) | (0,0,-1) | -20…20 |
| index_MCP | index_spread | (0,0,0) | (-1,0,0) | -10…90 |
| index_PIP | index_MCP | (0,.041,0) | (-1,0,0) | 0…110 |
| index_DIP | index_PIP | (0,.024,0) | (-1,0,0) | 0…80 |
| middle_spread | deviation | (.008,.087,0) | (0,0,-1) | -20…20 |
| middle_MCP | middle_spread | (0,0,0) | (-1,0,0) | -10…90 |
| middle_PIP | middle_MCP | (0,.045,0) | (-1,0,0) | 0…110 |
| middle_DIP | middle_PIP | (0,.028,0) | (-1,0,0) | 0…80 |
| ring_CMC | deviation | (-.00576,.014,0) | (-.8,-.6,0) | 0…20 |
| ring_spread | ring_CMC | (-.00624,.069,0) | (0,0,-1) | -20…20 |
| ring_MCP | ring_spread | (0,0,0) | (-1,0,0) | -10…90 |
| ring_PIP | ring_MCP | (0,.042,0) | (-1,0,0) | 0…110 |
| ring_DIP | ring_PIP | (0,.027,0) | (-1,0,0) | 0…80 |
| little_CMC | deviation | (-.0144,.014,0) | (-.8,-.6,0) | 0…30 |
| little_spread | little_CMC | (-.0156,.058,0) | (0,0,-1) | -20…20 |
| little_MCP | little_spread | (0,0,0) | (-1,0,0) | -10…90 |
| little_PIP | little_MCP | (0,.032,0) | (-1,0,0) | 0…110 |
| little_DIP | little_PIP | (0,.020,0) | (-1,0,0) | 0…80 |
| opposition | deviation | (.032,.022,0) | (0,1,0) | 0…65 |
| thumb_CMC | opposition | (0,0,0) | (0,0,1) | 0…40 |
| thumb_MCP | thumb_CMC | (.02736,.026372,0) | (-.694,.72,0) | 0…60 |
| thumb_IP | thumb_MCP | (.0216,.02082,0) | (-.694,.72,0) | 0…80 |

Source: `physics.mjs:125` forearm/wrist/palm; `:163` digit dimensions, `:180` ring/little metacarpals, `:201` spread carriers, `:213` phalange chain; `:227` thumb. Index/middle metacarpals are static display geometry on the palm (`scene.mjs:191`), not additional joints. Ring/little CMCs are actual moving links. Eight carpal shapes are decorative meshes on the palm (`scene.mjs:203`), not eight extra degrees of freedom.

Finger segment lengths (MCP→PIP, PIP→DIP, DIP→tip) are index `.041/.024/.019`, middle `.045/.028/.021`, ring `.042/.027/.020`, little `.032/.020/.017` metres. Thumb segments are `.038/.030/.024` along raw local direction `(.72,.694,0)`. This vector and its orthogonal MCP/IP axes have norm about `1.000018`, not exactly one. Shape orientation uses a separate `acos(direction.y)` construction while digit skin normalizes its direction. Preserve the original constants during extraction and quantify the tiny geometric discrepancy later; do not silently change them or call these participant-calibrated dimensions.

### Thumb order is a mapping gate

The existing serial order is palm → `opposition` about +Y → `thumb_CMC` about +Z → `thumb_MCP` → `thumb_IP` about the local oblique axis. The first two rotations share a center but do not commute. Shape orientation is not identical to body orientation, and the thumb's named `CMC` link also carries visible segment geometry. A source CMC FE/AA pair must be interpreted with the official axes, rest frames and rotation order before it can drive this skin. A name match or degree/radian conversion alone is insufficient.

## Twenty source channels: candidates, not accepted retargeting

The names and zero-based ordering below are verified against pinned `constants.py:26`. The right column is only an anatomical correspondence candidate. **No signs, basis matrix, offsets, rotation-order equivalence or numerical errors have been validated.** `pinky` corresponds to the existing label `little`; this naming fact is not a handedness transform.

| Source index | Official definition | Display candidate / uncertainty |
| ---: | --- | --- |
| 0 | THUMB_CMC_FE | Two-axis base (`opposition`, `thumb_CMC`) jointly; no one-to-one assignment accepted |
| 1 | THUMB_CMC_AA | Same two-axis base; order/sign unresolved |
| 2 | THUMB_MCP_FE | thumb_MCP, basis/sign unresolved |
| 3 | THUMB_IP_FE | thumb_IP, basis/sign unresolved |
| 4 | INDEX_MCP_AA | index_spread |
| 5 | INDEX_MCP_FE | index_MCP |
| 6 | INDEX_PIP_FE | index_PIP |
| 7 | INDEX_DIP_FE | index_DIP |
| 8 | MIDDLE_MCP_AA | middle_spread |
| 9 | MIDDLE_MCP_FE | middle_MCP |
| 10 | MIDDLE_PIP_FE | middle_PIP |
| 11 | MIDDLE_DIP_FE | middle_DIP |
| 12 | RING_MCP_AA | ring_spread |
| 13 | RING_MCP_FE | ring_MCP |
| 14 | RING_PIP_FE | ring_PIP |
| 15 | RING_DIP_FE | ring_DIP |
| 16 | PINKY_MCP_AA | little_spread |
| 17 | PINKY_MCP_FE | little_MCP |
| 18 | PINKY_PIP_FE | little_PIP |
| 19 | PINKY_DIP_FE | little_DIP |

All finger candidates still require sign/basis/rest validation. Five CoachSim axes have no direct source label: `rotation`, `flex`, `deviation`, `ring_CMC`, `little_CMC`. Proposed recorded display defaults remain zero with explicit unobserved/display-only labels. Root placement is presentation, not recorded wrist/global pose. The official FK wrapper appends two zero slots to 20 angles (`kinematics.py:382`); those internal slots must not be confused with the five extra CoachSim axes.

There is no implemented left-hand display rig. A palmar camera view is still the right hand, not a mirrored model. The upstream mirroring discrepancy recorded in KNOWN_LIMITATIONS remains unresolved. Do not use negative mesh scale or negate all spread angles as an asserted solution. Later validation must separately cover reflected joint centers, axial-vector signs, quaternion basis, triangle winding, normals and thumb order.

## Rendering and skinning trace

| Existing path / location | Actual dependency | Extraction requirement for later implementation |
| --- | --- | --- |
| `HandViewport.jsx:51–110` | Always initializes Rapier/createHand; frame loop steps, observes or runs trials before draw | Preserve legacy lifecycle; future recorded viewport must not initialize/step a solver |
| `scene.mjs:12`, `:42`, `:173` | Scene/camera builds groups from `model.links`; groups are direct scene children with world poses | Reuse renderer/materials/orbit/labels and geometry, pass stable link definitions and explicit world transforms |
| `scene.mjs:331–406` | Fixed base, ball, object radius and collider wireframes constructed from physics | Optional physics-only overlay provider; hiding visibility alone does not remove construction dependency |
| `digitSurface.mjs:4–12` | Captures three link bodies plus first link's parent at construction | Receive four explicit immutable world bind transforms and stable IDs instead of bodies |
| `digitSurface.mjs:16–105` | Builds world-space rest mesh using first bind rotation/origin, normalized shape direction and local dorsal +Z | Keep geometry algorithm, weights and dimensions; do not double-apply root or group transforms |
| `digitSurface.mjs:107` | Updates mesh from four current world poses; recomputes normals/bounds | Preserve influence order [segment 0, segment 1, segment 2, root parent] |
| `skinning.mjs:41` | `skinTransform = current × inverse(bind)` in world space | Already pure; retain normalized sign-consistent dual-quaternion blending |
| `palmSurface.mjs:35` + `scene.mjs:624–647` | Palm world-space envelope from four bases, four spread-head points and rotated dorsal vector | Derive these points from explicit poses; palm function itself needs no physics |
| `scene.mjs:530–576` | Wraps renderPose as pseudo-body; then updates all groups/skins/base | Remove body wrappers and body-handle lookup in recorded path; supply frame by ID |
| `jointGizmo.mjs:65–79` | Parent pose positions arc, but pointer calls physics `jointAngle(link)` | Pass explicit display joint angles; no hidden solver angle query |
| `scene.mjs:603` | Ball pose read even when hidden | Move entire ball draw into optional physics branch |
| `scene.mjs:589–621` | Trails append render-history points; chain traversal compares body objects | Use stable parent IDs; later replay trails must be source-time-derived or reset on seek |
| `scene.mjs:546–568`, `:655–691` | Four EMG sites and IMU move with existing links; tendons are line guides | Preserve current assets/identities; no relabeling as Meta 16-channel hardware or physiological tendons |
| `scene.mjs:694` | Resize observer, orbit, geometry/material/renderer/DOM disposal | Retain ownership and cleanup; share implementation, not a second rendering stack |

Digit surfaces are individually closed meshes, 1,178 vertices / 2,352 triangles each in the actual inventory; this does **not** make the whole hand one watertight mesh. Palm surface is a separate two-layer 9×13 envelope with 234 vertices. Existing skin is geometric display, not collision or deformable tissue. Index/middle static metacarpals, eight carpals, nails, joint markers, fixed ulna and forearm shell should remain reusable assets.

`setObservedPalmOrientation` (`physics.mjs:398`) rotates a frozen solved pose and writes Rapier bodies. It is not the deterministic finger-angle reconstruction path. Likewise controls, coupled curls, motor smoothing, clamps, contacts and solver interpolation must not process reference angles. The Phase 02 recording adapter currently has no dependency on any of these modules.

## Proposed minimal deterministic rendering boundary (design only)

Retain a single scene/surface implementation with these value-oriented inputs:

```text
RigDefinition
  version, side, units='metres', baseId
  links: id, parentId, parentLocalAnchor, localRestAxis,
         immutableWorldBindPose, shape/visualOffsets, localTipPoint
  skinInfluences: digit -> [three segment IDs, root-parent ID]

DisplayFrame
  recordingId, sourceHash, sampleIndex, sourceTimeSec, validity
  worldPoseById: finite metre positions + unit {x,y,z,w} quaternions
  displayAnglesRadById (for gizmos; never inferred from physics)
  unobservedAxes, displayRoot, mappingVersion, geometryVersion
  invalid reference -> no measured transforms (explicit missing indication)

createScene(host, rigDefinition, optionalPhysicsOverlay)
scene.draw(displayFrame, appearance)
scene.view(cameraPreset)
scene.dispose()
```

World bind transforms and rest vertices must share one coordinate space and fixed bind placement. A changed display root belongs in current world poses once; do not rebind each frame or also transform a mesh whose vertices are already in world space. Define root handling explicitly and test rigid equivariance later. Static link geometry stays in link-local frames; digit/palm skin vertices stay in scene/world coordinates as currently designed. Bind capture must not depend on whichever pose happened to be solved when a tab opened. Ordinary physics mode gets its own adapter to the same draw contract, preserving its existing interpolation and overlays.

The future official-reference skeleton remains independent of generic display geometry. Retargeting can provide world transforms without claiming that the engineering centers are official landmarks. No benchmark fingertip error may be computed from display skin/illustrative centers. Do not expose fake body/collider methods merely to satisfy the old renderer: remove those dependencies at construction and draw boundaries.

Missing frames must visibly show unavailable reference; any retained previous mesh must be labeled stale and excluded from measurements. No neutral substitution. Later replay clock owns sample resolution; scene.draw must not integrate time, solve contacts, smooth angles or change pose on repeated calls for the same frame. Transform validation should reject incomplete/nonfinite/nonunit input, not silently repair scientific values.

## Visual inspection of existing assets

1. [Open anatomy](evidence/phase03/open-anatomy.png): five digit chains, joint spheres, thumb base, carpals and dorsal IMU visible. Wrist/CMC labels overlap in this camera framing. Existing transparent shells and bone geometry remain present.
2. [Opaque palmar surface](evidence/phase03/open-surface-palmar.png): palm, finger and thumb envelopes visible; seams/abrupt joins at palm-digit roots and thumb web are apparent. This is a right-hand camera change, not evidence of left-hand support or watertight anatomy.
3. [Power curl, side anatomy](evidence/phase03/curl-anatomy-side.png): existing preset bends serial finger chains and positions thumb across the grasp; surface/bone assets remain rendered, forearm sensor sites visible. Occluded geometry cannot be assessed from this screenshot alone; it does not quantify penetration, force, accuracy or mapping quality.

All three actual UI captures had zero page errors and zero viewport alerts. The open states were paused after initialization, the curl after 1.6 seconds of normal existing physics. They are qualitative display evidence, not deterministic reference fixtures. No screenshots were synthesized or retouched. Reproduce with local Vite on port 5178 and `node scripts/audit-hand-rig-browser.mjs <external-playwright-node_modules>` (installed Edge).

## Acceptance and Phase 04 handoff

Phase 03 gate is satisfied: all 25 axes/centers/hierarchy/rest/units inventoried, source paths and skin/frame dependencies traced, visual inspection recorded, twenty mapping candidates and explicit unknowns documented, and a minimal physics-independent transform contract proposed. No production rendering or FK implementation was introduced.

Ready to begin Phase 04 **when requested**, with these unresolved implementation/validation gates: pin permitted reference geometry and axes/rest transforms; verify metric scale; establish both sides and thumb composition; compare independent numeric fixtures for neutral/single/combined rotations and real valid samples; quantify reference error separately from visual retargeting distortion; extract construction/draw dependencies while preserving current physics behavior; verify invalid-frame handling. Existing noncommercial/component licensing and repository-license limitations remain. No Phase 04 parity, biological accuracy, new left rig or recorded playback is claimed.

## Phase 04 implementation follow-up

The candidate mappings and unverified items above record the Phase 03 audit state. [REFERENCE_KINEMATICS.md](REFERENCE_KINEMATICS.md) now defines the implemented source-axis composition, canonical/reference conventions, mirrored display, thumb prefixes and five display-only defaults. The explicit bind inventory supplies the preserved display rig. Reference parity and substantial visual position distortion are measured separately; scalar motor-angle assignment was not adopted.
