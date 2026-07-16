import type { Config } from 'drizzle-kit';

// Generate-only config: `drizzle-kit generate` diffs snapshot history under
// ./drizzle and needs no live DB connection. Migrations are applied
// separately (via DATABASE_URL_UNPOOLED) once a Neon database exists.
export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
} satisfies Config;
