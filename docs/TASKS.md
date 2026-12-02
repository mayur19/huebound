# Tasks

Every piece of remaining work, grouped into milestones. Sizes are relative: **S** is a focused change in one module, **M** spans a few modules with new tests, **L** is a subsystem, **XL** is a subsystem with hard correctness or performance bars that usually needs several iterations. Each task names what it depends on, what it covers, how we decide it is done, and the test or suite that proves it. Stubs in the code throw `NotImplementedError('HB-xxx', ...)` naming these IDs.

Three suites gate the core and never use tolerances: `npm run reference` (reference images and hand-checked camouflage cases), `npm run bench` (budgets in `bench/budgets.json`) and `npm run replay-check` (the 10,000-match corpus plus golden replays). `npm test` must stay green throughout.

## Summary

| Milestone | Tasks | S | M | L | XL |
|-----------|-------|---|---|---|----|
| M1 Exact rasteriser core | 16 | 1 | 6 | 6 | 3 |
| M2 Scene scale and acceleration | 12 | 1 | 6 | 4 | 1 |
| M3 Characters, textures and painting | 23 | 2 | 12 | 6 | 3 |
| M4 Camouflage judge | 15 | 0 | 8 | 6 | 1 |
| M5 Deterministic simulation and netcode | 22 | 0 | 12 | 8 | 2 |
| M6 Replay at scale | 13 | 0 | 7 | 5 | 1 |
| M7 Performance to 30 fps | 16 | 2 | 8 | 5 | 1 |
| M8 Game, lobbies, rooms and computer players | 26 | 4 | 15 | 7 | 0 |
| M9 Interface, accessibility and tools | 12 | 2 | 8 | 2 | 0 |
| M10 Hardening | 6 | 0 | 5 | 1 | 0 |
| **Total** | **161** | **12** | **87** | **50** | **12** |

## Already done

- Vector, matrix and quaternion maths; v0 float rasteriser with z-buffer, culling and top-left rule; PNG encode and decode; golden images.
- Box, cylinder and quad builders; primitive mannequin; kitchen room shell.
- sRGB, XYZ, CIELAB and CIEDE2000 with the published 34-pair test data.
- Match state machine skeleton; protocol schema language and lobby/movement message validation.
- Reference rasteriser implementing SPEC section FX exactly (`src/core/ref-raster.ts`), frames, frame hashing and first-difference reporting, pure SHA-256.
- Seeded arena generator with exact triangle counts (1,000,000 at full size) and 64-player match-script generator.
- Frame replay format: serialisation, parsing, bit-exact score encoding, checkpoint comparison and verification loop.
- Reference-image suite (63 pinned cases) and hand-checked camouflage cases (8), benchmark harness with budgets, replay corpus checker.

## M1 Exact rasteriser core

Turn the reference rules of SPEC section FX into a fast production rasteriser that matches the reference byte for byte at any worker count.

### HB-201 Integer edge setup without BigInt

- **Size:** L · **Depends on:** none
- **Scope:** Port FX-001..FX-007 to the production path in `src/core/raster-fixed.ts`: snapped vertices, incremental integer edge stepping, top-left bias folded into the edge constant, exact depth `floor(sum(w*z)/area)` computed with split 32-bit limbs instead of BigInt.
- **Done when:** All opaque RIMG-001..RIMG-004 cases pass through `renderScreenTriangles`; a randomised differential test against `refRasterize` agrees on 200,000 triangles.
- **Proved by:** `npm run reference`; `tests/unit/raster-fixed.test.ts`

### HB-202 Exact depth division fast path

- **Size:** M · **Depends on:** HB-201
- **Scope:** Prove when the depth numerator fits in 2^53 and use float64 there; fall back to limb arithmetic otherwise. Document the bound in SPEC FX-006.
- **Done when:** Differential test covers both paths including coordinates at the guard band and areas near 2^41.
- **Proved by:** `tests/unit/raster-fixed.test.ts` DEPTH cases

### HB-203 Span and block rasterisation

- **Size:** L · **Depends on:** HB-201
- **Scope:** Rasterise 8x8 blocks with trivial accept/reject from block-corner edge values, then spans inside partial blocks; no per-pixel allocation, no closures in the inner loop.
- **Done when:** Same output as HB-201 on all reference cases; >= 3x faster than HB-201 on RIMG-008 stress cases.
- **Proved by:** `npm run reference`; `npm run bench -- --micro raster`

### HB-204 Integer alpha blending

- **Size:** M · **Depends on:** HB-201
- **Scope:** FX-008 `over` blending in the production path with depth test and no depth write; submission order preserved.
- **Done when:** All RIMG-005 and RIMG-007-mixed cases pass.
- **Proved by:** `npm run reference`

### HB-205 Triangle setup cache and SoA layout

- **Size:** M · **Depends on:** HB-203
- **Scope:** Structure-of-arrays triangle setup buffers (edges, bounds, depth plane) shared by binning and rasterisation; zero allocation per frame.
- **Done when:** Heap snapshot shows no growth across 1,000 frames of RIMG-008; outputs unchanged.
- **Proved by:** `tests/unit/raster-fixed.test.ts` ALLOC case

### HB-206 Tile binning

- **Size:** L · **Depends on:** HB-205
- **Scope:** Bin triangles into screen tiles (power-of-two size, default 32) with exact conservative coverage tests; per-tile lists keep submission order.
- **Done when:** Binning never drops a covered pixel (property test over 10,000 random triangles) and never lists a triangle in a tile it does not touch for triangles larger than 2 tiles.
- **Proved by:** `tests/unit/binning.test.ts`

### HB-207 Worker pool over SharedArrayBuffer

- **Size:** XL · **Depends on:** HB-206
- **Scope:** Persistent worker pool (browser Web Workers and Node `worker_threads` behind one interface) sharing colour, depth and triangle buffers through SharedArrayBuffer; tiles handed out with Atomics; frame fences.
- **Done when:** `renderScreenTriangles` with workers 1..8 is byte-identical on every reference case and on 100 random scenes; no data races under 1,000 repeated frames.
- **Proved by:** `npm run reference -- --workers 4`; `tests/unit/workers.test.ts`

### HB-208 Deterministic ordering for blended triangles across tiles

- **Size:** L · **Depends on:** HB-207, HB-204
- **Scope:** Blended triangles straddling tiles must blend in submission order in every tile; document why per-tile ordering is sufficient (DET-004).
- **Done when:** RIMG-005/RIMG-007-mixed pass at workers 1..8 with randomised tile scheduling.
- **Proved by:** `npm run reference -- --workers 8 --shuffle-tiles`

### HB-209 Guard band and sub-pixel precision limits

- **Size:** M · **Depends on:** HB-201
- **Scope:** Choose and document the largest guard band the integer path supports; reject or route beyond it to clipping (HB-215). Add RIMG-006 cases at the limits.
- **Done when:** New RIMG-006 limit cases pass in reference and production.
- **Proved by:** `npm run reference`

### HB-210 Full-scene tiled renderer `renderView`

- **Size:** XL · **Depends on:** HB-207, HB-213, HB-215, HB-221
- **Scope:** Implement `renderView`: world->clip transform, culling, clipping, skinning, painted textures, lighting, binning and tiled raster on workers, producing a conformant `Frame`.
- **Done when:** R01 is eligible in `npm run bench`; RIMG-101.. 3D reference cases pass; output identical at 1..8 workers.
- **Proved by:** `npm run bench`; `npm run reference`

