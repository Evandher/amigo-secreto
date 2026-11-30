begin;
-- Vinculacion durable con Auth. No guarda contrasenas ni tokens de sesion.
create table private.participant_accounts (
  event_id uuid not null,
  participant_id uuid not null,
  invitation_id uuid not null,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  primary key(event_id,participant_id),
  foreign key(event_id,participant_id,invitation_id)
    references private.invitations(event_id,participant_id,id) on delete cascade,
  check(expires_at>created_at and expires_at<=created_at+interval '90 days'),
  check(revoked_at is null or revoked_at>=created_at)
);
create unique index participant_accounts_identity_idx
  on private.participant_accounts(event_id,auth_user_id) where revoked_at is null;
create index participant_accounts_user_idx on private.participant_accounts(auth_user_id);
alter table private.participant_accounts enable row level security;
revoke all on private.participant_accounts from public,anon,authenticated;
grant all on private.participant_accounts to service_role;

create function private.account_participant(p_actor uuid,p_event uuid) returns uuid
language sql stable security definer set search_path='' as $$
  select a.participant_id from private.participant_accounts a
  join auth.users u on u.id=a.auth_user_id
  join private.invitations i on i.id=a.invitation_id
  where a.event_id=p_event and a.auth_user_id=p_actor and a.revoked_at is null
    and a.expires_at>now() and i.revoked_at is null and i.consumed_by=p_actor
    and i.consumed_at is not null and not coalesce(u.is_anonymous,false)
    and u.email_confirmed_at is not null;
$$;

-- Solo el mismo UUID Auth verificado puede adoptar sus autorizaciones anteriores.
-- Nunca se vincula por nombre, correo suministrado o identificador del cliente.
create function private.remember_participant_accounts(p_actor uuid) returns void
language sql security definer set search_path='' as $$
  insert into private.participant_accounts(event_id,participant_id,invitation_id,auth_user_id,created_at,expires_at)
    select s.event_id,s.participant_id,s.invitation_id,s.auth_user_id,s.created_at,s.expires_at
    from private.participant_sessions s join auth.users u on u.id=s.auth_user_id
    join private.invitations i on i.id=s.invitation_id
    where s.auth_user_id=p_actor and not coalesce(u.is_anonymous,false)
      and u.email_confirmed_at is not null and s.revoked_at is null
      and s.expires_at>now() and i.revoked_at is null and i.consumed_by=p_actor
      and i.consumed_at is not null
    on conflict do nothing;
$$;

