// NOTE: intentionally no `import 'server-only'` here. This module is shared
// by Next.js Server Actions (which already get Next's real enforcement via
// their own `'use server'` directive — see src/app/actions/*.ts) AND by
// scripts/seed-project.ts, a plain-Node CLI run via `pnpm tsx` (per the M1
// plan), plus vitest integration tests that import it directly. The
// `server-only` package's guard only resolves to a no-op under a bundler
// that sets the "react-server" export condition (webpack/turbopack inside
// Next's own build) — under plain Node/tsx/vitest it always throws at
// import time, which broke both the CLI script and its test. Removed rather
// than made conditional: there's no reliable signal to detect "running
// inside Next" from plain Node, and the `'use server'` directive on every
// action file already prevents this module from ending up in a client
// bundle.
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

declare global {
  // eslint-disable-next-line no-var
  var __mediaTaggerPgClient: ReturnType<typeof postgres> | undefined;
}

function getClient() {
  const url = process.env.DATABASE_URL;
  if (!url) return null; // caller turns null into a 503 — never throws here
  if (!globalThis.__mediaTaggerPgClient) {
    globalThis.__mediaTaggerPgClient = postgres(url, { prepare: false });
  }
  return globalThis.__mediaTaggerPgClient;
}

export function getDb() {
  const client = getClient();
  return client ? drizzle(client, { schema }) : null;
}
