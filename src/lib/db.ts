// Prisma is gone (M1: adopted Drizzle + Neon per the plan's stack decision).
// Re-exported from @/db/client so existing `import { getDb } from '@/lib/db'`
// call sites keep working without edits. New code should import from
// '@/db/client' directly.
export { getDb } from '@/db/client';