### HB-211 3D reference renderer

- **Size:** L · **Depends on:** HB-215, HB-221
- **Scope:** Extend the reference to whole scenes: clip-space transform, clipping, perspective-correct attribute interpolation and texture sampling with exact rounding rules; slow and obviously correct.
- **Done when:** Hand-worked 3D fixtures (projected quad, clipped triangle, textured checker floor) match pixel for pixel.
- **Proved by:** `tests/unit/ref-3d.test.ts`

### HB-212 3D reference-image cases

- **Size:** M · **Depends on:** HB-211
- **Scope:** Add RIMG-101..RIMG-140: near-plane clipping, frustum edges, perspective texturing, mip transitions, skinned characters, painted textures, lighting.
- **Done when:** 40 new pinned cases; production passes them once HB-210 lands.
- **Proved by:** `npm run reference`

### HB-230 Differential fuzzer: reference vs production

- **Size:** M · **Depends on:** HB-201
- **Scope:** Seeded generator of adversarial screen-space triangles (shared edges, slivers, huge and tiny areas, equal depths, blending) compared pixel for pixel between `refRender` and the production path.
- **Done when:** 1,000,000 fuzzed triangles agree; failures shrink to a minimal reproducer written to tests/reference/regressions.
- **Proved by:** `npm run fuzz:raster`

### HB-231 Reference diff images

- **Size:** S · **Depends on:** none
- **Scope:** On a failing reference case write expected, actual and a magnified diff PNG to `out/reference/` with the first differing pixel marked.
- **Done when:** A deliberately broken case produces three PNGs and a one-line report.
- **Proved by:** `npm run reference -- --write-diffs`

### HB-232 Four-wide edge evaluation

- **Size:** L · **Depends on:** HB-203
- **Scope:** Evaluate four pixels per step using Int32Array lanes and precomputed step deltas; keep exact results.
- **Done when:** Bit-identical output; inner loop >= 1.8x faster on RIMG-008.
- **Proved by:** `npm run bench -- --micro raster`

### HB-233 Exact 4x multisample mode

- **Size:** XL · **Depends on:** HB-207, HB-204
- **Scope:** Optional spectator mode with four fixed sample positions per pixel, per-sample depth, and an integer resolve rule specified in SPEC FX-020..FX-024; reference and production must agree.
- **Done when:** New RIMG-200 cases pass at workers 1..8; R01 measured in MSAA mode separately.
- **Proved by:** `npm run reference -- --msaa`

## M2 Scene scale and acceleration

Make a million-triangle arena with 64 characters cheap to cull and traverse.

### HB-213 BVH build for the static arena

- **Size:** L · **Depends on:** none
- **Scope:** SAH-binned BVH over the environment with 4-wide nodes in typed arrays; build under 600 ms for 1M triangles on one core.
- **Done when:** `R04-scene-build` contribution measured; BVH validity checker passes (every triangle in exactly one leaf, bounds tight).
- **Proved by:** `tests/unit/bvh.test.ts`; `npm run bench`

### HB-214 Frustum and occlusion culling

- **Size:** XL · **Depends on:** HB-213
- **Scope:** Hierarchical frustum culling plus a coarse software occlusion buffer (low-res depth of large occluders) to skip hidden BVH nodes; conservative only.
- **Done when:** Culling never removes a visible triangle (differential test vs no culling on 500 random cameras); >= 60% of triangles culled on the spectator path.
- **Proved by:** `tests/unit/occlusion.test.ts`

### HB-215 Near-plane and frustum clipping

- **Size:** M · **Depends on:** none
- **Scope:** Was HB-003. `clipTriangleNear`, `clipPolygonFrustum` (REN-020..REN-029); `drawMesh` clips instead of rejecting.
- **Done when:** All REN-02x cases pass; golden images unchanged.
- **Proved by:** `render-clip` conformance

### HB-003 Clipping in the v0 pipeline

- **Size:** S · **Depends on:** HB-215
- **Scope:** Wire HB-215 into the legacy `drawMesh` so the preview client stops dropping near triangles.
- **Done when:** `nearRejected` is always 0; REN-016 test updated.
- **Proved by:** `tests/unit/raster.test.ts`

### HB-216 Dynamic character BVH refit

- **Size:** M · **Depends on:** HB-213, HB-021
- **Scope:** Per-tick refit of 64 skinned character bounds and a top-level BVH over characters plus the static arena.
- **Done when:** Refit of 64 characters under 1 ms; ray and frustum queries agree with brute force.
- **Proved by:** `tests/unit/bvh.test.ts` DYNAMIC

### HB-217 Level of detail for characters

- **Size:** L · **Depends on:** HB-021
- **Scope:** Three LODs per character mesh with seam-preserving simplification; LOD chosen by projected size with hysteresis. LOD choice must be deterministic per camera.
- **Done when:** Camouflage scores change by < 0.5 between LOD0 and LOD1 at the switch distance; replay determinism unaffected.
- **Proved by:** `tests/unit/lod.test.ts`

### HB-218 Arena streaming layout

- **Size:** M · **Depends on:** HB-213
- **Scope:** Pack environment triangles into BVH-leaf order so workers read contiguous memory; measure cache misses via timing.
- **Done when:** Same frames, >= 20% faster raster on R01 path.
- **Proved by:** `npm run bench`

### HB-219 Instanced character submission

- **Size:** M · **Depends on:** HB-210
- **Scope:** Characters drawn by instancing one skinned mesh per pose cluster rather than 64 copies; shared vertex transform per pose.
- **Done when:** Identical frames; vertex work reduced proportionally to pose sharing.
- **Proved by:** `npm run bench -- --micro skinning`

### HB-220 Scene generator v2: furniture and props

- **Size:** M · **Depends on:** none
- **Scope:** Extend `generateScene` with stacked furniture, shelves, plants and patterned props sized to keep exact triangle totals.
- **Done when:** GEN-001..GEN-003 still pass; visual review screenshots committed under docs/images.
- **Proved by:** `tests/unit/replay-gen.test.ts`

### HB-240 Cell and portal visibility for arenas

- **Size:** L · **Depends on:** HB-213
- **Scope:** Partition generated arenas into cells joined by portals and skip cells not visible through portal chains; conservative.
- **Done when:** Never culls a visible triangle (differential test, 500 cameras); additional 30% cull rate on seeker paths.
- **Proved by:** `tests/unit/portals.test.ts`

### HB-241 Acceleration structure cache

- **Size:** M · **Depends on:** HB-213
- **Scope:** Serialise BVH and bins keyed by scene hash so repeated benchmark and replay runs skip rebuilds.
- **Done when:** Loading a cached BVH is 10x faster than building; cache invalidated when the generator version changes.
- **Proved by:** `tests/unit/bvh-cache.test.ts`

### HB-242 Batched ray queries

- **Size:** L · **Depends on:** HB-216
- **Scope:** Packet traversal for many rays at once (tags, bot vision, spawn clearance) over the two-level BVH.
- **Done when:** Agrees with single-ray queries on 1,000,000 random rays; >= 3x faster.
- **Proved by:** `tests/unit/bvh.test.ts` PACKET

