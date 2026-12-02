# Huebound Specification

Status: normative. Version 0.2 (protocol version 1, room format version 1, event replay version 1, frame replay version 1).

The heart of Huebound is a CPU software renderer and a perceptual camouflage judge that must agree bit for bit on every machine. Sections 21-26 define that core: the determinism contract (DET), the fixed-point rasterisation rules (FX), the reference-image suite (RIMG), scene scale and generators (SCALE, GEN), the match-scale judge (JUDGE) and frame replays (FREP). Where an older requirement conflicts with them, sections 21-26 win.

The key words MUST, MUST NOT, SHOULD and MAY are used as in RFC 2119. Every
requirement has a stable ID (`REN-031`). Conformance tests in
`tests/conformance/` carry the same ID in their names, so `grep -rn "REN-031"`
finds the requirement, the test and the ticket that implements it.

If this document and a conformance test disagree, open an issue; until it is
resolved the test wins.

---

## 0. Conventions

- **C-001 Units.** Distances in metres, time in milliseconds (integers on the wire), angles in radians unless a field name ends in `Deg`.
- **C-002 World space.** Right-handed. +Y is up. The floor of every room is y = 0. A room of size (sx, sy, sz) spans x in [-sx/2, sx/2], y in [0, sy], z in [-sz/2, sz/2].
- **C-003 Camera space.** The camera looks down -Z. Projection is OpenGL style; NDC x, y, z are all in [-1, 1].
- **C-004 Screen space.** x grows right, y grows down, pixel (0, 0) is the top-left pixel, the centre of pixel (x, y) is (x + 0.5, y + 0.5).
- **C-005 Matrices** are 4x4, column-major (`m[col * 4 + row]`), applied to column vectors (`p' = M p`).
- **C-006 Colours** are 8-bit sRGB unless stated otherwise. Images are RGBA8, row-major, row 0 at the top.
- **C-007 Textures.** u grows right, v grows down, (0, 0) is the top-left corner of texel (0, 0). The centre of texel (i, j) is ((i + 0.5) / w, (j + 0.5) / h).
- **C-008 Rounding.** "round" means `Math.round` (half rounds toward +infinity). "floor" means `Math.floor`.
- **C-009 Immutability.** Public functions MUST NOT mutate their arguments. The only sanctioned in-place mutation is of a `Framebuffer` passed explicitly as the render target.
- **C-010 Determinism.** Anything that consumes randomness MUST take a seed or an `Rng` (`src/util/rng.ts`, mulberry32). `Math.random` MUST NOT be used in `src/` outside the client entry point.

## 1. Environment

- **ENV-001** The project MUST build and run fully offline on Node 22 LTS with no runtime dependencies. Dev dependencies are limited to `typescript` and `@playwright/test`.
- **ENV-002** Node APIs newer than Node 22 MUST NOT be used. Node typings are hand-written in `src/types/node-shim.d.ts`; extend that file instead of adding `@types/node`.
- **ENV-003** No external assets, fonts, CDNs or network calls. Meshes and textures are procedural or small data files in the repo.
- **ENV-004** No GPU is assumed. All rendering is done by the CPU software rasterizer into RGBA buffers, which the browser displays through `ImageData`.
- **ENV-005** `npm run build`, `npm test`, `npm run conformance`, `npm start` and `npm run e2e` MUST work from a clean checkout after `npm ci`.

---

## 2. Renderer (REN)

This section describes the v0 floating-point pipeline that the preview client still uses. The production renderer follows section 22 (FX) instead; REN-001..REN-016 stay valid for v0 until HB-011 retires it.

### 2.1 Rasterization core (implemented)

- **REN-001** Coverage is tested at pixel centres with edge functions `E(a, b, p) = (b.x - a.x)(p.y - a.y) - (b.y - a.y)(p.x - a.x)`.
- **REN-002/003** Top-left fill rule. After orienting a triangle so that `E(v0, v1, v2) > 0`, an edge a->b is *top-left* when `(dy == 0 && dx > 0) || dy < 0` with `dx = b.x - a.x`, `dy = b.y - a.y`. A pixel centre lying exactly on an edge is covered only if that edge is top-left.
- **REN-004** Triangles sharing an edge MUST cover every pixel along it exactly once.
- **REN-005** Triangles that contain no pixel centre write nothing. Zero-area triangles are skipped.
- **REN-006** Depth is NDC z mapped to [0, 1] (`z * 0.5 + 0.5`) and interpolated linearly in screen space with the barycentric weights of the pixel centre.
- **REN-007** The depth test is strict less-than against a buffer cleared to 1. Equal depth keeps the first fragment.
- **REN-008** Fragments with depth outside [0, 1] are discarded.
- **REN-010** Viewport: `sx = (ndc.x + 1) / 2 * width`, `sy = (1 - ndc.y) / 2 * height`.
- **REN-011** +Y in world space appears toward row 0.
- **REN-012** Front faces are counter-clockwise in NDC (negative signed area in screen space). Back faces are culled unless `cullBackFaces: false`.
- **REN-013** Depth testing is independent of draw order.
- **REN-014** Flat shading uses the normalised world-space face normal `n = normalize((v1 - v0) x (v2 - v0))`, intensity `I = ambient + diffuse * max(0, -n . L)` where L is the unit light travel direction, and colour `round(clamp(c * I, 0, 255))` per channel. Default light: `L = normalize(-0.4, -1, -0.6)`, ambient 0.35, diffuse 0.65.
- **REN-015** Rendering is deterministic: identical inputs give identical bytes.
- **REN-016** v0 rejects any triangle with a vertex where `w <= 0` or `z < -w` (counted as `nearRejected`). REN-020 replaces this with clipping.

### 2.2 Clipping

- **REN-020** `clipTriangleNear` returns the input unchanged (as a one-element array, same object) when all vertices satisfy `d = z + w >= 0`.
- **REN-021** A triangle with all `d < 0` is removed.
- **REN-022** One vertex outside yields two triangles; **REN-023** two outside yields one.
- **REN-024** New vertices are created on edges (a, b) with `d_a`, `d_b` of opposite sign at `t = d_a / (d_a - d_b)`; position and every attribute are interpolated linearly in clip space with that `t`, so new vertices satisfy `d = 0` up to floating-point error.
- **REN-025** Output triangles preserve the input winding. A vertex with `d = 0` is inside.
- **REN-026..029** `clipPolygonFrustum` is Sutherland-Hodgman against the six planes `-w <= x, y, z <= w` in the order near, far, left, right, bottom, top, with the same interpolation rule. A polygon entirely inside is returned unchanged (same array contents). A triangle yields at most 9 vertices. Output vertices satisfy `|x|, |y|, |z| <= w + 1e-9`.

### 2.3 Textures

