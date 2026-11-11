import type { EvidenceDevice } from '@/services/evidence-device';
import {
  createEvidenceFileService,
  fitWithin,
  MAX_EVIDENCE_FILE_BYTES,
  RETRY_DELAYS_MS,
  VIEW_LINK_SECONDS,
  type PickedEvidenceFile,
} from '@/services/evidence-file-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

jest.mock('@/services/evidence-device', () => ({
  expoEvidenceDevice: {},
}));

const SUBMISSION_ID = '0e150000-0000-4000-8000-000000000001';
const FIELD_ID = '0e1d0000-0000-4000-8000-000000000011';
const UPLOAD_ID = '0e1a0000-0000-4000-8000-000000000001';
const NOW = new Date('2026-11-08T12:00:00Z');
const target = { submissionId: SUBMISSION_ID, fieldId: FIELD_ID };

const photo: PickedEvidenceFile = {
  uri: 'file:///cache/photo.jpg',
  kind: 'jpeg',
  name: null,
  sizeBytes: null,
  width: 1000,
  height: 750,
};

// The error an Edge Function returns with its own response body.
const functionError = (error: { code: string; message?: string; retryable?: boolean }) => ({
  data: null,
  error: {
    context: {
      json: jest.fn().mockResolvedValue({
        error: { message: 'Message from the server.', retryable: false, ...error },
      }),
    },
  },
});

const unavailable = () => functionError({ code: 'UNAVAILABLE', retryable: true });

function createDevice(): jest.Mocked<EvidenceDevice> {
  return {
    pickImage: jest.fn(),
    pickPdf: jest.fn(),
    saveJpeg: jest.fn(async (_image, size) => ({
      uri: 'file:///cache/saved.jpg',
      width: size?.width ?? 800,
      height: size?.height ?? 600,
    })),
    readFile: jest.fn().mockResolvedValue(new ArrayBuffer(2048)),
    deleteFile: jest.fn().mockResolvedValue(undefined),
  };
}

function setup() {
  const fake = createFakeSupabaseClient();
  const device = createDevice();
  const wait = jest.fn().mockResolvedValue(undefined);
  const service = createEvidenceFileService(fake.client, device, { wait, now: () => NOW });

  // By default every request succeeds.
  fake.functions.invoke.mockImplementation(async (name: string) => {
    if (name === 'evidence-upload/prepare') {
      return {
        data: { upload_id: UPLOAD_ID, path: `profile/${UPLOAD_ID}`, token: 'upload-token', expires_at: 'later' },
        error: null,
      };
    }

    if (name === 'evidence-upload/finalize') {
      return { data: { upload_id: UPLOAD_ID, file_kind: 'jpeg' }, error: null };
    }

    return { data: { upload_id: UPLOAD_ID }, error: null };
  });
  fake.bucket.uploadToSignedUrl.mockResolvedValue({ data: { path: `profile/${UPLOAD_ID}` }, error: null });

  return { fake, device, wait, service };
}

const calls = (fake: ReturnType<typeof setup>['fake'], name: string) =>
  fake.functions.invoke.mock.calls.filter(([called]) => called === name);

describe('fitWithin', () => {
  it.each([
    [1000, 1000, null],
    [640, 480, null],
    [4000, 3000, { width: 1000, height: 750 }],
    [3000, 4000, { width: 750, height: 1000 }],
    [1001, 1, { width: 1000, height: 1 }],
  ])('fits %i × %i within 1000 × 1000', (width, height, expected) => {
    expect(fitWithin(width, height)).toEqual(expected);
  });
});