## M3 Characters, textures and painting

Painted, skinned characters drawn with perspective-correct, mip-mapped textures.

### HB-004 Texture sampling

- **Size:** S · **Depends on:** none
- **Scope:** `sampleNearest`, `sampleBilinear` with repeat/clamp (REN-030, REN-031).
- **Done when:** REN-030*, REN-031* pass.
- **Proved by:** `render-texture` conformance

### HB-005 Mipmaps and trilinear filtering

- **Size:** M · **Depends on:** HB-004
- **Scope:** `buildMipChain`, `selectLod`, `sampleTrilinear` (REN-033..REN-035) with exact integer rounding so all workers agree.
- **Done when:** REN-033*..REN-035* pass.
- **Proved by:** `render-texture` conformance

### HB-006 Perspective-correct textured pipeline

- **Size:** L · **Depends on:** HB-215, HB-005
- **Scope:** `drawTexturedMesh` with u/w, v/w, 1/w interpolation and per-pixel LOD from screen derivatives (REN-040..REN-045).
- **Done when:** REN-040..REN-045 pass; `textured-floor` golden added.
- **Proved by:** `render-textured` conformance

### HB-221 Fixed-point attribute interpolation

- **Size:** XL · **Depends on:** HB-201, HB-006
- **Scope:** Perspective-correct interpolation of u, v and lighting in the integer pipeline with documented rounding so results are identical on every worker (FX-011..FX-014).
- **Done when:** 3D reference cases for textured triangles pass; differential test vs HB-211 on 50,000 random textured triangles.
- **Proved by:** `npm run reference`

### HB-007 Vertex normals and smooth shading

- **Size:** M · **Depends on:** HB-006
- **Scope:** `computeVertexNormals` with position welding, per-vertex lighting interpolated perspective-correctly (REN-046..REN-048).
- **Done when:** REN-046..REN-048 pass.
- **Proved by:** `render-textured` conformance

### HB-009 Frustum culling and BVH for rooms

- **Size:** M · **Depends on:** none
- **Scope:** `frustumFromViewProj`, `classifyAabb`, `buildBvh`, `queryFrustum`, `queryRay` (REN-060..REN-064).
- **Done when:** All `render-cull` cases pass.
- **Proved by:** `render-cull` conformance

### HB-010 Room renderer within the frame budget

- **Size:** M · **Depends on:** HB-006, HB-007, HB-009, HB-065
- **Scope:** `renderRoomFrame` with cached meshes, BVH culling and textured objects; preview client switches to it.
- **Done when:** REN-070, REN-071 pass on the reference machine.
- **Proved by:** `render-cull` conformance

### HB-020 Skeleton and joint matrices

- **Size:** M · **Depends on:** none
- **Scope:** `createMannequinSkeleton`, `computeJointMatrices`, `jointPositions` (CHAR-001, CHAR-002).
- **Done when:** CHAR-001*, CHAR-002* pass.
- **Proved by:** `character` conformance

### HB-021 Skinned, UV-unwrapped character

- **Size:** XL · **Depends on:** HB-020
- **Scope:** Smooth character (<= 3,000 triangles) with soft skin weights, non-overlapping 256x256 UV atlas with margins, `skinMesh`, `posedMannequin` (CHAR-003..CHAR-006).
- **Done when:** CHAR-003..CHAR-006 pass; no UV overlap (checked by rasterising the atlas).
- **Proved by:** `character` conformance

### HB-022 Pose library and pose editing

- **Size:** M · **Depends on:** HB-021
- **Scope:** Twelve poses with floor contact, joint limits, `rotateJoint` (CHAR-010, CHAR-011).
- **Done when:** CHAR-010*, CHAR-011* pass.
- **Proved by:** `character` conformance

### HB-222 Deterministic fixed-point skinning

- **Size:** L · **Depends on:** HB-021
- **Scope:** Skinning in fixed point (or with a proven-exact float order) so vertex positions are bit-identical across workers and machines (DET-005).
- **Done when:** Skinned vertex buffers hash-identical across 1..8 workers and two Node processes.
- **Proved by:** `tests/unit/skinning-det.test.ts`

### HB-016 Brush projection onto the body texture

- **Size:** L · **Depends on:** HB-215, HB-021
- **Scope:** `texelSurfacePoint`, `paintStroke` (PAINT-001..PAINT-007) with a precomputed texel -> (triangle, barycentric) table.
- **Done when:** PAINT-001..PAINT-007 pass.
- **Proved by:** `paint` conformance

### HB-017 UV islands and fill bucket

- **Size:** M · **Depends on:** none
- **Scope:** `computeUvIslands`, `fillIsland` with gutter (PAINT-010, PAINT-011).
- **Done when:** PAINT-010*, PAINT-011* pass.
- **Proved by:** `paint` conformance

### HB-018 Stencils and patterns

- **Size:** M · **Depends on:** HB-017
- **Scope:** `applyStencil` checker, stripes, dots (PAINT-012).
- **Done when:** PAINT-012* pass.
- **Proved by:** `paint` conformance

### HB-019 Eyedropper and undo history

- **Size:** M · **Depends on:** none
- **Scope:** `eyedropColor`, `eyedropPattern`, dirty-rect diff history (PAINT-020..PAINT-033).
- **Done when:** PAINT-020..PAINT-033 pass.
- **Proved by:** `paint` conformance

### HB-023 Authoritative paint application

- **Size:** L · **Depends on:** HB-016, HB-017, HB-018, HB-019, HB-041, HB-046
- **Scope:** Server applies validated paint messages with the same functions as clients so textures stay byte-identical.
- **Done when:** SRV-020 passes; client and server texture hashes equal after a scripted session.
- **Proved by:** `server-host` conformance

### HB-223 Paint texture mip maintenance

- **Size:** L · **Depends on:** HB-005, HB-016
- **Scope:** Incrementally rebuild only the mip texels a stroke touched, for 64 characters per tick.
- **Done when:** Incremental mips equal full rebuilds after 10,000 random strokes; under 0.5 ms per stroke.
- **Proved by:** `tests/unit/paint-mips.test.ts`

### HB-224 Paint layer compression for the wire and replays

- **Size:** M · **Depends on:** HB-023
- **Scope:** Dirty-rect run-length encoding of paint deltas; decoder shared by client, server and replay runner.
- **Done when:** Round trip identical on 10,000 random stroke sequences; >= 8x smaller than raw RGBA on generated matches.
- **Proved by:** `tests/unit/paint-codec.test.ts`

### HB-225 Wet-paint shimmer effect

- **Size:** S · **Depends on:** HB-221
- **Scope:** Deterministic time-based shimmer over moving hiders' textures (GAME-027) rendered in the integer pipeline.
- **Done when:** 3D reference case RIMG-130 passes.
- **Proved by:** `npm run reference`

### HB-250 Baked arena lighting

- **Size:** L · **Depends on:** HB-213
- **Scope:** Per-vertex ambient occlusion and a directional light baked into arena vertices at generation time, deterministic and exact.
- **Done when:** Baked values identical across runs and machines; RIMG-120 lit-arena cases pass.
- **Proved by:** `npm run reference`

### HB-251 Software shadow map

