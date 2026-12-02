-- Private membership enquiry storage. Existing membership UI/API already expects
-- this table; writes must go through the server-side Supabase service-role client.
CREATE TABLE IF NOT EXISTS public.membership_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 100),
  email text NOT NULL CHECK (char_length(email) <= 254),
  email_normalized text GENERATED ALWAYS AS (lower(btrim(email))) STORED,
  privacy_consent_at timestamptz NOT NULL,
  source text NOT NULL DEFAULT 'website' CHECK (char_length(source) <= 50),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS membership_leads_email_normalized_uidx
  ON public.membership_leads (email_normalized);

ALTER TABLE public.membership_leads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.membership_leads FROM anon, authenticated;
GRANT ALL ON TABLE public.membership_leads TO service_role;

COMMENT ON TABLE public.membership_leads IS 'Private website membership enquiries. Writes are performed server-side using the Supabase service role; public clients have no direct table access.';