- **REN-030** `sampleNearest`: texel index `i = floor(u * w)`, `j = floor(v * h)` after wrapping: `repeat` uses `((i % w) + w) % w`; `clamp` clamps the index to [0, w - 1] (so u = 1 maps to the last column).
- **REN-031** `sampleBilinear`: `x = u * w - 0.5`, `y = v * h - 0.5`, `x0 = floor(x)`, `fx = x - x0` (same for y); the four texels (x0, y0), (x0+1, y0), (x0, y0+1), (x0+1, y0+1) are wrapped per REN-030, blended with weights `(1-fx)(1-fy)`, `fx(1-fy)`, `(1-fx)fy`, `fx fy`, and each channel is rounded.
- **REN-033** `buildMipChain`: level 0 is a copy of the input; level k+1 has size `max(1, floor(w/2)) x max(1, floor(h/2))`; texel (x, y) is the rounded mean of the source texels in [2x, 2x+1] x [2y, 2y+1] that exist. The chain ends at 1x1.
- **REN-034** `selectLod = log2(max(hypot(dudx*w, dvdx*h), hypot(dudy*w, dvdy*h)))`, clamped to [0, levels - 1].
- **REN-035** `sampleTrilinear` blends the *unrounded* bilinear samples of levels `floor(lod)` and `floor(lod)+1` (clamped to the chain) with weight `lod - floor(lod)` and rounds once at the end.

### 2.4 Textured pipeline

- **REN-040** `drawTexturedMesh` interpolates `u/w`, `v/w` and `1/w` linearly in screen space and divides per pixel (perspective-correct). A screen-aligned quad that exactly fills the viewport shows texel `(floor(x * tw / W), floor(y * th / H))` at pixel (x, y) with nearest filtering.
- **REN-041** Output colour per channel: `round(texel * faceColor / 255 * I)` where I = 1 for `unlit`, the REN-014 intensity for `flat`, the interpolated per-vertex intensity for `gouraud`.
- **REN-042** On a receding plane at least 98 % of pixel samples whose exact texture coordinate is more than 0.05 texel from a texel boundary MUST show the exact nearest texel.
- **REN-043** Triangles crossing the near plane are clipped (REN-020), never dropped.
- **REN-044** Back-face culling applies to the textured pipeline.
- **REN-045** Flat shading is constant across a face.
- **REN-046** Gouraud: per-vertex intensity from `computeVertexNormals`, which welds vertices with bit-identical positions and sums area-weighted face normals (the raw cross product), then normalises; zero sums give (0, 1, 0).
- **REN-047/048** See tests: a box corner gets `normalize(-1, -1, 1)`; a vertex on two perpendicular equal-area faces gets the normalised average.

### 2.5 Culling and budget

- **REN-060** `frustumFromViewProj` extracts planes with the Gribb-Hartmann method in the order left, right, bottom, top, near, far, normalised so `|n| = 1`, with n pointing inward (a point p is inside when `n . p + d >= 0` for all planes).
- **REN-061** `classifyAabb` returns `outside` if the box is fully behind any plane (positive-vertex test), `inside` if fully in front of all planes, otherwise `intersect`.
- **REN-062** `buildBvh` splits at the median centroid on the longest axis of the node's centroid bounds until a node has at most 4 items. Inner node AABBs contain their children.
- **REN-063** `queryFrustum` returns exactly the ids that `classifyAabb` does not report `outside`, sorted ascending by string comparison.
- **REN-064** `queryRay` returns `{id, t}` for boxes the ray enters within `maxDist` (slab test, `t = 0` when the origin is inside), sorted by `t`, ties by id.
- **REN-070** `renderRoomFrame` renders a built-in room at 640x360 in at most 33 ms per frame (mean of 30 frames after one warm-up) on one core of the reference machine (4-core x86-64, no GPU).
- **REN-071** Objects whose AABB is outside the frustum are not drawn and are not counted in `objectsVisible`.
- **REN-072** (SHOULD) The browser client renders in a Web Worker and transfers the RGBA buffer, keeping the main thread free for input.

---

## 3. Character (CHAR)

- **CHAR-001** Skeleton bones in this order with parent and bind offset (relative to parent joint):

  | # | bone | parent | offset (m) | world joint in bind pose |
  |---|------|--------|------------|--------------------------|
  | 0 | pelvis | - | (0, 0.98, 0) | (0, 0.98, 0) |
  | 1 | spine | pelvis | (0, 0.08, 0) | (0, 1.06, 0) |
  | 2 | head | spine | (0, 0.52, 0) | (0, 1.58, 0) |
  | 3 | upperArm_L | spine | (0.22, 0.47, 0) | (0.22, 1.53, 0) |
  | 4 | lowerArm_L | upperArm_L | (0, -0.30, 0) | (0.22, 1.23, 0) |
  | 5 | upperArm_R | spine | (-0.22, 0.47, 0) | (-0.22, 1.53, 0) |
  | 6 | lowerArm_R | upperArm_R | (0, -0.30, 0) | (-0.22, 1.23, 0) |
  | 7 | upperLeg_L | pelvis | (0.10, -0.08, 0) | (0.10, 0.90, 0) |
  | 8 | lowerLeg_L | upperLeg_L | (0, -0.45, 0) | (0.10, 0.45, 0) |
  | 9 | upperLeg_R | pelvis | (-0.10, -0.08, 0) | (-0.10, 0.90, 0) |
  | 10 | lowerLeg_R | upperLeg_R | (0, -0.45, 0) | (-0.10, 0.45, 0) |

- **CHAR-002** `W[i] = W[parent] * T(offset_i) * R(q_i)`; the root uses `T(rootOffset) * T(offset_0) * R(q_0)`. The joint position is the translation column of `W[i]`. Missing rotations are identity.
- **CHAR-003** Linear blend skinning: `p' = sum_k w_k * W[b_k] * inverseBind[b_k] * p`. Weights per vertex sum to 1 (|sum - 1| < 1e-5). In the bind pose skinning reproduces the bind mesh within 1e-5.
- **CHAR-004** The skinned mannequin has a single 256x256 body texture; all UVs are in [0, 1].
- **CHAR-005** UV triangles do not overlap (no 256x256 texel centre is strictly inside two UV triangles) and cover at least 50 % of the texture. Islands SHOULD be packed with a 2-texel margin.
- **CHAR-006** In the bind pose the mannequin is 1.75-1.85 m tall with min y within 0.02 of 0.
- **CHAR-010** The pose library contains exactly one pose for each id in `REQUIRED_POSE_IDS`; rotations are unit quaternions; every posed mesh has min y in [-0.01, 0.05]; `crouch` is at least 0.4 m lower than `stand`; `lie-back` is under 0.6 m tall.
- **CHAR-011** `rotateJoint` composes `q' = axisAngle(axis, radians) * q` and then clamps the total rotation angle `2 acos(|w|)` to the joint limit, keeping the axis: pelvis 180 deg, spine 45, head 60, upperArm 170, lowerArm 150, upperLeg 120, lowerLeg 150.

---

## 4. Painting (PAINT)

### 4.1 Brush projection

