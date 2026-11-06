-- Ejecutar sobre Supabase LOCAL con: npm run db:test
-- pgTAP cubre la integración con auth.users/auth.sessions reales, sin llamadas HTTP.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(18);
\ir fixtures.inc

select is((select count(*)::int from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public','private') and c.relkind='r' and c.relrowsecurity),9,'RLS activa en todas las tablas');
select throws_ok($$insert into public.wishes(event_id,participant_id,slot,description) values
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000007',1,'Cruce')$$,
 '23503',null,'No se cruzan participantes y eventos');
select throws_ok($$update public.wishes set slot=4$$,'23514',null,'Máximo tres deseos');
select throws_ok($$update public.wishes set url='javascript:alert(1)'$$,'23514',null,'No se aceptan enlaces javascript');
select throws_ok($$update private.invitations set token_hash='token-plano'$$,'23514',null,'Solo hashes SHA-256');
select throws_ok($$update private.participant_sessions set auth_user_id='00000000-0000-4000-8000-000000000004'
 where auth_user_id='00000000-0000-4000-8000-000000000003'$$,'23514',null,'No se vincula la sesión de otro usuario');

set local role anon;
select throws_ok('select * from public.events','42501',null,'anon no tiene acceso');
reset role;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;
select is((select count(*)::int from public.events),1,'Organizador ve solo su evento');
select is((select count(*)::int from public.participants),6,'Organizador ve solo su padrón');
select is((select count(*)::int from public.assignments),0,'Organizador no ve asignaciones');
select throws_ok('select * from private.invitations','42501',null,'Organizador no ve hashes');
select throws_ok('update public.events set budget=1','42501',null,'Sin escritura directa desde navegador');
reset role;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","is_anonymous":true,"session_id":"90000000-0000-4000-8000-000000000003"}',true);
set local role authenticated;
select is((select count(*)::int from public.events),1,'Participante ve su evento');
select is((select count(*)::int from public.participants),1,'Participante ve solo su ficha');
select is((select count(*)::int from public.wishes),1,'Participante ve solo sus deseos antes de publicación');
select is((select count(*)::int from public.assignments),0,'No revela antes de publicación');
reset role;
update public.events set status='published',published_at=now() where id='10000000-0000-4000-8000-000000000001';
set constraints all immediate;
set local role authenticated;
select is((select count(*)::int from public.assignments),1,'Después de publicación ve solo su asignación');
reset role;
update private.participant_sessions set revoked_at=now() where auth_user_id='00000000-0000-4000-8000-000000000003';
set local role authenticated;
select is((select count(*)::int from public.events),0,'Revocación corta el acceso');
reset role;
select * from finish();
rollback;
