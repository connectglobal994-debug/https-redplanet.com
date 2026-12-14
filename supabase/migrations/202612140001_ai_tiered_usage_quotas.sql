-- RED PLANET AI plan-specific usage limits.
-- Entitlements are derived only from verified, active membership rows.
-- All AI answers (model and offline reference) must pass this service-role-only RPC.

create or replace function public.rp_ai_consume_quota(
  p_user_id uuid,
  p_request_chars integer
)
returns table(allowed boolean, minute_count integer, day_count integer)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_minute integer;
  v_day integer;
  v_now timestamptz := date_trunc('minute', now());
  v_day_start timestamptz := date_trunc('day', now());
  v_tier text := 'free';
  v_minute_limit integer := 3;
  v_day_limit integer := 10;
  v_request_char_limit integer := 12000;
begin
  if coalesce(auth.role(), '') <> 'service_role' or p_user_id is null then
    raise exception 'Service role required' using errcode = '42501';
  end if;

  if p_request_chars is null or p_request_chars < 0 or p_request_chars > 100000 then
    raise exception 'Invalid usage amount' using errcode = '22023';
  end if;

  select case
    when m.plan_code in ('pro_monthly', 'pro_annual') then 'pro'
    when m.plan_code in ('basic_monthly', 'basic_annual') then 'basic'
    else 'free'
  end
  into v_tier
  from public.memberships as m
  where m.user_id = p_user_id
    and m.status = 'active'
    and m.current_period_end > now()
    and m.plan_code in ('basic_monthly', 'basic_annual', 'pro_monthly', 'pro_annual')
  order by case when m.plan_code in ('pro_monthly', 'pro_annual') then 2 else 1 end desc,
           m.current_period_end desc
  limit 1;

  v_tier := coalesce(v_tier, 'free');

  if v_tier = 'pro' then
    v_minute_limit := 20;
    v_day_limit := 500;
    v_request_char_limit := 100000;
  elsif v_tier = 'basic' then
    v_minute_limit := 10;
    v_day_limit := 100;
    v_request_char_limit := 40000;
  end if;

  if p_request_chars > v_request_char_limit then
    raise exception 'AI request size limit exceeded for % plan', v_tier using errcode = 'P0001';
  end if;

  insert into public.rp_ai_usage_buckets(user_id, bucket_scope, bucket_start, request_count, chars_total)
  values(p_user_id, 'minute', v_now, 1, p_request_chars)
  on conflict(user_id, bucket_scope, bucket_start) do update
    set request_count = public.rp_ai_usage_buckets.request_count + 1,
        chars_total = public.rp_ai_usage_buckets.chars_total + excluded.chars_total,
        updated_at = now()
    where public.rp_ai_usage_buckets.request_count < v_minute_limit
  returning request_count into v_minute;

  if v_minute is null then
    raise exception 'AI minute quota exceeded' using errcode = 'P0001';
  end if;

  insert into public.rp_ai_usage_buckets(user_id, bucket_scope, bucket_start, request_count, chars_total)
  values(p_user_id, 'day', v_day_start, 1, p_request_chars)
  on conflict(user_id, bucket_scope, bucket_start) do update
    set request_count = public.rp_ai_usage_buckets.request_count + 1,
        chars_total = public.rp_ai_usage_buckets.chars_total + excluded.chars_total,
        updated_at = now()
    where public.rp_ai_usage_buckets.request_count < v_day_limit
  returning request_count into v_day;

  if v_day is null then
    raise exception 'AI daily quota exceeded' using errcode = 'P0001';
  end if;

  return query select true, v_minute, v_day;
end;
$function$;

revoke all on function public.rp_ai_consume_quota(uuid, integer) from public, anon, authenticated;
grant execute on function public.rp_ai_consume_quota(uuid, integer) to service_role;