- **PAINT-001** Algorithm (texel space). For every texel (x, y) of the target texture: find the UV triangle containing the texel centre (PAINT-002); compute the world-space surface point P from its barycentrics; the texel is painted with the stroke colour when (a) the triangle is front-facing in the view, (b) P projects inside the view and its depth is at most the target's own depth buffer value at that pixel + 0.002 (self-occlusion only; other scene objects do not block painting), and (c) the projected point (sx, sy) is within `radiusPx` (inclusive) of the stroke polyline (distance to the nearest segment; a single point is a dab).
- **PAINT-002** `texelSurfacePoint` uses the REN-002 top-left rule in UV space (scaled to texels) and returns barycentrics `(b0, b1, b2)` summing to 1, or null when no UV triangle covers the texel centre.
- **PAINT-003** Painting returns a new texture; the input is untouched.
- **PAINT-004** Back-facing surfaces are never painted.
- **PAINT-005** Self-occluded surfaces are not painted.
- **PAINT-006** Because texels are tested independently, a stroke crossing a UV seam paints both sides.
- Reference: on a 64x64 texture mapped onto a quad that exactly fills a 64x64 view, a dab of radius 4 at (32, 32) paints 52 texels; a stroke from (16, 32) to (48, 32) of radius 2 paints 140 texels.

### 4.2 Islands, fill, stencils

- **PAINT-010** Two triangles are in the same UV island when they share an edge whose two endpoints have identical positions *and* identical UVs (exact equality). Island ids are numbered from 0 in order of first triangle index.
- **PAINT-011** `fillIsland` paints every texel whose centre lies in a UV triangle of the island, plus a gutter: texels within Chebyshev distance 2 of those texels that are not covered by any UV triangle.
- **PAINT-012** `applyStencil` paints the same texel set as PAINT-011 with colour A or B using integer texel coordinates (x, y):
  - checker: A iff `(floor(x / cell) + floor(y / cell)) mod 2 == 0`;
  - stripes: `t = x cos(angle) + y sin(angle)`; A iff `floor(2t / period) mod 2 == 0` (mathematical modulo);
  - dots: dot centres at `((i + 0.5) * spacing, (j + 0.5) * spacing)`; A iff the texel centre (x + 0.5, y + 0.5) is within `radius` of the nearest centre.

### 4.3 Eyedropper and history

- **PAINT-020** `eyedropColor` returns the rounded mean RGB of the (2r+1)^2 window around (x, y), clipped to the framebuffer.
- **PAINT-021** `eyedropPattern` copies a size x size patch whose top-left is `clamp(x - floor(size/2), 0, W - size)` (same for y) into a new texture usable with `repeat` wrapping.
- **PAINT-030** Undo restores the exact previous texture. **PAINT-031** Redo re-applies; a new edit after undo clears redo. **PAINT-032** At most 50 undo steps are kept (oldest dropped); undo/redo at the ends are no-ops. **PAINT-033** History stores dirty-rectangle diffs; for small edits `historyBytes` is far below one full texture.

---

## 5. Camouflage metric (CAMO)

The metric answers "how visible is this hider from where seekers will stand?" It is used for scoring (SCORE-003), by the hider bot and in the results screen.

### 5.1 Single view

Inputs: `full` (render with the hider), `background` (same camera without the hider), `mask` M (1 where the hider is the front-most surface in `full`).

- **CAMO-001** If `|M| < 16` the view is *occluded*: `color = structure = edge = 1`, `score = 100`, `occluded = true`.
- **CAMO-002** Border band `D = dilate(M, 3) AND NOT M`, where `dilate(M, r)` sets every pixel within Euclidean distance `<= r` (integer offsets dx, dy with `dx^2 + dy^2 <= r^2`) of a set pixel, clipped to the image.
- **CAMO-003** Colour term: `C = exp(-mean_{p in M} dE00(Lab(full[p]), Lab(background[p])) / 10)` with CIEDE2000 (kL = kC = kH = 1) and sRGB -> CIELAB under D65 (section 5.3).
- **CAMO-004** Structure term: `S = clamp(mean_{p in M or D} SSIM(p), 0, 1)` where `SSIM(p)` is computed on luma `Y = 0.299 R + 0.587 G + 0.114 B` (8-bit gamma-encoded values) over the 7x7 window centred on p, clipped to the image (only in-image pixels are used), with population means/variances/covariance and `C1 = (0.01*255)^2`, `C2 = (0.03*255)^2`:
  `SSIM = ((2 mu_a mu_b + C1)(2 cov + C2)) / ((mu_a^2 + mu_b^2 + C1)(var_a + var_b + C2))`.
- **CAMO-005** Edge term: for every ordered pair (p, q) with p in M, q in D and q a 4-neighbour of p, `e = |dE00(full[p], full[q]) - dE00(background[p], background[q])|`; `E = exp(-mean(e) / 10)`, or 1 if there are no pairs.
- **CAMO-006** `score = 100 * (0.5 C + 0.3 S + 0.2 E)`. Closer colours never lower the score in the uniform-background case.
- **CAMO-007** The score depends only on pixel values (translation invariant on uniform backgrounds) and lies in [0, 100]. Inputs are not mutated.

### 5.2 Multi view

- **CAMO-008** Standard viewpoints: for k = 0..7, `a = k * 45 deg`, eye = `focus + 3 * (sin a, 0, cos a)` with y replaced by 1.6, then x and z clamped into the room interior inset by 0.3 m. Each view looks at `focus`, 60 deg vertical fov, near 0.1, far 50, 160x90.
- **CAMO-009** Each view renders the room with and without the hider (same lighting, culling, depth), derives M from a hider ID pass, and applies section 5.1. `score = 0.5 * mean(view scores) + 0.5 * min(view scores)`.
- **CAMO-010** Deterministic; a hider completely enclosed by solid geometry is occluded in every view (score 100). Target: all 8 views in under 250 ms on one core.

### 5.3 Colour science (implemented)

- **COL-001** sRGB transfer per IEC 61966-2-1; linear sRGB -> XYZ with the standard D65 matrix; D65 white (0.95047, 1, 1.08883); CIELAB with epsilon = 216/24389, kappa = 24389/27.
- **COL-002** CIEDE2000 as published with its supplementary implementation notes, including the hue-mean and hue-difference special cases; it MUST reproduce all 34 published test pairs to 4 decimals (`tests/data/ciede2000-pairs.ts`).

### 5.4 CAMO-REF reference values

64x64 images, background flat grey (128,128,128) unless noted, hider mask = square [22, 42) x [22, 42) unless noted. Tolerance: 1e-4 on terms, 0.01 on score.

| id | full image inside the mask | C | S | E | score |
|----|----------------------------|---|---|---|-------|
| A | identical to background | 1 | 1 | 1 | 100 |
| B | white | 0.036012 | 0.253545 | 0.036012 | 10.127206 |
| C | black | 0.018436 | 0.011491 | 0.018436 | 1.635260 |
| D | grey 138 | 0.693725 | 0.832679 | 0.693725 | 73.541076 |
| E | (200,40,40) | 0.053261 | 0.400058 | 0.053261 | 15.729995 |
| F | x < 32 matches, x >= 32 white | 0.189769 | 0.461446 | 0.189769 | 27.127225 |
| G | stripes bg, matched | 1 | 1 | 1 | 100 |
| H | stripes bg, flat (130,145,140) | 0.049746 | 0.488500 | 0.049746 | 18.137216 |
| I | stripes bg, phase shifted 4 px | 0.002118 | 0 | 0.002118 | 0.148288 |
| J | mask 3x5 at the corner (15 px) | occluded | | | 100 |
| K | white, mask [0,20) x [0,20) | 0.036012 | 0.450898 | 0.036012 | 16.047795 |
| L | grey with a 1-px black outline | 0.468249 | 0.241628 | 0.018436 | 31.030000 |

