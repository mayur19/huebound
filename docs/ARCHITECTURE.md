# Architecture

## The core in one picture

```
 seeds ─► gen/scene-gen ─► 1,000,000-triangle arena + 64 characters
   │                              │
   └─► gen/match-gen ─► per-tick inputs (64 players, 8,100 ticks)
                                  │
                     30 Hz fixed-point simulation (HB-401..HB-403)
                                  │
            ┌─────────────────────┴──────────────────────┐
            ▼                                            ▼
  core/renderer  renderView (HB-210)            camo/judge  judgeTick (HB-306)
  BVH + culling ─► clip ─► skin ─► bin into     ID pass, with/without-hider
  tiles ─► workers rasterise per SPEC FX        renders, colour/structure/edge
  into SharedArrayBuffer colour + depth         per view, fixed-order reductions
            │                                            │
            ▼                                            ▼
     Frame (RGBA8 + 24-bit depth) ──► frameHash    scores as float64 bit patterns
            └───────────────────► replay/frame-replay ◄──┘
                         checkpoints every k ticks; any differing pixel or score bit fails
```

Three yardsticks keep the core honest, and none of them has a tolerance:

| Yardstick | Command | What it compares |
|-----------|---------|------------------|
| Reference images | `npm run reference` | production frames vs `src/core/ref-raster.ts`, a slow, exact, one-pixel-at-a-time implementation of SPEC FX, pinned by hash for 63 cases (more as 3D cases land) |
| Camouflage cases | `npm run reference` | `camouflageFromImages` vs values worked by hand in SPEC 5.5 |
| Benchmarks | `npm run bench` | R01..R05 against `bench/budgets.json`; R01 only counts once the conformant renderer exists |
| Replay corpus | `npm run replay-check` | 10,000 seeded 64-player matches recorded and re-verified from scratch |

### Why fixed point

Floating-point rasterisers give slightly different answers depending on
evaluation order, and order changes when work is split across workers.
Snapping vertices to 1/256 pixel and evaluating edge functions in integers
makes coverage exact; depth is an exact integer division (FX-006). The
reference uses BigInt where products pass 2^53; the production path must
reach the same answer with split 32-bit arithmetic (HB-201, HB-202) because
BigInt is far too slow for a million triangles at 30 fps.

### Why the reference is separate

`src/core/ref-raster.ts` is deliberately naive so it can be read against
the specification line by line, and its tiny cases are worked out by hand in
`tests/unit/core.test.ts`. The production renderer is free to be as clever as
it likes (binning, blocks, lanes, workers, hierarchical depth) as long as it
reproduces the reference exactly.

### Parallel rendering without nondeterminism

Workers own whole tiles, so no pixel is written by two workers; per-tile
triangle lists keep submission order, which is all blending needs (DET-004).
Everything that crosses tiles (judge reductions) is combined in a fixed tile
order (DET-007).

## Game and network overview

```
 browser (public/index.html)                       Node 22 server (dist/src/server)
 ┌───────────────────────────────┐                 ┌───────────────────────────────────┐
 │ client/main.ts                │  HTTP (static)  │ http.ts  static files, /healthz   │
 │  input -> camera / prediction │ <────────────── │          /ws upgrade (HB-040)     │
 │  render/* software rasterizer │                 │ host.ts  sessions, lobbies,       │
 │  ImageData -> <canvas>        │  WebSocket JSON │          chat, rate limits        │
 │  paint/* tools                │ <─────────────> │ game/machine.ts  match reducer    │
 └───────────────────────────────┘   (HB-047/048)  │ game/tagging.ts  raycast + rewind │
                                                    │ camo/*  camouflage metric        │
                                                    │ bots/*  computer players         │
                                                    │ replay/* event log               │
                                                    └───────────────────────────────────┘
```

All gameplay-relevant code is shared: the client and server import the same
modules from `src/`, compiled once by `tsc` to `dist/src/`. The browser loads
ES modules directly from `/dist/src/...`; there is no bundler.

## Module map

| Directory | Responsibility | Status |
|-----------|----------------|--------|
| `src/core` | frames, SHA-256, reference rasteriser (SPEC FX), production renderer entry points | reference done; production interim |
| `src/gen` | seeded arena generator (exact triangle counts) and 64-player match scripts | done |
| `src/math` | vec3, mat4 (column-major), quat, scalar helpers | done |
| `src/render` | framebuffer, rasterizer, pipeline, camera, lighting, PNG, scene; clip/texture/textured/cull/room-renderer stubs | v0 done |
| `src/mesh` | Mesh type, primitives, primitive mannequin; vertex normals stub | v0 done |
| `src/rooms` | RoomDef, kitchen, builtin list; room packages stub | partial |
| `src/color` | sRGB, XYZ, CIELAB, CIEDE2000 | done |
| `src/camo` | masks, SSIM, camouflage metric, match-scale judge | stubs |
| `src/paint` | brush projection, islands, stencils, eyedropper, history | stubs |
| `src/character` | skeleton, skinning, poses | stubs |
| `src/game` | match types/config/roles/reducer (done); scoring, raycast, tagging (stubs) | partial |
| `src/physics` | collision | stub |
| `src/net` | movement prediction, WebSocket framing | stubs |
| `src/protocol` | schema language, message types, validation | partial |
| `src/server` | static server, http, entry point (done); host, rate limits (stubs) | partial |
| `src/lobby`, `src/chat` | join codes, registry, viewer queue, chat filter | stubs |
| `src/replay` | event replays (stubs); frame replays: format, parsing, comparison and verification (done), match runner and recorder (stubs) | partial |
| `src/bots`, `src/a11y`, `src/settings` | computer players, colour assist, settings | stubs |
| `src/client` | browser entry point and demo scene | v0 done |
| `src/types/node-shim.d.ts` | hand-written Node 22 typings (no `@types/node`) | maintained |

