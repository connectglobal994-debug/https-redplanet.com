-- Test-only billing records. Never grant membership or insert real payment/refund records.
create table if not exists public.rp_stripe_test_checkouts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null unique references auth.users(id) on delete cascade,
 plan_code text not null check (plan_code in ('basic_monthly','pro_monthly')),
 price_id text not null check (price_id ~ '^price_[A-Za-z0-9_]+$'),
 session_id text unique check (session_id is null or session_id ~ '^cs_test_[A-Za-z0-9_]+$'),
 subscription_id text unique check (subscription_id is null or subscription_id ~ '^sub_[A-Za-z0-9_]+$'),
 status text not null default 'reserved' check (status in ('reserved','checkout_completed','expired','test_paid','test_payment_failed','cancelled')),
 latest_event_at bigint not null default 0,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.rp_stripe_test_events (
 event_id text primary key check (event_id ~ '^evt_[A-Za-z0-9_]+$'),
 attempt_id uuid not null references public.rp_stripe_test_checkouts(id) on delete cascade,
 event_type text not null check (event_type in ('checkout.session.completed','checkout.session.expired','invoice.paid','invoice.payment_failed','customer.subscription.deleted')),
 event_created bigint not null check(event_created>0),
 invoice_id text check (invoice_id is null or invoice_id ~ '^in_[A-Za-z0-9_]+$'),
 amount_minor bigint check(amount_minor is null or amount_minor in (2000,4200)),
 received_at timestamptz not null default now()
);
create unique index if not exists rp_stripe_test_once_paid_invoice on public.rp_stripe_test_events(invoice_id) where event_type='invoice.paid';
create index if not exists rp_stripe_test_event_attempt_idx on public.rp_stripe_test_events(attempt_id);
alter table public.rp_stripe_test_checkouts enable row level security;
alter table public.rp_stripe_test_events enable row level security;
revoke all on public.rp_stripe_test_checkouts,public.rp_stripe_test_events from public,anon,authenticated;
grant select,insert,update on public.rp_stripe_test_checkouts to service_role;
grant select,insert on public.rp_stripe_test_events to service_role;

create or replace function public.rp_stripe_record_test_event(
 p_attempt_id uuid,p_event_id text,p_event_type text,p_created bigint,p_session_id text,p_subscription_id text,p_invoice_id text,p_amount_minor bigint
) returns boolean language plpgsql security invoker set search_path='' as $$
declare
 a public.rp_stripe_test_checkouts%rowtype;
 inserted integer;
 next_status text;
begin
 if p_created is null or p_created<=0 or p_created>extract(epoch from now())+300 then raise exception 'invalid test event clock';end if;
 select * into a from public.rp_stripe_test_checkouts where id=p_attempt_id for update;
 if not found then raise exception 'test checkout not found';end if;
 if (p_session_id is not null and a.session_id is not null and a.session_id<>p_session_id) or (p_subscription_id is not null and a.subscription_id is not null and a.subscription_id<>p_subscription_id) then raise exception 'test checkout reference mismatch';end if;
 if p_event_type in ('checkout.session.completed','checkout.session.expired') and p_session_id is null then raise exception 'session required';end if;
 if p_event_type in ('invoice.paid','invoice.payment_failed','customer.subscription.deleted','checkout.session.completed') and p_subscription_id is null then raise exception 'subscription required';end if;
 if p_event_type in ('invoice.paid','invoice.payment_failed') and p_invoice_id is null then raise exception 'invoice required';end if;
 if p_event_type='invoice.paid' and p_amount_minor is distinct from (case a.plan_code when 'basic_monthly' then 2000::bigint else 4200::bigint end) then raise exception 'test invoice amount mismatch';end if;
 if p_event_type<>'invoice.paid' and p_amount_minor is not null then raise exception 'unexpected payment amount';end if;
 insert into public.rp_stripe_test_events(event_id,attempt_id,event_type,event_created,invoice_id,amount_minor)
 values(p_event_id,p_attempt_id,p_event_type,p_created,p_invoice_id,p_amount_minor) on conflict do nothing;
 get diagnostics inserted=row_count;
 if inserted=0 then return false;end if;
 next_status=case p_event_type when 'checkout.session.completed' then 'checkout_completed' when 'checkout.session.expired' then 'expired' when 'invoice.paid' then 'test_paid' when 'invoice.payment_failed' then 'test_payment_failed' when 'customer.subscription.deleted' then 'cancelled' else null end;
 if next_status is null then raise exception 'unrecognized event';end if;
 update public.rp_stripe_test_checkouts set
  session_id=coalesce(session_id,p_session_id),subscription_id=coalesce(subscription_id,p_subscription_id),
  status=case
   when status='cancelled' then status
   when next_status='cancelled' then next_status
   when next_status in ('checkout_completed','expired') and status not in ('reserved','checkout_completed') then status
   when next_status='test_payment_failed' and latest_event_at=p_created and status='test_paid' then status
   when p_created>=latest_event_at then next_status else status end,
  latest_event_at=greatest(latest_event_at,p_created),updated_at=now()
 where id=p_attempt_id;
 return true;
end;
$$;
revoke all on function public.rp_stripe_record_test_event(uuid,text,text,bigint,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.rp_stripe_record_test_event(uuid,text,text,bigint,text,text,text,bigint) to service_role;
