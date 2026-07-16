/**
 * Ingest pipeline: hash, dry-run plan, execute.
 *
 * CONTRACT — dry-run-first, sha1-idempotent:
 *   1. `dryRunIngest` is always called before `executeIngest`. It never
 *      writes to disk or a database; it only computes what WOULD happen
 *      (which files would be normalized/copied, their target paths, and
 *      their sha1 hashes) so a human/agent can review the plan first.
 *   2. `executeIngest` takes the plan produced by `dryRunIngest` — you
 *      cannot execute an ingest you haven't dry-run.
 *   3. Idempotency is keyed on sha1: if a source file's sha1 already
 *      exists as an ingested asset, re-running dryRunIngest/executeIngest
 *      over the same source directory must be a no-op for that file (it
 *      is reported as `alreadyIngested`, not re-copied or re-inserted).
 *      This makes it safe to re-run ingest after a partial failure.
 *   4. Originals under the source/raw directory are never modified,
 *      moved, or deleted by this module — ingest only ever writes into
 *      the destination MediaVault project directories (see paths.ts).
 */

export interface IngestOptions {
  project: string
}

export interface PlannedAsset {
  sourcePath: string
  sha1: string
  normalizedFilename: string
  destinationPath: string
  /** True if this sha1 already exists as an ingested asset (would be skipped). */
  alreadyIngested: boolean
}

export interface IngestPlan {
  project: string
  sourceDir: string
  assets: PlannedAsset[]
  createdAt: Date
}

export interface IngestResult {
  project: string
  ingestedCount: number
  skippedCount: number
  assets: PlannedAsset[]
}

/**
 * Compute the sha1 hex digest of a file's contents. Read-only.
 */
export async function sha1File(_filePath: string): Promise<string> {
  throw new Error('not implemented')
}

/**
 * Compute (without writing anything) the full ingest plan for `sourceDir`:
 * every file's sha1, its normalized destination filename/path, and whether
 * it's already been ingested (idempotency check). Safe to call repeatedly.
 */
export async function dryRunIngest(_sourceDir: string, _options: IngestOptions): Promise<IngestPlan> {
  throw new Error('not implemented')
}

/**
 * Execute a previously computed IngestPlan: copy/normalize each
 * not-already-ingested asset into its destination MediaVault path.
 * Requires a plan from dryRunIngest — there is no direct
 * sourceDir-to-execution path, enforcing dry-run-first at the type level.
 * Never modifies files under the plan's sourceDir.
 */
export async function executeIngest(_plan: IngestPlan): Promise<IngestResult> {
  throw new Error('not implemented')
}
