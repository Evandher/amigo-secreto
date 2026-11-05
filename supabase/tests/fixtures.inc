-- Exclusivamente pruebas locales; nunca se ejecuta como seed ni migración.
insert into auth.users (id, email, is_anonymous, email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000001', 'organizador-a@example.test', false, now()),
 ('00000000-0000-4000-8000-000000000002', 'organizador-b@example.test', false, now()),
 ('00000000-0000-4000-8000-000000000003', null, true, null),
 ('00000000-0000-4000-8000-000000000004', null, true, null);
insert into auth.sessions (id, user_id) values
 ('90000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003'),
 ('90000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000004');
insert into public.events (id, organizer_id, name, delivery_date, budget) values
 ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'Evento A de prueba', '2026-12-24', 35),
 ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', 'Evento B de prueba', '2026-12-24', 35);
insert into public.participants (id, event_id, name, status, confirmed_at)
select ('20000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
 '10000000-0000-4000-8000-000000000001', 'Persona demo ' || n, 'confirmed', now()
from generate_series(1,6) n;
insert into public.participants (id, event_id, name, status, confirmed_at) values
 ('20000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002', 'Persona otro evento', 'confirmed', now());
insert into private.invitations (id, event_id, participant_id, token_hash, expires_at, consumed_at, consumed_by) values
 ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001', repeat('a',64), now()+interval '7 days', now(), '00000000-0000-4000-8000-000000000003'),
 ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000007', repeat('b',64), now()+interval '7 days', now(), '00000000-0000-4000-8000-000000000004');
insert into private.participant_sessions (event_id,participant_id,invitation_id,auth_user_id,auth_session_id,expires_at) values
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
  '30000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003',
  '90000000-0000-4000-8000-000000000003',now()+interval '7 days'),
 ('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000007',
  '30000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000004',
  '90000000-0000-4000-8000-000000000004',now()+interval '7 days');
insert into public.wishes (event_id,participant_id,slot,description) values
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',1,'Deseo propio demo'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002',1,'Deseo destinatario demo'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003',1,'Deseo ajeno demo'),
 ('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000007',1,'Deseo otro evento');
-- Asignaciones FIJAS de prueba, sin algoritmo. Permanecen ocultas mientras el evento esté en draft.
insert into public.assignments (event_id,giver_id,recipient_id)
select '10000000-0000-4000-8000-000000000001',
 ('20000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
 ('20000000-0000-4000-8000-'||lpad((n % 6 + 1)::text,12,'0'))::uuid
from generate_series(1,6) n;
