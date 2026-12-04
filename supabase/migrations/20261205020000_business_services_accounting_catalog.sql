-- RED PLANET commercial service catalogue, business enquiries and accounting-provider registry.
-- Apply to development first. Public clients can only read published catalogue entries.
-- Enquiries are written only through server-side service-role APIs; no client table access.

create table if not exists public.rp_business_services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
  name text not null check (char_length(name) between 3 and 120),
  tagline text not null default '' check (char_length(tagline) <= 180),
  description text not null check (char_length(description) between 30 and 4000),
  category text not null check (char_length(category) between 2 and 80),
  features text[] not null default '{}',
  pricing_model text not null default 'custom_quote'
    check (pricing_model in ('custom_quote','fixed','monthly','usage_based')),
  price_minor bigint check (price_minor is null or price_minor >= 0),
  currency char(3) not null default 'KES',
  billing_period text,
  price_note text not null default 'Scope and pricing confirmed after discovery.' check (char_length(price_note) <= 300),
  delivery_window text,
  public_disclaimer text,
  status text not null default 'draft' check (status in ('draft','published','paused','archived')),
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rp_business_services_price_model_check check (
    (pricing_model = 'custom_quote' and price_minor is null)
    or pricing_model <> 'custom_quote'
  )
);

create index if not exists rp_business_services_public_idx
  on public.rp_business_services(status, sort_order, name);

alter table public.rp_business_services enable row level security;
drop policy if exists rp_business_services_public_read on public.rp_business_services;
create policy rp_business_services_public_read
  on public.rp_business_services for select to anon, authenticated
  using (status = 'published');

revoke all on public.rp_business_services from anon, authenticated;
grant select on public.rp_business_services to anon, authenticated;
grant all on public.rp_business_services to service_role;

