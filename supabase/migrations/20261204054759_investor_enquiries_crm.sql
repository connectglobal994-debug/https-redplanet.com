-- Private CRM storage for Red Planet investor and strategic enquiries.
-- Applied to the development Supabase project as version 20261204054759.
create table if not exists public.investor_enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  email text not null check (char_length(btrim(email)) between 5 and 254),
  enquiry_type text not null default 'investor'
    check (enquiry_type in ('investor','collaborator','press','strategic')),
  investment_tier text not null default '',
  message text not null check (char_length(btrim(message)) between 1 and 3000),
  consent_at timestamptz not null,
  status text not null default 'new'
    check (status in ('new','reviewing','qualified','awaiting_response','converted','closed','unqualified')),
  assigned_to uuid references auth.users(id) on delete set null,
  staff_notes text,
  source text not null default 'website',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists investor_enquiries_queue_idx on public.investor_enquiries(status,created_at desc);
create index if not exists investor_enquiries_email_idx on public.investor_enquiries(lower(email));
alter table public.investor_enquiries enable row level security;
revoke all on public.investor_enquiries from anon,authenticated;
grant all on public.investor_enquiries to service_role;
comment on table public.investor_enquiries is
  'Private Red Planet investor and strategic enquiries. Public submissions are stored only through the server API; staff access is role-gated by the server.';