- **Size:** XL · **Depends on:** HB-210, HB-221
- **Scope:** One directional light with an integer depth shadow map and exact comparison rules (SPEC FX-030..FX-034), applied to characters and arena.
- **Done when:** RIMG-140..RIMG-149 shadow cases pass; shadow pass fits within R01.
- **Proved by:** `npm run reference`; `npm run bench`

### HB-252 Deterministic pose transitions

- **Size:** M · **Depends on:** HB-022, HB-222
- **Scope:** Blend between poses over a fixed number of ticks with integer interpolation of joint rotations.
- **Done when:** Transition frames are hash-identical across runs; no joint exceeds its limits mid-blend.
- **Proved by:** `tests/unit/pose-blend.test.ts`

### HB-253 Shared paint atlas for 64 characters

- **Size:** M · **Depends on:** HB-223, HB-207
- **Scope:** All character paint textures and mips live in one SharedArrayBuffer atlas readable by every worker.
- **Done when:** No copies per frame; textures identical to per-character buffers.
- **Proved by:** `tests/unit/paint-atlas.test.ts`

## M4 Camouflage judge

Score every hider from every relevant viewpoint, exactly and fast.

### HB-012 Masks and SSIM

- **Size:** M · **Depends on:** none
- **Scope:** `dilateMask`, `borderBand`, `ssimAt`, `meanSsim` (CAMO-002, CAMO-004) with summed-area tables.
- **Done when:** CAMO-002*, CAMO-004* pass.
- **Proved by:** `camo-images` conformance

### HB-013 Single-view camouflage metric

- **Size:** L · **Depends on:** HB-012
- **Scope:** `camouflageFromImages` (CAMO-001..CAMO-007) with a per-colour Lab cache.
- **Done when:** All CAMO-REF* and CAMO-REF2 cases pass.
- **Proved by:** `npm run reference`; `camo-images` conformance

### HB-014 Multi-view camouflage score

- **Size:** L · **Depends on:** HB-013, HB-010
- **Scope:** `standardViewpoints`, hider ID pass, `camouflageScore` (CAMO-008..CAMO-010).
- **Done when:** All `camo-scene` cases pass.
- **Proved by:** `camo-scene` conformance

### HB-301 Deterministic metric arithmetic

- **Size:** L · **Depends on:** HB-013
- **Scope:** Fix the order of every floating-point reduction in the metric (pairwise sums in fixed tile order) so scores are bit-identical at any worker count (JUDGE-003).
- **Done when:** Scores' float64 bits identical at workers 1..8 on 200 generated scenes.
- **Proved by:** `tests/unit/judge-det.test.ts`

### HB-302 Hider ID and mask pass at scale

- **Size:** M · **Depends on:** HB-210
- **Scope:** Render an 8-bit character-ID buffer alongside colour in the tiled renderer for all 64 characters at once.
- **Done when:** ID buffer agrees with per-character renders on 100 cameras.
- **Proved by:** `tests/unit/id-pass.test.ts`

### HB-303 Background render without the hider

- **Size:** L · **Depends on:** HB-302
- **Scope:** Produce the 'without hider' image for many hiders per view by depth peeling or per-hider tile re-raster restricted to the hider's screen bounds.
- **Done when:** Equal to a full re-render without that hider for every hider on 50 scenes.
- **Proved by:** `tests/unit/background-pass.test.ts`

### HB-304 Seeker-view scoring

- **Size:** M · **Depends on:** HB-303
- **Scope:** Score each hider from every live seeker's real camera in addition to the standard viewpoints (JUDGE-002).
- **Done when:** JUDGE-002 reference scenes match hand-checked masks and scores.
- **Proved by:** `npm run reference`

### HB-305 Perceptual colour LUT

- **Size:** M · **Depends on:** HB-013
- **Scope:** Exact sRGB8 -> Lab lookup (16.7M entries computed lazily per used colour, or 3D grid with exact fallback) without changing results.
- **Done when:** Scores bit-identical to the direct path on 1,000 random images.
- **Proved by:** `tests/unit/lab-lut.test.ts`

### HB-306 Match-scale judge `judgeTick`

- **Size:** XL · **Depends on:** HB-301, HB-302, HB-303, HB-304, HB-207
- **Scope:** Score up to 48 hiders x 24 views per tick on 4 workers.
- **Done when:** R02 within budget; JUDGE-001..JUDGE-006 reference scenes pass.
- **Proved by:** `npm run bench`; `npm run reference`

### HB-307 Judge reference scenes

- **Size:** M · **Depends on:** HB-211
- **Scope:** Ten small 3D scenes with hand-checked hider masks and pre-computed scores using the reference renderer; pinned in tests/reference.
- **Done when:** Cases JUDGE-REF-01..10 pinned; reference path reproduces them.
- **Proved by:** `npm run reference`

### HB-308 Incremental judging

- **Size:** L · **Depends on:** HB-306
- **Scope:** Rescore only hiders whose paint, pose, surroundings or watching seekers changed; prove equality with full judging.
- **Done when:** Incremental equals full on 1,000 generated ticks; average judge time drops >= 4x on generated matches.
- **Proved by:** `tests/unit/judge-incremental.test.ts`

### HB-309 Judge explainability heatmap

- **Size:** M · **Depends on:** HB-306
- **Scope:** Per-pixel contribution map (colour, edge) for the hider UI and debugging.
- **Done when:** Heatmap sums reproduce the view score within 1e-9.
- **Proved by:** `tests/unit/judge-heatmap.test.ts`

### HB-310 Seeker distance and occlusion weighting

- **Size:** M · **Depends on:** HB-304
- **Scope:** Weight seeker-view scores by projected hider size and partial occlusion as specified in JUDGE-007.
- **Done when:** JUDGE-007 reference scenes pass.
- **Proved by:** `npm run reference`

### HB-311 Judge scheduling with deadlines

- **Size:** L · **Depends on:** HB-306, HB-407
- **Scope:** Run judging on dedicated workers with a per-tick deadline and deterministic carry-over when work overruns, so scores never depend on timing.
- **Done when:** Scores identical whether judging runs fast or is artificially slowed by 10x.
- **Proved by:** `tests/unit/judge-schedule.test.ts`

### HB-312 Judge regression corpus

- **Size:** M · **Depends on:** HB-306
- **Scope:** 1,000 generated scenes with pinned score bit patterns; any change must be deliberate and re-pinned with a reason.
- **Done when:** Corpus check runs in under 5 minutes and passes.
- **Proved by:** `npm run reference -- --judge-corpus`

## M5 Deterministic simulation and netcode

A 30 Hz lock-step-capable simulation that 64 players can share over lossy links and that replays exactly.

### HB-040 WebSocket framing and upgrade

- **Size:** M · **Depends on:** none
- **Scope:** `computeAcceptKey`, `encodeFrame`, `decodeFrame`, `pushFragment` (NET-050..NET-057).
- **Done when:** All websocket cases pass.
- **Proved by:** `websocket` conformance

### HB-041 Hide-phase protocol messages

- **Size:** M · **Depends on:** none
- **Scope:** Schemas for `select_spot`, `select_pose`, `paint_stroke`, `undo`, `hide_confirm`, `viewer_queue_join` (NET-010..NET-013).
- **Done when:** All protocol cases pass.
- **Proved by:** `protocol` conformance