describe('pickEvidencePhoto', () => {
  it('re-encodes a large photo as a JPEG within 1000 × 1000 and deletes the picker\'s copy', async () => {
    const { device, service } = setup();
    device.pickImage.mockResolvedValue({
      status: 'picked',
      value: { uri: 'file:///cache/picked.heic', width: 4032, height: 3024 },
    });

    await expect(service.pickEvidencePhoto()).resolves.toEqual({
      uri: 'file:///cache/saved.jpg',
      kind: 'jpeg',
      name: null,
      sizeBytes: null,
      width: 1000,
      height: 750,
    });
    expect(device.pickImage).toHaveBeenCalledWith('library');
    expect(device.saveJpeg).toHaveBeenCalledWith(
      { uri: 'file:///cache/picked.heic', width: 4032, height: 3024 },
      { width: 1000, height: 750 }
    );
    expect(device.deleteFile).toHaveBeenCalledWith('file:///cache/picked.heic');
  });

  it('still re-encodes a photo that already fits, which leaves out its location', async () => {
    const { device, service } = setup();
    device.pickImage.mockResolvedValue({
      status: 'picked',
      value: { uri: 'file:///cache/picked.jpg', width: 800, height: 600 },
    });

    await service.pickEvidencePhoto('camera');

    expect(device.pickImage).toHaveBeenCalledWith('camera');
    expect(device.saveJpeg).toHaveBeenCalledWith(expect.anything(), null);
  });

  it('resizes again when the saved copy turns out larger than the picker said', async () => {
    const { device, service } = setup();
    device.pickImage.mockResolvedValue({
      status: 'picked',
      value: { uri: 'file:///cache/picked.jpg', width: 0, height: 0 },
    });
    device.saveJpeg
      .mockResolvedValueOnce({ uri: 'file:///cache/first.jpg', width: 1600, height: 1200 })
      .mockResolvedValueOnce({ uri: 'file:///cache/second.jpg', width: 1000, height: 750 });

    await expect(service.pickEvidencePhoto()).resolves.toMatchObject({
      uri: 'file:///cache/second.jpg',
      width: 1000,
      height: 750,
    });
    expect(device.saveJpeg).toHaveBeenLastCalledWith(
      { uri: 'file:///cache/first.jpg', width: 1600, height: 1200 },
      { width: 1000, height: 750 }
    );
    expect(device.deleteFile).toHaveBeenCalledWith('file:///cache/first.jpg');
    expect(device.deleteFile).toHaveBeenCalledWith('file:///cache/picked.jpg');
  });

  it('returns nothing when the farm cancels', async () => {
    const { device, service } = setup();
    device.pickImage.mockResolvedValue({ status: 'canceled' });

    await expect(service.pickEvidencePhoto()).resolves.toBeNull();
    expect(device.saveJpeg).not.toHaveBeenCalled();
  });

  it('explains how to allow the camera when permission is denied', async () => {
    const { device, service } = setup();
    device.pickImage.mockResolvedValue({ status: 'denied' });

    await expect(service.pickEvidencePhoto('camera')).rejects.toMatchObject({
      code: 'FORBIDDEN',
      retryable: false,
    });
  });

  it('rejects a photo that cannot be re-encoded, and still deletes the picker\'s copy', async () => {
    const { device, service } = setup();
    device.pickImage.mockResolvedValue({
      status: 'picked',
      value: { uri: 'file:///cache/broken.jpg', width: 800, height: 600 },
    });
    device.saveJpeg.mockRejectedValue(new Error('Could not decode'));

    await expect(service.pickEvidencePhoto()).rejects.toMatchObject({ code: 'FILE_REJECTED' });
    expect(device.deleteFile).toHaveBeenCalledWith('file:///cache/broken.jpg');
  });
});

