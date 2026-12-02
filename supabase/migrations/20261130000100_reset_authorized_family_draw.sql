begin;
set local lock_timeout = '10s';
set local statement_timeout = '30s';
set constraints all immediate;

-- Operación excepcional autorizada por el propietario. Pausar access y drenar
-- peticiones antes de aplicar. No es una capacidad disponible para la aplicación.
-- Conserva cuentas, invitaciones, participantes, deseos y restricciones.
do $$
declare
  target constant uuid := '66419410-d9ae-44f2-806c-32d90bf3c618';
  e public.events;
  n integer;
begin
  -- En instalaciones nuevas/locales este evento de producción no existe.
  if not exists(select 1 from public.events where id=target) then return; end if;
  -- El DDL temporal exige bloqueo exclusivo. Se toma antes de leer la fila
  -- para no promover un bloqueo de fila mientras otra operación espera tabla.
  lock table public.events in access exclusive mode;
  select * into strict e from public.events where id=target for update;
  if e.name <> 'Intercambio Familiar 2026' or not exists(
    select 1 from auth.users where id=e.organizer_id
      and lower(email)='evandher24@gmail.com' and email_confirmed_at is not null
  ) then raise exception 'Identidad del evento no coincide'; end if;
  if e.status='draft' and e.published_at is null
    and not exists(select 1 from public.assignments where event_id=target)
    and not exists(select 1 from private.draw_publications where event_id=target)
  then return; end if;
  if e.status <> 'published' or e.published_at is distinct from
      '2026-11-30 00:02:06.994603+00'::timestamptz
    or (select count(*) from public.participants where event_id=target) <> 9
    or (select count(*) from public.assignments where event_id=target) <> 9
    or (select count(*) from private.draw_publications where event_id=target) <> 1
  then raise exception 'El sorteo cambió: detener y revisar'; end if;

  -- Única excepción temporal a la publicación irreversible. Bloqueo de tabla
  -- y transacción impiden que otros clientes observen este estado intermedio.
  -- Cualquier fallo revierte también el cambio de estado de los triggers.
  alter table public.events disable trigger validate_event;
  update public.events set status='draft', published_at=null, updated_at=now()
    where id=target;
  alter table public.events enable trigger validate_event;
  delete from public.assignments where event_id=target;
  get diagnostics n = row_count;
  if n <> 9 then raise exception 'Cantidad de asignaciones inesperada'; end if;
  delete from private.draw_publications where event_id=target;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'Registro de publicación inesperado'; end if;
  if exists(select 1 from pg_catalog.pg_trigger
    where tgrelid='public.events'::regclass and tgname='validate_event'
      and tgenabled <> 'O') then raise exception 'Protección no restaurada'; end if;
end;
$$;
commit;
