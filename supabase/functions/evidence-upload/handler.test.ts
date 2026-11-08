import {
  finalizeUpload,
  prepareUpload,
  removeFile,
  UPLOAD_LINK_LIFETIME_MS,
  type EvidenceUploadDependencies,
  type RemovalTarget,
  type UploadTarget,
} from './handler';

const FARM_ID = '0e1f0000-0000-4000-8000-0000000000a1';
const SUBMISSION_ID = '0e150000-0000-4000-8000-000000000001';
const FIELD_ID = '0e1d0000-0000-4000-8000-000000000011';
const UPLOAD_ID = '0e1a0000-0000-4000-8000-000000000001';
const FOLDER = `farm-id/${SUBMISSION_ID}/${FIELD_ID}/`;
const NOW = new Date('2026-11-08T12:00:00Z');

const ascii = (text: string) => Array.from(text, (character) => character.charCodeAt(0));

function jpeg(width: number, height: number) {
  return Uint8Array.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, ...ascii('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0,
    0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff,
    0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
    0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x12, 0x34, 0xff, 0xd9,
  ]);
}

const PDF = Uint8Array.from(ascii('%PDF-1.7\n1 0 obj << >> endobj\ntrailer\n%%EOF\n'));

function photoField(overrides: Partial<UploadTarget> = {}): UploadTarget {
  return { folder: FOLDER, fileKind: 'jpeg', stored: false, ...overrides };
}

const FILE_PATH = `${FOLDER}${UPLOAD_ID}.jpg`;

function storedFile(overrides: Partial<RemovalTarget> = {}): RemovalTarget {
  return { filePath: FILE_PATH, present: true, ...overrides };
}

function createDependencies(): jest.Mocked<EvidenceUploadDependencies> {
  return {
    getCaller: jest.fn().mockResolvedValue({ id: FARM_ID }),
    checkUpload: jest.fn().mockResolvedValue(photoField()),
    createUploadToken: jest.fn().mockResolvedValue('upload-token'),
    readStagingFile: jest.fn().mockResolvedValue(jpeg(800, 600)),
    storeEvidenceFile: jest.fn().mockResolvedValue(undefined),
    deleteStagingFile: jest.fn().mockResolvedValue(undefined),
    checkRemoval: jest.fn().mockResolvedValue(storedFile()),
    deleteEvidenceFile: jest.fn().mockResolvedValue(undefined),
    newUploadId: jest.fn().mockReturnValue(UPLOAD_ID),
    now: jest.fn().mockReturnValue(NOW),
  };
}

const prepareInput = {
  evidence_submission_id: SUBMISSION_ID,
  evidence_field_id: FIELD_ID,
  file_kind: 'jpeg',
  size_bytes: 245678,
};

const finalizeInput = {
  upload_id: UPLOAD_ID,
  evidence_submission_id: SUBMISSION_ID,
  evidence_field_id: FIELD_ID,
};

const databaseError = (code: string) => ({ code, message: `internal detail ${code}` });