describe('pickEvidenceDocument', () => {
  it('returns a picked PDF with its name and size', async () => {
    const { device, service } = setup();
    device.pickPdf.mockResolvedValue({
      status: 'picked',
      value: { uri: 'file:///cache/report.pdf', name: 'Soil report.pdf', sizeBytes: 52000, mimeType: 'application/pdf' },
    });

    await expect(service.pickEvidenceDocument()).resolves.toEqual({
      uri: 'file:///cache/report.pdf',
      kind: 'pdf',
      name: 'Soil report.pdf',
      sizeBytes: 52000,
      width: null,
      height: null,
    });
  });

  it.each([
    ['over 10 MB', { sizeBytes: MAX_EVIDENCE_FILE_BYTES + 1, mimeType: 'application/pdf' }, 'Files must be 10 MB or smaller.'],
    ['not a PDF', { sizeBytes: 1000, mimeType: 'image/png' }, 'This field takes PDF documents.'],
  ])('rejects a document %s and deletes its copy', async (_description, details, message) => {
    const { device, service } = setup();
    device.pickPdf.mockResolvedValue({
      status: 'picked',
      value: { uri: 'file:///cache/file', name: 'file', ...details },
    });

    await expect(service.pickEvidenceDocument()).rejects.toEqual({
      code: 'FILE_REJECTED',
      message,
      retryable: false,
    });
    expect(device.deleteFile).toHaveBeenCalledWith('file:///cache/file');
  });

  it('returns nothing when the farm cancels', async () => {
    const { device, service } = setup();
    device.pickPdf.mockResolvedValue({ status: 'canceled' });

    await expect(service.pickEvidenceDocument()).resolves.toBeNull();
  });
});

