import { createClient } from '@supabase/supabase-js';

import {
  censusRequestUrl,
  geocodeFarm,
  matchesBearer,
  parseCensusResponse,
  type FarmToGeocode,
  type GeocodeFarmDependencies,
} from './handler.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

// The geocoder usually answers in well under a second (measured 2026-12-02).
const GEOCODER_TIMEOUT_MS = 10_000;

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

type FarmRow = {
  id: string;
  address_street: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
};

function toFarm(row: FarmRow): FarmToGeocode {
  return {
    id: row.id,
    street: row.address_street,
    city: row.address_city,
    state: row.address_state,
    zip: row.address_zip,
  };
}

// Called by a farm after saving its address, and by the database's hourly
// schedule (request_farm_geocoding) with the server's key.
Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return jsonResponse(405, {
      error: { code: 'VALIDATION_FAILED', message: 'This endpoint accepts POST requests only.', retryable: false },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
  const secretKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !publishableKey || !secretKey) {
    return jsonResponse(503, {
      error: { code: 'UNAVAILABLE', message: 'The map lookup is temporarily unavailable.', retryable: true },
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

  const dependencies: GeocodeFarmDependencies = {
    isScheduler: (header) => matchesBearer(header, secretKey),

    async getCaller() {
      const { data, error } = await userClient.auth.getUser();
      if (error || !data.user) {
        return null;
      }
      return { id: data.user.id };
    },

    async getCallerRole(callerId) {
      const { data, error } = await userClient.from('profiles').select('role').eq('id', callerId).maybeSingle();
      if (error) {
        throw error;
      }
      return data?.role ?? null;
    },

    // Read as the caller, so the read rules return only their own farm.
    async getCallerFarm(callerId) {
      const { data, error } = await userClient
        .from('farms')
        .select('id, address_street, address_city, address_state, address_zip')
        .eq('profile_id', callerId)
        .maybeSingle();
      if (error) {
        throw error;
      }
      return data ? toFarm(data as FarmRow) : null;
    },

    async geocode(address) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), GEOCODER_TIMEOUT_MS);
      try {
        const response = await fetch(censusRequestUrl(address), { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`Geocoder answered ${response.status}`);
        }
        return parseCensusResponse(await response.json());
      } finally {
        clearTimeout(timer);
      }
    },

    async record(farm, match) {
      const { data, error } = await serverClient.rpc('record_farm_geocode', {
        p_farm_id: farm.id,
        p_street: farm.street,
        p_city: farm.city,
        p_state: farm.state,
        p_zip: farm.zip,
        p_latitude: match?.latitude ?? null,
        p_longitude: match?.longitude ?? null,
        p_precision: match?.precision ?? null,
      });
      if (error) {
        throw error;
      }
      return data === true;
    },

    async listFarmsNeedingLocation(limit) {
      const { data, error } = await serverClient.rpc('farms_needing_location', { p_limit: limit });
      if (error) {
        throw error;
      }
      return ((data ?? []) as FarmRow[]).map(toFarm);
    },
  };

  const result = await geocodeFarm(authorization, dependencies);
  return jsonResponse(result.status, result.body);
});
