import { createClient } from '@supabase/supabase-js';

import { deleteAccount, type DeleteAccountDependencies } from './handler.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Origin': '*',
};

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const unavailable = {
  error: {
    code: 'UNAVAILABLE',
    message: "Your account couldn't be deleted right now. Please try again.",
    retryable: true,
  },
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return jsonResponse(405, {
      error: {
        code: 'VALIDATION_FAILED',
        message: 'This endpoint accepts POST requests only.',
        retryable: false,
      },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
  const secretKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !publishableKey || !secretKey) {
    return jsonResponse(503, unavailable);
  }

  const authorization = request.headers.get('Authorization');
  const userClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: authorization ? { Authorization: authorization } : {} },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const serverClient = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const dependencies: DeleteAccountDependencies = {
    async getCaller() {
      const { data, error } = await userClient.auth.getUser();

      if (error || !data.user) {
        return null;
      }

      return { id: data.user.id, email: data.user.email ?? null };
    },

    // A sign-in of its own, apart from the caller's session, which it then
    // ends. Only a wrong password answers false.
    async checkPassword({ userId, email, password }) {
      const passwordClient = createClient(supabaseUrl, publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await passwordClient.auth.signInWithPassword({ email, password });

      if (error) {
        if (error.code === 'invalid_credentials') {
          return false;
        }

        throw error;
      }

      try {
        await passwordClient.auth.signOut({ scope: 'local' });
      } catch {
        // Deleting the login ends it anyway.
      }

      return data.user?.id === userId;
    },

    async deleteAccountData(profileId) {
      const { error } = await serverClient.rpc('delete_account', { p_profile_id: profileId });

      if (error) {
        throw error;
      }
    },

    async deleteLogin(userId) {
      const { error } = await serverClient.auth.admin.deleteUser(userId);

      if (error) {
        throw error;
      }
    },
  };

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    body = null;
  }

  const result = await deleteAccount(body, authorization, dependencies);
  return jsonResponse(result.status, result.body);
});
