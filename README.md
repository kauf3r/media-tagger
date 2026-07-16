This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## M1 guardrails

Core ingest rules that every `src/lib/` change must respect:

- **Dry-run-first.** `executeIngest` only ever runs against a plan produced by `dryRunIngest` — never straight from a source directory. Always review the plan (destinations, hashes, already-ingested skips) before executing.
- **sha1-idempotent.** Ingest identity is keyed on a file's sha1 hash, not its original filename or path. Re-running ingest over an unchanged source directory is always safe — already-ingested files are skipped, never re-copied or duplicated.
- **Never modify originals.** Nothing under a project's `raw/` source directory is moved, renamed, or deleted by any ingest/scan/normalize step. All derived output (proxies, thumbnails, resized stills) is written to its own MediaVault subdirectory.
- **Lowercase extensions.** Normalized filenames always carry a lowercased extension (`normalizeExtension`), regardless of the original file's casing (`.HEIC` -> `.heic`).
