import { createClient } from '@supabase/supabase-js';

import {
  inviteUser,
  type InvitationRecord,
  type InviteUserDependencies,
} from './handler.ts';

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
  const acceptInvitationUrl = Deno.env.get('ACCEPT_INVITATION_URL') ??
    'http://localhost:8081/accept-invite';

  if (!supabaseUrl || !publishableKey || !secretKey) {
    return jsonResponse(503, {
      error: {
        code: 'UNAVAILABLE',
        message: 'Invitations are temporarily unavailable. Please try again.',
        retryable: true,
      },
    });
  }

  const authorization = request.headers.get('Authorization');
  const userClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: authorization ? { Authorization: authorization } : {} },
    auth: { persistSession: false },
  });
  const serverClient = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false },
  });

  const dependencies: InviteUserDependencies = {
    async getCaller() {
      const { data, error } = await userClient.auth.getUser();

      if (error || !data.user) {
        return null;
      }

      return { id: data.user.id };
    },

    async getCallerRole(callerId) {
      const { data, error } = await userClient
        .from('profiles')
        .select('role')
        .eq('id', callerId)
        .maybeSingle();

      if (error) {
        throw error;
      }

      return data?.role ?? null;
    },

    async getInvitation(email) {
      const { data, error } = await serverClient
        .from('invitations')
        .select('id, email, role, name, invited_by, expires_at, accepted_at, revoked_at')
        .eq('email', email)
        .maybeSingle();

      if (error) {
        throw error;
      }

      return data as InvitationRecord | null;
    },

    async prepareInvitation({ email, role, name, invitedBy }) {
      const { data, error } = await serverClient.rpc('prepare_invitation', {
        p_email: email,
        p_role: role,
        p_name: name,
        p_invited_by: invitedBy,
      });

      if (error || !data) {
        throw error ?? new Error('Invitation preparation returned no record.');
      }

      return data as InvitationRecord;
    },

    // Supabase creates the account, or reuses the never-used one on a
    // re-send, and emails the link through the project's email settings.
    async sendInvitationEmail({ email, invitationId }) {
      const { error } = await serverClient.auth.admin.inviteUserByEmail(email, {
        redirectTo: acceptInvitationUrl,
        data: { invitation_id: invitationId },
      });

      if (error) {
        throw error;
      }
    },

    // The same link, returned instead of emailed, for the administrator to
    // pass on.
    async generateInviteLink({ email, invitationId }) {
      const { data, error } = await serverClient.auth.admin.generateLink({
        type: 'invite',
        email,
        options: {
          redirectTo: acceptInvitationUrl,
          data: { invitation_id: invitationId },
        },
      });
      const inviteLink = data.properties?.action_link;

      if (error || !inviteLink) {
        throw error ?? new Error('Invitation link generation returned no link.');
      }

      return inviteLink;
    },

    async rollbackInvitation(invitationId, previousInvitation) {
      if (!previousInvitation) {
        const { error } = await serverClient
          .from('invitations')
          .delete()
          .eq('id', invitationId);

        if (error) {
          throw error;
        }

        return;
      }

      // A re-send also changed the never-used login's role and name, so the
      // database restores both together.
      const { error } = await serverClient.rpc('restore_invitation', {
        p_invitation_id: invitationId,
        p_role: previousInvitation.role,
        p_name: previousInvitation.name,
        p_invited_by: previousInvitation.invited_by,
        p_expires_at: previousInvitation.expires_at,
        p_accepted_at: previousInvitation.accepted_at,
        p_revoked_at: previousInvitation.revoked_at,
      });

      if (error) {
        throw error;
      }
    },

    async revokeInvitation({ invitationId, revokedBy }) {
      const { data, error } = await serverClient.rpc('revoke_invitation', {
        p_invitation_id: invitationId,
        p_revoked_by: revokedBy,
      });

      if (error) {
        throw error;
      }

      return (data as string | null) ?? null;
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
    return jsonResponse(400, {
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Please check the invitation details.',
        retryable: false,
      },
    });
  }

  const result = await inviteUser(body, authorization, dependencies);
  return jsonResponse(result.status, result.body);
});