Stub functions throw `NotImplementedError` naming their task in `docs/TASKS.md`, so a failing
conformance case points straight at the work item.

## Key design decisions

### Pure reducers for game state
`reduce(state, event) -> { state, effects }` is pure and never mutates. Effects
are data the host turns into network messages. This gives deterministic
replays for free (a replay is the event list) and makes every rule testable
without sockets or timers. Time enters only through `atMs` on events.

### Transport-independent host
`src/server/host.ts` is also a pure step function over connection events and
raw text frames. The WebSocket layer is a thin adapter. Integration-style
tests drive the host directly.

### Software rasterizer
- Edge-function rasterization with the top-left rule, strict less-than depth.
- Clip space -> (v0: near rejection; HB-003: Sutherland-Hodgman clipping) -> NDC -> screen.
- Perspective-correct attributes by interpolating `a/w` and `1/w` (HB-006).
- Framebuffers are the one mutable structure, owned by the caller.
- Same code renders in the browser (via `ImageData`), in tests (golden PNGs) and on the server (camouflage metric, seeker bot vision).

### Texel-space painting
Brush strokes are captured in screen space but applied by iterating texels:
each texel knows its surface point, so visibility and distance to the stroke
are evaluated per texel. This avoids seam cracks without dilation hacks and is
identical on client and server, which keeps the authoritative copy in sync.

### Camouflage metric
Rendered at 160x90 from eight fixed viewpoints, compared with and without the
hider. CIEDE2000 for colour, SSIM for structure, an edge term for outlines.
Runs off the tick path (worker or deferred job) on the server.

### Networking
- v0 design, superseded by the fixed-point 30 Hz simulation with rollback in TASKS M5: client sends inputs at 60 Hz with sequence numbers; server simulates authoritatively at 20 Hz and acknowledges the last processed input in snapshots.
- Client predicts its own movement and reconciles; other entities are interpolated 100 ms in the past.
- Tags are resolved on the server against bodies rewound to `now - rtt/2 - interp`, capped at 250 ms.
- WebSocket framing is implemented by hand on `node:http` upgrade (no `ws` dependency).

### Input validation
Validate everything at the boundary (schema validator, room package
validator, replay parser); rate-limit per connection; static server confined
to its mounts with `nosniff` and a same-origin CSP; join codes from a seeded
generator on the server, never from client input.

## Data flow of a round

1. Host receives `start_match` -> reducer emits `phase_changed(countdown)` -> host broadcasts `phase`.
2. Hide: hiders send `select_spot`, `select_pose`, `paint_stroke`; the host applies paint with the shared paint module and stores per-hider textures.
3. Seek start: host computes each hider's camouflage score (off-tick) and sends textures to seekers.
4. Seekers send `input` and `tag`; the loop steps movement, records snapshots, rewinds for tags, feeds `tag_resolved` to the reducer.
5. Round end: scoring (HB-034/035), `results`, next round or `ended`; the event log is saved as a replay.

## Testing layers

| Layer | Location | Runs in `npm test` |
|-------|----------|--------------------|
| Unit tests | `tests/unit/*.test.ts` | yes, must pass |
| Golden images | `tests/unit/golden.test.ts` + `tests/golden/*.png` | yes |
| Conformance | `tests/conformance/*.test.ts` | no; `npm run conformance` prints the score |
| Browser E2E | `tests/e2e/*.spec.ts` (Playwright) | no; `npm run e2e` |
| Reference images and camouflage cases | `tests/reference/` | pinned hashes checked in `npm test`; production checked by `npm run reference` |
| Benchmarks | `tools/bench.ts`, `bench/budgets.json` | no; `npm run bench` |
| Replay corpus | `tools/replay-check.ts`, `tests/replays/` | no; `npm run replay-check` |

## Build

`tsc` compiles `src/`, `tests/` and `tools/` to `dist/` (rootDir `.`).
`package.json` has `"type": "module"`; imports use explicit `.js` extensions.
There is no bundler, minifier or transpiler beyond `tsc`.
