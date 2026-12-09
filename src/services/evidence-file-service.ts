import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError, mapFunctionError } from '@/services/errors';
import {
  expoEvidenceDevice,
  type DeviceImage,
  type EvidenceDevice,
  type PhotoSource,
} from '@/services/evidence-device';

// Evidence files for a submission's photo and PDF fields (api.md §7): picking
// and preparing them on the device, uploading them through the
// evidence-upload function, listing them with short-lived links, and removing
// them. The server checks everything again; the checks here only give the
// farm an answer sooner.

export type { PhotoSource } from '@/services/evidence-device';

export type EvidenceFileKind = 'jpeg' | 'pdf';

// A photo or PDF picked on the device and ready to upload. Its file is a
// temporary copy, deleted once it's uploaded or discarded.
export interface PickedEvidenceFile {
  uri: string;
  kind: EvidenceFileKind;
  // The PDF's file name, for showing before it's uploaded.
  name: string | null;
  sizeBytes: number | null;
  width: number | null;
  height: number | null;
}

export interface EvidenceFileTarget {
  submissionId: string;
  fieldId: string;
}

export interface UploadedEvidenceFile {
  uploadId: string;
  kind: EvidenceFileKind;
}

// A stored evidence file, with a link to open it until urlExpiresAt. The link
// is null if one couldn't be made for this file.
export interface EvidenceFile {
  fieldId: string;
  uploadId: string;
  kind: EvidenceFileKind;
  sizeBytes: number | null;
  createdAt: string;
  url: string | null;
  urlExpiresAt: string;
}

export const MAX_EVIDENCE_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_PHOTO_SIDE = 1000;
// Links to evidence files last five minutes (security.md).
export const VIEW_LINK_SECONDS = 5 * 60;
// A link this close to expiring is fetched again before it's opened.
export const LINK_REFRESH_MARGIN_MS = 15_000;

// Whether a file's link is missing or about to expire, so it should be listed
// again (listEvidenceFiles) before opening.
export function needsFreshLink(file: Pick<EvidenceFile, 'url' | 'urlExpiresAt'>, now: number = Date.now()): boolean {
  return !file.url || Date.parse(file.urlExpiresAt) - now < LINK_REFRESH_MARGIN_MS;
}

// Waits between attempts at a request that failed for a reason that might
// pass, such as a dropped connection.
export const RETRY_DELAYS_MS = [500, 1500];

type EvidenceFileServiceClient = {
  functions: Pick<typeof supabase.functions, 'invoke'>;
  rpc: typeof supabase.rpc;
  storage: Pick<typeof supabase.storage, 'from'>;
};

export interface EvidenceFileServiceOptions {
  wait?: (ms: number) => Promise<void>;
  now?: () => Date;
}

const UPLOAD_UNAVAILABLE = 'Uploads are temporarily unavailable. Please try again.';
const REMOVE_UNAVAILABLE = "Files can't be removed right now. Please try again.";

const fileTooLarge: AppError = {
  code: 'FILE_REJECTED',
  message: 'Files must be 10 MB or smaller.',
  retryable: false,
};

const unexpectedResponse: AppError = {
  code: 'UNKNOWN',
  message: 'Something went wrong. Please try again.',
  retryable: false,
};

// The size that fits an image within MAX_PHOTO_SIDE on both sides, keeping its
// shape, or null if it already fits.
export function fitWithin(
  width: number,
  height: number,
  maxSide = MAX_PHOTO_SIDE
): { width: number; height: number } | null {
  if (width <= maxSide && height <= maxSide) {
    return null;
  }

  const scale = maxSide / Math.max(width, height);
  return {
    width: Math.min(maxSide, Math.max(1, Math.round(width * scale))),
    height: Math.min(maxSide, Math.max(1, Math.round(height * scale))),
  };
}

const defaultWait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function readString(value: unknown, key: string): string | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }

  const field = (value as Record<string, unknown>)[key];
  return typeof field === 'string' && field.length > 0 ? field : null;
}

