-- Invitations for reviewers and administrators, as specified in
-- docs/data-model.md: one row per email address, and the server-side record
-- an invitee's role comes from. The functions and sign-up trigger change that
-- use it come in a later migration.

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  -- Stored in lowercase, so the same address can't be invited twice in
  -- different capitalizations.
  email text not null unique check (email = lower(email)),
  role public.user_role not null check (role in ('reviewer', 'admin')),
  -- Used for the invitee's profile, which is created when the invitation is sent.
  name text not null check (btrim(name) <> ''),
  -- The administrator who sent or last re-sent it; empty if that account is deleted.
  invited_by uuid references public.profiles (id) on delete set null,
  -- 24 hours after sending or re-sending, matching Supabase's invitation link.
  expires_at timestamptz not null,
  -- Set when the invitee finishes setting a password.
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger invitations_set_updated_at
  before update on public.invitations
  for each row execute function public.set_updated_at();

-- Server-only: RLS with no policies, and no privileges for app users. Only
-- database functions and the invite Edge Function read or write it.
alter table public.invitations enable row level security;
revoke all on public.invitations from anon, authenticated;
