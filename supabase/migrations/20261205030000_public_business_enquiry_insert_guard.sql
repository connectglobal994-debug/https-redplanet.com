-- Public visitors may create a new enquiry, but cannot read or manage the pipeline.
alter table public.rp_business_service_inquiries enable row level security;
drop policy if exists rp_business_service_inquiries_public_insert on public.rp_business_service_inquiries;
create policy rp_business_service_inquiries_public_insert
  on public.rp_business_service_inquiries
  for insert to anon, authenticated
  with check (
    status = 'new'
    and source = 'website'
    and admin_notes is null
    and assigned_to is null
    and consented_at >= now() - interval '15 minutes'
    and consented_at <= now() + interval '1 minute'
    and char_length(btrim(full_name)) between 2 and 120
    and char_length(btrim(email)) between 5 and 254
    and email_normalized ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    and char_length(btrim(message)) between 20 and 5000
    and (organization is null or char_length(organization) <= 180)
    and (phone is null or char_length(phone) <= 40)
    and (country is null or char_length(country) <= 80)
    and (budget_range is null or char_length(budget_range) <= 100)
    and (desired_start is null or char_length(desired_start) <= 100)
    and (service_id is null or exists (
      select 1 from public.rp_business_services s
      where s.id = service_id and s.status = 'published'
    ))
  );
revoke all on public.rp_business_service_inquiries from anon, authenticated;
grant insert (service_id,full_name,email,organization,phone,country,message,budget_range,desired_start,consented_at)
  on public.rp_business_service_inquiries to anon, authenticated;
grant all on public.rp_business_service_inquiries to service_role;
