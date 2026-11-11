// Evidence cleanup (api.md §7.2; data-model.md, File storage). The database's
// hourly schedule calls this with the server's key. It deletes, through
// Storage, the staging uploads more than 24 hours old and the final-bucket
// files no submission counts any more, such as a deleted farm's. The
// database decides which files those are (the evidence_cleanup migration);
// this deletes them a batch at a time.

export type CleanupBucket = 'evidence-staging' | 'evidence';

// Storage deletes at most 500 files at once, and the listings return at
// most that many.
export const CLEANUP_BATCH_SIZE = 500;
// Enough for 10,000 files of each kind per run; anything left waits for the
// next hour.
export const MAX_BATCHES_PER_RUN = 20;

export interface EvidenceCleanupDependencies {
  // Whether the request carries the server's key.
  isScheduler(authorization: string | null): boolean;
  // expired_staging_uploads and orphaned_evidence_files, run with the
  // server's key.
  listFiles(bucket: CleanupBucket, limit: number): Promise<string[]>;
  // Deletes the files through Storage and returns how many it deleted.
  removeFiles(bucket: CleanupBucket, paths: string[]): Promise<number>;
}

export interface EvidenceCleanupResult {
  status: number;
  body: Record<string, unknown>;
}

// Compares in time that doesn't depend on where the values first differ.
export function matchesBearer(authorization: string | null, key: string | undefined): boolean {
  if (!authorization || !key) {
    return false;
  }

  const expected = `Bearer ${key}`;

  if (authorization.length !== expected.length) {
    return false;
  }

  let difference = 0;

  for (let index = 0; index < expected.length; index += 1) {
    difference |= authorization.charCodeAt(index) ^ expected.charCodeAt(index);
  }

  return difference === 0;
}

// Deletes one kind of file until none are left, or until the run's limit.
// Returns how many it deleted and whether it stopped on a failure.
async function sweep(
  bucket: CleanupBucket,
  dependencies: EvidenceCleanupDependencies
): Promise<{ removed: number; failed: boolean }> {
  let removed = 0;

  for (let batch = 0; batch < MAX_BATCHES_PER_RUN; batch += 1) {
    let paths: string[];

    try {
      paths = await dependencies.listFiles(bucket, CLEANUP_BATCH_SIZE);
    } catch {
      return { removed, failed: true };
    }

    if (paths.length === 0) {
      return { removed, failed: false };
    }

    let count: number;

    try {
      count = await dependencies.removeFiles(bucket, paths);
    } catch {
      return { removed, failed: true };
    }

    removed += count;

    // Nothing deleted means the same files would be listed again.
    if (count === 0) {
      return { removed, failed: true };
    }

    if (paths.length < CLEANUP_BATCH_SIZE) {
      return { removed, failed: false };
    }
  }

  return { removed, failed: false };
}

export async function runCleanup(
  authorization: string | null,
  dependencies: EvidenceCleanupDependencies
): Promise<EvidenceCleanupResult> {
  if (!dependencies.isScheduler(authorization)) {
    return {
      status: authorization ? 403 : 401,
      body: {
        error: authorization
          ? { code: 'FORBIDDEN', message: 'Only the cleanup schedule can run this.', retryable: false }
          : { code: 'AUTH_REQUIRED', message: 'Please sign in to continue.', retryable: false },
      },
    };
  }

  // Each kind is cleaned even if the other fails.
  const staging = await sweep('evidence-staging', dependencies);
  const evidence = await sweep('evidence', dependencies);
  const counts = { staging_removed: staging.removed, evidence_removed: evidence.removed };

  if (staging.failed || evidence.failed) {
    return {
      status: 503,
      body: {
        ...counts,
        error: {
          code: 'UNAVAILABLE',
          message: 'Cleanup did not finish. The next run continues it.',
          retryable: true,
        },
      },
    };
  }

  return { status: 200, body: counts };
}