"stripes" = `x mod 8 < 4 ? (40,90,160) : (220,200,120)` over the whole image.

### 5.5 CAMO-REF2 hand-checked cases

`tests/reference/camo-cases.ts`. 20x20 images, flat grey backgrounds, hider pixels flat grey, so every value can be worked by hand. Tolerance 1e-6.

- **CAMO-REF2-a** For neutral greys `a* = b* = 0`, so in CIEDE2000 `dC' = dH' = 0` and `dE00 = |L1 - L2| / SL` with `Lm = (L1 + L2) / 2` and `SL = 1 + 0.015 (Lm - 50)^2 / sqrt(20 + (Lm - 50)^2)`.
- **CAMO-REF2-b** `L` of an sRGB grey `v`: `t = lin(v/255)` (sRGB transfer, COL-001), `L = 116 t^(1/3) - 16` when `t > 216/24389`.
  - `L(255) = 100`; `L(128) = 53.585013452169036`; `L(0) = 0`; `L(64) = 27.093413739449055`; `L(192) = 77.70436358995272`.
  - `dE(255, 128)`: `Lm = 76.7925`, `SL = 1 + 0.015 * 717.84 / sqrt(737.84) = 1.396410`, `dE = 46.414986 / 1.396410 = 33.238954`.
  - `dE(0, 128)`: `Lm = 26.7925`, `SL = 1 + 0.015 * 538.59 / sqrt(558.59) = 1.341823`, `dE = 53.585013 / 1.341823 = 39.934470`.
  - `dE(64, 192)`: `Lm = 52.398889`, `SL = 1 + 0.015 * 5.7547 / sqrt(25.7547) = 1.017009`, `dE = 50.610950 / 1.017009 = 49.764496`.
- **CAMO-REF2-c** A flat hider on a flat background: every mask pixel has the same `dE`, so `C = exp(-dE/10)`. Every (p, q) pair has `full[q] = background[p] = background[q]`, so `e = dE` and `E = exp(-dE/10)`.
- **CAMO-REF2-d** Case 07 (6x6 block, left 3 columns white, right 3 columns equal to the background): mean colour difference is `18 dE / 36`; of the 24 boundary pairs, 12 start on a white pixel (`e = dE`) and 12 on a background-coloured one (`e = 0`). So `C = E = exp(-dE/20)`.
- **CAMO-REF2-e** Fewer than 16 mask pixels is occluded (CAMO-001); exactly 16 is not.

---

## 6. Game rules (GAME)

The match is a pure reducer `reduce(state, event) -> { state, effects }` (`src/game/machine.ts`). Events carry `atMs`; the server feeds a `tick` at 20 Hz.

- **GAME-001** A new match is in `lobby` with no players.
- **GAME-002** (v0 limit, raised to 64 by GAME-040) At most `maxPlayers` (2-10, default 10) players including spectators; more joins are rejected with `lobby_full`.
- **GAME-003** The host is the connected player with the lowest join order.
- **GAME-004** Whenever the host changes, emit `host_changed`.
- **GAME-005** `start_requested` succeeds only from the host, in `lobby`, with at least `minPlayers` (default 2) players, all ready. Otherwise reject with `not_host`, `not_enough_players`, `not_all_ready` or `wrong_phase`.
- **GAME-006** When `countdownMs > 0` (default 5000) a successful start enters `countdown` for `countdownMs`, then round 1 `hide`. With `countdownMs = 0` it enters `hide` directly.
- **GAME-007** If a player leaves during `countdown`, return to `lobby` and clear every ready flag.
- **GAME-008** Players joining after the lobby become `spectator`s and receive a role at the next round start (they join the rotation order at the end).
- **GAME-010** Phase durations: hide `hideMs` (90 000), seek `seekMs` (180 000), results `resultsMs` (10 000).
- **GAME-011** A tick at or after `phaseEndsAtMs` advances exactly one phase; the new phase starts at the old `phaseEndsAtMs`, not at the tick time.
- **GAME-012** Seek timeout: round ends, winner `hiders`.
- **GAME-013** When every hider of the round is found, the round ends immediately, winner `seekers`.
- **GAME-014** `hide_confirmed` from a hider sets `hideConfirmed`. When every hider has confirmed, `phaseEndsAtMs = min(phaseEndsAtMs, atMs + allConfirmedGraceMs)` (3000).
- **GAME-015** `hide_confirmed` from a non-hider or outside `hide` is rejected.
- **GAME-016** After `results` of the last round the match enters `ended` and emits `match_ended`. Rounds = `config.rounds` or, when null, `min(10, ceil(n / seekerCount(n)))`.
- **GAME-017** Roles: `seekerCount(n) = max(1, floor(n / 4))`. In round r (1-based) with players ordered by join order, positions `((r-1)k + j) mod n`, j < k, seek; everyone else hides.
- **GAME-020** A correct tag (`tag_resolved` whose target is an unfound hider) sets `found` and `foundAtMs`.
- **GAME-021** Tags are only accepted in `seek` from seekers.
- **GAME-022** A wrong tag (target null or not a hider) sets `phaseEndsAtMs -= wrongTagPenaltyMs` (5000) and emits `wrong_tag` and `timer_penalty`.
- **GAME-023** A penalty never moves `phaseEndsAtMs` before `atMs`.
- **GAME-024** A seeker's tag within `tagCooldownMs` (1000) of their previous accepted tag attempt is rejected with `cooldown` and has no effect.
- **GAME-025** Tagging an already-found hider is rejected (`already_found`) without penalty.
- **GAME-026** `hider_moved` during `seek` sets `wetUntilMs = atMs + wetPaintMs` (4000) and emits `wet_paint`. Clients render the shimmer while `now < wetUntilMs`.
- **GAME-027** `hider_moved` outside `seek` has no effect.
- **GAME-030** During a match, `player_disconnected` sets `connected = false`, `disconnectedAtMs = atMs`; `player_reconnected` within `reconnectGraceMs` (30 000) restores the player.
- **GAME-031** On a tick after `disconnectedAtMs + reconnectGraceMs` the player is removed (`player_removed`, reason `timeout`) with the GAME-032..034 consequences.
- **GAME-032** If no seekers remain in `seek` or `hide`, the round ends with winner `hiders`.
- **GAME-033** If every remaining hider is found, the round ends with winner `seekers`; if no hiders remain at all, winner `seekers`.
- **GAME-034** If fewer than `minPlayers` players remain during a match, enter `ended`.
- **GAME-035** In `lobby`, a disconnect is treated as leaving.
- **GAME-036** Folding the same events from the same initial state yields deep-equal results.

