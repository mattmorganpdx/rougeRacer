# Rouge Racer

Browser arcade drift racer. Read `docs/GDD.md` (design) and `docs/ROADMAP.md` (milestones) before changing anything.

## Commands

- `pnpm dev` — dev server
- `pnpm check` — typecheck + tests + build. Must pass before a PR.
- `pnpm test` — vitest only

## Rules

- All content is original. Never use names, characters, track layouts, music or art from existing games or shows.
- `src/track`, `src/car`, `src/race`, `src/ai` are pure simulation: no Three.js, no DOM, no `window`. They are unit-tested in Node.
- `src/render`, `src/ui`, `src/audio`, `src/mc` read sim state and subscribe to `GameEvents` (`src/core/events.ts`). They never mutate sim state.
- Cross-module contracts live in each module's `types.ts` and in `src/core/events.ts`. Changing one is allowed when the issue needs it, but call it out in the PR description — other work depends on them.
- Coordinates: Y up, heading θ means forward = (sin θ, 0, cos θ), positive steer turns right (θ decreases). Units are metres and seconds.
- No asset downloads at runtime: geometry is procedural, audio is synthesized.
- No new runtime dependencies without a reason stated in the PR.

## Workflow

One GitHub issue per branch per PR. Stay inside the module(s) the issue names; if you must touch another, keep it minimal and say so. PR body: what changed, how you verified it, `Closes #N`.