describe('evidence-upload prepare', () => {
  it('issues an upload token for the farm\'s own staging folder', async () => {
    const dependencies = createDependencies();

    await expect(prepareUpload(prepareInput, 'Bearer token', dependencies)).resolves.toEqual({
      status: 200,
      body: {
        upload_id: UPLOAD_ID,
        path: `${FARM_ID}/${UPLOAD_ID}`,
        token: 'upload-token',
        expires_at: new Date(NOW.getTime() + UPLOAD_LINK_LIFETIME_MS).toISOString(),
      },
    });
    expect(dependencies.checkUpload).toHaveBeenCalledWith({
      submissionId: SUBMISSION_ID,
      fieldId: FIELD_ID,
    });
    expect(dependencies.createUploadToken).toHaveBeenCalledWith(`${FARM_ID}/${UPLOAD_ID}`);
  });

  it('reports the upload link\'s two-hour lifetime', () => {
    expect(UPLOAD_LINK_LIFETIME_MS).toBe(2 * 60 * 60 * 1000);
  });

  it('uses lowercase IDs, as storage paths do', async () => {
    const dependencies = createDependencies();

    await prepareUpload(
      { ...prepareInput, evidence_submission_id: SUBMISSION_ID.toUpperCase() },
      'Bearer token',
      dependencies
    );

    expect(dependencies.checkUpload).toHaveBeenCalledWith({
      submissionId: SUBMISSION_ID,
      fieldId: FIELD_ID,
    });
  });

  it.each([
    ['no authorization', null, async () => ({ id: FARM_ID })],
    ['an invalid session', 'Bearer token', async () => null],
    ['a failed session check', 'Bearer token', async () => Promise.reject(new Error('Auth down'))],
  ])('requires a signed-in caller (%s)', async (_description, authorization, getCaller) => {
    const dependencies = createDependencies();
    dependencies.getCaller.mockImplementation(getCaller);

    await expect(prepareUpload(prepareInput, authorization, dependencies)).resolves.toMatchObject({
      status: 401,
      body: { error: { code: 'AUTH_REQUIRED' } },
    });
    expect(dependencies.checkUpload).not.toHaveBeenCalled();
  });

  it.each([
    { ...prepareInput, evidence_submission_id: 'not-a-uuid' },
    { ...prepareInput, evidence_field_id: undefined },
    { ...prepareInput, file_kind: 'png' },
    { ...prepareInput, size_bytes: 0 },
    { ...prepareInput, size_bytes: 12.5 },
    { ...prepareInput, size_bytes: '245678' },
    null,
  ])('rejects invalid upload details', async (input) => {
    const dependencies = createDependencies();

    await expect(prepareUpload(input, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 400,
      body: { error: { code: 'VALIDATION_FAILED' } },
    });
    expect(dependencies.createUploadToken).not.toHaveBeenCalled();
  });

  it('rejects a file over 10 MB before checking anything else', async () => {
    const dependencies = createDependencies();

    await expect(
      prepareUpload({ ...prepareInput, size_bytes: 10 * 1024 * 1024 + 1 }, 'Bearer token', dependencies)
    ).resolves.toMatchObject({ status: 422, body: { error: { code: 'FILE_REJECTED' } } });
    expect(dependencies.checkUpload).not.toHaveBeenCalled();
  });

  it('rejects a kind of file the field does not take', async () => {
    const dependencies = createDependencies();

    await expect(
      prepareUpload({ ...prepareInput, file_kind: 'pdf' }, 'Bearer token', dependencies)
    ).resolves.toEqual({
      status: 422,
      body: {
        error: { code: 'FILE_REJECTED', message: 'This field takes JPEG photos.', retryable: false },
      },
    });
    expect(dependencies.createUploadToken).not.toHaveBeenCalled();
  });

  it.each([
    ['42501', 403, 'FORBIDDEN'],
    ['22023', 400, 'VALIDATION_FAILED'],
    ['55000', 409, 'INVALID_STATE_TRANSITION'],
    ['54000', 409, 'CAPACITY_REACHED'],
  ])('maps the database\'s %s to %i %s without internal details', async (code, status, appCode) => {
    const dependencies = createDependencies();
    dependencies.checkUpload.mockRejectedValue(databaseError(code));

    const result = await prepareUpload(prepareInput, 'Bearer token', dependencies);

    expect(result).toMatchObject({ status, body: { error: { code: appCode, retryable: false } } });
    expect(JSON.stringify(result.body)).not.toContain('internal detail');
    expect(dependencies.createUploadToken).not.toHaveBeenCalled();
  });

  it.each([
    ['the check', 'checkUpload'],
    ['issuing the token', 'createUploadToken'],
  ] as const)('reports a failure in %s as retryable', async (_description, step) => {
    const dependencies = createDependencies();
    dependencies[step].mockRejectedValue(new Error('Network down'));

    await expect(prepareUpload(prepareInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 503,
      body: { error: { code: 'UNAVAILABLE', retryable: true } },
    });
  });
});