function readKind(value: unknown): EvidenceFileKind | null {
  return value === 'jpeg' || value === 'pdf' ? value : null;
}

function isRetryable(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as Partial<AppError>).code === 'UNAVAILABLE' &&
    (error as Partial<AppError>).retryable === true
  );
}

// Storage's errors when uploading to staging with the token from prepare.
function mapStagingError(error: unknown): AppError {
  const value = (typeof error === 'object' && error !== null ? error : {}) as {
    status?: unknown;
    code?: unknown;
  };

  if (value.status === 413 || value.code === 'EntityTooLarge') {
    return fileTooLarge;
  }

  if (value.status === 415 || value.code === 'InvalidMimeType') {
    return {
      code: 'FILE_REJECTED',
      message: 'Only JPEG photos and PDF documents can be uploaded.',
      retryable: false,
    };
  }

  // No status means the request didn't get an answer, such as a dropped
  // connection.
  if (typeof value.status !== 'number' || value.status >= 500) {
    return { code: 'UNAVAILABLE', message: UPLOAD_UNAVAILABLE, retryable: true };
  }

  return mapError(error);
}

function isAlreadyUploaded(error: unknown): boolean {
  const value = (typeof error === 'object' && error !== null ? error : {}) as {
    status?: unknown;
    code?: unknown;
  };

  return value.status === 409 || value.code === 'ResourceAlreadyExists';
}

