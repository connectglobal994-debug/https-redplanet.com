-- Existing core schema creates membership_leads before the newer private-intake
-- migration. Add the normalized generated field explicitly so the later unique
-- index and case-insensitive deduplication migration is reproducible on a fresh DB.
alter table public.membership_leads
  add column if not exists email_normalized text
  generated always as (lower(btrim(email))) stored;
