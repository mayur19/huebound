# Roadmap

Milestones are ordered by dependency, not by date. Task details are in
`docs/TASKS.md`. Progress is measured by four commands: `npm run reference`,
`npm run bench`, `npm run replay-check` and `npm run conformance`.

| Milestone | Goal | Exit criterion |
|-----------|------|----------------|
| **M0 Foundations** (done) | v0 renderer, colour science, state machine skeleton, reference rasteriser, generators, frame-replay format, suites and harnesses | `npm test` green; suites run and report |
| **M1 Exact rasteriser core** | Production raster matching SPEC FX byte for byte on 1..8 workers | all 63 RIMG cases pass at every worker count; differential fuzzer clean |
| **M2 Scene scale** | BVH, culling, clipping, LOD for the million-triangle arena | R04 met; culling never drops a visible triangle |
| **M3 Characters and painting** | Skinned, painted characters with perspective-correct mip-mapped textures in fixed point | 3D RIMG cases pass; paint conformance passes |
| **M4 Camouflage judge** | Exact single-view metric, then 48 hiders x 24 views per tick | CAMO-REF2 8/8; JUDGE reference scenes pass; R02 met |
| **M5 Deterministic simulation** | Fixed-point 30 Hz simulation, rollback, 64-player server | state hashes identical across processes and Chrome; load test within budget |
| **M6 Replay at scale** | Match runner and recorder; corpus verification across workers and runtimes | 10,000 / 10,000 corpus; golden replays pass |
| **M7 Performance** | 30 fps at full scene size on 4 cores | R01, R02, R03, R05 met |
| **M8 Game around the core** | Rules, lobbies, rooms and computer players for 64-player rounds | game, lobby, room and bot conformance pass |
| **M9 Interface** | Menus, round UI, HUD, editor, accessibility | E2E suite passes |
| **M10 Hardening** | Load, soak, fuzzing, determinism audit | soak test clean; audit passes |

## Suggested order

M1 and M2 can start at once. M3 needs M1's integer pipeline for its
fixed-point interpolation (HB-221). The judge (M4) can start with the
single-view metric (HB-012, HB-013) immediately, but its match-scale part
needs the tiled renderer. M5 is independent of rendering until the match
runner (HB-501) joins simulation, rendering and judging. M7 is the long tail:
expect several passes over profiling, load balancing and memory layout before
R01 holds at 33.3 ms.

## Later

- Team modes and custom timers per room.
- More stencil kinds and pattern rotation on the body.
- Localisation of interface text.
