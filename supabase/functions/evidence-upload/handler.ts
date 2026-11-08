// Evidence uploads (api.md §7.1 and §7.2). Preparing checks the request and
// issues a token for one upload to the farm's staging folder; finalizing
// checks the uploaded file's contents and stores it in the final bucket.
// The database refuses a file that breaks the rules at the moment it's
// stored (the evidence_upload migration), so these checks give the farm a
// clear answer early, and the database has the last word.
import {
  inspectEvidenceFile,
  MAX_FILE_BYTES,
  type EvidenceFileKind,
  type FileRejection,
} from './file-check.ts';

// Supabase's signed upload links last two hours. It's a project-wide Storage
// setting, not something a link can set (docs/dependencies.md).
export const UPLOAD_LINK_LIFETIME_MS = 2 * 60 * 60 * 1000;

export interface UploadTarget {
  // The field's folder in the final bucket, ending in a slash.
  folder: string;
  // The kind of file the field takes.
  fileKind: EvidenceFileKind;
  // Whether this upload is already stored there (a retried finalize).
  stored: boolean;
}

export interface EvidenceUploadDependencies {
  getCaller(authorization: string): Promise<{ id: string } | null>;
  // check_evidence_upload, run as the caller. Throws the database error.
  checkUpload(input: {
    submissionId: string;
    fieldId: string;
    uploadId?: string;
  }): Promise<UploadTarget>;
  createUploadToken(stagingPath: string): Promise<string>;
  // Null when there's no file at that path.
  readStagingFile(stagingPath: string): Promise<Uint8Array | null>;
  storeEvidenceFile(
    path: string,
    bytes: Uint8Array,
    kind: EvidenceFileKind
  ): Promise<void>;
  deleteStagingFile(stagingPath: string): Promise<void>;
  newUploadId(): string;
  now(): Date;
}

export interface EvidenceUploadResult {
  status: number;
  body: Record<string, unknown>;
}

type ApiErrorCode =
  | 'AUTH_REQUIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_FAILED'
  | 'CAPACITY_REACHED'
  | 'INVALID_STATE_TRANSITION'
  | 'FILE_REJECTED'
  | 'UNAVAILABLE';

function failure(
  status: number,
  code: ApiErrorCode,
  message: string,
  retryable = false
): EvidenceUploadResult {
  return { status, body: { error: { code, message, retryable } } };
}

const authRequired = () => failure(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
const invalidRequest = () =>
  failure(400, 'VALIDATION_FAILED', 'Please check the upload details.');
const unavailable = () =>
  failure(503, 'UNAVAILABLE', 'Uploads are temporarily unavailable. Please try again.', true);

const rejectionMessages: Record<FileRejection | `wrong_kind_${EvidenceFileKind}`, string> = {
  unsupported: 'Only JPEG photos and PDF documents can be uploaded.',
  too_large: 'Files must be 10 MB or smaller.',
  image_too_large: 'Photos must be no larger than 1000 × 1000 pixels.',
  wrong_kind_jpeg: 'This field takes JPEG photos.',
  wrong_kind_pdf: 'This field takes PDF documents.',
};

function fileRejected(reason: keyof typeof rejectionMessages): EvidenceUploadResult {
  return failure(422, 'FILE_REJECTED', rejectionMessages[reason]);
}

function errorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return undefined;
  }

  return typeof error.code === 'string' ? error.code : undefined;
}