export function createEvidenceFileService(
  client: EvidenceFileServiceClient,
  device: EvidenceDevice,
  options: EvidenceFileServiceOptions = {}
) {
  const wait = options.wait ?? defaultWait;
  const now = options.now ?? (() => new Date());

  // Repeats a request that failed for a reason that might pass.
  async function withRetry<T>(request: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await request();
      } catch (error) {
        if (attempt >= RETRY_DELAYS_MS.length || !isRetryable(error)) {
          throw error;
        }

        await wait(RETRY_DELAYS_MS[attempt]);
      }
    }
  }

  async function invokeEvidenceUpload(
    action: 'prepare' | 'finalize' | 'remove',
    body: Record<string, unknown>,
    unavailableMessage: string
  ): Promise<unknown> {
    let result;

    try {
      result = await client.functions.invoke(`evidence-upload/${action}`, { body });
    } catch {
      throw { code: 'UNAVAILABLE', message: unavailableMessage, retryable: true } satisfies AppError;
    }

    if (result.error) {
      throw await mapFunctionError(result.error, unavailableMessage);
    }

    return result.data;
  }

  // Re-encodes a picked image as a JPEG within 1000 × 1000 and deletes the
  // picker's copy. If the picker didn't report the size, or reported it
  // before rotating the photo, the saved copy's size decides a second pass.
  async function toEvidencePhoto(image: DeviceImage): Promise<PickedEvidenceFile> {
    let saved: DeviceImage | null = null;

    try {
      saved = await device.saveJpeg(image, fitWithin(image.width, image.height));
      const resize = fitWithin(saved.width, saved.height);

      if (resize) {
        const larger: DeviceImage = saved;
        saved = await device.saveJpeg(larger, resize);

        if (larger.uri !== saved.uri) {
          await device.deleteFile(larger.uri);
        }
      }
    } catch {
      throw {
        code: 'FILE_REJECTED',
        message: "This photo couldn't be prepared. Please choose another.",
        retryable: false,
      } satisfies AppError;
    } finally {
      if (saved?.uri !== image.uri) {
        await device.deleteFile(image.uri);
      }
    }

    return {
      uri: saved.uri,
      kind: 'jpeg',
      name: null,
      sizeBytes: null,
      width: saved.width,
      height: saved.height,
    };
  }

  // Picks a photo from the library or takes one with the camera. Returns null
  // if the farm cancels.
  async function pickEvidencePhoto(source: PhotoSource = 'library'): Promise<PickedEvidenceFile | null> {
    let picked;

    try {
      picked = await device.pickImage(source);
    } catch {
      throw {
        code: 'UNKNOWN',
        message: "The photo couldn't be opened. Please try again.",
        retryable: false,
      } satisfies AppError;
    }

    if (picked.status === 'canceled') {
      return null;
    }

    if (picked.status === 'denied') {
      throw {
        code: 'FORBIDDEN',
        message: 'Allow Wundergrow to use the camera in your device settings to take a photo.',
        retryable: false,
      } satisfies AppError;
    }

    return toEvidencePhoto(picked.value);
  }

  // Picks a PDF. Returns null if the farm cancels.
  async function pickEvidenceDocument(): Promise<PickedEvidenceFile | null> {
    let picked;

    try {
      picked = await device.pickPdf();
    } catch {
      throw {
        code: 'UNKNOWN',
        message: "The document couldn't be opened. Please try again.",
        retryable: false,
      } satisfies AppError;
    }

    if (picked.status !== 'picked') {
      return null;
    }

    const document = picked.value;

    if (document.mimeType !== null && document.mimeType !== 'application/pdf') {
      await device.deleteFile(document.uri);
      throw {
        code: 'FILE_REJECTED',
        message: 'This field takes PDF documents.',
        retryable: false,
      } satisfies AppError;
    }

    if (document.sizeBytes !== null && document.sizeBytes > MAX_EVIDENCE_FILE_BYTES) {
      await device.deleteFile(document.uri);
      throw fileTooLarge;
    }

    return {
      uri: document.uri,
      kind: 'pdf',
      name: document.name,
      sizeBytes: document.sizeBytes,
      width: null,
      height: null,
    };
  }

  // Deletes a picked file's temporary copy without uploading it.
  async function discardPickedFile(file: PickedEvidenceFile): Promise<void> {
    await device.deleteFile(file.uri);
  }

  async function uploadToStaging(path: string, token: string, bytes: ArrayBuffer, kind: EvidenceFileKind) {
    await withRetry(async () => {
      let result;

      try {
        result = await client.storage.from('evidence-staging').uploadToSignedUrl(path, token, bytes, {
          contentType: kind === 'jpeg' ? 'image/jpeg' : 'application/pdf',
        });
      } catch (error) {
        throw mapStagingError(error);
      }

      // A retry finds the file the first attempt already sent.
      if (result.error && !isAlreadyUploaded(result.error)) {
        throw mapStagingError(result.error);
      }
    });
  }

  // Uploads a picked file to a photo or PDF field, and deletes its temporary
  // copy once it's stored. The server checks the file and the submission
  // again, and its errors (such as FILE_REJECTED or CAPACITY_REACHED) are
  // passed on as they are. On a failure, the picked file is kept so the farm
  // can try again.
  async function uploadEvidenceFile(
    target: EvidenceFileTarget,
    file: PickedEvidenceFile
  ): Promise<UploadedEvidenceFile> {
    let bytes: ArrayBuffer;

    try {
      bytes = await device.readFile(file.uri);
    } catch {
      throw {
        code: 'FILE_REJECTED',
        message: "This file couldn't be read. Please choose it again.",
        retryable: false,
      } satisfies AppError;
    }

    if (bytes.byteLength === 0) {
      throw {
        code: 'FILE_REJECTED',
        message: "This file couldn't be read. Please choose it again.",
        retryable: false,
      } satisfies AppError;
    }

    if (bytes.byteLength > MAX_EVIDENCE_FILE_BYTES) {
      throw fileTooLarge;
    }

    const request = {
      evidence_submission_id: target.submissionId,
      evidence_field_id: target.fieldId,
    };

    // A second round starts again from prepare, if the staged upload went
    // missing before it was finalized.
    for (let round = 0; ; round += 1) {
      const prepared = await withRetry(() =>
        invokeEvidenceUpload(
          'prepare',
          { ...request, file_kind: file.kind, size_bytes: bytes.byteLength },
          UPLOAD_UNAVAILABLE
        )
      );
      const uploadId = readString(prepared, 'upload_id');
      const path = readString(prepared, 'path');
      const token = readString(prepared, 'token');

      if (!uploadId || !path || !token) {
        throw unexpectedResponse;
      }

      await uploadToStaging(path, token, bytes, file.kind);

      let finalized: unknown;

      try {
        // Finalizing is safe to repeat: a retry of a stored upload succeeds.
        finalized = await withRetry(() =>
          invokeEvidenceUpload('finalize', { ...request, upload_id: uploadId }, UPLOAD_UNAVAILABLE)
        );
      } catch (error) {
        if (round === 0 && (error as Partial<AppError>)?.code === 'NOT_FOUND') {
          continue;
        }

        throw error;
      }

      const kind = readKind(
        typeof finalized === 'object' && finalized !== null
          ? (finalized as Record<string, unknown>).file_kind
          : null
      );

      if (!kind) {
        throw unexpectedResponse;
      }

      await device.deleteFile(file.uri);
      return { uploadId, kind };
    }
  }

  // Removes one of the farm's files while the submission is a draft or needs
  // clarification. Removing a file that's already gone succeeds.
  async function removeEvidenceFile(
    target: EvidenceFileTarget & { uploadId: string }
  ): Promise<void> {
    await withRetry(() =>
      invokeEvidenceUpload(
        'remove',
        {
          evidence_submission_id: target.submissionId,
          evidence_field_id: target.fieldId,
          upload_id: target.uploadId,
        },
        REMOVE_UNAVAILABLE
      )
    );
  }

  // The submission's files that the signed-in user can open, by field and
  // then oldest first, each with a link that lasts five minutes. Call it
  // again for fresh links.
  async function listEvidenceFiles(submissionId: string): Promise<EvidenceFile[]> {
    let listed;

    try {
      listed = await client.rpc('evidence_files', { p_submission_id: submissionId });
    } catch (error) {
      throw mapError(error);
    }

    if (listed.error) {
      throw mapError(listed.error);
    }

    const rows = (listed.data ?? []).flatMap((row) => {
      const kind = readKind(row.file_kind);
      return kind ? [{ ...row, kind }] : [];
    });

    if (rows.length === 0) {
      return [];
    }

    // Taken before the links are made, so a link never outlives it.
    const urlExpiresAt = new Date(now().getTime() + VIEW_LINK_SECONDS * 1000).toISOString();
    let signed;

    try {
      signed = await client.storage
        .from('evidence')
        .createSignedUrls(
          rows.map((row) => row.file_path),
          VIEW_LINK_SECONDS
        );
    } catch (error) {
      throw mapError(error);
    }

    if (signed.error) {
      throw mapError(signed.error);
    }

    const links = new Map(
      (signed.data ?? []).flatMap((entry) =>
        entry.path && entry.signedUrl && !entry.error ? [[entry.path, entry.signedUrl] as const] : []
      )
    );

    return rows.map((row) => ({
      fieldId: row.evidence_field_id,
      uploadId: row.upload_id,
      kind: row.kind,
      // The generated type says it's always a number, but it can be null.
      sizeBytes: typeof row.size_bytes === 'number' ? row.size_bytes : null,
      createdAt: row.created_at,
      url: links.get(row.file_path) ?? null,
      urlExpiresAt,
    }));
  }

  return {
    pickEvidencePhoto,
    pickEvidenceDocument,
    discardPickedFile,
    uploadEvidenceFile,
    removeEvidenceFile,
    listEvidenceFiles,
  };
}

const defaultEvidenceFileService = createEvidenceFileService(supabase, expoEvidenceDevice);

export const {
  pickEvidencePhoto,
  pickEvidenceDocument,
  discardPickedFile,
  uploadEvidenceFile,
  removeEvidenceFile,
  listEvidenceFiles,
} = defaultEvidenceFileService;
