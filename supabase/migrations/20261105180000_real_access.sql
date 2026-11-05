begin;

create table private.access_limits (
  scope text not null,
  bucket timestamptz not null,
  hits integer not null check (hits > 0),
  primary key(scope,bucket)
);
alter table private.access_limits enable row level security;
revoke all on private.access_limits from public,anon,authenticated;
grant all on private.access_limits to service_role;

create function private.take_limit(p_scope text,p_seconds integer,p_max integer) returns boolean
language plpgsql security definer set search_path='' as $$
declare n integer; b timestamptz;
begin
  b := to_timestamp(floor(extract(epoch from clock_timestamp())/p_seconds)*p_seconds);
  insert into private.access_limits(scope,bucket,hits) values(p_scope,b,1)
    on conflict(scope,bucket) do update set hits=private.access_limits.hits+1 returning hits into n;
  return n <= p_max;
end;
$$;

-- RPC separada: los intentos permanecen registrados aunque falle la operación posterior.
create function public.access_rate_limit(p_actor uuid,p_action text,p_token_hash text default null) returns boolean
language plpgsql security definer set search_path='' as $$
declare allowed boolean := true;
begin
  delete from private.access_limits where bucket < now()-interval '1 day';
  allowed := private.take_limit('global',60,300) and allowed;
  allowed := private.take_limit('user:'||p_actor::text,60,60) and allowed;
  if p_action='redeem_invitation' then
    allowed := private.take_limit('redeem:'||p_actor::text,900,5) and allowed;
    if p_token_hash is not null then
      allowed := private.take_limit('token:'||p_token_hash,900,5) and allowed;
    end if;
  end if;
  if p_action in ('issue_invitation','add_participant') then
    allowed := private.take_limit('issue:'||p_actor::text,3600,30) and allowed;
  end if;
  return allowed;
end;
$$;

-- Permitir revocación de metadatos aunque la invitación de origen ya esté revocada.
create or replace function private.validate_participant_session() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if TG_OP='UPDATE' and new.revoked_at is not null and
    row(new.id,new.event_id,new.participant_id,new.invitation_id,new.auth_user_id,new.auth_session_id,new.created_at,new.expires_at)
    is not distinct from row(old.id,old.event_id,old.participant_id,old.invitation_id,old.auth_user_id,old.auth_session_id,old.created_at,old.expires_at) then
    return new;
  end if;
  if not exists(select 1 from auth.sessions where id=new.auth_session_id and user_id=new.auth_user_id and (not_after is null or not_after>now())) then
    raise exception 'Sesión Auth inválida' using errcode='23514';
  end if;
  if not exists(select 1 from private.invitations where id=new.invitation_id and event_id=new.event_id
    and participant_id=new.participant_id and consumed_by=new.auth_user_id and consumed_at is not null and revoked_at is null) then
    raise exception 'Invitación inválida' using errcode='23514';
  end if;
  return new;
end;
$$;

create function private.revoke_participant_access(p_event uuid,p_participant uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  update private.participant_sessions set revoked_at=now() where event_id=p_event and participant_id=p_participant and revoked_at is null;
  update private.invitations set revoked_at=now() where event_id=p_event and participant_id=p_participant and revoked_at is null;
end;
$$;

create function private.issue_participant_invitation(p_event uuid,p_participant uuid,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare expires timestamptz;
begin
  perform private.revoke_participant_access(p_event,p_participant);
  expires:=now()+interval '7 days';
  insert into private.invitations(event_id,participant_id,token_hash,expires_at) values(p_event,p_participant,p_hash,expires);
  return jsonb_build_object('participant_id',p_participant,'expires_at',expires);
end;
$$;

-- Única frontera de escritura: solo invocable por la Edge Function con rol servidor.
-- actor y session se derivan del JWT verificado, nunca del cuerpo del cliente.
create function public.access_command(p_actor uuid,p_session uuid,p_action text,p_data jsonb default '{}'::jsonb) returns jsonb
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
          and s.expires_at>now() and s.revoked_at is null and i.revoked_at is null and i.consumed_by=p_actor)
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

revoke all on function private.take_limit(text,integer,integer),private.revoke_participant_access(uuid,uuid),
  private.issue_participant_invitation(uuid,uuid,text),public.access_rate_limit(uuid,text,text),public.access_command(uuid,uuid,text,jsonb)
  from public,anon,authenticated;
grant execute on function public.access_rate_limit(uuid,text,text),public.access_command(uuid,uuid,text,jsonb) to service_role;
commit;
