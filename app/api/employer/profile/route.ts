import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const clean = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const optionalUrl = (value: unknown): string | null | false => {
  const raw = clean(value, 2048);
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : false;
  } catch { return false; }
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type IdentityContext = { userId: string } | { error: NextResponse };

async function identity(request: NextRequest): Promise<IdentityContext> {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return { error: NextResponse.json({ error: 'Sign in to create an employer profile.' }, { status: 401 }) };
  if (!hasSupabaseAdminConfig()) return { error: NextResponse.json({ error: 'Employer services are not configured.' }, { status: 503 }) };
  return { userId };
}

export async function GET(request: NextRequest) {
  const auth = await identity(request);
  if ('error' in auth) return auth.error;
  try {
    const rows = await supabaseAdmin<Record<string, unknown>[]>(
      'job_employer_profiles?owner_user_id=eq.' + encodeURIComponent(auth.userId!)
      + '&select=id,organization_name,website_url,contact_email,verification_status,verified_at,created_at,updated_at&limit=1'
    );
    return NextResponse.json({ profile: rows[0] ?? null });
  } catch (error) {
    console.error('Employer profile load failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not load your employer profile.' }, { status: 503 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = await identity(request);
  if (auth.error) return auth.error;
  let body: { organizationName?: unknown; websiteUrl?: unknown; contactEmail?: unknown };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const organizationName = clean(body.organizationName, 160);
  const websiteUrl = optionalUrl(body.websiteUrl);
  const contactEmail = clean(body.contactEmail, 254).toLowerCase();
  if (organizationName.length < 2) return NextResponse.json({ error: 'Enter your organization name.' }, { status: 400 });
  if (websiteUrl === false) return NextResponse.json({ error: 'Enter a valid HTTP or HTTPS company website.' }, { status: 400 });
  if (contactEmail && !EMAIL.test(contactEmail)) return NextResponse.json({ error: 'Enter a valid contact email.' }, { status: 400 });

  try {
    const existing = await supabaseAdmin<Record<string, unknown>[]>(
      'job_employer_profiles?owner_user_id=eq.' + encodeURIComponent(auth.userId!)
      + '&select=id,verification_status&limit=1'
    );
    const payload = {
      organization_name: organizationName,
      website_url: websiteUrl,
      contact_email: contactEmail || null,
      updated_at: new Date().toISOString(),
    };

    let rows: Record<string, unknown>[];
    if (existing[0]) {
      if (existing[0].verification_status !== 'pending') {
        return NextResponse.json({
          error: 'Your verification decision is locked. Contact Red Planet Careers support to amend verified or rejected organization details.',
        }, { status: 409 });
      }
      rows = await supabaseAdmin<Record<string, unknown>[]>(
        'job_employer_profiles?id=eq.' + encodeURIComponent(String(existing[0].id)),
        { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(payload) }
      );
    } else {
      rows = await supabaseAdmin<Record<string, unknown>[]>('job_employer_profiles', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          owner_user_id: auth.userId,
          ...payload,
          verification_status: 'pending',
        }),
      });
    }
    return NextResponse.json({
      ok: true,
      profile: rows[0] ?? null,
      message: 'Employer details saved. Red Planet must verify the organization before job posts can be published.',
    });
  } catch (error) {
    console.error('Employer profile save failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not save your employer profile. Please try again.' }, { status: 503 });
  }
}
