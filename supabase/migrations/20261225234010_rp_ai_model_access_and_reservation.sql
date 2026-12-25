-- AI model access and atomic rate reservations, aligned with existing membership plans.
create table public.rp_ai_platform_daily_usage (
  bucket_start timestamptz primary key,
  request_count integer not null check (request_count >= 0),
  chars_total bigint not null check (chars_total >= 0),
  updated_at timestamptz not null default now()
);
alter table public.rp_ai_platform_daily_usage enable row level security;
revoke all on public.rp_ai_platform_daily_usage from public, anon, authenticated, service_role;
grant select,insert,update on public.rp_ai_platform_daily_usage to service_role;
create policy "Server-only AI usage" on public.rp_ai_platform_daily_usage for all to service_role using (true) with check (true);

create function public.rp_ai_model_access(p_user_id uuid) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_tier text := 'free';
  v_minute integer := 3;
  v_day integer := 10;
  v_chars integer := 12000;
  v_output integer := 1024;
  v_minute_start timestamptz := pg_catalog.date_trunc('minute',now(),'UTC');
  v_day_start timestamptz := pg_catalog.date_trunc('day',now(),'UTC');
  v_minute_used integer := 0;
  v_day_used integer := 0;
begin
  if p_user_id is null then raise exception 'User required' using errcode='22023'; end if;
  select case when m.plan_code in ('pro_monthly','pro_annual') then 'pro' else 'basic' end
    into v_tier from public.memberships m
    where m.user_id=p_user_id and m.status='active' and m.current_period_start<=now()
      and m.current_period_end>now() and m.plan_code in ('basic_monthly','basic_annual','pro_monthly','pro_annual')
    order by case when m.plan_code in ('pro_monthly','pro_annual') then 2 else 1 end desc,m.current_period_end desc limit 1;
  v_tier:=coalesce(v_tier,'free');
  if v_tier='pro' then v_minute:=20; v_day:=500; v_chars:=100000; v_output:=4096;
  elsif v_tier='basic' then v_minute:=10; v_day:=100; v_chars:=40000; v_output:=2048; end if;
  select request_count into v_minute_used from public.rp_ai_usage_buckets where user_id=p_user_id and bucket_scope='minute' and bucket_start=v_minute_start;
  select request_count into v_day_used from public.rp_ai_usage_buckets where user_id=p_user_id and bucket_scope='day' and bucket_start=v_day_start;
  return pg_catalog.jsonb_build_object('tier',v_tier,'minuteLimit',v_minute,'dayLimit',v_day,'requestChars',v_chars,'outputTokens',v_output,'minuteUsed',coalesce(v_minute_used,0),'dayUsed',coalesce(v_day_used,0),'resetAt',v_day_start+interval '1 day');
end; $$;
revoke all on function public.rp_ai_model_access(uuid) from public, anon, authenticated;
grant execute on function public.rp_ai_model_access(uuid) to service_role;

create function public.rp_ai_reserve_model(p_user_id uuid, p_request_chars integer, p_daily_cap integer) returns jsonb
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_access jsonb;
  v_minute integer;
  v_day integer;
  v_platform integer;
  v_minute_start timestamptz:=pg_catalog.date_trunc('minute',now(),'UTC');
  v_day_start timestamptz:=pg_catalog.date_trunc('day',now(),'UTC');
begin
  if p_user_id is null or p_request_chars is null or p_request_chars<1 or p_daily_cap is null or p_daily_cap<1 or p_daily_cap>10000 then
    raise exception 'Invalid AI reservation' using errcode='22023';
  end if;
  v_access:=public.rp_ai_model_access(p_user_id);
  if p_request_chars>(v_access->>'requestChars')::integer then raise exception 'AI request size limit exceeded' using errcode='P0001'; end if;
  insert into public.rp_ai_platform_daily_usage(bucket_start,request_count,chars_total)
    values(v_day_start,1,p_request_chars)
    on conflict(bucket_start) do update set request_count=public.rp_ai_platform_daily_usage.request_count+1,
      chars_total=public.rp_ai_platform_daily_usage.chars_total+excluded.chars_total,updated_at=now()
    where public.rp_ai_platform_daily_usage.request_count<p_daily_cap returning request_count into v_platform;
  if v_platform is null then raise exception 'AI platform quota exceeded' using errcode='P0001'; end if;
  insert into public.rp_ai_usage_buckets(user_id,bucket_scope,bucket_start,request_count,chars_total)
    values(p_user_id,'minute',v_minute_start,1,p_request_chars)
    on conflict(user_id,bucket_scope,bucket_start) do update set request_count=public.rp_ai_usage_buckets.request_count+1,
      chars_total=public.rp_ai_usage_buckets.chars_total+excluded.chars_total,updated_at=now()
    where public.rp_ai_usage_buckets.request_count<(v_access->>'minuteLimit')::integer returning request_count into v_minute;
  if v_minute is null then raise exception 'AI minute quota exceeded' using errcode='P0001'; end if;
  insert into public.rp_ai_usage_buckets(user_id,bucket_scope,bucket_start,request_count,chars_total)
    values(p_user_id,'day',v_day_start,1,p_request_chars)
    on conflict(user_id,bucket_scope,bucket_start) do update set request_count=public.rp_ai_usage_buckets.request_count+1,
      chars_total=public.rp_ai_usage_buckets.chars_total+excluded.chars_total,updated_at=now()
    where public.rp_ai_usage_buckets.request_count<(v_access->>'dayLimit')::integer returning request_count into v_day;
  if v_day is null then raise exception 'AI daily quota exceeded' using errcode='P0001'; end if;
  return v_access || pg_catalog.jsonb_build_object('allowed',true,'minuteUsed',v_minute,'dayUsed',v_day);
end; $$;
revoke all on function public.rp_ai_reserve_model(uuid,integer,integer) from public, anon, authenticated;
grant execute on function public.rp_ai_reserve_model(uuid,integer,integer) to service_role;