describe('uploadEvidenceFile', () => {
  it('prepares, uploads to staging with the token, finalizes, and deletes the copy', async () => {
    const { fake, device, service } = setup();

    await expect(service.uploadEvidenceFile(target, photo)).resolves.toEqual({
      uploadId: UPLOAD_ID,
      kind: 'jpeg',
    });
    expect(fake.functions.invoke).toHaveBeenCalledWith('evidence-upload/prepare', {
      body: {
        evidence_submission_id: SUBMISSION_ID,
        evidence_field_id: FIELD_ID,
        file_kind: 'jpeg',
        size_bytes: 2048,
      },
    });
    expect(fake.storage.from).toHaveBeenCalledWith('evidence-staging');
    expect(fake.bucket.uploadToSignedUrl).toHaveBeenCalledWith(
      `profile/${UPLOAD_ID}`,
      'upload-token',
      expect.any(ArrayBuffer),
      { contentType: 'image/jpeg' }
    );
    expect(fake.functions.invoke).toHaveBeenCalledWith('evidence-upload/finalize', {
      body: { evidence_submission_id: SUBMISSION_ID, evidence_field_id: FIELD_ID, upload_id: UPLOAD_ID },
    });
    expect(device.deleteFile).toHaveBeenCalledWith(photo.uri);
  });

  it('uploads a PDF as application/pdf', async () => {
    const { fake, service } = setup();

    await service.uploadEvidenceFile(target, { ...photo, kind: 'pdf', uri: 'file:///cache/report.pdf' });

    expect(fake.bucket.uploadToSignedUrl).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String),
      expect.any(ArrayBuffer),
      { contentType: 'application/pdf' }
    );
  });

  it.each([
    ['over 10 MB', MAX_EVIDENCE_FILE_BYTES + 1],
    ['empty', 0],
  ])('rejects a file that is %s without asking the server', async (_description, size) => {
    const { fake, device, service } = setup();
    device.readFile.mockResolvedValue(new ArrayBuffer(size));

    await expect(service.uploadEvidenceFile(target, photo)).rejects.toMatchObject({ code: 'FILE_REJECTED' });
    expect(fake.functions.invoke).not.toHaveBeenCalled();
  });

  it('passes on the server\'s refusal and keeps the picked file for another try', async () => {
    const { fake, device, service } = setup();
    fake.functions.invoke.mockResolvedValue(
      functionError({
        code: 'CAPACITY_REACHED',
        message: "You've already added 5 files here. Remove one to add another.",
      })
    );

    await expect(service.uploadEvidenceFile(target, photo)).rejects.toEqual({
      code: 'CAPACITY_REACHED',
      message: "You've already added 5 files here. Remove one to add another.",
      retryable: false,
    });
    expect(fake.bucket.uploadToSignedUrl).not.toHaveBeenCalled();
    expect(device.deleteFile).not.toHaveBeenCalled();
  });

  it('retries finalizing when the server is briefly unavailable, since it is safe to repeat', async () => {
    const { fake, wait, service } = setup();
    const succeed = fake.functions.invoke.getMockImplementation()!;
    let finalizeAttempts = 0;
    fake.functions.invoke.mockImplementation(async (name: string, options: unknown) => {
      if (name === 'evidence-upload/finalize' && finalizeAttempts++ < 2) {
        return unavailable();
      }

      return succeed(name, options);
    });

    await expect(service.uploadEvidenceFile(target, photo)).resolves.toMatchObject({ uploadId: UPLOAD_ID });
    expect(calls(fake, 'evidence-upload/finalize')).toHaveLength(3);
    expect(calls(fake, 'evidence-upload/prepare')).toHaveLength(1);
    expect(wait.mock.calls).toEqual(RETRY_DELAYS_MS.map((ms) => [ms]));
  });

  it('gives up after three attempts and reports the failure as retryable', async () => {
    const { fake, device, service } = setup();
    const succeed = fake.functions.invoke.getMockImplementation()!;
    fake.functions.invoke.mockImplementation(async (name: string, options: unknown) =>
      name === 'evidence-upload/finalize' ? unavailable() : succeed(name, options)
    );

    await expect(service.uploadEvidenceFile(target, photo)).rejects.toMatchObject({
      code: 'UNAVAILABLE',
      retryable: true,
    });
    expect(calls(fake, 'evidence-upload/finalize')).toHaveLength(3);
    expect(device.deleteFile).not.toHaveBeenCalled();
  });

  it('starts again from prepare once when the staged upload went missing', async () => {
    const { fake, service } = setup();
    const succeed = fake.functions.invoke.getMockImplementation()!;
    let finalizeAttempts = 0;
    fake.functions.invoke.mockImplementation(async (name: string, options: unknown) => {
      if (name === 'evidence-upload/finalize' && finalizeAttempts++ === 0) {
        return functionError({ code: 'NOT_FOUND' });
      }

      return succeed(name, options);
    });

    await expect(service.uploadEvidenceFile(target, photo)).resolves.toMatchObject({ uploadId: UPLOAD_ID });
    expect(calls(fake, 'evidence-upload/prepare')).toHaveLength(2);
    expect(fake.bucket.uploadToSignedUrl).toHaveBeenCalledTimes(2);
  });

  it('reports a missing upload if it goes missing again', async () => {
    const { fake, service } = setup();
    const succeed = fake.functions.invoke.getMockImplementation()!;
    fake.functions.invoke.mockImplementation(async (name: string, options: unknown) =>
      name === 'evidence-upload/finalize' ? functionError({ code: 'NOT_FOUND' }) : succeed(name, options)
    );

    await expect(service.uploadEvidenceFile(target, photo)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(calls(fake, 'evidence-upload/prepare')).toHaveLength(2);
  });

  it('passes on a file the server rejects after looking at it', async () => {
    const { fake, device, service } = setup();
    const succeed = fake.functions.invoke.getMockImplementation()!;
    fake.functions.invoke.mockImplementation(async (name: string, options: unknown) =>
      name === 'evidence-upload/finalize'
        ? functionError({ code: 'FILE_REJECTED', message: 'Photos must be no larger than 1000 × 1000 pixels.' })
        : succeed(name, options)
    );

    await expect(service.uploadEvidenceFile(target, photo)).rejects.toMatchObject({
      code: 'FILE_REJECTED',
      message: 'Photos must be no larger than 1000 × 1000 pixels.',
    });
    expect(calls(fake, 'evidence-upload/finalize')).toHaveLength(1);
    expect(device.deleteFile).not.toHaveBeenCalled();
  });

  it('retries the staging upload after a dropped connection, and accepts a file the first attempt sent', async () => {
    const { fake, service } = setup();
    fake.bucket.uploadToSignedUrl
      .mockResolvedValueOnce({ data: null, error: { name: 'StorageUnknownError', message: 'Network request failed' } })
      .mockResolvedValueOnce({
        data: null,
        error: { status: 409, statusCode: '409', code: 'ResourceAlreadyExists', message: 'The resource already exists' },
      });

    await expect(service.uploadEvidenceFile(target, photo)).resolves.toMatchObject({ uploadId: UPLOAD_ID });
    expect(fake.bucket.uploadToSignedUrl).toHaveBeenCalledTimes(2);
    expect(calls(fake, 'evidence-upload/finalize')).toHaveLength(1);
  });

  it('does not retry a staging upload that Storage refuses as too large', async () => {
    const { fake, service } = setup();
    fake.bucket.uploadToSignedUrl.mockResolvedValue({
      data: null,
      error: { status: 413, statusCode: '413', code: 'EntityTooLarge', message: 'Payload too large' },
    });

    await expect(service.uploadEvidenceFile(target, photo)).rejects.toMatchObject({ code: 'FILE_REJECTED' });
    expect(fake.bucket.uploadToSignedUrl).toHaveBeenCalledTimes(1);
    expect(calls(fake, 'evidence-upload/finalize')).toHaveLength(0);
  });

  it('treats a request that never reached the function as unavailable', async () => {
    const { fake, service } = setup();
    fake.functions.invoke.mockRejectedValue(new TypeError('Network request failed'));

    await expect(service.uploadEvidenceFile(target, photo)).rejects.toEqual({
      code: 'UNAVAILABLE',
      message: 'Uploads are temporarily unavailable. Please try again.',
      retryable: true,
    });
    expect(fake.functions.invoke).toHaveBeenCalledTimes(3);
  });

  it('rejects an unexpected response from prepare', async () => {
    const { fake, service } = setup();
    fake.functions.invoke.mockResolvedValue({ data: { upload_id: UPLOAD_ID }, error: null });

    await expect(service.uploadEvidenceFile(target, photo)).rejects.toMatchObject({ code: 'UNKNOWN' });
    expect(fake.bucket.uploadToSignedUrl).not.toHaveBeenCalled();
  });
});

