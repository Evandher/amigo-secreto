begin;
-- Correo autorizado por el organizador para vincular una ficha existente.
create table private.account_enrollments (
  event_id uuid not null,
  participant_id uuid not null,
  email text not null check(email=lower(btrim(email)) and length(email)<=254 and email !~ '[[:space:]]' and email like '%@%.%'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz,
  claimed_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  primary key(event_id,participant_id),
  foreign key(event_id,participant_id) references public.participants(event_id,id) on delete cascade,
  check(expires_at>created_at and expires_at<=created_at+interval '7 days')
);
create unique index account_enrollments_email_idx on private.account_enrollments(event_id,email) where revoked_at is null;
alter table private.account_enrollments enable row level security;
revoke all on private.account_enrollments from public,anon,authenticated;
grant all on private.account_enrollments to service_role;

create or replace function private.revoke_participant_access(p_event uuid,p_participant uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  update private.account_enrollments set revoked_at=now()
    where event_id=p_event and participant_id=p_participant and revoked_at is null;
  update private.participant_accounts set revoked_at=now()
    where event_id=p_event and participant_id=p_participant and revoked_at is null;
  update private.participant_sessions set revoked_at=now()
    where event_id=p_event and participant_id=p_participant and revoked_at is null;
  update private.invitations set revoked_at=now()
    where event_id=p_event and participant_id=p_participant and revoked_at is null;
end;
$$;

create function private.claim_account_enrollments(p_actor uuid) returns void
language plpgsql security definer set search_path='' as $$
declare target_email text; pending record; invitation_id uuid; expiry timestamptz; enrolled private.account_enrollments; e public.events; existing uuid;
begin
  select lower(email) into target_email from auth.users where id=p_actor
    and not coalesce(is_anonymous,false) and email_confirmed_at is not null;
  if target_email is null then return; end if;
  -- Siempre evento antes de ficha de inscripcion, como las operaciones del organizador.
  for pending in select event_id,participant_id from private.account_enrollments
    where email=target_email and claimed_at is null and revoked_at is null and expires_at>now()
    order by event_id,participant_id loop
    select * into e from public.events where id=pending.event_id for update;
    select * into enrolled from private.account_enrollments where event_id=pending.event_id
      and participant_id=pending.participant_id and email=target_email and claimed_at is null
      and revoked_at is null and expires_at>now() for update;
    if not found then continue; end if;
    expiry:=least(enrolled.created_at+interval '90 days',((e.delivery_date+2)::timestamp at time zone e.time_zone));
    if expiry<=now() then continue; end if;
    existing:=private.account_participant(p_actor,e.id);
    if existing is not null and existing<>enrolled.participant_id then continue; end if;
    if existing is null then
      -- Mantener los accesos anteriores hasta que el destinatario verifique su correo.
      update private.participant_accounts set revoked_at=now() where event_id=e.id
        and participant_id=enrolled.participant_id and revoked_at is null;
      update private.participant_sessions set revoked_at=now() where event_id=e.id
        and participant_id=enrolled.participant_id and revoked_at is null;
      update private.invitations set revoked_at=now() where event_id=e.id
        and participant_id=enrolled.participant_id and revoked_at is null;
      insert into private.invitations(event_id,participant_id,token_hash,created_at,expires_at,consumed_at,consumed_by)
        values(e.id,enrolled.participant_id,
          replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-',''),
          now(),now()+interval '7 days',now(),p_actor) returning id into invitation_id;
      -- La vinculacion usa la invitacion interna ya consumida. No se publica otro enlace.
      delete from private.participant_accounts where event_id=e.id and participant_id=enrolled.participant_id;
      insert into private.participant_accounts(event_id,participant_id,invitation_id,auth_user_id,created_at,expires_at)
        values(e.id,enrolled.participant_id,invitation_id,p_actor,enrolled.created_at,expiry);
    end if;
    update private.account_enrollments set claimed_at=now(),claimed_by=p_actor
      where event_id=e.id and participant_id=enrolled.participant_id;
  end loop;
end;
$$;

alter function public.access_command(uuid,uuid,text,jsonb) set schema private;
alter function private.access_command(uuid,uuid,text,jsonb) rename to access_command_password_base;
revoke all on function private.access_command_password_base(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
create function public.access_command(p_actor uuid,p_session uuid,p_action text,p_data jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare e public.events; person public.participants; target_email text;
begin
  if not exists(select 1 from auth.sessions where id=p_session and user_id=p_actor
    and (not_after is null or not_after>now())) then
    raise exception 'Sesion no disponible' using errcode='42501';
  end if;
  if p_action='send_account_setup' then
    if p_data->>'confirmed' is distinct from 'true' then raise exception 'Confirma el correo' using errcode='22023'; end if;
    select * into e from public.events where id=(p_data->>'event_id')::uuid for update;
    if not found or e.organizer_id<>p_actor or not exists(select 1 from auth.users
      where id=p_actor and not coalesce(is_anonymous,false) and email_confirmed_at is not null) then
      raise exception 'Solo el organizador puede vincular una cuenta' using errcode='42501';
    end if;
    if ((e.delivery_date+2)::timestamp at time zone e.time_zone)<=now() then
      raise exception 'El acceso al evento ha terminado' using errcode='42501';
    end if;
    select * into person from public.participants where event_id=e.id and id=(p_data->>'participant_id')::uuid;
    if not found then raise exception 'Participante no disponible' using errcode='42501'; end if;
    target_email:=lower(btrim(p_data->>'email'));
    if target_email is null or length(target_email)>254 or target_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
      raise exception 'Correo invalido' using errcode='22023';
    end if;
    insert into private.account_enrollments(event_id,participant_id,email,created_at,expires_at)
      values(e.id,person.id,target_email,now(),now()+interval '7 days')
      on conflict(event_id,participant_id) do update set email=excluded.email,
        created_at=excluded.created_at,expires_at=excluded.expires_at,claimed_at=null,claimed_by=null,revoked_at=null;
    return jsonb_build_object('name',person.name,'setup_pending',true);
  end if;
  -- Las lecturas normales autentican primero y adoptan solo el correo confirmado por Auth.
  if p_action='list_events' then
    perform private.claim_account_enrollments(p_actor);
  end if;
  return private.access_command_password_base(p_actor,p_session,p_action,p_data);
end;
$$;
revoke all on function private.claim_account_enrollments(uuid) from public,anon,authenticated,service_role;
revoke all on function public.access_command(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.access_command(uuid,uuid,text,jsonb) to service_role;
commit;
