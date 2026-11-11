-- Undoes prepare_invitation when the invite-user Edge Function couldn't send
-- the invitation's email or create its link (docs/api.md §6.10). Restores the
-- earlier invitation and, on a re-send, the role and name of the invitee's
-- never-used login, which prepare_invitation changed. Both happen in one
-- transaction, so a failed re-send can't leave the login with a role the
-- invitation doesn't have. A first invitation that fails is deleted by the
-- Edge Function instead; prepare_invitation changes no profile then.
-- Called only by the invite-user Edge Function, with the secret key.
create function public.restore_invitation(
  p_invitation_id uuid,
  p_role public.user_role,
  p_name text,
  p_invited_by uuid,
  p_expires_at timestamptz,
  p_accepted_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  update public.invitations
  set role = p_role,
      name = p_name,
      invited_by = p_invited_by,
      expires_at = p_expires_at,
      accepted_at = p_accepted_at
  where id = p_invitation_id
  returning email into v_email;

  if v_email is null then
    return;
  end if;

  -- prepare_invitation allows a login for this email only when it's the
  -- earlier invitation's never-used one, so this is the profile it changed.
  update public.profiles p
  set role = p_role, name = p_name
  from auth.users u
  where u.id = p.id
    and lower(u.email) = v_email;
end;
$$;

revoke execute on function public.restore_invitation(uuid, public.user_role, text, uuid, timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.restore_invitation(uuid, public.user_role, text, uuid, timestamptz, timestamptz)
  to service_role;