describe('evidence-upload finalize', () => {
  it('stores a valid photo in the field\'s folder and clears staging', async () => {
    const dependencies = createDependencies();

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toEqual({
      status: 200,
      body: { upload_id: UPLOAD_ID, file_kind: 'jpeg' },
    });
    expect(dependencies.checkUpload).toHaveBeenCalledWith({
      submissionId: SUBMISSION_ID,
      fieldId: FIELD_ID,
      uploadId: UPLOAD_ID,
    });
    expect(dependencies.readStagingFile).toHaveBeenCalledWith(`${FARM_ID}/${UPLOAD_ID}`);
    expect(dependencies.storeEvidenceFile).toHaveBeenCalledWith(
      `${FOLDER}${UPLOAD_ID}.jpg`,
      expect.any(Uint8Array),
      'jpeg'
    );
    expect(dependencies.deleteStagingFile).toHaveBeenCalledWith(`${FARM_ID}/${UPLOAD_ID}`);
  });

  it('stores a valid PDF as .pdf', async () => {
    const dependencies = createDependencies();
    dependencies.checkUpload.mockResolvedValue(photoField({ fileKind: 'pdf' }));
    dependencies.readStagingFile.mockResolvedValue(PDF);

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 200,
      body: { file_kind: 'pdf' },
    });
    expect(dependencies.storeEvidenceFile).toHaveBeenCalledWith(
      `${FOLDER}${UPLOAD_ID}.pdf`,
      PDF,
      'pdf'
    );
  });

  it('treats a retry of a stored upload as done, without storing it again', async () => {
    const dependencies = createDependencies();
    dependencies.checkUpload.mockResolvedValue(photoField({ stored: true }));

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toEqual({
      status: 200,
      body: { upload_id: UPLOAD_ID, file_kind: 'jpeg' },
    });
    expect(dependencies.readStagingFile).not.toHaveBeenCalled();
    expect(dependencies.storeEvidenceFile).not.toHaveBeenCalled();
  });

  it('requires a signed-in caller', async () => {
    const dependencies = createDependencies();

    await expect(finalizeUpload(finalizeInput, null, dependencies)).resolves.toMatchObject({
      status: 401,
      body: { error: { code: 'AUTH_REQUIRED' } },
    });
    expect(dependencies.readStagingFile).not.toHaveBeenCalled();
  });

  it.each([
    { ...finalizeInput, upload_id: '../other-farm/upload' },
    { ...finalizeInput, evidence_submission_id: 42 },
    { evidence_field_id: FIELD_ID },
  ])('rejects invalid upload details without touching storage', async (input) => {
    const dependencies = createDependencies();

    await expect(finalizeUpload(input, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 400,
      body: { error: { code: 'VALIDATION_FAILED' } },
    });
    expect(dependencies.readStagingFile).not.toHaveBeenCalled();
    expect(dependencies.deleteStagingFile).not.toHaveBeenCalled();
  });

  it('reports a missing upload as not found', async () => {
    const dependencies = createDependencies();
    dependencies.readStagingFile.mockResolvedValue(null);

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 404,
      body: { error: { code: 'NOT_FOUND' } },
    });
    expect(dependencies.storeEvidenceFile).not.toHaveBeenCalled();
  });

  it.each([
    ['a PNG named as a JPEG', Uint8Array.from([0x89, ...ascii('PNG\r\n'), 0x1a, 0x0a]), 'Only JPEG photos and PDF documents can be uploaded.'],
    ['a photo over 1000 × 1000', jpeg(1200, 900), 'Photos must be no larger than 1000 × 1000 pixels.'],
    ['a PDF for a photo field', PDF, 'This field takes JPEG photos.'],
  ])('rejects %s and deletes it from staging', async (_description, bytes, message) => {
    const dependencies = createDependencies();
    dependencies.readStagingFile.mockResolvedValue(bytes);

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toEqual({
      status: 422,
      body: { error: { code: 'FILE_REJECTED', message, retryable: false } },
    });
    expect(dependencies.storeEvidenceFile).not.toHaveBeenCalled();
    expect(dependencies.deleteStagingFile).toHaveBeenCalledWith(`${FARM_ID}/${UPLOAD_ID}`);
  });

  it('rejects a photo for a PDF field', async () => {
    const dependencies = createDependencies();
    dependencies.checkUpload.mockResolvedValue(photoField({ fileKind: 'pdf' }));

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 422,
      body: { error: { code: 'FILE_REJECTED', message: 'This field takes PDF documents.' } },
    });
  });

  it.each([
    ['42501', 403, 'FORBIDDEN'],
    ['55000', 409, 'INVALID_STATE_TRANSITION'],
    ['54000', 409, 'CAPACITY_REACHED'],
  ])('refuses on the database\'s %s and deletes the upload from staging', async (code, status, appCode) => {
    const dependencies = createDependencies();
    dependencies.checkUpload.mockRejectedValue(databaseError(code));

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status,
      body: { error: { code: appCode } },
    });
    expect(dependencies.readStagingFile).not.toHaveBeenCalled();
    expect(dependencies.deleteStagingFile).toHaveBeenCalledWith(`${FARM_ID}/${UPLOAD_ID}`);
  });

  it('keeps the upload in staging when the check fails for a reason a retry might fix', async () => {
    const dependencies = createDependencies();
    dependencies.checkUpload.mockRejectedValue(new Error('Network down'));

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 503,
      body: { error: { code: 'UNAVAILABLE', retryable: true } },
    });
    expect(dependencies.deleteStagingFile).not.toHaveBeenCalled();
  });

  it('keeps the upload in staging when reading it fails', async () => {
    const dependencies = createDependencies();
    dependencies.readStagingFile.mockRejectedValue(new Error('Storage down'));

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 503,
      body: { error: { code: 'UNAVAILABLE', retryable: true } },
    });
    expect(dependencies.deleteStagingFile).not.toHaveBeenCalled();
  });

  it('refuses a file the database turned away because the farm submitted in the meantime', async () => {
    const dependencies = createDependencies();
    dependencies.storeEvidenceFile.mockRejectedValue(new Error('Storage refused the file'));
    dependencies.checkUpload
      .mockResolvedValueOnce(photoField())
      .mockRejectedValueOnce(databaseError('55000'));

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 409,
      body: { error: { code: 'INVALID_STATE_TRANSITION' } },
    });
    expect(dependencies.deleteStagingFile).toHaveBeenCalledWith(`${FARM_ID}/${UPLOAD_ID}`);
  });

  it('refuses a file the database turned away because the field filled up in the meantime', async () => {
    const dependencies = createDependencies();
    dependencies.storeEvidenceFile.mockRejectedValue(new Error('Storage refused the file'));
    dependencies.checkUpload
      .mockResolvedValueOnce(photoField())
      .mockRejectedValueOnce(databaseError('54000'));

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 409,
      body: { error: { code: 'CAPACITY_REACHED' } },
    });
  });

  it('succeeds when a simultaneous retry stored the same upload first', async () => {
    const dependencies = createDependencies();
    dependencies.storeEvidenceFile.mockRejectedValue(new Error('The resource already exists'));
    dependencies.checkUpload
      .mockResolvedValueOnce(photoField())
      .mockResolvedValueOnce(photoField({ stored: true }));

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 200,
      body: { upload_id: UPLOAD_ID },
    });
  });

  it('keeps the upload for a retry when storing fails for no reason the database reports', async () => {
    const dependencies = createDependencies();
    dependencies.storeEvidenceFile.mockRejectedValue(new Error('Storage down'));

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 503,
      body: { error: { code: 'UNAVAILABLE', retryable: true } },
    });
    expect(dependencies.deleteStagingFile).not.toHaveBeenCalled();
  });

  it('still succeeds when clearing staging fails after the file is stored', async () => {
    const dependencies = createDependencies();
    dependencies.deleteStagingFile.mockRejectedValue(new Error('Storage down'));

    await expect(finalizeUpload(finalizeInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 200,
    });
  });
});