## 7. Scoring (SCORE)

Per round, from a `RoundRecord`:

- **SCORE-001** Hider survival `= floor(100 * clamp(survived, 0, seekMs) / seekMs)`, survived = `foundAtMs` or `seekMs` if not found.
- **SCORE-002** Survival bonus 50 if never found.
- **SCORE-003** Camouflage points `= round(camoScore / 2)` with the camouflage score measured at seek start.
- **SCORE-004** Hider total = survival + bonus + camo.
- **SCORE-005** Seeker: each correct tag at seek-relative time t gives `100 + floor(50 * (seekMs - t) / seekMs)`.
- **SCORE-006** Each wrong tag gives -10.
- **SCORE-007** Accuracy bonus `= round(25 * correct / (correct + wrong))`, 0 with no tags.
- **SCORE-008** Team bonus +50 per seeker when the seekers win. Every total is floored at 0.
- **SCORE-009** Final ranking: total desc, rounds survived desc, join order asc.

Example (`seekMs` 180 000): hider found at 90 000 with camo 61 -> 50 + 0 + 31 = 81; unfound hider with camo 80 -> 190; seeker with one find at 90 000 and two wrong tags, hiders winning -> 125 - 20 + 8 + 0 = 113.

## 8. Tagging (TAG)

- **TAG-001** `raycastMesh`: two-sided Moller-Trumbore over all triangles, nearest hit with `1e-6 < t <= maxDist`.
- **TAG-002** `resolveTag` casts the seeker ray against every hider's posed world-space mesh and the room mesh; the nearest hit wins.
- **TAG-003** If room geometry is hit first, the tag is a miss (`targetId: null`).
- **TAG-004** Range: 6 m.
- **TAG-005** A miss is a wrong tag (GAME-022).
- **TAG-010** The server keeps body snapshots for 1000 ms; timestamps strictly increase (else RangeError).
- **TAG-011** Sampling interpolates position linearly and yaw along the shortest arc; outside the range it clamps; bodies present in only one bracketing snapshot use that snapshot.
- **TAG-012** `rewindTime = max(now - 250, now - rtt/2 - interpDelay)`; tags are resolved against bodies at that time (posed meshes rebuilt from the sampled transforms).
- **TAG-013** (SHOULD) Server-side tag resolution for 10 hiders in the kitchen takes under 2 ms.

## 9. Physics (PHYS)

Players are vertical cylinders (radius 0.3, height 1.8) with the position at the feet.

- **PHYS-001** Unobstructed movement applies the delta exactly.
- **PHYS-002** Horizontal motion into a solid AABB stops with the cylinder touching it (centre at face - radius).
- **PHYS-003** The blocked component is removed and the tangential component kept (slide).
- **PHYS-004** The cylinder never leaves `bounds` (inset by the radius).
- **PHYS-005** Solids with top <= current y + 0.3 are stepped onto (y snaps to their top); `grounded` is true.
- **PHYS-006** Taller solids block.

## 10. Networking (NET)

### 10.1 Protocol

Text frames carrying one JSON object with a `type` field. Max 16 384 characters.

- **NET-001** Unknown types -> `unknown_type`; extra fields -> `unknown_field`; parse errors -> `bad_json`; never throws.
- **NET-002** `hello {protocol:int 1..1000, name:1-24 chars of letters, digits, space, _ . -, resumeToken?: 16-128 chars}`.
- **NET-003** `create_lobby {visibility: public|private, roomId: ^[a-z0-9-]{1,32}$, maxPlayers: 2..10}`; `join_lobby {code: 4-12 chars [A-Za-z0-9-]}`; `leave_lobby {}`; `set_ready {ready}`; `start_match {}`.
- **NET-004** `chat {text: 1-200 chars}`; `ping {clientTimeMs}`.
- **NET-005** `input {seq, dtMs 1..100, move: vec3 each in [-1,1], yaw in [-4pi, 4pi], pitch in [-pi/2, pi/2], jump}`; `tag {seq, origin: vec3 within +-1000, direction: vec3 within +-1.001, clientTimeMs}`.
- **NET-006** Non-object JSON values are rejected.
- **NET-007** Hostile input never throws.
- **NET-010** `select_spot {position: vec3 within +-1000, yaw}`.
- **NET-011** `select_pose {poseId: 1-32 chars ^[a-z0-9-]+$}`.
- **NET-012** `paint_stroke {strokeId: int >= 0, tool: brush|fill|stencil, color: [r,g,b] ints 0..255, radiusPx: 1..64, points: 1..64 pairs of numbers in [0, 4096], view: {eye: vec3, target: vec3}}`.
- **NET-013** `undo {strokeId}`, `hide_confirm {}`, `viewer_queue_join {viewerName: player-name rules}`.
- **NET-014** Server messages: `welcome`, `error {code, message}`, `lobby_state`, `phase`, `snapshot`, `chat`, `pong` (see `src/protocol/messages.ts`).

### 10.2 Movement and prediction

- **NET-030** `stepMovement`: horizontal velocity = `WALK_SPEED (4) * normalize(move.xz)` (only when length > 1, else as-is) rotated by yaw: forward = (-sin yaw, 0, -cos yaw), right = (cos yaw, 0, -sin yaw); displacement = velocity * dt with dt = dtMs/1000, resolved by `moveAndSlide`.
- **NET-031** Diagonal input is normalised; yaw rotates the frame.
- **NET-032** Jump sets `velocityY = 6` when grounded; gravity 20 m/s^2 with semi-implicit Euler (`v -= g dt; y += v dt`); landing sets `grounded`, `velocityY = 0`.
- **NET-033** Bit-identical results for identical inputs.
- **NET-034** `reconcile`: ignore acks not newer than the last processed ack; otherwise drop pending inputs with `seq <= ackSeq`, set the state to the server state and replay the remaining pending inputs.

### 10.3 WebSocket (hand-written, RFC 6455)

- **NET-050** Accept key `base64(sha1(key + GUID))`; frames encode 7-bit, 16-bit (126) and 64-bit (127) lengths; client frames are masked.
- **NET-051** The server unmasks client frames; `bytesUsed` is the full frame length.
- **NET-052** Incomplete input returns `incomplete`.
- **NET-053** Server mode rejects unmasked frames (close 1002).
- **NET-054** Declared payloads over 1 MiB are rejected with 1009 from the header alone.
- **NET-055** Control frames over 125 bytes, fragmented control frames and non-zero RSV bits are protocol errors (1002).
- **NET-056** Fragmented data messages are reassembled; continuation without a start, or a new data frame mid-message, is an error.
- **NET-057** The HTTP server accepts `Upgrade: websocket` on `/ws` only, with `Sec-WebSocket-Version: 13`, and replies 101 with the accept key; origin checks allow same-origin only.

## 11. Game host (SRV)

`src/server/host.ts` is a pure, transport-independent state machine.

