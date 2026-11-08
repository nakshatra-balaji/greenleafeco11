import { createClient } from '@supabase/supabase-js';

import {
  matchesBearer,
  runCleanup,
  type CleanupBucket,
  type EvidenceCleanupDependencies,
} from './handler.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

const listings: Record<CleanupBucket, string> = {
  'evidence-staging': 'expired_staging_uploads',
  evidence: 'orphaned_evidence_files',
};

// Responses carry counts only: no file paths, keys, or file contents.
function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// Called by the database's hourly schedule (request_evidence_cleanup), not
// by the app.
Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return jsonResponse(405, {
      error: { code: 'VALIDATION_FAILED', message: 'This endpoint accepts POST requests only.', retryable: false },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const secretKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !secretKey) {
    return jsonResponse(503, {
      error: { code: 'UNAVAILABLE', message: 'Cleanup is temporarily unavailable.', retryable: true },
    });
  }

  const serverClient = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false },
  });

  const dependencies: EvidenceCleanupDependencies = {
    isScheduler: (authorization) => matchesBearer(authorization, secretKey),

    async listFiles(bucket, limit) {
      const { data, error } = await serverClient.rpc(listings[bucket], { p_limit: limit });

      if (error) {
        throw error;
      }

      return ((data ?? []) as { file_path: string }[]).map((row) => row.file_path);
    },

    async removeFiles(bucket, paths) {
      const { data, error } = await serverClient.storage.from(bucket).remove(paths);

      if (error) {
        throw error;
      }

      return data?.length ?? 0;
    },
  };

  const result = await runCleanup(request.headers.get('Authorization'), dependencies);
  return jsonResponse(result.status, result.body);
});
