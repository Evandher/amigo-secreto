begin;
-- Una identidad Auth solo representa una persona activa dentro de cada evento.
-- Evita ambigüedad al confirmar o editar deseos; permite participar en varios eventos.
create unique index participant_sessions_one_identity_per_event_idx
  on private.participant_sessions(event_id,auth_user_id) where revoked_at is null;
commit;