describe('removeEvidenceFile', () => {
  const removal = { ...target, uploadId: UPLOAD_ID };

  it('asks the server to remove the file', async () => {
    const { fake, service } = setup();

    await expect(service.removeEvidenceFile(removal)).resolves.toBeUndefined();
    expect(fake.functions.invoke).toHaveBeenCalledWith('evidence-upload/remove', {
      body: { evidence_submission_id: SUBMISSION_ID, evidence_field_id: FIELD_ID, upload_id: UPLOAD_ID },
    });
  });

  it('retries when the server is briefly unavailable, since removing is safe to repeat', async () => {
    const { fake, service } = setup();
    fake.functions.invoke
      .mockResolvedValueOnce(unavailable())
      .mockResolvedValueOnce({ data: { upload_id: UPLOAD_ID }, error: null });

    await expect(service.removeEvidenceFile(removal)).resolves.toBeUndefined();
    expect(fake.functions.invoke).toHaveBeenCalledTimes(2);
  });

  it('passes on a refusal once the submission is under review, without retrying', async () => {
    const { fake, service } = setup();
    fake.functions.invoke.mockResolvedValue(
      functionError({
        code: 'INVALID_STATE_TRANSITION',
        message: 'Files can be removed only while the submission is a draft or needs more information.',
      })
    );

    await expect(service.removeEvidenceFile(removal)).rejects.toMatchObject({
      code: 'INVALID_STATE_TRANSITION',
    });
    expect(fake.functions.invoke).toHaveBeenCalledTimes(1);
  });

  it('reports an unreachable server with the removal message', async () => {
    const { fake, service } = setup();
    fake.functions.invoke.mockResolvedValue({ data: null, error: { name: 'FunctionsFetchError' } });

    await expect(service.removeEvidenceFile(removal)).rejects.toEqual({
      code: 'UNAVAILABLE',
      message: "Files can't be removed right now. Please try again.",
      retryable: true,
    });
  });
});

