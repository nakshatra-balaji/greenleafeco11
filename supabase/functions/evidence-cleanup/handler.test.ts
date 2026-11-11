import {
  CLEANUP_BATCH_SIZE,
  MAX_BATCHES_PER_RUN,
  matchesBearer,
  runCleanup,
  type CleanupBucket,
  type EvidenceCleanupDependencies,
} from './handler';

const files = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => `${prefix}/${index}`);

// Lists the given batches in turn, then nothing, and deletes every file it's
// given.
function createDependencies(
  batches: Partial<Record<CleanupBucket, string[][]>> = {}
): jest.Mocked<EvidenceCleanupDependencies> {
  const remaining: Record<CleanupBucket, string[][]> = {
    'evidence-staging': [...(batches['evidence-staging'] ?? [])],
    evidence: [...(batches.evidence ?? [])],
  };

  return {
    isScheduler: jest.fn().mockReturnValue(true),
    listFiles: jest.fn(
      async (bucket: CleanupBucket, _limit: number) => remaining[bucket].shift() ?? []
    ),
    removeFiles: jest.fn(async (_bucket: CleanupBucket, paths: string[]) => paths.length),
  };
}

describe('evidence-cleanup', () => {
  it('deletes expired staging uploads and orphaned final-bucket files, reporting counts', async () => {
    const dependencies = createDependencies({
      'evidence-staging': [['user/old-1', 'user/old-2']],
      evidence: [['farm/sub/field/file.jpg']],
    });

    await expect(runCleanup('Bearer key', dependencies)).resolves.toEqual({
      status: 200,
      body: { staging_removed: 2, evidence_removed: 1 },
    });
    expect(dependencies.listFiles).toHaveBeenCalledWith('evidence-staging', CLEANUP_BATCH_SIZE);
    expect(dependencies.listFiles).toHaveBeenCalledWith('evidence', CLEANUP_BATCH_SIZE);
    expect(dependencies.removeFiles).toHaveBeenCalledWith('evidence-staging', ['user/old-1', 'user/old-2']);
    expect(dependencies.removeFiles).toHaveBeenCalledWith('evidence', ['farm/sub/field/file.jpg']);
  });

  it('does nothing when there is nothing to clean', async () => {
    const dependencies = createDependencies();

    await expect(runCleanup('Bearer key', dependencies)).resolves.toEqual({
      status: 200,
      body: { staging_removed: 0, evidence_removed: 0 },
    });
    expect(dependencies.removeFiles).not.toHaveBeenCalled();
  });

  it('keeps going while batches come back full, and stops after a short one', async () => {
    const dependencies = createDependencies({
      'evidence-staging': [files('a', CLEANUP_BATCH_SIZE), files('b', 3), files('c', 1)],
    });

    await expect(runCleanup('Bearer key', dependencies)).resolves.toMatchObject({
      status: 200,
      body: { staging_removed: CLEANUP_BATCH_SIZE + 3 },
    });
    expect(dependencies.removeFiles).toHaveBeenCalledTimes(2);
  });

  it('stops after the run\'s limit, leaving the rest for the next run', async () => {
    const full = Array.from({ length: MAX_BATCHES_PER_RUN + 2 }, (_, index) =>
      files(`batch-${index}`, CLEANUP_BATCH_SIZE)
    );
    const dependencies = createDependencies({ evidence: full });

    await expect(runCleanup('Bearer key', dependencies)).resolves.toMatchObject({
      status: 200,
      body: { evidence_removed: MAX_BATCHES_PER_RUN * CLEANUP_BATCH_SIZE },
    });
    expect(dependencies.removeFiles).toHaveBeenCalledTimes(MAX_BATCHES_PER_RUN);
  });

  it.each([
    ['no authorization', null, 401, 'AUTH_REQUIRED'],
    ['another key or a user session', 'Bearer user-session', 403, 'FORBIDDEN'],
  ])('refuses %s without listing anything', async (_description, authorization, status, code) => {
    const dependencies = createDependencies({ evidence: [['farm/file.jpg']] });
    dependencies.isScheduler.mockReturnValue(false);

    await expect(runCleanup(authorization, dependencies)).resolves.toMatchObject({
      status,
      body: { error: { code } },
    });
    expect(dependencies.listFiles).not.toHaveBeenCalled();
    expect(dependencies.removeFiles).not.toHaveBeenCalled();
  });

  it('still cleans the final bucket when listing staging fails, and reports the failure', async () => {
    const dependencies = createDependencies({ evidence: [['farm/file.jpg']] });
    dependencies.listFiles.mockImplementationOnce(async () => {
      throw new Error('Database down');
    });

    await expect(runCleanup('Bearer key', dependencies)).resolves.toEqual({
      status: 503,
      body: {
        staging_removed: 0,
        evidence_removed: 1,
        error: {
          code: 'UNAVAILABLE',
          message: 'Cleanup did not finish. The next run continues it.',
          retryable: true,
        },
      },
    });
  });

  it('reports a failed delete, keeping the count of what was deleted before it', async () => {
    const dependencies = createDependencies({
      'evidence-staging': [files('a', CLEANUP_BATCH_SIZE), files('b', 2)],
    });
    dependencies.removeFiles
      .mockImplementationOnce(async (_bucket, paths) => paths.length)
      .mockImplementationOnce(async () => {
        throw new Error('Storage down');
      });

    await expect(runCleanup('Bearer key', dependencies)).resolves.toMatchObject({
      status: 503,
      body: { staging_removed: CLEANUP_BATCH_SIZE, error: { code: 'UNAVAILABLE', retryable: true } },
    });
  });

  it('stops instead of listing the same files again when a delete removes nothing', async () => {
    const dependencies = createDependencies({ evidence: [files('a', CLEANUP_BATCH_SIZE)] });
    dependencies.removeFiles.mockResolvedValue(0);

    await expect(runCleanup('Bearer key', dependencies)).resolves.toMatchObject({
      status: 503,
      body: { evidence_removed: 0 },
    });
    expect(dependencies.removeFiles).toHaveBeenCalledTimes(1);
  });
});

describe('matchesBearer', () => {
  it('accepts the server\'s key as a bearer token', () => {
    expect(matchesBearer('Bearer secret-key', 'secret-key')).toBe(true);
  });

  it.each([
    ['no header', null, 'secret-key'],
    ['another key', 'Bearer other-key', 'secret-key'],
    ['a key of another length', 'Bearer secret-key-2', 'secret-key'],
    ['the key without Bearer', 'secret-key', 'secret-key'],
    ['no key configured', 'Bearer ', undefined],
  ])('refuses %s', (_description, authorization, key) => {
    expect(matchesBearer(authorization, key)).toBe(false);
  });
});
