-- Recruitment and contract records are intentionally server-only.
-- No anonymous/authenticated Data API privileges or direct policies.
create table public.rp_team_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role_key text not null check (role_key in ('video_editor','social_media_manager','marketer','creative_collaborator','ai_automation','music_production','operations')),
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  email text not null check (char_length(email) between 3 and 254),
  portfolio_url text check (portfolio_url is null or (portfolio_url like 'https://%' and char_length(portfolio_url) <= 500)),
  experience text not null check (char_length(trim(experience)) between 10 and 3000),
  availability text not null check (char_length(trim(availability)) between 2 and 300),
  status text not null default 'submitted' check (status in ('submitted','reviewing','approved_for_offer','declined')),
  consent_version text not null default 'team-recruitment-v1' check (consent_version = 'team-recruitment-v1'),
  created_at timestamptz not null default now(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  unique (user_id, role_key),
  unique (id,user_id),
  check ((status = 'submitted' and reviewed_by is null and reviewed_at is null) or (status <> 'submitted' and reviewed_by is not null and reviewed_at is not null))
);

create table public.rp_team_contract_templates (
  template_key text primary key check (template_key ~ '^[a-z0-9_-]{1,100}$'),
  title text not null check (char_length(title) between 3 and 160),
  body text not null check (char_length(body) between 100 and 50000),
  source_sha256 text not null check (source_sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

create table public.rp_team_contracts (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null,
  applicant_id uuid not null,
  issuer_user_id uuid not null check (issuer_user_id <> applicant_id),
  template_key text references public.rp_team_contract_templates(template_key),
  title text not null check (char_length(title) between 3 and 160),
  company_legal_name text not null check (char_length(trim(company_legal_name)) between 2 and 180),
  company_signer_name text not null check (char_length(trim(company_signer_name)) between 2 and 120),
  contractor_name text not null check (char_length(trim(contractor_name)) between 2 and 120),
  body text not null check (char_length(body) between 200 and 50000 and body !~ '_{3,}'),
  body_hash text not null check (body_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'issued' check (status in ('issued','contractor_signed','signed','declined','withdrawn')),
  issued_at timestamptz not null default now(),
  contractor_signed_at timestamptz,
  contractor_signed_by uuid,
  contractor_signature text,
  company_signed_at timestamptz,
  company_signed_by uuid,
  company_signature text,
  consent_version text not null default 'rp-esign-v1' check (consent_version = 'rp-esign-v1'),
  closed_at timestamptz,
  foreign key (application_id, applicant_id) references public.rp_team_applications(id,user_id),
  check ((contractor_signed_at is null and contractor_signed_by is null and contractor_signature is null) or
    (contractor_signed_at is not null and contractor_signed_by is not null and contractor_signed_by = applicant_id and contractor_signature is not null and lower(trim(contractor_signature)) = lower(trim(contractor_name)))),
  check ((company_signed_at is null and company_signed_by is null and company_signature is null) or
    (company_signed_at is not null and company_signed_by is not null and company_signed_by = issuer_user_id and company_signature is not null and lower(trim(company_signature)) = lower(trim(company_signer_name)))),
  check (
    (status = 'issued' and contractor_signed_at is null and company_signed_at is null and closed_at is null) or
    (status = 'contractor_signed' and contractor_signed_at is not null and company_signed_at is null and closed_at is null) or
    (status = 'signed' and contractor_signed_at is not null and company_signed_at is not null and closed_at is not null and company_signed_at >= contractor_signed_at) or
    (status in ('declined','withdrawn') and contractor_signed_at is null and company_signed_at is null and closed_at is not null)
  )
);
create unique index rp_team_contracts_one_active_offer on public.rp_team_contracts(application_id) where status in ('issued','contractor_signed','signed');
create index rp_team_contracts_applicant_idx on public.rp_team_contracts(applicant_id,issued_at desc);
create index rp_team_contracts_issuer_idx on public.rp_team_contracts(issuer_user_id,issued_at desc);
create index rp_team_applications_status_idx on public.rp_team_applications(status,created_at desc);

-- Immutable issued document, strictly forward state transitions and append-only signatures.
create function public.rp_team_contract_transition_guard() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'issued' then raise exception 'Offer must begin unsigned'; end if;
    new.body_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(new.body, 'UTF8')), 'hex');
    if not exists (select 1 from public.rp_team_applications a where a.id = new.application_id and a.user_id = new.applicant_id and a.status = 'approved_for_offer' and a.full_name = new.contractor_name) then
      raise exception 'Offer requires approved application and matching person';
    end if;
    return new;
  end if;
  if row(old.id,old.application_id,old.applicant_id,old.issuer_user_id,old.template_key,old.title,old.company_legal_name,old.company_signer_name,old.contractor_name,old.body,old.body_hash,old.issued_at,old.consent_version)
    is distinct from row(new.id,new.application_id,new.applicant_id,new.issuer_user_id,new.template_key,new.title,new.company_legal_name,new.company_signer_name,new.contractor_name,new.body,new.body_hash,new.issued_at,new.consent_version) then
      raise exception 'Issued agreement is immutable';
  end if;
  if old.status = 'issued' and new.status in ('contractor_signed','declined','withdrawn') then return new; end if;
  if old.status = 'contractor_signed' and new.status = 'signed'
    and row(old.contractor_signed_at,old.contractor_signed_by,old.contractor_signature)
      is not distinct from row(new.contractor_signed_at,new.contractor_signed_by,new.contractor_signature) then return new; end if;
  raise exception 'Invalid agreement transition';
end;
$$;
create trigger rp_team_contract_transition before insert or update on public.rp_team_contracts
for each row execute function public.rp_team_contract_transition_guard();

alter table public.rp_team_applications enable row level security;
alter table public.rp_team_contract_templates enable row level security;
alter table public.rp_team_contracts enable row level security;
revoke all on public.rp_team_applications, public.rp_team_contract_templates, public.rp_team_contracts from public, anon, authenticated, service_role;
grant select,insert on public.rp_team_applications to service_role;
grant update(status,reviewed_by,reviewed_at) on public.rp_team_applications to service_role;
grant select,insert on public.rp_team_contract_templates to service_role;
grant select,insert on public.rp_team_contracts to service_role;
grant update(status,contractor_signed_at,contractor_signed_by,contractor_signature,company_signed_at,company_signed_by,company_signature,closed_at) on public.rp_team_contracts to service_role;
revoke all on function public.rp_team_contract_transition_guard() from public, anon, authenticated;
