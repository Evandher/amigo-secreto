begin;

-- Huella de concurrencia, no secreto ni credencial. Orden canónico, solo datos relevantes.
create function private.draw_graph(p_event uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'participants',(select coalesce(jsonb_agg(id order by id),'[]'::jsonb) from public.participants where event_id=p_event and status='confirmed'),
    'restrictions',(select coalesce(jsonb_agg(jsonb_build_array(r.participant_low,r.participant_high) order by r.participant_low,r.participant_high),'[]'::jsonb)
      from public.restrictions r join public.participants a on a.id=r.participant_low join public.participants b on b.id=r.participant_high
      where r.event_id=p_event and a.status='confirmed' and b.status='confirmed'),
    'roster',(select coalesce(jsonb_agg(jsonb_build_array(id,name,status) order by id),'[]'::jsonb) from public.participants where event_id=p_event),
    'all_restrictions',(select coalesce(jsonb_agg(id order by id),'[]'::jsonb) from public.restrictions where event_id=p_event));
$$;

create table private.draw_publications (
  event_id uuid primary key references public.events(id) on delete cascade,
  request_id uuid not null,
  created_at timestamptz not null default now()
);
alter table private.draw_publications enable row level security;
revoke all on private.draw_publications from public,anon,authenticated;
grant all on private.draw_publications to service_role;

-- Los pendientes no forman parte del sorteo. Unicidad + FK + validación de filas
-- y cardinalidad garantizan una permutación de TODOS los confirmados.
create or replace function private.validate_publication() returns trigger
language plpgsql security definer set search_path='' as $$
declare total integer;
begin
  if (select status from public.events where id=new.id)='published' then
    select count(*) into total from public.participants where event_id=new.id and status='confirmed';
    if total not between 6 and 15
      or (select count(*) from public.assignments where event_id=new.id)<>total
      or exists(select 1 from public.assignments a join public.participants g on g.id=a.giver_id join public.participants r on r.id=a.recipient_id
        where a.event_id=new.id and (g.status<>'confirmed' or r.status<>'confirmed' or g.id=r.id))
      or exists(select 1 from public.assignments a join public.restrictions r on r.event_id=a.event_id
        and r.participant_low=least(a.giver_id,a.recipient_id) and r.participant_high=greatest(a.giver_id,a.recipient_id) where a.event_id=new.id) then
      raise exception 'Publicación incompleta o inválida' using errcode='23514';
    end if;
  end if;
  return null;
end;
$$;

-- Conservar el router de Fase 3, ampliándolo sin abrir nuevos grants de cliente.
alter function public.access_command(uuid,uuid,text,jsonb) set schema private;
alter function private.access_command(uuid,uuid,text,jsonb) rename to access_command_phase3;
revoke all on function private.access_command_phase3(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;

create function public.access_command(p_actor uuid,p_session uuid,p_action text,p_data jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare e public.events; graph jsonb; fingerprint text; own_id uuid; snapshot jsonb; result jsonb; total integer;
begin
  if p_action not in ('draw_snapshot','draw_publish','my_result') then
    return private.access_command_phase3(p_actor,p_session,p_action,p_data);
  end if;
  if not exists(select 1 from auth.sessions where id=p_session and user_id=p_actor and (not_after is null or not_after>now())) then
    raise exception 'Sesión no disponible' using errcode='42501';
  end if;
  select * into e from public.events where id=(p_data->>'event_id')::uuid for update;
  if not found then raise exception 'Evento no disponible' using errcode='42501'; end if;
  if p_action='my_result' then
    snapshot:=private.access_command_phase3(p_actor,p_session,'workspace',p_data);
    own_id:=(snapshot->>'participant_id')::uuid;
    if e.status<>'published' or own_id is null then return jsonb_build_object('recipient',null); end if;
    select jsonb_build_object('name',p.name,'wishes',(select coalesce(jsonb_agg(jsonb_build_object('description',w.description,'url',w.url) order by w.slot),'[]'::jsonb)
      from public.wishes w where w.event_id=e.id and w.participant_id=p.id)) into result
      from public.assignments a join public.participants p on p.id=a.recipient_id where a.event_id=e.id and a.giver_id=own_id;
    return jsonb_build_object('recipient',result);
  end if;
  if e.organizer_id<>p_actor or not exists(select 1 from auth.users where id=p_actor and not coalesce(is_anonymous,false) and email_confirmed_at is not null) then
    raise exception 'Solo el organizador verificado puede sortear' using errcode='42501';
  end if;
  if e.status='published' then return jsonb_build_object('published',true,'published_at',e.published_at); end if;
  graph:=private.draw_graph(e.id);
  fingerprint:=md5(graph::text);
  if p_action='draw_snapshot' then return graph||jsonb_build_object('revision',fingerprint,'published',false); end if;
  if p_data->>'revision' is distinct from fingerprint then return jsonb_build_object('error','draw_changed'); end if;
  total:=jsonb_array_length(graph->'participants');
  if total not between 6 and 15 or jsonb_typeof(p_data->'assignments') is distinct from 'array'
    or jsonb_array_length(p_data->'assignments')<>total then raise exception 'Sorteo inválido' using errcode='23514'; end if;
  -- Si cualquier fila falla, la llamada RPC entera se revierte, incluida la publicación.
  insert into public.assignments(event_id,giver_id,recipient_id)
    select e.id,(x->>'giver_id')::uuid,(x->>'recipient_id')::uuid from jsonb_array_elements(p_data->'assignments') x;
  insert into private.draw_publications(event_id,request_id) values(e.id,(p_data->>'request_id')::uuid);
  update public.events set status='published',published_at=now() where id=e.id returning * into e;
  return jsonb_build_object('published',true,'published_at',e.published_at);
end;
$$;
revoke all on function private.draw_graph(uuid),public.access_command(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.access_command(uuid,uuid,text,jsonb) to service_role;
commit;
