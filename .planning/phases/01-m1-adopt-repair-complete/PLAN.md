---
phase: 01-m1-adopt-repair-complete
wave_structure:
  - wave: 1
    tasks: [A-db-foundation, B-core-libs-tests]
    depends_on: []
  - wave: 2
    tasks: [C-port-actions-ui-seed]
    depends_on: [A-db-foundation]
must_haves:
  truths:
    - "pnpm exec tsc --noEmit exits 0 (BEFORE: 31 errors)"
    - "prisma, @prisma/client, prisma/ dir gone; dev.db untracked"
    - "pnpm drizzle-kit generate succeeds offline; migrations under ./drizzle"
    - "vitest run ≈ 47 passed / 21 failed (documented quick-green split)"
    - "seed-project europe-2026 + asi-behind-the-range idempotent (2nd run: no new rows/dirs; exact 6-subdir skeleton)"
  artifacts:
    - src/db/schema.ts
    - src/db/client.ts (landos pattern verbatim)
    - drizzle.config.ts
    - src/lib/{exif,ffmpeg,paths,normalize,scanner,ingest}.ts
    - tests/unit/{normalize,paths,scanner,ffmpeg}.test.ts
    - scripts/seed-project.ts
  key_links:
    - "actions/{library,tags,export}.ts import @/db/* not prisma"
    - "src/lib/db.ts re-exports getDb (import sites keep working)"
---

# Phase 01 — M1 Adopt + repair + complete

Spec: `~/.claude/plans/do-we-have-a-tender-snowflake.md` §M1 (lines 41–88).
Verification commands: plan §Verification (lines 174–185).

Task C additions discovered at execute time: stub 7 never-committed components
(protected-layout, batch-edit-bar, asset-detail-drawer, ui/{calendar,card,label,popover}),
fix undefined `loadData` in src/app/library/page.tsx.