- **SRV-001** `hello` -> `welcome {protocol, playerId, resumeToken}`; `resumeToken` is >= 16 chars, derived from the seeded RNG.
- **SRV-002** Before `hello`, any message yields `error not_welcomed`.
- **SRV-003** A protocol mismatch sends `error protocol_mismatch` and closes.
- **SRV-004** Lobby changes broadcast `lobby_state` to every member.
- **SRV-005** Chat is filtered (CHAT) and broadcast to the lobby.
- **SRV-006** Chat over the SEC-002 limit yields `error rate_limited` to the sender only.
- **SRV-007** Malformed messages yield `error bad_message`; 10 within 10 s close the connection.
- **SRV-008** `ping` -> `pong {clientTimeMs, serverTimeMs}`.
- **SRV-009** Phase changes broadcast `phase {phase, round, endsAtMs}`.
- **SRV-010** A `hello` with a valid `resumeToken` within the reconnect grace restores the same `playerId`.

## 12. Security (SEC)

- **SEC-001** Token buckets refill continuously: `tokens = min(capacity, tokens + elapsedSec * rate)`; a denied take consumes nothing; buckets are immutable values.
- **SEC-002** Limits: chat 5 burst / 0.5 per s; input 120 / 60 per s; tag 2 / 2 per s; paint 30 / 15 per s.
- **SEC-003** All client input is validated (NET). Static file serving never escapes its mounts, rejects NUL bytes and unknown extensions, and sends `nosniff` and a same-origin CSP.

## 13. Lobbies (LOBBY) and streamer mode (STREAM)

- **LOBBY-001** Join codes: 6 symbols from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, each `alphabet[rng.nextInt(31)]`.
- **LOBBY-002** Normalisation: uppercase, remove spaces and dashes; valid only if exactly 6 alphabet symbols remain.
- **LOBBY-003** Display: `ABC-DEF`.
- **LOBBY-010** `createLobby` draws codes until unique among active lobbies; the host becomes the only member; a player is in at most one lobby (`already_in_lobby`); at most 500 lobbies (`too_many_lobbies`).
- **LOBBY-011** `joinLobby` normalises (`invalid_code`), then `not_found`, `in_match`, `full`, `already_in_lobby`; updates `lastActiveAtMs`.
- **LOBBY-012** Leaving passes host to the earliest remaining joiner; empty lobbies are deleted.
- **LOBBY-013** Public listing: public, not in a match, not full; sorted by player count desc, then `createdAtMs` asc.
- **LOBBY-014** Quick match joins the first listed lobby or creates a public `kitchen` lobby with 8 slots.
- **LOBBY-015** Lobbies idle for more than 10 minutes are removed with their memberships.
- **STREAM-001** Viewer names follow player-name rules, compared case-insensitively after trimming; duplicates rejected; queue max 200.
- **STREAM-002** `admitForMatch(q, slots)` admits eligible viewers in FIFO order and removes them from the queue.
- **STREAM-003** Viewers who played in any of the last `cooldownMatches` matches are skipped but keep their position.
- **STREAM-004** Removing an unknown viewer -> `not_queued`.
- **STREAM-005** Streamer mode never renders the join code: every symbol becomes `*` (`***-***`).

## 14. Chat (CHAT)

- **CHAT-001** Sanitise: remove C0/C1 control characters except whitespace, convert every whitespace run to one space, trim, truncate to 200 characters. HTML is never interpreted (clients render text nodes).
- **CHAT-002** Matching folds lowercase, maps `0->o 1->i 3->e 4->a 5->s 7->t @->a $->s`, then collapses runs of 3+ identical characters to one.
- **CHAT-003** Words are maximal runs of letters, digits, `@` and `$`; a word whose folded form equals a folded blocklist entry is replaced by `*` repeated to its length; `flagged` is true if anything was masked.
- **CHAT-004** Only whole words match.
- **CHAT-005** Messages empty after sanitising are `dropped`.

## 15. Rooms (ROOM)

### 15.1 Package format v1

```json
{
  "format": "huebound-room", "version": 1,
  "id": "kitchen", "name": "Sunny Kitchen",
  "size": [8, 3, 8], "wallColor": [232, 222, 196], "floorColor": [120, 140, 150],
  "textures": [{ "id": "tiles", "width": 16, "height": 16, "rgbaBase64": "..." }],
  "objects": [{ "id": "table", "shape": { "kind": "box", "size": [1.6, 0.08, 1] },
                "position": [0.5, 0.72, 0], "rotationY": 0, "color": [150, 102, 60],
                "texture": "tiles", "collide": true }],
  "hiderSpawns": [[0, 0, 2.5]], "seekerSpawns": [[0, 0, 3.5]]
}
```

`texture` is optional; cylinder shapes are `{kind: "cylinder", radius, height, segments}`.

- **ROOM-001** The reference package in `tests/helpers/room-package.ts` is valid.
- **ROOM-002** Non-object -> `E_NOT_OBJECT` at path `""`. **ROOM-003** `E_FORMAT`. **ROOM-004** version != 1 -> `E_VERSION`. **ROOM-005** missing or mistyped field -> `E_FIELD`. **ROOM-006** unknown field -> `E_UNKNOWN_FIELD`.
- **ROOM-007** ids match `^[a-z0-9-]{1,32}$` (`E_ID`). **ROOM-008** duplicate object or texture ids -> `E_DUP_ID` at the later one.
- **ROOM-009** size x, z in [2, 40], y in [2, 10] (`E_SIZE`). **ROOM-010** colours are integer triples 0..255 (`E_COLOR`).
- **ROOM-011** box sizes > 0; cylinders radius > 0, height > 0, segments integer 3..64; other kinds invalid (`E_SHAPE`, path of the shape).
- **ROOM-012** textures: width/height powers of two 1..256 (`E_TEXTURE_SIZE`); decoded data length = w*h*4 (`E_TEXTURE_DATA`); object texture ids resolve (`E_TEXTURE_REF`).
- **ROOM-013** every object AABB (`objectAabb`) inside the room (`E_OUT_OF_BOUNDS`, path of the object).
- **ROOM-014** at least one hider and one seeker spawn, inside the room, not strictly inside a collidable AABB (`E_SPAWN`).
- **ROOM-015** total triangles of `buildRoomMesh` <= 20 000 (`E_TRIANGLE_BUDGET` at `/objects`); serialised text > 4 MiB -> `E_PACKAGE_SIZE` before parsing; invalid JSON -> `E_JSON`. All errors are reported, one per offending value, sorted by path then code.
- **ROOM-016** Canonical serialisation: keys in the order of the example above, 2-space indent, trailing newline; serialise(parse(serialise(x))) is a fixed point.

### 15.2 Built-in rooms

- **ROOM-020** Exactly six built-in rooms with ids `kitchen`, `library`, `toy-workshop`, `greenhouse`, `laundry`, `attic` and unique names, all original designs.
- **ROOM-021** Each validates as a package, stays within the triangle budget, has at least 12 objects, 6 collidable objects, 6 hider spawns and 2 seeker spawns.
- **ROOM-022** Rooms SHOULD use procedural textures (wood grain, tiles, wallpaper, foliage) generated from seeds so hiders have patterns to copy.

