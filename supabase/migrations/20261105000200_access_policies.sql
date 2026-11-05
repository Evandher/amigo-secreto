begin;
-- Helpers internos, sin parámetros de usuario ni confianza en user_metadata.
create function private.is_registered_organizer() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = (select auth.uid())
    and not coalesce(is_anonymous, false) and email_confirmed_at is not null);
$$;
create function private.owns_event(target_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_registered_organizer() and exists
    (select 1 from public.events where id = target_event and organizer_id = (select auth.uid()));
$$;
create function private.has_participant_session(target_event uuid, target_participant uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.participant_sessions s
    join auth.sessions a on a.id = s.auth_session_id and a.user_id = s.auth_user_id
    join private.invitations i on i.id = s.invitation_id
    where s.auth_user_id = (select auth.uid())
      and s.auth_session_id::text = (select auth.jwt()->>'session_id')
      and (a.not_after is null or a.not_after > now())
      and s.event_id = target_event and (target_participant is null or s.participant_id = target_participant)
      and s.expires_at > now() and s.revoked_at is null and i.revoked_at is null
      and i.consumed_by = s.auth_user_id and i.consumed_at is not null
  );
$$;
create function private.can_read_recipient_wishes(target_event uuid, target_participant uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.assignments a join public.events e on e.id = a.event_id
    where a.event_id = target_event and a.recipient_id = target_participant and e.status = 'published'
      and private.has_participant_session(a.event_id, a.giver_id));
$$;
create function private.is_published(target_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events where id = target_event and status = 'published');
$$;
revoke all on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_registered_organizer(), private.owns_event(uuid),
  private.has_participant_session(uuid, uuid), private.can_read_recipient_wishes(uuid, uuid),
  private.is_published(uuid) to authenticated;

-- Solo lectura por ahora. Altas, edición y confirmación irán por funciones validadas en Fase 3.
grant select on public.events, public.participants, public.restrictions, public.wishes, public.assignments to authenticated;
create policy events_read on public.events for select to authenticated
  using (private.owns_event(id) or private.has_participant_session(id));
create policy participants_read on public.participants for select to authenticated
  using (private.owns_event(event_id) or private.has_participant_session(event_id, id));
create policy restrictions_read on public.restrictions for select to authenticated
  using (private.owns_event(event_id));
create policy wishes_read on public.wishes for select to authenticated
  using (private.has_participant_session(event_id, participant_id)
    or private.can_read_recipient_wishes(event_id, participant_id));
create policy assignments_read on public.assignments for select to authenticated
  using (private.has_participant_session(event_id, giver_id) and private.is_published(event_id));
-- Sin políticas de escritura ni grants de DML a usuarios. Sin políticas para anon.
-- private.invitations y private.participant_sessions NO tienen políticas cliente.
commit;