create table if not exists public.rp_business_service_inquiries (
  id uuid primary key default gen_random_uuid(),
  service_id uuid references public.rp_business_services(id) on delete set null,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  email text not null check (char_length(btrim(email)) between 5 and 254),
  email_normalized text generated always as (lower(btrim(email))) stored,
  organization text check (organization is null or char_length(organization) <= 180),
  phone text check (phone is null or char_length(phone) <= 40),
  country text,
  message text not null check (char_length(btrim(message)) between 20 and 5000),
  budget_range text,
  desired_start text,
  consented_at timestamptz not null,
  source text not null default 'website',
  status text not null default 'new'
    check (status in ('new','qualified','discovery_scheduled','proposal_sent','won','lost','spam')),
  assigned_to uuid references auth.users(id) on delete set null,
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists rp_business_service_inquiries_status_idx
  on public.rp_business_service_inquiries(status, created_at desc);
create index if not exists rp_business_service_inquiries_email_idx
  on public.rp_business_service_inquiries(email_normalized, created_at desc);

alter table public.rp_business_service_inquiries enable row level security;
revoke all on public.rp_business_service_inquiries from anon, authenticated;
grant all on public.rp_business_service_inquiries to service_role;

comment on table public.rp_business_service_inquiries is
  'Private service enquiries. Website writes and management reads use the server-side service role; public clients have no direct access.';

create table if not exists public.rp_accounting_provider_catalog (
  id uuid primary key default gen_random_uuid(),
  provider text not null unique check (provider in ('quickbooks_online','xero','zoho_books')),
  display_name text not null,
  description text not null,
  official_docs_url text not null,
  connection_method text not null default 'oauth2',
  status text not null default 'setup_required'
    check (status in ('planned','setup_required','sandbox_testing','available','paused')),
  supports_invoices boolean not null default false,
  supports_contacts boolean not null default false,
  supports_expenses boolean not null default false,
  supports_reports boolean not null default false,
  notes text not null default '',
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.rp_accounting_provider_catalog enable row level security;
drop policy if exists rp_accounting_provider_catalog_public_read on public.rp_accounting_provider_catalog;
create policy rp_accounting_provider_catalog_public_read
  on public.rp_accounting_provider_catalog for select to anon, authenticated
  using (status <> 'paused');

revoke all on public.rp_accounting_provider_catalog from anon, authenticated;
grant select on public.rp_accounting_provider_catalog to anon, authenticated;
grant all on public.rp_accounting_provider_catalog to service_role;

insert into public.rp_business_services
  (slug,name,tagline,description,category,features,pricing_model,price_note,delivery_window,public_disclaimer,status,sort_order)
values
  ('bookkeeping-finance-operations','Bookkeeping & Finance Operations','Organize the numbers. Understand the business.',
   'Structured bookkeeping support, transaction organization, reconciliation workflows, monthly record preparation and management reporting coordination for growing businesses.',
   'Finance & Accounting',
   array['Bookkeeping workflow setup','Transaction categorization and record organization','Bank and payment reconciliation support','Monthly management-pack preparation','Cash-flow visibility and operating reports'],
   'custom_quote','Scoped after reviewing transaction volume, accounting system and reporting needs.','Monthly or project-based',
   'Regulated accounting, tax agency, assurance and audit work is provided only through appropriately licensed practitioners and firms.',
   'published',10),
  ('accounting-software-integration','Accounting Software & Integrations','Connect the tools. Reduce manual work.',
   'Accounting software onboarding, chart-of-account mapping, process design and approved integrations with accounting platforms and business systems.',
   'Finance & Accounting',
   array['Accounting software setup','QuickBooks Online, Xero and Zoho Books integration planning','Data import and mapping','Invoice and expense workflow automation','Access and reconciliation controls'],
   'custom_quote','Provider subscription fees and implementation scope are quoted separately.','Project-based',
   'External accounting platforms require customer authorization and provider application approval.',
   'published',20),
  ('business-intelligence-research','Business Research & Intelligence','Turn evidence into better decisions.',
   'Market, competitor, customer and operating research with documented sources, findings, assumptions and decision-ready reports.',
   'Research & Strategy',
   array['Market and competitor research','Customer and industry intelligence','Commercial opportunity assessment','Data analysis and reporting','Research source registers and evidence reviews'],
   'custom_quote','Price depends on research scope, data access and deliverables.','Project-based or retainer',
   'Research findings distinguish verified facts, estimates and hypotheses.',
   'published',30),
  ('ai-automation-systems','AI & Business Automation','Build repeatable systems for everyday work.',
   'Design and implementation of AI-assisted workflows, integrations, internal tools and operational automation with human review and audit trails.',
   'Technology & Automation',
   array['Workflow automation and orchestration','AI assistants grounded in approved company knowledge','API integrations and webhooks','Human approval queues','Monitoring, error recovery and operating documentation'],
   'custom_quote','Scope, external API usage and operating costs are reviewed before delivery.','Project-based or managed service',
   'AI automation is deployed with permission boundaries, data minimization and human approval for consequential actions.',
   'published',40),
  ('web-software-development','Website & Software Development','Commercial websites backed by working systems.',
   'Product strategy, website engineering, backend development, database design, API integration, testing, deployment and ongoing maintenance.',
   'Technology & Automation',
   array['Website and customer portal development','Backend and database architecture','Secure account and role management','Payments and provider integrations','Quality assurance and deployment monitoring'],
   'custom_quote','A written specification and acceptance criteria are agreed before implementation.','Project-based or retainer',
   'Payment functionality is sandbox-tested and released only after the client approves requirements.',
   'published',50),
  ('recruitment-talent-assessment','Recruitment & Talent Assessment','Find people who can demonstrate the work.',
   'Role design, candidate sourcing support, structured skills assessments, technical screening, interview coordination and recruitment operations.',
   'People & Recruitment',
   array['Job descriptions and competency matrices','Candidate screening and portfolio review','Role-specific practical assessments','Structured interview scorecards','Recruitment pipeline and onboarding workflows'],
   'custom_quote','Recruitment fees depend on role seniority, sourcing scope and trial arrangements.','Per-role or project-based',
   'Employment decisions remain with the hiring organization; AI-assisted screening is reviewed by people.',
   'published',60),
  ('media-content-distribution','Media, Content & Distribution','Produce and distribute culture at scale.',
   'Creative production, editing, content packaging, channel planning, campaign operations and reporting for artists, brands and organizations.',
   'Media & Marketing',
   array['Creative direction and content production','Video and short-form editing','Campaign planning and publishing operations','Creator and media partnerships','Performance reporting'],
   'custom_quote','Production, talent, placement and advertising costs are scoped separately.','Campaign-based or retainer',
   'Paid placements and sponsored content are disclosed; claims and artist narratives require factual approval.',
   'published',70),
  ('live-tv-production','TV, Streaming & Live Production','Broadcast experiences across connected channels.',
   'Planning and technical support for live broadcasts, scheduled programming, video publishing and branded streaming experiences.',
   'Media & Marketing',
   array['Broadcast planning and show production','OBS and streaming setup','Programme and channel management','On-demand video publishing','Broadcast monitoring and post-event reporting'],
   'custom_quote','Streaming provider usage, storage and delivery charges are additional where applicable.','Per-event or managed service',
   'Live streaming depends on a configured streaming provider, authorized content and tested internet/broadcast equipment.',
   'published',80)
on conflict (slug) do update set
  name = excluded.name,
  tagline = excluded.tagline,
  description = excluded.description,
  category = excluded.category,
  features = excluded.features,
  pricing_model = excluded.pricing_model,
  price_minor = excluded.price_minor,
  currency = excluded.currency,
  price_note = excluded.price_note,
  delivery_window = excluded.delivery_window,
  public_disclaimer = excluded.public_disclaimer,
  status = excluded.status,
  sort_order = excluded.sort_order,
  updated_at = now();

insert into public.rp_accounting_provider_catalog
  (provider,display_name,description,official_docs_url,connection_method,status,
   supports_invoices,supports_contacts,supports_expenses,supports_reports,notes,sort_order)
values
  ('quickbooks_online','QuickBooks Online','Connect a customer-authorized QuickBooks Online company for approved accounting workflows.',
   'https://developer.intuit.com/app/developer/qbo/docs/develop/authentication-and-authorization/oauth-2.0',
   'oauth2','setup_required',true,true,true,true,
   'Requires an Intuit developer application, sandbox tests, OAuth consent and secure token storage.',10),
  ('xero','Xero','Connect an authorized Xero organisation for approved accounting workflows.',
   'https://developer.xero.com/documentation/guides/oauth2/overview',
   'oauth2','setup_required',true,true,true,true,
   'Requires Xero app registration, OAuth scopes, tenant consent and webhook validation.',20),
  ('zoho_books','Zoho Books','Connect an authorized Zoho Books organisation for approved accounting workflows.',
   'https://www.zoho.com/books/api/v4/oauth/',
   'oauth2','setup_required',true,true,true,true,
   'Requires a Zoho developer client, region-aware OAuth handling, consent and secure refresh-token storage.',30)
on conflict (provider) do update set
  display_name=excluded.display_name,
  description=excluded.description,
  official_docs_url=excluded.official_docs_url,
  connection_method=excluded.connection_method,
  status=excluded.status,
  supports_invoices=excluded.supports_invoices,
  supports_contacts=excluded.supports_contacts,
  supports_expenses=excluded.supports_expenses,
  supports_reports=excluded.supports_reports,
  notes=excluded.notes,
  sort_order=excluded.sort_order,
  updated_at=now();