### HB-042 Collision against room geometry

- **Size:** M · **Depends on:** none
- **Scope:** `moveAndSlide` (PHYS-001..PHYS-006).
- **Done when:** All PHYS-* cases pass.
- **Proved by:** `netcode` conformance

### HB-043 Movement, prediction and reconciliation

- **Size:** L · **Depends on:** HB-042
- **Scope:** `stepMovement`, `createPredictor`, `predict`, `reconcile` (NET-030..NET-034).
- **Done when:** All NET-03* cases pass.
- **Proved by:** `netcode` conformance

### HB-044 Tag raycasts

- **Size:** M · **Depends on:** HB-009
- **Scope:** `raycastMesh`, `resolveTag` (TAG-001..TAG-005).
- **Done when:** TAG-001*..TAG-006 pass.
- **Proved by:** `tagging` conformance

### HB-045 Snapshot history and lag compensation

- **Size:** M · **Depends on:** HB-044
- **Scope:** `createSnapshotHistory`, `recordSnapshot`, `sampleHistory`, `rewindTime` (TAG-010..TAG-012).
- **Done when:** TAG-010*..TAG-012* pass.
- **Proved by:** `tagging` conformance

### HB-046 Transport-independent game host

- **Size:** L · **Depends on:** HB-051, HB-054, HB-055, HB-030, HB-031, HB-032, HB-033
- **Scope:** `createHost` and friends (SRV-001..SRV-010).
- **Done when:** All server-host cases pass.
- **Proved by:** `server-host` conformance

### HB-401 Fixed-point simulation state

- **Size:** XL · **Depends on:** HB-042
- **Scope:** Move positions, velocities and yaw to fixed-point integers; all simulation math integer-only so every client and the server agree bit for bit (DET-006).
- **Done when:** State hashes identical across 3 Node processes and Chrome after 8,100 ticks of 64 generated players.
- **Proved by:** `tests/unit/sim-det.test.ts`; Playwright DET case

### HB-402 Simulation step `stepTick`

- **Size:** L · **Depends on:** HB-401, HB-022
- **Scope:** Pure `stepTick(state, inputs) -> state` consuming match-script input records (GEN-011): movement, posing, paint actions, tag requests.
- **Done when:** Folding a generated script twice yields identical state hashes at every tick.
- **Proved by:** `tests/unit/sim-step.test.ts`

### HB-403 Rollback buffer

- **Size:** L · **Depends on:** HB-402
- **Scope:** Ring buffer of states and inputs for the last 16 ticks; rollback and re-simulate when late input arrives.
- **Done when:** Rollback after injected late inputs reaches the same state as in-order simulation on 1,000 randomised schedules.
- **Proved by:** `tests/unit/rollback.test.ts`

### HB-404 Input delay and prediction policy

- **Size:** M · **Depends on:** HB-403
- **Scope:** Adaptive input delay from measured RTT and jitter; remote input prediction (repeat last) with rollback on mismatch.
- **Done when:** Under 150 ms RTT and 5% loss in the link simulator, rollbacks per second stay below the SPEC limit.
- **Proved by:** `tests/unit/netsim.test.ts`

### HB-405 Link simulator

- **Size:** M · **Depends on:** none
- **Scope:** Deterministic network simulator with latency, jitter, loss, duplication and reordering driven by a seed.
- **Done when:** Unit tests confirm distribution and determinism of each impairment.
- **Proved by:** `tests/unit/netsim.test.ts`

### HB-406 State hashing and desync detection

- **Size:** M · **Depends on:** HB-401
- **Scope:** Per-tick state hash exchanged every 30 ticks; desync report pinpoints the first differing field.
- **Done when:** Injected single-field corruption is reported with the field path within 30 ticks.
- **Proved by:** `tests/unit/desync.test.ts`

### HB-407 64-player server tick

- **Size:** XL · **Depends on:** HB-046, HB-402, HB-403
- **Scope:** Authoritative 30 Hz server for 64 players with inputs, rollback for late packets, snapshot deltas and judge scheduling off the tick thread.
- **Done when:** Tick p99 under 8 ms with 64 bot clients over loopback WebSockets for 10 minutes.
- **Proved by:** `npm run load-test`

### HB-408 Delta-compressed snapshots

- **Size:** L · **Depends on:** HB-407
- **Scope:** Per-client delta snapshots against the last acknowledged state with quantisation that never feeds back into simulation.
- **Done when:** Bandwidth per client under 64 kbit/s on generated matches; decoded states match server states exactly where specified.
- **Proved by:** `tests/unit/snapshot-delta.test.ts`

### HB-409 Interest management

- **Size:** M · **Depends on:** HB-408
- **Scope:** Send detailed updates only for characters a client can plausibly see; coarse updates for the rest.
- **Done when:** Bandwidth reduction >= 40% on generated matches without any visible character missing (checked by rendering).
- **Proved by:** `tests/unit/interest.test.ts`

### HB-047 Real-time server loop

- **Size:** L · **Depends on:** HB-040, HB-046, HB-043, HB-045
- **Scope:** Wire WebSockets to the host with ticks, snapshots and lag-compensated tags.
- **Done when:** E2E-011..E2E-013 pass.
- **Proved by:** `npm run e2e`

### HB-048 Client networking

- **Size:** L · **Depends on:** HB-047, HB-111
- **Scope:** Browser client with clock sync, prediction, interpolation and reconnect.
- **Done when:** E2E-010, E2E-014 pass.
- **Proved by:** `npm run e2e`

### HB-410 Clock synchronisation

- **Size:** M · **Depends on:** HB-405
- **Scope:** NTP-style offset and drift estimation over the game connection; tick alignment within 2 ms under jitter.
- **Done when:** Link-simulator tests at 50-250 ms RTT converge within 5 s.
- **Proved by:** `tests/unit/clock-sync.test.ts`

### HB-411 Reconnect with state transfer

- **Size:** L · **Depends on:** HB-407, HB-224
- **Scope:** A dropped player rejoins mid-round by receiving a compressed full state plus paint textures and resumes in lock-step.
- **Done when:** Rejoined client's state hash matches the server within one checkpoint.
- **Proved by:** `tests/unit/reconnect.test.ts`; `npm run e2e`

### HB-412 Input plausibility checks

- **Size:** M · **Depends on:** HB-402
- **Scope:** Server rejects impossible inputs (speed, rate, out-of-range paint coordinates) deterministically so replays reproduce rejections.
- **Done when:** Fuzzed inputs never desync clients from the server.
- **Proved by:** `tests/unit/input-checks.test.ts`

### HB-413 Delayed spectator stream

- **Size:** M · **Depends on:** HB-408
- **Scope:** Spectators receive the match three seconds late from the same snapshots, with smooth interpolation.
- **Done when:** E2E-033 passes; spectator never sees hiders' painting during the hide phase.
- **Proved by:** `npm run e2e`

## M6 Replay at scale

Every match can be re-run from seeds and must reproduce every checkpoint pixel and score bit.

### HB-080 Event replay format

- **Size:** M · **Depends on:** none
- **Scope:** REPLAY-001..REPLAY-005: JSON Lines with canonical-JSON state hashes.
- **Done when:** All `replay` cases pass.
- **Proved by:** `replay` conformance

