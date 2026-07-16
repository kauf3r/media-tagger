/**
 * auth is M5 — this is a trivial pass-through until Better Auth lands
 * (standalone Neon + Better Auth + Vercel Blob, per the M5 plan). M1-M4 are
 * local-only, single-user, no auth gate.
 */
export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
