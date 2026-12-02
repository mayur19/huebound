# Huebound

**Paint yourself into the scenery.** Huebound is a multiplayer paint-to-hide
game for the browser. Hiders start as blank white mannequins, strike a pose
somewhere in a huge patterned arena and paint their bodies until they vanish
into the wallpaper. Seekers then comb the room for whatever doesn't belong.

Under the game sits the part we actually care about: a CPU software renderer
and a perceptual camouflage judge that have to be exact. There is no GPU. A
full arena is a million triangles with 64 painted characters, drawn at
1280x720 thirty times a second on four cores. Every pixel is defined by a
written rule, so two machines, or one machine with a different number of
worker threads, must draw byte-identical frames. A judge scores how visible
every hider is from every seeker's point of view, and those scores must also
be identical to the last bit, because whole matches are replayed from seeds
and checked frame by frame.

> **Status: early.** The exact reference rasteriser, frame hashing, the
> arena and match generators, the replay format, and the suites that measure
> everything else are in place. The production renderer, the judge, the
> simulation and the game itself are specified and broken into 161 tasks in
> [`docs/TASKS.md`](docs/TASKS.md). See [Done and pending](#done-and-pending).

## Why build it this way

Floating-point renderers are "nearly" deterministic: results drift when work
is split differently across threads, and nobody notices until a replay or a
score disagrees. Huebound snaps every vertex to a 1/256-pixel grid, does
coverage and depth in exact integer arithmetic, and fixes the order of every
reduction. That turns "looks the same" into "is the same", which makes the
renderer testable with hashes, the judge fair, and replays trustworthy.

## Stack

| Part | Choice |
|------|--------|
| Language | TypeScript 5 (strict), compiled with `tsc` only; no bundler |
| Runtime | Node 22 for the server, tools and headless tests; Chrome for the client |
| Parallelism | Web Workers in the browser and `worker_threads` in Node over SharedArrayBuffer (planned, HB-207) |
| Rendering | Own CPU rasteriser; output shown through `ImageData` on a canvas |
| Networking | Hand-written WebSocket framing on `node:http` |
| Hashing | Own SHA-256 so browsers and Node hash frames identically and synchronously |
| Tests | `node:test` for unit and conformance suites, Playwright for browser tests |
| Dependencies | Dev only: `typescript`, `@playwright/test`. No runtime dependencies, no `@types/*`, no assets downloaded |

## Quick start

```bash
npm ci                    # dev dependencies only
npm test                  # build, unit tests, pinned reference hashes, golden images (must pass)
npm run reference         # production renderer vs reference images + camouflage cases
npm run bench             # R01..R05 against bench/budgets.json (add --quick for a smoke run)
npm run replay-check      # replay corpus (add --count 100 while developing)
npm run conformance       # game, network and tool requirements area by area
npm start                 # http://127.0.0.1:8080/ - orbit the preview room
```

Everything works offline after `npm ci`. No GPU is assumed anywhere.

## How the core fits together

```
seeds ─► arena generator (1M triangles, 64 characters)   match generator (64 x 8,100 ticks of input)
                     │                                                │
                     └──────────► fixed-point 30 Hz simulation ◄──────┘
                                         │
                 tiled renderer on workers        camouflage judge (48 hiders x 24 views)
                                         │
                       frames + scores ─► replay checkpoints (exact, hashed)
```

- **Reference rasteriser** (`src/core/ref-raster.ts`): slow, exact, one triangle and one pixel at a time. It *is* the definition of SPEC section FX. The fast renderer must match it byte for byte.
- **Reference-image suite** (`tests/reference/`): 63 cases (shared-edge grids and fans, sub-pixel snapping, slivers, depth crossings, equal depths, blend stacks, guard-band coordinates and 2,000-triangle stress scenes) pinned by hash. Tiny cases are also worked out by hand as ASCII art in `tests/unit/core.test.ts`.
- **Camouflage cases**: eight flat-grey scenes whose colour and edge terms are derived on paper in SPEC section 5.5.
- **Benchmarks** (`bench/budgets.json`): R01 full-arena frame p95 <= 33.3 ms at 1280x720 on 4 workers; R02 judge tick <= 1 s; R03 one replayed minute <= 60 s; R04 arena build <= 1.5 s; R05 the 10,000-match corpus <= 4 hours.
- **Replay corpus**: 10,000 seeded 64-player matches, each recorded and re-verified from scratch. One differing pixel or one differing score bit fails the match.

## Done and pending

Numbers at this commit: reference images **25 / 63**, camouflage cases **0 / 8**, benchmarks **0 / 5** budgets met, replay corpus **0 / 10,000**, conformance **36 / 354**.

| Component | Status | Tasks |
|-----------|--------|-------|
| Maths (vectors, matrices, quaternions) | Done | - |
| Colour science (sRGB, CIELAB, CIEDE2000 with published test pairs) | Done | - |
| Reference rasteriser (SPEC FX: snapping, top-left rule, exact depth, integer blending) | Done | - |
| Frames, SHA-256 frame hashes, first-difference reporting | Done | - |
| Arena generator (exact triangle counts, 64 placements) | Done | HB-220 |
| 64-player match-script generator | Done | - |
| Frame replay format, parsing, bit-exact scores, checkpoint verification | Done | - |
| Reference-image suite and camouflage cases | Done | HB-212, HB-307 |
| Benchmark harness and replay corpus checker | Done | HB-612 |
| v0 float rasteriser and preview client | Done (to be retired) | HB-011 |
| Match state machine | Partial (skeleton) | HB-030..HB-035, HB-701 |
| Protocol validation | Partial | HB-041 |
| Production integer rasteriser, blocks, blending | Pending | HB-201..HB-205, HB-230, HB-232 |
| Tile binning and worker pool over SharedArrayBuffer | Pending | HB-206..HB-208 |
| Full-scene renderer `renderView` and 3D reference | Pending | HB-210..HB-212 |
| Clipping, BVH, frustum and occlusion culling, LOD | Pending | HB-213..HB-219, HB-240..HB-242 |
| Textures, mips, fixed-point perspective-correct interpolation | Pending | HB-004..HB-007, HB-221 |
| Skinned characters, poses, deterministic skinning | Pending | HB-020..HB-022, HB-222, HB-252 |
| Painting tools and paint textures | Pending | HB-016..HB-019, HB-023, HB-223, HB-224, HB-253 |
| Lighting and shadows | Pending | HB-250, HB-251 |
| Single-view camouflage metric | Pending | HB-012, HB-013 |
| Match-scale judge, incremental judging, heatmaps | Pending | HB-014, HB-301..HB-312 |
| Fixed-point simulation, rollback, desync detection | Pending | HB-401..HB-406 |
| 64-player server, snapshots, interest management | Pending | HB-407..HB-413, HB-040..HB-048 |
| Match runner, recorder, golden replays, cross-runtime checks | Pending | HB-501..HB-510, HB-080..HB-082 |
| Performance to 30 fps and memory budgets | Pending | HB-601..HB-615 |
| Lobbies, chat, rooms, computer players | Pending | HB-050..HB-072, HB-702..HB-706 |
| Menus, round UI, HUD, editor, accessibility | Pending | HB-090..HB-111, HB-801..HB-805 |
| Load, soak, fuzzing, determinism audit | Pending | HB-120, HB-121, HB-901..HB-904 |

## Repository layout

```
src/core      frames, SHA-256, reference rasteriser, renderer entry points
src/gen       arena and match generators
src/camo      camouflage metric and match-scale judge
src/replay    event replays and frame replays
src/render    v0 float pipeline used by the preview
src/...       game rules, characters, painting, networking, rooms, bots, UI helpers
tests/unit    must pass (npm test)
tests/reference  reference-image cases, pinned hashes, camouflage cases
tests/conformance  requirement-by-requirement progress
tools/        reference check, bench, replay check, golden and reference updaters
bench/        budgets
docs/         SPEC, TASKS, ARCHITECTURE, ROADMAP, GAME_DESIGN
```

## Documentation

- [docs/SPEC.md](docs/SPEC.md): normative rules, formulas and reference values. Sections 21-26 define the core.
- [docs/TASKS.md](docs/TASKS.md): 161 tasks in 10 milestones, each with size, dependencies, scope, done-when and the proving test.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the pieces fit and why.
- [docs/ROADMAP.md](docs/ROADMAP.md): milestone order and exit criteria.
- [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md): the game and the reasoning behind it.
- [CONTRIBUTING.md](CONTRIBUTING.md): commands, conventions, definition of done.

## Contributing

Pick a task from `docs/TASKS.md`, run its proving suite and watch it fail,
then make it pass without touching pinned expectations. `npm test` stays green
at every commit, and the suite numbers only go up. Details in
[CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
