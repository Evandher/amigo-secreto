-- Fase 2: estructura e integridad. No genera ni publica sorteos.
begin;

create schema if not exists private;
revoke create on schema public from public, anon, authenticated;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 3 and 70),
  delivery_date date not null,
  budget numeric(10,2) not null check (budget between 1 and 10000),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  time_zone text not null default 'America/Panama',
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_publication_state check ((status = 'published') = (published_at is not null)),
  check (published_at is null or published_at >= created_at)
);
create index events_organizer_idx on public.events(organizer_id);

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  status text not null default 'invited' check (status in ('invited', 'confirmed', 'declined')),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (event_id, id),
  constraint participant_confirmation_state check ((status = 'confirmed') = (confirmed_at is not null))
);

create table private.invitations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  participant_id uuid not null,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  consumed_by uuid references auth.users(id) on delete restrict,
  revoked_at timestamptz,
  unique (event_id, participant_id, id),
  foreign key (event_id, participant_id) references public.participants(event_id, id) on delete cascade,
  check (expires_at > created_at and expires_at <= created_at + interval '14 days'),
  check ((consumed_at is null) = (consumed_by is null)),
  check (consumed_at is null or consumed_at between created_at and expires_at),
  check (revoked_at is null or revoked_at >= created_at)
);
create unique index invitations_one_open_idx on private.invitations(event_id, participant_id)
  where consumed_at is null and revoked_at is null;
create index invitations_expiry_idx on private.invitations(expires_at);
create index invitations_consumed_by_idx on private.invitations(consumed_by) where consumed_by is not null;

-- Metadatos de autorización vinculados a Supabase Auth; NO son sesiones alternativas.
-- Nunca guardar access_token, refresh_token ni otro secreto en esta tabla.
create table private.participant_sessions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  participant_id uuid not null,
  invitation_id uuid not null,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  auth_session_id uuid not null references auth.sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  foreign key (event_id, participant_id, invitation_id)
    references private.invitations(event_id, participant_id, id) on delete cascade,
  unique (auth_session_id, participant_id),
  check (expires_at > created_at and expires_at <= created_at + interval '90 days'),
  check (revoked_at is null or revoked_at >= created_at)
);
create index participant_sessions_identity_idx on private.participant_sessions(auth_user_id, auth_session_id, event_id)
  where revoked_at is null;
create index participant_sessions_invitation_idx on private.participant_sessions(event_id, participant_id, invitation_id);
create index participant_sessions_expiry_idx on private.participant_sessions(expires_at);

create table public.restrictions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  participant_low uuid not null,
  participant_high uuid not null,
  created_at timestamptz not null default now(),
  check (participant_low < participant_high),
  unique (event_id, participant_low, participant_high),
  foreign key (event_id, participant_low) references public.participants(event_id, id) on delete cascade,
  foreign key (event_id, participant_high) references public.participants(event_id, id) on delete cascade
);
create index restrictions_high_idx on public.restrictions(event_id, participant_high);

create table public.wishes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  participant_id uuid not null,
  slot smallint not null check (slot between 1 and 3),
  description text not null check (char_length(btrim(description)) between 1 and 300),
  url text check (url is null or (char_length(url) <= 2048 and url ~ '^https?://[^[:space:]]+$')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, participant_id, slot),
  foreign key (event_id, participant_id) references public.participants(event_id, id) on delete cascade
);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  giver_id uuid not null,
  recipient_id uuid not null,
  created_at timestamptz not null default now(),
  check (giver_id <> recipient_id),
  unique (event_id, giver_id),
  unique (event_id, recipient_id),
  foreign key (event_id, giver_id) references public.participants(event_id, id) on delete cascade,
  foreign key (event_id, recipient_id) references public.participants(event_id, id) on delete cascade
);

-- El bloqueo por evento serializa cambios de padrón y restricciones, incluso vía service_role.
create function private.guard_event_children() returns trigger
language plpgsql security definer set search_path = '' as $$
declare target_event uuid; event_status text;
begin
  if TG_OP = 'UPDATE' and (new.id <> old.id or new.event_id <> old.event_id) then
    raise exception 'La identidad y el evento son inmutables' using errcode = '23514';
  end if;
  if TG_OP = 'DELETE' then target_event := old.event_id; else target_event := new.event_id; end if;
  select status into event_status from public.events where id = target_event for update;
  if event_status = 'published' then
    raise exception 'El evento ya está publicado' using errcode = '23514';
  end if;
  if TG_TABLE_NAME = 'participants' and TG_OP = 'INSERT' then
    if (select count(*) from public.participants where event_id = target_event) >= 15 then
      raise exception 'Máximo de 15 participantes' using errcode = '23514';
    end if;
  end if;
  if TG_OP = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger guard_participants before insert or update or delete on public.participants
  for each row execute function private.guard_event_children();
