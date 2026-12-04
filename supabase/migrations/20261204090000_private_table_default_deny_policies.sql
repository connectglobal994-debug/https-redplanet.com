-- Explicit default-deny policies for operational tables that are intentionally
-- accessed only from trusted server code using the service_role key.
do $$
declare
  t text;
  names text[] := array[
    'audit_events',
    'investor_enquiries',
    'membership_leads',
    'payment_refunds',
    'payment_webhook_events',
    'rp_ai_usage_buckets',
    'rp_job_application_reviews'
  ];
begin
  foreach t in array names loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format('drop policy if exists %I on public.%I', t || '_deny_client_access', t);
      execute format(
        'create policy %I on public.%I for all to anon, authenticated using (false) with check (false)',
        t || '_deny_client_access', t
      );
    end if;
  end loop;
end $$;
