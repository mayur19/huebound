# Contributing to Huebound

Thanks for helping. This file is the single place for build commands, code
conventions and the definition of done.

## Requirements

- Node 22 LTS and npm. Do not use Node APIs added after Node 22 (check the Node 22 docs; newer local Node versions will happily run code that breaks on 22).
- Chrome or the Playwright-managed Chromium for browser tests.
- No internet access is needed after `npm ci`; no GPU is needed.

## Commands

| Command | What it does |
|---------|--------------|
| `npm ci` | Install the two dev dependencies from `package-lock.json` |
| `npm run build` | Compile everything with `tsc` into `dist/` |
| `npm test` | Build, then run unit + golden tests (`tests/unit`). Must always pass. |
| `npm run conformance` | Build, then run `tests/conformance` area by area and print `passed/total` |
| `npm run conformance -- --json` | Same, as JSON |
| `npm start` | Build and serve the client at `http://127.0.0.1:8080/` (`PORT`, `HOST` env vars) |
| `npm run e2e` | Playwright browser tests (`PW_CHANNEL=chrome` to use installed Chrome) |
| `npm run reference` | Production renderer vs the 63 pinned reference images, plus the hand-checked camouflage cases; prints pass/total |
| `npm run reference:update` | Re-pin reference hashes from the reference rasteriser (only after a deliberate SPEC FX change) |
| `npm run bench` | Benchmarks R01..R05 against `bench/budgets.json` (`--quick` for a fast smoke run) |
| `npm run replay-check` | Record and re-verify the replay corpus (`--count N`, default 10,000) and golden replays |
| `npm run golden:update` | Regenerate golden PNGs after an intentional rendering change |
| `npm run clean` | Remove `dist/` |

Run a single file: `npm run build && node --test dist/tests/conformance/paint.test.js`.
Filter by name: `node --test --test-name-pattern="PAINT-00" dist/tests/conformance/paint.test.js`.

## Repository layout

See `docs/ARCHITECTURE.md` for the module map. In short: `src/` is shared by
client and server, `tests/unit` must pass, `tests/conformance` measures
progress against `docs/SPEC.md`, `docs/TASKS.md` lists the work.

## Working on a task

1. Read the task in `docs/TASKS.md` and the SPEC requirements it names.
2. Run its conformance cases and watch them fail.
3. Replace the stub (it throws `NotImplementedError('HB-xxx', ...)`) with a real implementation. Keep the exported signature unless the task says otherwise; if you must change it, update SPEC, the stub's callers and the tests in the same change.
4. Add unit tests for helpers you introduce.
5. Make the cases pass without editing conformance expectations. If you believe a case is wrong, fix SPEC and the case together in a separate commit that explains why.

## Code conventions

- TypeScript `strict`, ES modules, explicit `.js` extensions in relative imports.
- No runtime dependencies. New dev dependencies need a strong reason and must be available offline.
- Node typings live in `src/types/node-shim.d.ts`; add only what you use, only Node 22 APIs.
- **Immutability:** exported functions never mutate their inputs; return new objects. The only exception is a `Framebuffer` (or other explicitly documented scratch buffer) passed as the render target.
- **Small units:** files under 400 lines, functions under ~50 lines, nesting at most 4 levels. Split by feature.
- **Errors:** validate at boundaries (network, files, user input) and return `Result` values or throw `RangeError`/`Error` with precise messages. Never swallow errors silently; the server logs context, clients show a friendly message.
- **Determinism:** take a seed or an `Rng` for anything random; no `Math.random` in shared code. Avoid iteration-order-dependent output.
- **No magic numbers:** name constants (`TAG_RANGE_M`, `MAX_UNDO_DEPTH`) and keep tunables in config objects.
- No `console.log` in `src/` except the server's logger and CLI scripts.
- **Exactness in the core:** follow SPEC sections 21-26. No floating-point reassociation in shared render or judge code, no `Math.random`, no wall-clock time, no dependence on worker count.
- Original content only: rooms, textures, names and text must be created for this project.

## Tests

- Unit tests use `node:test` and `node:assert/strict` and live next to the area they cover in `tests/unit`.
- Test names in conformance files start with the requirement ID (`PAINT-011b ...`).
- The core suites (reference images, camouflage cases, replays) have **no tolerance**: one differing pixel or one differing score bit is a failure. Never edit `tests/reference/expected.json` by hand; never re-pin to make a failing renderer pass.
- Legacy golden images (v0 preview) compare with a per-channel tolerance of 2 and allow 0.5 % differing pixels. Update them only on purpose and look at the new PNGs before committing.
- Performance budgets live in `bench/budgets.json` and are never loosened to make a change pass (PERF-016).

## Definition of done

A change is done when:

- [ ] `npm run build` has no errors and `npm test` passes.
- [ ] The task's done-when criteria hold, its proving suite passes, and no previously passing conformance case regresses (compare `npm run conformance` before and after).
- [ ] New code follows the conventions above (immutability, small files, explicit errors, no new runtime dependencies, Node 22 APIs only).
- [ ] SPEC is updated if behaviour was clarified; TASKS is updated if scope changed.
- [ ] No secrets, personal data, absolute local paths or external URLs were added.
- [ ] The commit message follows the convention below.

## Commits

Conventional commits: `<type>: <description>` with types `feat`, `fix`,
`refactor`, `docs`, `test`, `chore`, `perf`, `ci`. Reference the task in the
body (`Implements HB-016.`). Keep commits focused; do not mix refactors with
behaviour changes.

## Reporting issues

Include the command you ran, the output of `npm run conformance -- --json` if
relevant, your Node version and OS.