### HB-501 Deterministic match runner

- **Size:** XL · **Depends on:** HB-402, HB-210, HB-306
- **Scope:** `createMatchRunner`: regenerate scene and script from the header, simulate, render the spectator view and judge all hiders at checkpoints.
- **Done when:** Two runners in separate processes produce identical checkpoints for 100 seeds.
- **Proved by:** `npm run replay-check -- --count 100`

### HB-502 Replay recorder

- **Size:** M · **Depends on:** HB-501
- **Scope:** `recordFrameReplay`: one pass that writes header and checkpoints, optionally golden RGBA frames.
- **Done when:** Recorded replays verify in a fresh process.
- **Proved by:** `npm run replay-check -- --count 10`

### HB-503 Golden replays

- **Size:** M · **Depends on:** HB-502
- **Scope:** Commit 20 golden replays (small resolution, full checkpoints with RGBA) under tests/replays/ covering painting, posing, tags and rollback.
- **Done when:** All golden replays verify; any one-pixel change in the renderer fails at least one.
- **Proved by:** `npm run replay-check`

### HB-504 Cross-worker replay determinism

- **Size:** L · **Depends on:** HB-501, HB-207
- **Scope:** Verify replays recorded at 1 worker under 2, 3, 4 and 8 workers with randomised tile scheduling.
- **Done when:** 10,000-match corpus passes at every worker count.
- **Proved by:** `npm run replay-check -- --workers N --shuffle-tiles`

### HB-505 Cross-runtime determinism

- **Size:** L · **Depends on:** HB-504
- **Scope:** Run the replay checker inside Chrome via Playwright and compare against Node-recorded replays.
- **Done when:** 200 replays recorded in Node verify in Chrome and vice versa.
- **Proved by:** `npm run e2e -- replay-det`

### HB-506 Parallel corpus verification

- **Size:** M · **Depends on:** HB-501
- **Scope:** Shard the 10,000-match corpus across 4 processes with progress reporting and resumable results.
- **Done when:** R05 within budget on the reference machine.
- **Proved by:** `npm run bench`

### HB-507 Replay seeking with keyframes

- **Size:** L · **Depends on:** HB-501
- **Scope:** Store full simulation keyframes every 300 ticks so verification and the viewer can start mid-match.
- **Done when:** Seeking to any tick reproduces the same checkpoint as playing from tick 0.
- **Proved by:** `tests/unit/replay-seek.test.ts`

### HB-508 Desync bisection tool

- **Size:** M · **Depends on:** HB-507, HB-406
- **Scope:** Given a failing replay, bisect to the first tick and first state field or pixel that differs; print a report.
- **Done when:** Injected faults are localised to the exact tick and field in tests.
- **Proved by:** `tests/unit/replay-bisect.test.ts`

### HB-081 Replay viewer and spectator camera

- **Size:** L · **Depends on:** HB-080, HB-010, HB-111
- **Scope:** In-browser viewer with play, pause, seek, free and follow cameras.
- **Done when:** E2E-017 passes.
- **Proved by:** `npm run e2e`

### HB-082 Server replay recording

- **Size:** M · **Depends on:** HB-080, HB-047
- **Scope:** Record every match with a size cap and serve it to lobby members.
- **Done when:** REPLAY-006 integration case passes.
- **Proved by:** `replay` conformance

### HB-509 Compact replay storage

- **Size:** M · **Depends on:** HB-502
- **Scope:** Gzip-framed replay files with streaming parse so the 10,000-match corpus fits in a few hundred megabytes.
- **Done when:** Corpus of 10,000 headers plus checkpoints under 400 MB; parse streams without loading whole files.
- **Proved by:** `tests/unit/replay-storage.test.ts`

### HB-510 Replay format v2 with input streams

- **Size:** L · **Depends on:** HB-507
- **Scope:** Embed the actual input stream (for human matches) instead of a script seed, with versioned migration from v1.
- **Done when:** v1 replays still verify; v2 replays of bot matches verify; migration is lossless.
- **Proved by:** `npm run replay-check`

## M7 Performance to 30 fps

Hit the frame budget at full scene size on four cores without a GPU.

### HB-601 Frame profiler

- **Size:** M · **Depends on:** HB-207
- **Scope:** Per-stage timings (transform, cull, clip, bin, raster, resolve) collected per worker and shown in the client overlay and bench JSON.
- **Done when:** Bench JSON lists stage timings for R01.
- **Proved by:** `npm run bench -- --json`

### HB-602 Vertex transform throughput

- **Size:** L · **Depends on:** HB-210
- **Scope:** Batch transforms in typed arrays with cached matrices and reuse across views; no allocation.
- **Done when:** Transform stage under 4 ms for 1M triangles at 4 workers.
- **Proved by:** `npm run bench -- --micro transform`

### HB-603 Load balancing across tiles

- **Size:** L · **Depends on:** HB-207
- **Scope:** Work stealing by tile cost estimates from the previous frame; avoid stragglers.
- **Done when:** p95 / median frame ratio under 1.25 on the spectator path.
- **Proved by:** `npm run bench`

### HB-604 Hierarchical depth for raster rejection

- **Size:** L · **Depends on:** HB-203
- **Scope:** Per-tile min/max depth to reject triangles and blocks early; exact (never changes output).
- **Done when:** Reference cases unchanged; >= 25% fewer pixels tested on R01.
- **Proved by:** `npm run reference`; `npm run bench`

### HB-605 Texture cache locality

- **Size:** M · **Depends on:** HB-221
- **Scope:** Swizzled (Morton-ordered) texture storage and mip-selection reuse per 2x2 quad.
- **Done when:** Same frames; textured raster >= 30% faster.
- **Proved by:** `npm run bench -- --micro texture`

### HB-606 Present path in the browser

- **Size:** M · **Depends on:** HB-207
- **Scope:** Copy the SharedArrayBuffer colour buffer to the canvas with one ImageData per frame and no main-thread stalls; cross-origin isolation headers from the static server.
- **Done when:** Browser frame pacing within 2 ms of the worker frame time.
- **Proved by:** Playwright PERF-020 case

### HB-607 R01 at budget

- **Size:** XL · **Depends on:** HB-210, HB-214, HB-602, HB-603, HB-604, HB-605
- **Scope:** Iterate until the full arena renders at p95 <= 33.3 ms at 1280x720 on 4 workers.
- **Done when:** R01 passes on the reference machine in Node and in Chrome.
- **Proved by:** `npm run bench`; Playwright PERF-021

### HB-608 R02 at budget

- **Size:** L · **Depends on:** HB-306, HB-308
- **Scope:** Judge tick at p95 <= 1 s for 48 hiders x 24 views.
- **Done when:** R02 passes.
- **Proved by:** `npm run bench`

### HB-609 R03 and R05 at budget

- **Size:** L · **Depends on:** HB-506, HB-607
- **Scope:** Replay minute and corpus verification within budget.
- **Done when:** R03 and R05 pass.
- **Proved by:** `npm run bench`

### HB-610 Memory budget

- **Size:** M · **Depends on:** HB-607
- **Scope:** Total resident memory for the client under 1.5 GB at full scene; server under 2 GB with judge workers.
- **Done when:** Measured in bench JSON; asserts in Playwright PERF-022.
- **Proved by:** `npm run bench`

