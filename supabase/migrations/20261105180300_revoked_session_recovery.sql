begin;
-- No reactivar una autorización sobre el mismo session_id revocado.
-- Un JWT anterior debe seguir sin permisos incluso después de canjear un enlace nuevo.
alter function public.access_command(uuid,uuid,text,jsonb) set schema private;
alter function private.access_command(uuid,uuid,text,jsonb) rename to access_command_core;
revoke all on function private.access_command_core(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;

create function public.access_command(p_actor uuid,p_session uuid,p_action text,p_data jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare invitation private.invitations;
begin
  if not exists(select 1 from auth.sessions where id=p_session and user_id=p_actor and (not_after is null or not_after>now())) then
    raise exception 'Sesión no disponible' using errcode='42501';
  end if;
  if p_action='redeem_invitation' then
    select * into invitation from private.invitations where token_hash=p_data->>'token_hash'
      and consumed_at is null and revoked_at is null and expires_at>now();
    if found and exists(select 1 from private.participant_sessions where event_id=invitation.event_id
      and auth_session_id=p_session and revoked_at is not null) then
      return jsonb_build_object('error','session_renewal_required');
    end if;
  end if;
  return private.access_command_core(p_actor,p_session,p_action,p_data);
end;
$$;
revoke all on function public.access_command(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.access_command(uuid,uuid,text,jsonb) to service_role;
commit;