create trigger guard_restrictions before insert or update or delete on public.restrictions
  for each row execute function private.guard_event_children();
create trigger guard_assignments before insert or update or delete on public.assignments
  for each row execute function private.guard_event_children();

create function private.validate_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.participants where event_id = new.event_id
    and id in (new.giver_id, new.recipient_id) and status <> 'confirmed') then
    raise exception 'Ambos participantes deben estar confirmados' using errcode = '23514';
  end if;
  if exists (select 1 from public.restrictions where event_id = new.event_id
    and participant_low = least(new.giver_id, new.recipient_id)
    and participant_high = greatest(new.giver_id, new.recipient_id)) then
    raise exception 'La asignación viola una restricción' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger validate_assignment before insert or update on public.assignments
  for each row execute function private.validate_assignment();

create function private.validate_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'Zona horaria inválida' using errcode = '23514';
  end if;
  if not exists (select 1 from auth.users where id = new.organizer_id
    and not coalesce(is_anonymous, false) and email_confirmed_at is not null) then
    raise exception 'El organizador debe tener un correo verificado en Supabase Auth' using errcode = '23514';
  end if;
  if TG_OP = 'UPDATE' then
    if new.id <> old.id or new.organizer_id <> old.organizer_id then
      raise exception 'La identidad y el organizador son inmutables' using errcode = '23514';
    end if;
    if old.status = 'published' and (new.status <> old.status or new.published_at <> old.published_at) then
      raise exception 'La publicación es irreversible' using errcode = '23514';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger validate_event before insert or update on public.events
  for each row execute function private.validate_event();

create function private.touch_wish_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger touch_wish_updated_at before update on public.wishes
  for each row execute function private.touch_wish_updated_at();

-- Solo valida integridad al publicar; no contiene algoritmo ni RPC de sorteo.
-- Diferido: permite insertar todas las filas y publicar en UNA transacción futura.
create function private.validate_publication() returns trigger
language plpgsql security definer set search_path = '' as $$
declare total integer;
begin
  if (select status from public.events where id = new.id) = 'published' then
    select count(*) into total from public.participants where event_id = new.id;
    if total not between 6 and 15
      or exists (select 1 from public.participants where event_id = new.id and status <> 'confirmed')
      or (select count(*) from public.assignments where event_id = new.id) <> total
      or exists (select 1 from public.assignments a join public.restrictions r
        on r.event_id = a.event_id and r.participant_low = least(a.giver_id, a.recipient_id)
        and r.participant_high = greatest(a.giver_id, a.recipient_id) where a.event_id = new.id) then
      raise exception 'La publicación requiere de 6 a 15 confirmados y asignaciones completas válidas' using errcode = '23514';
    end if;
  end if;
  return null;
end;
$$;
create constraint trigger validate_publication after insert or update on public.events
  deferrable initially deferred for each row execute function private.validate_publication();

create function private.validate_participant_session() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from auth.sessions where id = new.auth_session_id and user_id = new.auth_user_id) then
    raise exception 'La sesión no corresponde al usuario de Supabase Auth' using errcode = '23514';
  end if;
  if not exists (select 1 from private.invitations where id = new.invitation_id
    and event_id = new.event_id and participant_id = new.participant_id
    and consumed_by = new.auth_user_id and consumed_at is not null and revoked_at is null) then
    raise exception 'La invitación no fue canjeada por este usuario' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger validate_participant_session before insert or update on private.participant_sessions
  for each row execute function private.validate_participant_session();

alter table public.events enable row level security;
alter table public.participants enable row level security;
alter table public.restrictions enable row level security;
alter table public.wishes enable row level security;
alter table public.assignments enable row level security;
alter table private.invitations enable row level security;
alter table private.participant_sessions enable row level security;

-- Revocar también los grants automáticos por defecto de Supabase.
revoke all on public.events, public.participants, public.restrictions, public.wishes, public.assignments
  from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant all on public.events, public.participants, public.restrictions, public.wishes, public.assignments to service_role;
grant all on all tables in schema private to service_role;
commit;