### HB-611 Render scale and dynamic resolution

- **Size:** M · **Depends on:** HB-607
- **Scope:** Optional dynamic resolution for slower machines that never applies during replay verification.
- **Done when:** Replays unaffected (checked); client holds 30 fps on a throttled CPU profile.
- **Proved by:** Playwright PERF-023

### HB-612 Benchmark camera paths

- **Size:** S · **Depends on:** HB-210
- **Scope:** Scripted spectator, seeker and hider camera paths with 120 frames each, used by R01.
- **Done when:** Paths are deterministic and checked into bench/.
- **Proved by:** `npm run bench`

### HB-011 Legacy rasteriser retirement

- **Size:** M · **Depends on:** HB-607
- **Scope:** Remove the float v0 rasteriser and interim paths once every caller uses the fixed-point renderer; keep golden images by re-pinning deliberately.
- **Done when:** No imports of src/render/raster.ts remain; all tests green.
- **Proved by:** `npm test`

### HB-613 Browser benchmark harness

- **Size:** M · **Depends on:** HB-606
- **Scope:** Playwright drives Chrome through the R01 camera path and reports frame times measured in the page.
- **Done when:** Browser R01 numbers appear in bench JSON next to Node numbers.
- **Proved by:** `npm run bench -- --browser`

### HB-614 Worker warm-up

- **Size:** S · **Depends on:** HB-207
- **Scope:** Pre-compile hot paths and pre-allocate buffers before the first measured frame.
- **Done when:** First-frame time within 2x of steady state.
- **Proved by:** `npm run bench`

### HB-615 Garbage-collection audit

- **Size:** M · **Depends on:** HB-607
- **Scope:** Remove every per-frame allocation in render, judge and simulation hot paths; add an allocation tracker for tests.
- **Done when:** Zero allocations per frame in steady state, asserted by the tracker.
- **Proved by:** `tests/unit/alloc.test.ts`

## M8 Game, lobbies, rooms and computer players

Everything a 64-player round needs around the core.

### HB-030 Lobby, countdown and late joiners

- **Size:** M · **Depends on:** none
- **Scope:** GAME-004, GAME-006..GAME-008.
- **Done when:** Cases pass.
- **Proved by:** `game-rules` conformance

### HB-031 Tag penalties, cooldown, wet paint

- **Size:** M · **Depends on:** none
- **Scope:** GAME-022..GAME-027.
- **Done when:** Cases pass.
- **Proved by:** `game-rules` conformance

### HB-032 Hide confirmation

- **Size:** S · **Depends on:** none
- **Scope:** GAME-014, GAME-015.
- **Done when:** Cases pass.
- **Proved by:** `game-rules` conformance

### HB-033 Disconnects, reconnects and departures

- **Size:** M · **Depends on:** HB-030
- **Scope:** GAME-030..GAME-035.
- **Done when:** Cases pass.
- **Proved by:** `game-rules` conformance

### HB-034 Round scoring and ranking

- **Size:** M · **Depends on:** none
- **Scope:** `scoreRound`, `rankStandings` (SCORE-001..SCORE-009).
- **Done when:** All scoring cases pass.
- **Proved by:** `scoring` conformance

### HB-035 Scoring in the match state

- **Size:** M · **Depends on:** HB-034, HB-031, HB-306
- **Scope:** Use judge verdicts and tags to score rounds inside the match reducer.
- **Done when:** SCORE-010 passes.
- **Proved by:** `scoring` conformance

### HB-701 64-player rules

- **Size:** L · **Depends on:** HB-033, HB-407
- **Scope:** Raise player limits to 64 with seeker ratio, spawn allocation without overlap, and fair role rotation over many rounds (GAME-040..GAME-046).
- **Done when:** GAME-040..GAME-046 pass.
- **Proved by:** `game-rules` conformance

### HB-702 Spawn and hiding-spot allocation

- **Size:** M · **Depends on:** HB-701, HB-213
- **Scope:** Allocate 48 hider spots per round with minimum spacing using the BVH for clearance.
- **Done when:** No overlapping spawns on 1,000 generated arenas.
- **Proved by:** `tests/unit/spawns.test.ts`

### HB-050 Join codes

- **Size:** S · **Depends on:** none
- **Scope:** LOBBY-001..LOBBY-003.
- **Done when:** Cases pass.
- **Proved by:** `lobby` conformance

### HB-051 Lobby registry and quick match

- **Size:** M · **Depends on:** HB-050
- **Scope:** LOBBY-010..LOBBY-015.
- **Done when:** Cases pass.
- **Proved by:** `lobby` conformance

### HB-053 Streamer viewer queue

- **Size:** M · **Depends on:** none
- **Scope:** STREAM-001..STREAM-005.
- **Done when:** Cases pass.
- **Proved by:** `lobby` conformance

### HB-054 Chat filter

- **Size:** M · **Depends on:** none
- **Scope:** `foldForMatching`, `filterChat` (CHAT-001..CHAT-005).
- **Done when:** Cases pass.
- **Proved by:** `chat` conformance

### HB-055 Rate limiting

- **Size:** S · **Depends on:** none
- **Scope:** `createBucket`, `tryTake`; apply to chat, input, tag and paint.
- **Done when:** Cases pass.
- **Proved by:** `server-host` conformance

### HB-060 Room package validation

- **Size:** M · **Depends on:** none
- **Scope:** `validateRoomPackage`, `parseRoomPackage` (ROOM-001..ROOM-015).
- **Done when:** Cases pass.
- **Proved by:** `rooms` conformance

### HB-061 Canonical serialisation

- **Size:** S · **Depends on:** HB-060
- **Scope:** `serializeRoomPackage` (ROOM-016).
- **Done when:** Cases pass.
- **Proved by:** `rooms` conformance

### HB-062 Library and workshop rooms

- **Size:** M · **Depends on:** HB-065
- **Scope:** Two original rooms (ROOM-020..ROOM-022).
- **Done when:** Cases pass.
- **Proved by:** `rooms` conformance

### HB-063 Greenhouse and laundry rooms

- **Size:** M · **Depends on:** HB-065
- **Scope:** Two more original rooms.
- **Done when:** Cases pass.
- **Proved by:** `rooms` conformance

### HB-064 Attic room and kitchen upgrade

- **Size:** M · **Depends on:** HB-065
- **Scope:** Attic plus a richer kitchen.
- **Done when:** ROOM-020..ROOM-022 pass for both.
- **Proved by:** `rooms` conformance

### HB-065 Procedural textures

- **Size:** M · **Depends on:** HB-004
- **Scope:** Seeded wood, tiles, damask, brick, foliage and weave generators.
- **Done when:** ROOM-030, ROOM-031 pass.
- **Proved by:** `rooms` conformance

### HB-703 Arena rooms at full scale

- **Size:** L · **Depends on:** HB-065, HB-220
- **Scope:** Turn generated arenas into playable rooms with collision, spawns and textures at 1M triangles.
- **Done when:** An arena loads, validates and plays a bot round.
- **Proved by:** `rooms` conformance ROOM-040

### HB-070 Hider bot

