---
milestone: v1.0 Revive + AI Pipeline
phase: 01-m1-adopt-repair-complete
status: executing
branch: feat/m1-adopt-repair-complete
stopped_at: wave-1 running (agents A: DB foundation, B: core libs + tests)
updated: 2026-07-16
---

# State

## Position
- Repo cloned from kauf3r/media-tagger (master, 3 commits, broken build — 31 tsc errors captured as BEFORE state).
- "LOST BUILD" table verified 100% against real repo before any code.
- Branch `feat/m1-adopt-repair-complete` cut from origin/master. Never push master.

## Wave plan (Phase 01)
- Wave 1 (parallel, sonnet/high): A = Prisma→Drizzle foundation (owns package.json); B = src/lib stubs + paths/normalize impl + vitest suite.
- Wave 2 (after A, sonnet/high): C = port actions/{library,tags,export}.ts to Drizzle; excise supabase; stub 7 never-committed UI components + fix loadData; scripts/seed-project.ts + idempotency test.
- Gates (main loop): tsc --noEmit clean · drizzle-kit generate offline · vitest 47/21 split · both seeds idempotent · diff review → PR.

## Discovered beyond plan
- 7 UI components referenced but never committed (protected-layout, batch-edit-bar, asset-detail-drawer, ui/{calendar,card,label,popover}) + undefined `loadData` — wave 2 stubs them minimally.
- Corpus: original filenames NOT unique (`IMG_5641.MOV` + `IMG_5641 (1).mov`) and 80 `_edited` variants — normalize/scanner must not key on original_name; `_edited` modeled as derivative.
- 13 Live Photo video halves unavailable in iCloud (stills present) — corpus fact, not a blocker.

## Blockers (human)
- Music track → `~/MediaVault/europe-2026/music.<ext>` (needed at M4, not before).
- M5: Neon/Blob provisioning, secrets — Andy-only gates.