create or replace function private.revoke_participant_access(p_event uuid,p_participant uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  update private.participant_accounts set revoked_at=now()
    where event_id=p_event and participant_id=p_participant and revoked_at is null;
  update private.participant_sessions set revoked_at=now()
    where event_id=p_event and participant_id=p_participant and revoked_at is null;
  update private.invitations set revoked_at=now()
    where event_id=p_event and participant_id=p_participant and revoked_at is null;
end;
$$;

create or replace function private.access_command_core(p_actor uuid,p_session uuid,p_action text,p_data jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  e public.events; person public.participants; invitation private.invitations;
  target_event uuid; own_participant uuid; organizer boolean; owner boolean;
  expiry timestamptz; result jsonb; first_person uuid; second_person uuid; wish jsonb; slot_number integer;
begin
  if not exists(select 1 from auth.sessions where id=p_session and user_id=p_actor and (not_after is null or not_after>now())) then
    raise exception 'Sesión no disponible' using errcode='42501';
  end if;
  select exists(select 1 from auth.users where id=p_actor and not coalesce(is_anonymous,false) and email_confirmed_at is not null) into organizer;

  if p_action='list_events' then
    select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into result from (
      select ev.*,case when ev.organizer_id=p_actor and organizer then 'organizer' else 'participant' end as role
      from public.events ev where (ev.organizer_id=p_actor and organizer) or exists (
        select 1 from private.participant_sessions s join private.invitations i on i.id=s.invitation_id
        where s.event_id=ev.id and s.auth_user_id=p_actor and s.auth_session_id=p_session
          and s.expires_at>now() and s.revoked_at is null and i.revoked_at is null and i.consumed_by=p_actor) or private.account_participant(p_actor,ev.id) is not null
    ) x;
    return result;
  end if;

  if p_action='create_event' then
    if not organizer then raise exception 'Se requiere correo verificado' using errcode='42501'; end if;
    if (p_data->>'date')::date < (now() at time zone 'America/Panama')::date then raise exception 'La fecha ya pasó' using errcode='22023'; end if;
    insert into public.events(organizer_id,name,delivery_date,budget) values(p_actor,btrim(p_data->>'name'),(p_data->>'date')::date,(p_data->>'budget')::numeric) returning * into e;
    return to_jsonb(e);
  end if;

  if p_action='redeem_invitation' then
    select * into invitation from private.invitations where token_hash=p_data->>'token_hash';
    if not found then return jsonb_build_object('error','invite_invalid'); end if;
    -- Mismo orden de bloqueos que la reemisión: evento antes de invitación.
    select * into e from public.events where id=invitation.event_id for update;
    select * into invitation from private.invitations where id=invitation.id for update;
    if invitation.revoked_at is not null or invitation.consumed_at is not null or invitation.expires_at<=now() then
      return jsonb_build_object('error','invite_invalid');
    end if;
    expiry:=least(((e.delivery_date+2)::timestamp at time zone e.time_zone),now()+interval '90 days');
    if expiry<=now() then return jsonb_build_object('error','invite_invalid'); end if;
    update private.invitations set consumed_at=now(),consumed_by=p_actor where id=invitation.id;
    insert into private.participant_sessions(event_id,participant_id,invitation_id,auth_user_id,auth_session_id,expires_at)
      values(e.id,invitation.participant_id,invitation.id,p_actor,p_session,expiry)
      on conflict(auth_session_id,participant_id) do update set invitation_id=excluded.invitation_id,
        created_at=now(),expires_at=excluded.expires_at,revoked_at=null;
    return jsonb_build_object('event_id',e.id);
  end if;

  target_event:=(p_data->>'event_id')::uuid;
  select * into e from public.events where id=target_event for update;
  if not found then raise exception 'Evento no disponible' using errcode='42501'; end if;
  owner:=organizer and e.organizer_id=p_actor;
  select s.participant_id into own_participant from private.participant_sessions s
    join private.invitations i on i.id=s.invitation_id
    where s.event_id=e.id and s.auth_user_id=p_actor and s.auth_session_id=p_session
      and s.expires_at>now() and s.revoked_at is null and i.revoked_at is null and i.consumed_by=p_actor limit 1;
  if own_participant is null then own_participant:=private.account_participant(p_actor,e.id); end if;
  if not owner and own_participant is null then raise exception 'Evento no disponible' using errcode='42501'; end if;

  if p_action='workspace' then
    return jsonb_build_object('event',to_jsonb(e),'role',case when owner then 'organizer' else 'participant' end,
      'participant_id',own_participant,
      'total',(select count(*) from public.participants where event_id=e.id),
      'confirmed',(select count(*) from public.participants where event_id=e.id and status='confirmed'),
      'people',(select coalesce(jsonb_agg(to_jsonb(p) order by p.created_at,p.id),'[]'::jsonb) from public.participants p where p.event_id=e.id and (owner or p.id=own_participant)),
      'restrictions',(select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from public.restrictions r where r.event_id=e.id and owner),
      'wishes',(select coalesce(jsonb_agg(to_jsonb(w) order by w.slot),'[]'::jsonb) from public.wishes w where w.event_id=e.id and w.participant_id=own_participant));
  end if;

  if p_action='confirm_participation' then
    if own_participant is null then raise exception 'Usa tu invitación personal' using errcode='42501'; end if;
    if not exists(select 1 from public.participants where id=own_participant and status='confirmed') then
      update public.participants set status='confirmed',confirmed_at=now() where id=own_participant;
    end if;
    return jsonb_build_object('ok',true);
  end if;

  if p_action='save_wishes' then
    if own_participant is null then raise exception 'Usa tu invitación personal' using errcode='42501'; end if;
    if jsonb_typeof(p_data->'wishes')<>'array' or jsonb_array_length(p_data->'wishes')>3 then raise exception 'Máximo tres deseos' using errcode='22023'; end if;
    delete from public.wishes where event_id=e.id and participant_id=own_participant;
    slot_number:=0;
    for wish in select value from jsonb_array_elements(p_data->'wishes') loop
      slot_number:=slot_number+1;
      insert into public.wishes(event_id,participant_id,slot,description,url)
        values(e.id,own_participant,slot_number,btrim(wish->>'description'),nullif(btrim(wish->>'url'),''));
    end loop;
    return jsonb_build_object('ok',true);
  end if;

  if not owner then raise exception 'Solo el organizador puede administrar' using errcode='42501'; end if;
  if p_action='edit_event' then
    if e.status<>'draft' then raise exception 'El evento ya está publicado' using errcode='22023'; end if;
    if (p_data->>'date')::date < (now() at time zone 'America/Panama')::date then raise exception 'La fecha ya pasó' using errcode='22023'; end if;
    update public.events set name=btrim(p_data->>'name'),delivery_date=(p_data->>'date')::date,budget=(p_data->>'budget')::numeric where id=e.id;
    update private.participant_sessions set expires_at=least(created_at+interval '90 days',(((p_data->>'date')::date+2)::timestamp at time zone e.time_zone))
      where event_id=e.id and revoked_at is null and expires_at>now();
    return jsonb_build_object('ok',true);
  end if;

  if p_action='add_participant' then
    insert into public.participants(event_id,name) values(e.id,btrim(p_data->>'name')) returning * into person;
    return private.issue_participant_invitation(e.id,person.id,p_data->>'token_hash')||jsonb_build_object('name',person.name);
  end if;
  if p_action in ('issue_invitation','revoke_invitation','rename_participant','remove_participant') then
    select * into person from public.participants where event_id=e.id and id=(p_data->>'participant_id')::uuid;
    if not found then raise exception 'Participante no disponible' using errcode='42501'; end if;
    if p_action='issue_invitation' then
      return private.issue_participant_invitation(e.id,person.id,p_data->>'token_hash')||jsonb_build_object('name',person.name);
    elsif p_action='revoke_invitation' then
      perform private.revoke_participant_access(e.id,person.id);
    elsif p_action='rename_participant' then
      update public.participants set name=btrim(p_data->>'name') where id=person.id;
    else
      delete from public.participants where id=person.id;
    end if;
    return jsonb_build_object('ok',true);
  end if;
  if p_action='add_restriction' then
    first_person:=least((p_data->>'first')::uuid,(p_data->>'second')::uuid);
    second_person:=greatest((p_data->>'first')::uuid,(p_data->>'second')::uuid);
    insert into public.restrictions(event_id,participant_low,participant_high) values(e.id,first_person,second_person) on conflict do nothing;
    return jsonb_build_object('ok',true);
  end if;
  if p_action='remove_restriction' then
    delete from public.restrictions where event_id=e.id and id=(p_data->>'restriction_id')::uuid;
    return jsonb_build_object('ok',true);
  end if;
  raise exception 'Operación no admitida' using errcode='22023';
end;
$$;
create or replace function private.has_participant_session(target_event uuid, target_participant uuid default null) returns boolean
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
  ) or (
    exists(select 1 from auth.sessions a where a.id::text=(select auth.jwt()->>'session_id')
      and a.user_id=(select auth.uid()) and (a.not_after is null or a.not_after>now()))
    and private.account_participant((select auth.uid()),target_event) is not null
    and (target_participant is null or private.account_participant((select auth.uid()),target_event)=target_participant)
  );
$$;

-- Mantener el router y algoritmo de sorteo existentes.
alter function public.access_command(uuid,uuid,text,jsonb) set schema private;
alter function private.access_command(uuid,uuid,text,jsonb) rename to access_command_accounts_base;
revoke all on function private.access_command_accounts_base(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;

create function public.access_command(p_actor uuid,p_session uuid,p_action text,p_data jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare verified boolean; result jsonb; invitation private.invitations; existing uuid;
begin
  if not exists(select 1 from auth.sessions where id=p_session and user_id=p_actor
    and (not_after is null or not_after>now())) then
    raise exception 'Sesion no disponible' using errcode='42501';
  end if;
  select exists(select 1 from auth.users where id=p_actor and not coalesce(is_anonymous,false)
    and email_confirmed_at is not null) into verified;
  if verified then perform private.remember_participant_accounts(p_actor); end if;
  if p_action='redeem_invitation' then
    select * into invitation from private.invitations where token_hash=p_data->>'token_hash';
    if found then
      perform 1 from public.events where id=invitation.event_id for update;
      existing:=private.account_participant(p_actor,invitation.event_id);
      if verified and invitation.consumed_by=p_actor and invitation.revoked_at is null
        and existing=invitation.participant_id then
        return jsonb_build_object('event_id',invitation.event_id);
      end if;
      if existing is not null and existing<>invitation.participant_id then
        raise exception 'Una cuenta solo puede representar una persona por evento' using errcode='42501';
      end if;
    end if;
  end if;
  result:=private.access_command_accounts_base(p_actor,p_session,p_action,p_data);
  if verified and p_action='redeem_invitation' and result ? 'event_id' then
    -- El canje ya mantiene el bloqueo del evento. Reemplazar solo la vinculacion anterior de esta persona.
    delete from private.participant_accounts where event_id=invitation.event_id
      and participant_id=invitation.participant_id and invitation_id<>invitation.id;
    perform private.remember_participant_accounts(p_actor);
  end if;
  if p_action='edit_event' then
    update private.participant_accounts a set expires_at=least(a.created_at+interval '90 days',
      ((e.delivery_date+2)::timestamp at time zone e.time_zone)) from public.events e
      where a.event_id=e.id and e.id=(p_data->>'event_id')::uuid and a.revoked_at is null and a.expires_at>now();
  end if;
  return result;
end;
$$;
revoke all on function private.account_participant(uuid,uuid),private.remember_participant_accounts(uuid)
  from public,anon,authenticated,service_role;
revoke all on function public.access_command(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.access_command(uuid,uuid,text,jsonb) to service_role;
-- Backfill solo cuentas ya verificadas con autorizacion vigente. Los anonimos conservan su flujo anterior hasta vincularse.
do $$ declare actor uuid; begin
  for actor in select distinct s.auth_user_id from private.participant_sessions s
    join auth.users u on u.id=s.auth_user_id where not coalesce(u.is_anonymous,false)
      and u.email_confirmed_at is not null loop
    perform private.remember_participant_accounts(actor);
  end loop;
end $$;
commit;
