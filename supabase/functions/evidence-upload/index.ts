import { createClient } from '@supabase/supabase-js';

import {
  finalizeUpload,
  prepareUpload,
  removeFile,
  type EvidenceUploadDependencies,
  type EvidenceUploadResult,
} from './handler.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

const STAGING_BUCKET = 'evidence-staging';
const EVIDENCE_BUCKET = 'evidence';

const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Origin': '*',
};

// Responses carry upload tokens, so nothing here logs requests or responses.
function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function errorResponse(status: number, code: string, message: string, retryable = false) {
  return jsonResponse(status, { error: { code, message, retryable } });
}

function isNotFound(error: unknown): boolean {
  const value = error as { status?: number; statusCode?: string } | null;
  return value?.status === 404 || value?.statusCode === '404';
}

const actions = {
  prepare: prepareUpload,
  finalize: finalizeUpload,
  remove: removeFile,
} as const;

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Called as /evidence-upload/prepare, /evidence-upload/finalize, or
  // /evidence-upload/remove.
  const action = new URL(request.url).pathname.split('/').pop();

  if (action !== 'prepare' && action !== 'finalize' && action !== 'remove') {
    return errorResponse(404, 'NOT_FOUND', 'Unknown evidence upload action.');
  }

  if (request.method !== 'POST') {
    return errorResponse(405, 'VALIDATION_FAILED', 'This endpoint accepts POST requests only.');
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
  const secretKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !publishableKey || !secretKey) {
    return errorResponse(
      503,
      'UNAVAILABLE',
      'Evidence files are temporarily unavailable. Please try again.',
      true
    );
  }

  const authorization = request.headers.get('Authorization');
  // Checks run as the caller, so the database sees who's asking.
  const userClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: authorization ? { Authorization: authorization } : {} },
    auth: { persistSession: false },
  });
  // Staging can't be read with the caller's session, and only the server
  // writes to or deletes from the final bucket.
  const serverClient = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false },
  });

  const dependencies: EvidenceUploadDependencies = {
    async getCaller() {
      const { data, error } = await userClient.auth.getUser();

      if (error || !data.user) {
        return null;
      }

      return { id: data.user.id };
    },

    async checkUpload({ submissionId, fieldId, uploadId }) {
      const { data, error } = await userClient
        .rpc('check_evidence_upload', {
          p_submission_id: submissionId,
          p_field_id: fieldId,
          ...(uploadId ? { p_upload_id: uploadId } : {}),
        })
        .single();

      if (error || !data) {
        throw error ?? new Error('The upload check returned nothing.');
      }

      const row = data as { folder: string; file_kind: 'jpeg' | 'pdf'; stored: boolean };
      return { folder: row.folder, fileKind: row.file_kind, stored: row.stored };
    },

    async createUploadToken(stagingPath) {
      const { data, error } = await serverClient.storage
        .from(STAGING_BUCKET)
        .createSignedUploadUrl(stagingPath);

      if (error || !data) {
        throw error ?? new Error('No upload token was issued.');
      }

      return data.token;
    },

    async readStagingFile(stagingPath) {
      const { data, error } = await serverClient.storage
        .from(STAGING_BUCKET)
        .download(stagingPath);

      if (error) {
        if (isNotFound(error)) {
          return null;
        }

        throw error;
      }

      return new Uint8Array(await data.arrayBuffer());
    },

    async storeEvidenceFile(path, bytes, kind) {
      const { error } = await serverClient.storage.from(EVIDENCE_BUCKET).upload(path, bytes, {
        contentType: kind === 'jpeg' ? 'image/jpeg' : 'application/pdf',
        upsert: false,
      });

      if (error) {
        throw error;
      }
    },

    async deleteStagingFile(stagingPath) {
      const { error } = await serverClient.storage.from(STAGING_BUCKET).remove([stagingPath]);

      if (error) {
        throw error;
      }
    },

    async checkRemoval({ submissionId, fieldId, uploadId }) {
      const { data, error } = await userClient
        .rpc('check_evidence_removal', {
          p_submission_id: submissionId,
          p_field_id: fieldId,
          p_upload_id: uploadId,
        })
        .single();

      if (error || !data) {
        throw error ?? new Error('The removal check returned nothing.');
      }

      const row = data as { file_path: string; present: boolean };
      return { filePath: row.file_path, present: row.present };
    },

    async deleteEvidenceFile(path) {
      const { error } = await serverClient.storage.from(EVIDENCE_BUCKET).remove([path]);

      if (error) {
        throw error;
      }
    },

    newUploadId: () => crypto.randomUUID(),
    now: () => new Date(),
  };

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return errorResponse(400, 'VALIDATION_FAILED', 'Please check the upload details.');
  }

  const result: EvidenceUploadResult = await actions[action](body, authorization, dependencies);
  return jsonResponse(result.status, result.body);
});