describe('evidence-upload remove', () => {
  const removeInput = finalizeInput;

  it("deletes the farm's file from the final bucket", async () => {
    const dependencies = createDependencies();

    await expect(removeFile(removeInput, 'Bearer token', dependencies)).resolves.toEqual({
      status: 200,
      body: { upload_id: UPLOAD_ID },
    });
    expect(dependencies.checkRemoval).toHaveBeenCalledWith({
      submissionId: SUBMISSION_ID,
      fieldId: FIELD_ID,
      uploadId: UPLOAD_ID,
    });
    expect(dependencies.deleteEvidenceFile).toHaveBeenCalledWith(FILE_PATH);
  });

  it('treats a file that is already gone as removed, so a retry is safe', async () => {
    const dependencies = createDependencies();
    dependencies.checkRemoval.mockResolvedValue(storedFile({ present: false }));

    await expect(removeFile(removeInput, 'Bearer token', dependencies)).resolves.toEqual({
      status: 200,
      body: { upload_id: UPLOAD_ID },
    });
    expect(dependencies.deleteEvidenceFile).not.toHaveBeenCalled();
  });

  it('uses lowercase IDs, as storage paths do', async () => {
    const dependencies = createDependencies();

    await removeFile(
      { ...removeInput, upload_id: UPLOAD_ID.toUpperCase() },
      'Bearer token',
      dependencies
    );

    expect(dependencies.checkRemoval).toHaveBeenCalledWith({
      submissionId: SUBMISSION_ID,
      fieldId: FIELD_ID,
      uploadId: UPLOAD_ID,
    });
  });

  it.each([
    ['no authorization', null, async () => ({ id: FARM_ID })],
    ['an invalid session', 'Bearer token', async () => null],
    ['a failed session check', 'Bearer token', async () => Promise.reject(new Error('Auth down'))],
  ])('requires a signed-in caller (%s)', async (_description, authorization, getCaller) => {
    const dependencies = createDependencies();
    dependencies.getCaller.mockImplementation(getCaller);

    await expect(removeFile(removeInput, authorization, dependencies)).resolves.toMatchObject({
      status: 401,
      body: { error: { code: 'AUTH_REQUIRED' } },
    });
    expect(dependencies.checkRemoval).not.toHaveBeenCalled();
  });

  it.each([
    { ...removeInput, upload_id: 'not-a-uuid' },
    { ...removeInput, evidence_submission_id: undefined },
    { ...removeInput, evidence_field_id: 42 },
    null,
  ])('rejects invalid file details', async (input) => {
    const dependencies = createDependencies();

    await expect(removeFile(input, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 400,
      body: { error: { code: 'VALIDATION_FAILED' } },
    });
    expect(dependencies.checkRemoval).not.toHaveBeenCalled();
  });

  it.each([
    ['42501', 403, 'FORBIDDEN', "You can't remove files from this submission."],
    ['22023', 400, 'VALIDATION_FAILED', "This answer doesn't take files."],
    [
      '55000',
      409,
      'INVALID_STATE_TRANSITION',
      'Files can be removed only while the submission is a draft or needs more information.',
    ],
  ])("maps the database's %s to %i %s without internal details", async (code, status, appCode, message) => {
    const dependencies = createDependencies();
    dependencies.checkRemoval.mockRejectedValue(databaseError(code));

    const result = await removeFile(removeInput, 'Bearer token', dependencies);

    expect(result).toEqual({ status, body: { error: { code: appCode, message, retryable: false } } });
    expect(dependencies.deleteEvidenceFile).not.toHaveBeenCalled();
  });

  it('reports a failed check as retryable', async () => {
    const dependencies = createDependencies();
    dependencies.checkRemoval.mockRejectedValue(new Error('Network down'));

    await expect(removeFile(removeInput, 'Bearer token', dependencies)).resolves.toEqual({
      status: 503,
      body: {
        error: {
          code: 'UNAVAILABLE',
          message: "Files can't be removed right now. Please try again.",
          retryable: true,
        },
      },
    });
  });

  it('refuses when the database turned the removal away because the farm submitted in the meantime', async () => {
    const dependencies = createDependencies();
    dependencies.deleteEvidenceFile.mockRejectedValue(new Error('Storage refused the delete'));
    dependencies.checkRemoval
      .mockResolvedValueOnce(storedFile())
      .mockRejectedValueOnce(databaseError('55000'));

    await expect(removeFile(removeInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 409,
      body: { error: { code: 'INVALID_STATE_TRANSITION' } },
    });
  });

  it('succeeds when a simultaneous retry removed the file first', async () => {
    const dependencies = createDependencies();
    dependencies.deleteEvidenceFile.mockRejectedValue(new Error('Storage down'));
    dependencies.checkRemoval
      .mockResolvedValueOnce(storedFile())
      .mockResolvedValueOnce(storedFile({ present: false }));

    await expect(removeFile(removeInput, 'Bearer token', dependencies)).resolves.toEqual({
      status: 200,
      body: { upload_id: UPLOAD_ID },
    });
  });

  it('reports a failed delete as retryable when the file is still there', async () => {
    const dependencies = createDependencies();
    dependencies.deleteEvidenceFile.mockRejectedValue(new Error('Storage down'));

    await expect(removeFile(removeInput, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 503,
      body: { error: { code: 'UNAVAILABLE', retryable: true } },
    });
    expect(dependencies.checkRemoval).toHaveBeenCalledTimes(2);
  });
});
