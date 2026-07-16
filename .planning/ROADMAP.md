# media-tagger — Roadmap

Source plan (authoritative spec): `~/.claude/plans/do-we-have-a-tender-snowflake.md`
Orchestration: Fable harness SESSION mode (main loop = judgment; sonnet/haiku workers per `fable-harness/MODELS.md`).

## Current Milestone: v1.0 Revive + AI Pipeline (Europe 2026 corpus)

| Phase | Name | Goal | Status |
|---|---|---|---|
| 01 | M1 Adopt + repair + complete | Prisma→Drizzle/pg, real schema, repair broken imports, core stubs, paths/normalize impl, seed script, vitest 47/21, tsc clean | in_progress |
| 02 | M1-impl Ingest green | exif/ffmpeg/scanner/ingest implemented; real ingest of Europe corpus (1,234 files) | pending |
| 03 | M2 Curate | perceptual-hash burst clustering + Photo Curation Council (D7 engine mode) | pending |
| 04 | M3 Reframe | sharp attention smart-crop → 3:2 / 1:1 / 4:5 | pending |
| 05 | M4 Reel | shot detect + aubio beats + Edit Director Council + Remotion render → reel.mp4 | pending |
| 06 | M5 ASI team mode | standalone Neon + Better Auth + Vercel Blob; bookings→projects; Andy-gated provisioning | pending |

## Next
Phase 01 (see `.planning/phases/01-m1-adopt-repair-complete/PLAN.md`).

## Definition of Done (milestone)
`~/MediaVault/europe-2026/outputs/reel.mp4` exists, 60–90s, beat-synced, rendered from AI-curated keepers of the real Europe corpus; all gates green in CI-parity run.