## 16. Computer players (BOT)

- **BOT-001** `planHide` is deterministic per seed.
- **BOT-002** The chosen position is inside the room and not inside a solid taller than 0.3 m.
- **BOT-003** In the kitchen, seeds 1-3 with default candidates (24) reach `expectedScore >= 55`, where `expectedScore` is `camouflageScore` of the plan.
- **BOT-004** Planning with 24 candidates finishes in under 20 s on one core.
- Suggested approach: sample candidate spots near walls/props, try each pose, fill each body island with the eyedropped colour/pattern of the background behind it from the standard viewpoints, keep the best.
- **BOT-010** `simulateSeek` (seeker bot, 20 Hz decisions, `WALK_SPEED`, tag rules of GAME and TAG, sees the world through 160x90 renders) finds an unpainted standing hider in the open within 60 s.
- **BOT-011** It finds three unpainted hiders within 180 s. **BOT-012** Wrong tags <= 20 % of tags. **BOT-013** Deterministic per seed.
- **BOT-014** A hider planned by the hider bot survives longer (median of 3 seeds) than a white statue at the same spot.

## 17. Replays (REPLAY)

- **REPLAY-001** A replay is a header plus the ordered list of match events; events with `atMs` lower than the previous are rejected (RangeError).
- **REPLAY-002** Serialisation is JSON Lines: header line, one line per event, trailing newline. Parsing validates every line and reports the 1-based line number of the first error; unknown versions fail.
- **REPLAY-003** `replayState(r, untilMs?)` folds events with `createMatch(header.config, header.startedAtMs)` and `reduce`, stopping after the last event with `atMs <= untilMs`.
- **REPLAY-004** `stateHash` = sha256 hex of canonical JSON (object keys sorted recursively, arrays in order, no whitespace).
- **REPLAY-005** Parsed and in-memory replays hash identically.
- **REPLAY-006** The server records every match; replays are downloadable from the results screen and viewable in the replay viewer with a free spectator camera.

## 18. Accessibility (A11Y)

- **A11Y-001** CVD simulation uses the widely published physiologically based severity-1.0 matrices applied to linear RGB, rounding and clamping on re-encode:
  - protan `[[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]]`
  - deutan `[[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]]`
  - tritan `[[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]]`
- **A11Y-002 Fairness.** The seeker colour-assist filter MUST be a pure per-pixel function of that pixel's colour. It never receives masks, depth or entity information, so it cannot highlight hiders; it only remaps colours that the chosen deficiency confuses.
- **A11Y-003** The filter returns a new buffer and preserves alpha.
- **A11Y-004** For a confusable pair it increases the simulated-viewer RGB distance by at least 1.5x (daltonisation: add the error between original and simulated colour, redistributed to channels the viewer distinguishes).
- **A11Y-005** Hiders' camouflage scores are always computed with normal colour vision, so enabling assist never changes scoring.
- **A11Y-006** All UI is keyboard operable; text has at least 4.5:1 contrast; motion effects (wet-paint shimmer) have a reduced-motion variant that uses a static hatch pattern.

## 19. UI

- **UI-001** Interactive elements carry `data-testid` attributes: `create-lobby`, `join-code`, `join-code-input`, `join-lobby`, `lobby-player`, `ready`, `start`, `tool-brush`, `tool-fill`, `tool-stencil`, `tool-eyedropper`, `undo`, `confirm-hide`, `timer`, `results-table`, `settings`, `streamer-toggle`.
- **UI-002** Screens: main menu, lobby browser, lobby, hide (pose picker, painting tools, preview from the 8 standard viewpoints with live camouflage score), seek (first/third person toggle, crosshair, tag button, remaining time, wrong-tag flash), results (scores per SCORE, camouflage breakdown per hider), replay viewer, room editor, settings.
- **UI-003** Seekers see a uniformly black canvas (all channels < 8) during `hide`.
- **UI-010** `parseSettings` never throws; unknown keys are dropped; each invalid field falls back to its default.
- **UI-011** `applySettingsPatch` is strict: mouseSensitivity 0.1..5, fovDeg 50..100, renderScale one of 0.5/0.75/1, colorAssist off/protan/deutan/tritan, booleans boolean, playerName per NET-002.

## 20. Performance budgets (PERF)

- **PERF-001** Client: 30 fps at 640x360 for the kitchen on one core (REN-070), input latency under 50 ms.
- **PERF-002** Server: 20 Hz tick with 10 lobbies x 10 players (including bots) on 4 cores, p99 tick under 10 ms excluding camouflage evaluation, which runs off the tick path.
- **PERF-003** Memory: under 512 MB server RSS at PERF-002 load; paint history under 8 MB per hider.
- **PERF-010** Reference machine for the core budgets: 4 cores, 16 GB, no GPU, Node 22 and Chrome; budgets live in `bench/budgets.json` and are reported by `npm run bench`.
- **PERF-011** R01: one spectator frame of the full arena (1,000,000 triangles including 64 painted characters) at 1280x720 on 4 workers, p95 <= 33.3 ms over the 120-frame camera path. Only a pipeline that passes the reference suites (FX, RIMG) is eligible; the interim v0 timing is printed for information.
- **PERF-012** R02: camouflage judge for 48 hiders x (8 standard + 16 seeker) views at 160x90, p95 <= 1 s per tick on 4 workers.
- **PERF-013** R03: re-simulating and verifying one minute of a 64-player match (1,800 ticks, 60 checkpoints) <= 60 s.
- **PERF-014** R04: generating the full arena and building its acceleration structures <= 1.5 s.
- **PERF-015** R05: verifying the 10,000-match replay corpus on 4 cores <= 4 hours.
- **PERF-016** Budgets are never loosened to make a change pass. Tightening needs a note in the commit.

---

## 21. Determinism contract (DET)

- **DET-001** Every pixel the production renderer writes, every camouflage score and every simulation state is a pure function of the inputs named in this specification. Wall-clock time, worker count, tile scheduling, machine, operating system and JavaScript engine MUST NOT change any output byte.
- **DET-002** Frames are compared exactly. There is no tolerance anywhere in the core suites: a single differing byte of the RGBA buffer is a failure (`firstDifference`).
- **DET-003** `renderScreenTriangles` and `renderView` MUST produce identical frames for workers 1..16 and any tile size allowed by SCALE-003.
- **DET-004** Blended fragments are applied in triangle submission order within each pixel. Because tiles partition pixels, per-tile submission order is sufficient.
- **DET-005** Vertex positions after skinning and transformation MUST be bit-identical across workers; floating-point expressions in shared code have a fixed evaluation order (no reassociation, no `Math.fround` on some paths and not others).
- **DET-006** Simulation state uses integers only (fixed point, 1/1024 m and 1/65536 turn). Floating point is allowed only in rendering and judging, under DET-005 and JUDGE-003.
- **DET-007** Reductions (sums, means) over pixels are performed in a fixed tile order with pairwise summation inside each tile, regardless of which worker computed which tile.
- **DET-008** `Math.random`, `Date.now`, `performance.now` and iteration over unordered collections MUST NOT influence any output listed in DET-001.