// check_evidence_upload's errors. A missing submission and another farm's
// look the same, so the response doesn't reveal which records exist.
function mapCheckError(error: unknown): EvidenceUploadResult {
  switch (errorCode(error)) {
    case '42501':
      return failure(403, 'FORBIDDEN', "You can't add files to this submission.");
    case '22023':
      return failure(400, 'VALIDATION_FAILED', "This answer doesn't take files.");
    case '55000':
      return failure(
        409,
        'INVALID_STATE_TRANSITION',
        'Files can be added only while the submission is a draft or needs more information.'
      );
    case '54000':
      return failure(
        409,
        'CAPACITY_REACHED',
        "You've already added 5 files here. Remove one to add another."
      );
    default:
      return unavailable();
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Returns the ID in the lowercase form used in storage paths, or null.
function readUuid(value: unknown): string | null {
  return typeof value === 'string' && UUID_PATTERN.test(value) ? value.toLowerCase() : null;
}

function readObject(input: unknown): Record<string, unknown> | null {
  return typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : null;
}

async function authenticate(
  authorization: string | null,
  dependencies: EvidenceUploadDependencies
): Promise<{ id: string } | null> {
  if (!authorization) {
    return null;
  }

  try {
    return await dependencies.getCaller(authorization);
  } catch {
    return null;
  }
}

export async function prepareUpload(
  input: unknown,
  authorization: string | null,
  dependencies: EvidenceUploadDependencies
): Promise<EvidenceUploadResult> {
  const caller = await authenticate(authorization, dependencies);

  if (!caller) {
    return authRequired();
  }

  const value = readObject(input);
  const submissionId = readUuid(value?.evidence_submission_id);
  const fieldId = readUuid(value?.evidence_field_id);
  const fileKind = value?.file_kind;
  const sizeBytes = value?.size_bytes;

  if (
    !submissionId ||
    !fieldId ||
    (fileKind !== 'jpeg' && fileKind !== 'pdf') ||
    typeof sizeBytes !== 'number' ||
    !Number.isInteger(sizeBytes) ||
    sizeBytes <= 0
  ) {
    return invalidRequest();
  }

  if (sizeBytes > MAX_FILE_BYTES) {
    return fileRejected('too_large');
  }

  let target: UploadTarget;

  try {
    target = await dependencies.checkUpload({ submissionId, fieldId });
  } catch (error) {
    return mapCheckError(error);
  }

  if (target.fileKind !== fileKind) {
    return fileRejected(`wrong_kind_${target.fileKind}`);
  }

  const uploadId = dependencies.newUploadId();
  const path = `${caller.id}/${uploadId}`;
  // Taken before the token is issued, so the token never outlives it.
  const expiresAt = new Date(dependencies.now().getTime() + UPLOAD_LINK_LIFETIME_MS);
  let token: string;

  try {
    token = await dependencies.createUploadToken(path);
  } catch {
    return unavailable();
  }

  return {
    status: 200,
    body: { upload_id: uploadId, path, token, expires_at: expiresAt.toISOString() },
  };
}

export async function finalizeUpload(
  input: unknown,
  authorization: string | null,
  dependencies: EvidenceUploadDependencies
): Promise<EvidenceUploadResult> {
  const caller = await authenticate(authorization, dependencies);

  if (!caller) {
    return authRequired();
  }

  const value = readObject(input);
  const uploadId = readUuid(value?.upload_id);
  const submissionId = readUuid(value?.evidence_submission_id);
  const fieldId = readUuid(value?.evidence_field_id);

  if (!uploadId || !submissionId || !fieldId) {
    return invalidRequest();
  }

  // The staging path comes from the session, so a farm can only finalize
  // its own uploads.
  const stagingPath = `${caller.id}/${uploadId}`;

  // A file that can't be accepted is removed from staging. A failure that
  // might pass on a retry leaves it there; abandoned uploads are cleaned up
  // separately.
  async function refuse(result: EvidenceUploadResult): Promise<EvidenceUploadResult> {
    const error = result.body.error as { retryable: boolean };

    if (!error.retryable) {
      try {
        await dependencies.deleteStagingFile(stagingPath);
      } catch {
        // Cleanup of abandoned uploads removes it later.
      }
    }

    return result;
  }

  async function accept(kind: EvidenceFileKind): Promise<EvidenceUploadResult> {
    try {
      await dependencies.deleteStagingFile(stagingPath);
    } catch {
      // The file is stored; cleanup of abandoned uploads removes the copy.
    }

    return { status: 200, body: { upload_id: uploadId, file_kind: kind } };
  }

  let target: UploadTarget;

  try {
    target = await dependencies.checkUpload({ submissionId, fieldId, uploadId });
  } catch (error) {
    return refuse(mapCheckError(error));
  }

  if (target.stored) {
    return accept(target.fileKind);
  }

  let bytes: Uint8Array | null;

  try {
    bytes = await dependencies.readStagingFile(stagingPath);
  } catch {
    return unavailable();
  }

  if (!bytes) {
    return failure(404, 'NOT_FOUND', 'The upload was not found. Please choose the file again.');
  }

  const inspection = inspectEvidenceFile(bytes);

  if (!inspection.ok) {
    return refuse(fileRejected(inspection.reason));
  }

  if (inspection.kind !== target.fileKind) {
    return refuse(fileRejected(`wrong_kind_${target.fileKind}`));
  }

  const extension = target.fileKind === 'jpeg' ? 'jpg' : 'pdf';

  try {
    await dependencies.storeEvidenceFile(
      `${target.folder}${uploadId}.${extension}`,
      bytes,
      target.fileKind
    );
  } catch {
    // The database refuses the file if the farm submitted or the field
    // filled up since the check, and a simultaneous retry may have stored it
    // already. Check again to tell which.
    let recheck: UploadTarget;

    try {
      recheck = await dependencies.checkUpload({ submissionId, fieldId, uploadId });
    } catch (error) {
      return refuse(mapCheckError(error));
    }

    return recheck.stored ? accept(recheck.fileKind) : unavailable();
  }

  return accept(target.fileKind);
}