- **Size:** L · **Depends on:** HB-014, HB-017, HB-019, HB-022
- **Scope:** `planHide` (BOT-001..BOT-004).
- **Done when:** Cases pass.
- **Proved by:** `bots` conformance

### HB-071 Seeker bot

- **Size:** L · **Depends on:** HB-043, HB-044, HB-010
- **Scope:** `simulateSeek` (BOT-010..BOT-014).
- **Done when:** Cases pass.
- **Proved by:** `bots` conformance

### HB-072 Bots in lobbies

- **Size:** M · **Depends on:** HB-070, HB-071, HB-047
- **Scope:** Add and remove computer players; bots run within time budgets.
- **Done when:** E2E-019 and SRV-030 pass.
- **Proved by:** `npm run e2e`

### HB-704 Bot swarm for 64-player tests

- **Size:** L · **Depends on:** HB-072, HB-407
- **Scope:** 63 bots plus one observer drive full rounds over real WebSockets for load and replay tests.
- **Done when:** A full 64-player round completes with replay recorded and verified.
- **Proved by:** `npm run load-test`

### HB-705 Seeker bot at scale

- **Size:** L · **Depends on:** HB-071, HB-309
- **Scope:** Sixteen concurrent seeker bots that use judge heatmaps to prioritise suspicious regions within the tick budget.
- **Done when:** Bots find at least 40% of poorly camouflaged hiders and fewer than 5% of well camouflaged ones on generated rounds.
- **Proved by:** `bots` conformance BOT-020

### HB-706 Hider bot at scale

- **Size:** L · **Depends on:** HB-070, HB-306
- **Scope:** 48 hider bots plan spots, poses and paint within the 90-second hide phase using the match-scale judge.
- **Done when:** Median bot camouflage score >= 70 on generated arenas; planning fits the phase on 4 cores.
- **Proved by:** `bots` conformance BOT-021

## M9 Interface, accessibility and tools

The browser experience around the renderer.

### HB-090 Colour-vision assist

- **Size:** M · **Depends on:** none
- **Scope:** `simulateCvd`, `applyColorAssist` (A11Y-001..A11Y-005).
- **Done when:** Cases pass.
- **Proved by:** `accessibility` conformance

### HB-091 Settings

- **Size:** S · **Depends on:** HB-090
- **Scope:** `parseSettings`, `applySettingsPatch` (UI-010, UI-011).
- **Done when:** Cases pass.
- **Proved by:** `accessibility` conformance

### HB-100 Menus and lobby screens

- **Size:** M · **Depends on:** HB-048
- **Scope:** Main menu, lobby browser, create/join, ready/start, chat.
- **Done when:** E2E-010 passes.
- **Proved by:** `npm run e2e`

### HB-101 Round UI: hide, paint, seek, results

- **Size:** L · **Depends on:** HB-100, HB-016, HB-017, HB-018, HB-019, HB-022, HB-014, HB-035
- **Scope:** Painting tools with live camouflage preview, seeker HUD, results.
- **Done when:** E2E-012, E2E-013, E2E-018 pass.
- **Proved by:** `npm run e2e`

### HB-102 Streamer mode UI

- **Size:** S · **Depends on:** HB-053, HB-100
- **Scope:** Streamer toggle, redacted codes, queue panel.
- **Done when:** E2E-015 passes.
- **Proved by:** `npm run e2e`

### HB-110 Room editor

- **Size:** L · **Depends on:** HB-060, HB-061, HB-065, HB-010
- **Scope:** Grid editor with materials, spawns, validation and offline export/import.
- **Done when:** E2E-016 passes.
- **Proved by:** `npm run e2e`

### HB-111 First and third person camera controller

- **Size:** M · **Depends on:** HB-043
- **Scope:** Pointer lock, WASD, jump, collision-aware boom.
- **Done when:** E2E-020 passes.
- **Proved by:** `npm run e2e`

### HB-801 64-player scoreboard and spectator HUD

- **Size:** M · **Depends on:** HB-101, HB-701
- **Scope:** Readable scoreboard, kill feed and spectator switching for 64 players.
- **Done when:** E2E-030 passes.
- **Proved by:** `npm run e2e`

### HB-802 Judge heatmap overlay for hiders

- **Size:** M · **Depends on:** HB-309, HB-101
- **Scope:** Toggleable overlay showing which pixels give a hider away.
- **Done when:** E2E-031 passes; overlay matches judge heatmap hash.
- **Proved by:** `npm run e2e`

### HB-803 Replay corpus browser

- **Size:** M · **Depends on:** HB-081, HB-506
- **Scope:** Browse and verify recorded replays from the client with progress.
- **Done when:** E2E-032 passes.
- **Proved by:** `npm run e2e`

### HB-804 Painting input at high event rates

- **Size:** M · **Depends on:** HB-101, HB-223
- **Scope:** Brush strokes from high-frequency pointer events are coalesced deterministically and applied without frame drops.
- **Done when:** 4,000 pointer events per second keep 30 fps; resulting texture equals the server's.
- **Proved by:** Playwright PAINT-E2E-01

### HB-805 Accessibility pass for 64-player screens

- **Size:** M · **Depends on:** HB-801
- **Scope:** Keyboard navigation, screen-reader labels and reduced motion for the new HUD and scoreboard.
- **Done when:** Automated accessibility checks pass in Playwright.
- **Proved by:** `npm run e2e`

## M10 Hardening

Make it robust under hostile input and long runs.

### HB-120 Load test

- **Size:** M · **Depends on:** HB-072
- **Scope:** `scripts/load-test.mjs` drives lobbies of bot clients and reports tick percentiles and memory.
- **Done when:** Exits 0 within PERF limits.
- **Proved by:** `npm run load-test`

### HB-121 Fuzzing and robustness

- **Size:** M · **Depends on:** HB-046, HB-060
- **Scope:** Seeded fuzzers for message parsing, frame decoding, room packages and both replay formats.
- **Done when:** No throws or hangs over 100,000 inputs each.
- **Proved by:** `tests/conformance/fuzz.test.ts`

### HB-901 Soak test

- **Size:** M · **Depends on:** HB-704
- **Scope:** Eight hours of back-to-back 64-player bot rounds with replay verification of every round.
- **Done when:** Zero desyncs and zero failed replays; memory flat.
- **Proved by:** `npm run soak`

### HB-902 Determinism audit

- **Size:** L · **Depends on:** HB-504, HB-505
- **Scope:** Static and runtime checks that shared code never uses Math.random, Date.now, unordered map iteration or non-integer simulation math.
- **Done when:** Audit script passes; deliberate violations in fixtures are caught.
- **Proved by:** `npm run audit:determinism`

### HB-903 Reference rule review

- **Size:** M · **Depends on:** HB-212, HB-307
- **Scope:** Second, independent hand-check of every hand-worked reference fixture; record the working in SPEC.
- **Done when:** Every fixture has a written derivation in SPEC section 21.
- **Proved by:** Review checklist in CONTRIBUTING

### HB-904 Reference and corpus versioning

- **Size:** M · **Depends on:** HB-903
- **Scope:** Version tags for reference hashes, judge corpus and replay corpus; a documented process for deliberate re-pinning tied to SPEC changes.
- **Done when:** Changing a pinned value without bumping the version fails CI.
- **Proved by:** `npm test`