describe('listEvidenceFiles', () => {
  const row = (uploadId: string, fieldId: string, kind: string, sizeBytes: number | null) => ({
    evidence_field_id: fieldId,
    upload_id: uploadId,
    file_kind: kind,
    file_path: `farm/${SUBMISSION_ID}/${fieldId}/${uploadId}.${kind === 'jpeg' ? 'jpg' : 'pdf'}`,
    size_bytes: sizeBytes,
    created_at: '2026-11-08T11:00:00Z',
  });

  it('lists the files with five-minute links made with the user\'s own session', async () => {
    const { fake, service } = setup();
    const photoRow = row('u1', FIELD_ID, 'jpeg', 2048);
    const pdfRow = row('u2', 'field-2', 'pdf', null);
    fake.rpc.mockResolvedValue({ data: [photoRow, pdfRow], error: null });
    fake.bucket.createSignedUrls.mockResolvedValue({
      data: [
        { path: photoRow.file_path, signedUrl: 'https://example.test/signed/u1', signedURL: '', error: null },
        { path: pdfRow.file_path, signedUrl: 'https://example.test/signed/u2', signedURL: '', error: null },
      ],
      error: null,
    });

    const expiresAt = new Date(NOW.getTime() + VIEW_LINK_SECONDS * 1000).toISOString();
    await expect(service.listEvidenceFiles(SUBMISSION_ID)).resolves.toEqual([
      {
        fieldId: FIELD_ID,
        uploadId: 'u1',
        kind: 'jpeg',
        sizeBytes: 2048,
        createdAt: '2026-11-08T11:00:00Z',
        url: 'https://example.test/signed/u1',
        urlExpiresAt: expiresAt,
      },
      {
        fieldId: 'field-2',
        uploadId: 'u2',
        kind: 'pdf',
        sizeBytes: null,
        createdAt: '2026-11-08T11:00:00Z',
        url: 'https://example.test/signed/u2',
        urlExpiresAt: expiresAt,
      },
    ]);
    expect(fake.rpc).toHaveBeenCalledWith('evidence_files', { p_submission_id: SUBMISSION_ID });
    expect(fake.storage.from).toHaveBeenCalledWith('evidence');
    expect(fake.bucket.createSignedUrls).toHaveBeenCalledWith(
      [photoRow.file_path, pdfRow.file_path],
      300
    );
  });

  it('returns no files, and asks for no links, when there are none to see', async () => {
    const { fake, service } = setup();
    fake.rpc.mockResolvedValue({ data: [], error: null });

    await expect(service.listEvidenceFiles(SUBMISSION_ID)).resolves.toEqual([]);
    expect(fake.bucket.createSignedUrls).not.toHaveBeenCalled();
  });

  it('leaves a file without a link when one could not be made for it', async () => {
    const { fake, service } = setup();
    const photoRow = row('u1', FIELD_ID, 'jpeg', 2048);
    fake.rpc.mockResolvedValue({ data: [photoRow], error: null });
    fake.bucket.createSignedUrls.mockResolvedValue({
      data: [{ path: photoRow.file_path, signedUrl: null, signedURL: null, error: 'Either the object does not exist' }],
      error: null,
    });

    await expect(service.listEvidenceFiles(SUBMISSION_ID)).resolves.toMatchObject([
      { uploadId: 'u1', url: null },
    ]);
  });

  it.each([
    ['listing', 'rpc'],
    ['making the links', 'signing'],
  ] as const)('maps a failure while %s to the app\'s errors', async (_description, step) => {
    const { fake, service } = setup();

    if (step === 'rpc') {
      fake.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'permission denied' } });
    } else {
      fake.rpc.mockResolvedValue({ data: [row('u1', FIELD_ID, 'jpeg', 1)], error: null });
      fake.bucket.createSignedUrls.mockResolvedValue({
        data: null,
        error: { name: 'StorageApiError', message: 'Internal error', status: 500 },
      });
    }

    await expect(service.listEvidenceFiles(SUBMISSION_ID)).rejects.toMatchObject({
      code: step === 'rpc' ? 'FORBIDDEN' : 'UNAVAILABLE',
    });
  });
});

describe('discardPickedFile', () => {
  it('deletes the picked file\'s temporary copy', async () => {
    const { device, service } = setup();

    await service.discardPickedFile(photo);

    expect(device.deleteFile).toHaveBeenCalledWith(photo.uri);
  });
});
