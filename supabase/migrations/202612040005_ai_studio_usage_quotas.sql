-- Persistent per-user AI Studio quotas. Buckets are atomic under concurrent requests.
create table if not exists public.rp_ai_usage_buckets (
 user_id uuid not null references auth.users(id) on delete cascade,
 bucket_scope text not null check(bucket_scope in ('minute','day')),
 bucket_start timestamptz not null,
 request_count integer not null default 0,
 chars_total bigint not null default 0,
 updated_at timestamptz not null default now(),
 primary key(user_id,bucket_scope,bucket_start)
);
alter table public.rp_ai_usage_buckets enable row level security;
revoke all on public.rp_ai_usage_buckets from anon,authenticated;
grant all on public.rp_ai_usage_buckets to service_role;

create or replace function public.rp_ai_consume_quota(p_user_id uuid,p_request_chars integer)
returns table(allowed boolean,minute_count integer,day_count integer)
language plpgsql security definer set search_path=''
as $$
declare
 v_minute integer;
 v_day integer;
 v_now timestamptz := date_trunc('minute',now());
 v_day_start timestamptz := date_trunc('day',now());
begin
 if coalesce(auth.role(),'') <> 'service_role' or p_user_id is null then
   raise exception 'Service role required' using errcode='42501';
 end if;
 if p_request_chars < 0 or p_request_chars > 100000 then
   raise exception 'Invalid usage amount' using errcode='22023';
 end if;
 insert into public.rp_ai_usage_buckets(user_id,bucket_scope,bucket_start,request_count,chars_total)
 values(p_user_id,'minute',v_now,1,p_request_chars)
 on conflict(user_id,bucket_scope,bucket_start) do update
 set request_count=public.rp_ai_usage_buckets.request_count+1,
     chars_total=public.rp_ai_usage_buckets.chars_total+excluded.chars_total,
     updated_at=now()
 where public.rp_ai_usage_buckets.request_count < 12
 returning request_count into v_minute;
 if v_minute is null then raise exception 'AI minute quota exceeded' using errcode='P0001'; end if;

 insert into public.rp_ai_usage_buckets(user_id,bucket_scope,bucket_start,request_count,chars_total)
 values(p_user_id,'day',v_day_start,1,p_request_chars)
 on conflict(user_id,bucket_scope,bucket_start) do update
 set request_count=public.rp_ai_usage_buckets.request_count+1,
     chars_total=public.rp_ai_usage_buckets.chars_total+excluded.chars_total,
     updated_at=now()
 where public.rp_ai_usage_buckets.request_count < 150
 returning request_count into v_day;
 if v_day is null then raise exception 'AI daily quota exceeded' using errcode='P0001'; end if;
 return query select true,v_minute,v_day;
end;
$$;
revoke all on function public.rp_ai_consume_quota(uuid,integer) from public,anon,authenticated;
grant execute on function public.rp_ai_consume_quota(uuid,integer) to service_role;