## 22. Fixed-point rasterisation (FX)

Implemented exactly by the reference rasteriser `src/core/ref-raster.ts`. The production renderer MUST match it byte for byte.

- **FX-001** Screen-space x and y snap to 1/256 pixel: `X = round(x * 256)`, `Y = round(y * 256)` with C-008 rounding.
- **FX-002** Depth z is clamped to [0, 1] and quantised to 24 bits: `Z = round(z * (2^24 - 1))`. Frames store depth as integers; `2^24 - 1` is the far plane and the clear value.
- **FX-003** Triangles with any snapped coordinate farther than 8192 pixels from the origin are rejected until clipping (HB-215) routes them; HB-209 may raise the limit.
- **FX-004** Area `A = E(v0, v1, v2)` in snapped units. `A = 0` draws nothing. `A < 0` swaps v1 and v2 (both windings draw; culling happens before rasterisation).
- **FX-005** A pixel (x, y) is tested at the snapped centre `(256x + 128, 256y + 128)`. With weights `w0 = E(v1, v2, p)`, `w1 = E(v2, v0, p)`, `w2 = E(v0, v1, p)`, it is covered when all weights are >= 0 and no zero weight belongs to an edge that is not top-left (REN-002/003 definition, applied to the oriented triangle).
- **FX-006** Pixel depth is `floor((w0 Z0 + w1 Z1 + w2 Z2) / A)` computed exactly (the numerator can exceed 2^53; implementations must not lose bits).
- **FX-007** The depth test is strict less-than. Opaque fragments write colour (all four channels) and depth.
- **FX-008** `over` fragments that pass the depth test blend each channel as `floor((s * a + d * (255 - a) + 127) / 255)` with `a` the source alpha, using `s = 255` for the alpha channel. They do not write depth.
- **FX-009** Triangles are applied in submission order.
- **FX-010** The reference rasteriser is the definition. If an implementation and this text disagree, fix the text and the reference together, re-pin expected hashes deliberately (`npm run reference:update`) and record why in the commit.
- **FX-011..FX-014** (reserved for HB-221) perspective-correct attribute interpolation in fixed point.
- **FX-020..FX-024** (reserved for HB-233) exact 4x multisampling.
- **FX-030..FX-034** (reserved for HB-251) shadow-map depth comparison.

## 23. Reference-image suite (RIMG)

- **RIMG-001** Cases live in `tests/reference/cases.ts`, are built from code and seeds, and are pinned by `frameHash` in `tests/reference/expected.json`. `npm test` checks that the reference rasteriser still reproduces every pinned hash; `npm run reference` checks the production renderer against them and prints pass/total.
- **RIMG-002** Shared-edge cases (grids, fans) MUST cover every pixel exactly once.
- **RIMG-003** Sliver cases exercise near-degenerate triangles; **RIMG-004** interpenetrating and equal-depth triangles; **RIMG-005** blend stacks; **RIMG-006** guard-band coordinates; **RIMG-007** random opaque and mixed scenes; **RIMG-008** 2,000-triangle stress scenes at 320x180.
- **RIMG-101..RIMG-149** (HB-212, HB-250, HB-251) 3D cases rendered through `renderView` and the 3D reference: clipping, perspective texturing, mips, skinning, painting, lighting, shadows.
- **RIMG-200..** (HB-233) multisampled cases.
- Hand-worked cases that validate the reference itself are in `tests/unit/core.test.ts` (FX cases, drawn as ASCII art).

## 24. Scale and generators (SCALE, GEN)

- **SCALE-001** Full size: one arena of 1,000,000 triangles including 64 characters; 1280x720 spectator view; 30 Hz simulation.
- **SCALE-002** The production renderer bins triangles into square tiles and rasterises tiles on a pool of workers sharing colour and depth buffers in SharedArrayBuffer memory.
- **SCALE-003** Tile size is a power of two between 8 and 128 pixels; it never changes output (DET-003).
- **GEN-001** `generateScene({seed, triangles, players})` returns exactly `triangles` triangles: environment plus `players` instances of the character mesh. Requests below the fixed furniture-plus-character cost are rejected with RangeError.
- **GEN-002** The same parameters produce byte-identical meshes and placements on every machine (mulberry32 only).
- **GEN-003** `players` is 1..64.
- **GEN-010** `generateMatchScript({seed, players, ticks, seekers})` returns `ticks * players * 8` Int16 input fields, tick-major. Players `0..seekers-1` seek.
- **GEN-011** Fields: moveX, moveZ (-127..127), yawDelta, pitchDelta, action, paintU, paintV (0..4095), arg. Actions: 0 none, 1 paint, 2 fill, 3 pose, 4 tag.
- **GEN-012** During the hide phase (the first 2,700 ticks) seekers' inputs are all zero; hiders paint, fill and pose. During seek, seekers may tag.

## 25. Match-scale camouflage judge (JUDGE)

- **JUDGE-001** `judgeTick` scores every hider each judged tick using section 5.1 per view.
- **JUDGE-002** Views are the 8 standard viewpoints (CAMO-008) followed by every live seeker's camera, rendered at 160x90 unless configured.
- **JUDGE-003** Scores are bit-identical across runs, machines and worker counts (DET-007 for reductions; the Lab conversion is a pure function of the 8-bit colour).
- **JUDGE-004** A hider's final score is `0.5 * mean + 0.5 * min` over the views in which it is not occluded; if occluded everywhere, 100.
- **JUDGE-005** Judging runs off the simulation tick; results apply at the next checkpoint tick so timing never changes outcomes.
- **JUDGE-006** Incremental judging (HB-308) MUST return exactly what full judging returns.
- **JUDGE-007** (reserved for HB-310) distance and partial-occlusion weighting of seeker views.

## 26. Frame replays (FREP)

- **FREP-001** A frame replay is a header (`format`, `version`, scene seed and size, match seed, players, seekers, ticks, resolution, `checkpointEvery`) plus checkpoints at ticks `0, k, 2k, ...`.
- **FREP-002** Serialisation is JSON Lines: header line, one checkpoint per line in strictly increasing tick order, trailing newline. Parsing validates every line and reports the 1-based line number of the first error.
- **FREP-003** Scores are stored as 16-hex-digit big-endian IEEE-754 bit patterns so they survive round trips exactly.
- **FREP-004** `frameHash` is SHA-256 over width and height (little-endian u32) followed by the RGBA bytes. SHA-256 is implemented in `src/core/sha256.ts` so browsers and Node compute it identically and synchronously.
- **FREP-005** Verification re-runs the match from the header and compares each checkpoint; any differing pixel, missing score or score differing in any bit fails. Golden replays may embed full RGBA frames so failures name the first differing pixel.
- **FREP-006** `recordFrameReplay` and `verifyFrameReplay` with `createMatchRunner` MUST agree when run in different processes, with different worker counts, and in Chrome versus Node.
- **FREP-007** The replay corpus is match seeds 1..10,000 with the full arena, 64 players and a checkpoint every 300 ticks; `npm run replay-check` reports pass/total.
