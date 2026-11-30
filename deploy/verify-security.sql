-- Solo lectura. Ejecutar manualmente en SQL Editor del proyecto autorizado.
-- No consulta destinatarios, hashes, sesiones ni datos personales.
select count(*) = 11 and bool_and(c.relrowsecurity) as once_tablas_con_rls
from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
where (n.nspname='public' and c.relname in ('events','participants','restrictions','wishes','assignments'))
   or (n.nspname='private' and c.relname in ('invitations','participant_sessions','access_limits','draw_publications','participant_accounts','account_enrollments'));

select r.role, not bool_or(has_table_privilege(r.role, t.table_name, 'INSERT,UPDATE,DELETE')) as sin_escritura_directa
from (values('anon'),('authenticated')) r(role)
cross join (values('public.events'),('public.participants'),('public.restrictions'),('public.wishes'),('public.assignments'),
  ('private.invitations'),('private.participant_sessions'),('private.access_limits'),('private.draw_publications'),('private.participant_accounts'),('private.account_enrollments')) t(table_name)
group by r.role;

select r.role, not bool_or(has_function_privilege(r.role, f.signature, 'EXECUTE')) as sin_rpc_privilegiada
from (values('anon'),('authenticated')) r(role)
cross join (values('public.access_command(uuid,uuid,text,jsonb)'),('public.access_rate_limit(uuid,text,text)'),
  ('private.access_command_core(uuid,uuid,text,jsonb)'),('private.access_command_phase3(uuid,uuid,text,jsonb)'),('private.draw_graph(uuid)'),('private.access_command_accounts_base(uuid,uuid,text,jsonb)'),('private.account_participant(uuid,uuid)'),('private.remember_participant_accounts(uuid)'),('private.claim_account_enrollments(uuid)'),('private.access_command_password_base(uuid,uuid,text,jsonb)')) f(signature)
group by r.role;

select has_function_privilege('service_role','public.access_command(uuid,uuid,text,jsonb)','EXECUTE') as servidor_habilitado;
-- Esperado: todos los booleanos true. Completar pruebas de aislamiento con usuarios reales.
