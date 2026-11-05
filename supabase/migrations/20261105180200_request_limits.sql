begin;
-- Separar el límite general del parseo: incluso JSON o formularios inválidos cuentan.
create or replace function public.access_rate_limit(p_actor uuid,p_action text,p_token_hash text default null) returns boolean
language plpgsql security definer set search_path='' as $$
declare allowed boolean := true;
begin
  delete from private.access_limits where bucket < now()-interval '1 day';
  if p_action='request' then
    allowed:=private.take_limit('global',60,300) and allowed;
    allowed:=private.take_limit('user:'||p_actor::text,60,60) and allowed;
  elsif p_action='redeem_invitation' then
    allowed:=private.take_limit('redeem:'||p_actor::text,900,5) and allowed;
    if p_token_hash is not null then
      allowed:=private.take_limit('token:'||p_token_hash,900,5) and allowed;
    end if;
  elsif p_action in ('issue_invitation','add_participant') then
    allowed:=private.take_limit('issue:'||p_actor::text,3600,30) and allowed;
  end if;
  return allowed;
end;
$$;
revoke all on function public.access_rate_limit(uuid,text,text) from public,anon,authenticated;
grant execute on function public.access_rate_limit(uuid,text,text) to service_role;
commit;
