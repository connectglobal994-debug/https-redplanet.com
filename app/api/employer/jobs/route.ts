import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMPLOYMENT_TYPES = new Set(['full_time','part_time','contract','temporary','internship','freelance','volunteer']);
const WORK_MODES = new Set(['remote','hybrid','onsite']);
const clean = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const validUrl = (value: string) => {
  try { const parsed = new URL(value); return parsed.protocol === 'https:' || parsed.protocol === 'http:'; }
  catch { return false; }
};

type EmployerContext = { userId: string; profile: Record<string, unknown> } | { response: NextResponse };

async function employer(request: NextRequest): Promise<EmployerContext> {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return { response: NextResponse.json({ error: 'Sign in to manage employer listings.' }, { status: 401 }) };
  if (!hasSupabaseAdminConfig()) return { response: NextResponse.json({ error: 'Employer jobs are not configured.' }, { status: 503 }) };
  const profiles = await supabaseAdmin<Record<string, unknown>[]>(
    'job_employer_profiles?owner_user_id=eq.' + encodeURIComponent(userId)
    + '&select=id,organization_name,verification_status&limit=1'
  );
  if (!profiles[0]) return { response: NextResponse.json({ error: 'Create your employer profile before posting a job.' }, { status: 409 }) };
  if (profiles[0].verification_status !== 'verified') {
    return { response: NextResponse.json({
      error: 'Your organization is awaiting verification. You can prepare a profile, but job posting unlocks after Red Planet verifies your organization.',
      verificationStatus: profiles[0].verification_status,
    }, { status: 403 }) };
  }
  return { userId, profile: profiles[0] };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await employer(request);
    if ('response' in auth) return auth.response;
    const jobs = await supabaseAdmin<Record<string, unknown>[]>(
      'rp_jobs?created_by=eq.' + encodeURIComponent(auth.userId)
      + '&select=id,title,company_name,category,employment_type,work_mode,location_text,status,published_at,expires_at,created_at,updated_at&order=created_at.desc&limit=100'
    );
    return NextResponse.json({ jobs });
  } catch (error) {
    console.error('Employer jobs load failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not load your job listings.' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  let auth: EmployerContext;
  try { auth = await employer(request); }
  catch (error) {
    console.error('Employer authorization failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not verify your employer profile.' }, { status: 503 });
  }
  if ('response' in auth) return auth.response;

  let body: Record<string, unknown>;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const title = clean(body.title, 180);
  const description = clean(body.description, 20000);
  const location = clean(body.location, 160) || 'Not specified';
  const category = clean(body.category, 80) || 'Other';
  const employmentType = clean(body.employmentType, 30) || 'full_time';
  const workMode = clean(body.workMode, 20) || 'onsite';
  const salaryMin = body.salaryMin === undefined || body.salaryMin === null || body.salaryMin === '' ? null : Number(body.salaryMin);
  const salaryMax = body.salaryMax === undefined || body.salaryMax === null || body.salaryMax === '' ? null : Number(body.salaryMax);
  const currency = clean(body.salaryCurrency, 3).toUpperCase();
  const expiresAt = clean(body.expiresAt, 40);

  if (title.length < 3 || description.length < 30) {
    return NextResponse.json({ error: 'Enter a job title and a description of at least 30 characters.' }, { status: 400 });
  }
  if (!EMPLOYMENT_TYPES.has(employmentType) || !WORK_MODES.has(workMode)) {
    return NextResponse.json({ error: 'Choose a valid employment type and work arrangement.' }, { status: 400 });
  }
  if ((salaryMin !== null && (!Number.isFinite(salaryMin) || salaryMin < 0))
    || (salaryMax !== null && (!Number.isFinite(salaryMax) || salaryMax < 0))
    || (salaryMin !== null && salaryMax !== null && salaryMax < salaryMin)) {
    return NextResponse.json({ error: 'The salary range is invalid.' }, { status: 400 });
  }
  if (currency && !/^[A-Z]{3}$/.test(currency)) return NextResponse.json({ error: 'Use a three-letter salary currency code.' }, { status: 400 });
  if (expiresAt && Number.isNaN(Date.parse(expiresAt))) return NextResponse.json({ error: 'Choose a valid closing date.' }, { status: 400 });

  const id = crypto.randomUUID();
  const applicationUrl = 'https://redplanet.com/jobs/' + id + '/apply';
  const record = {
    id,
    title,
    company_name: String(auth.profile.organization_name ?? ''),
    description,
    category,
    employment_type: employmentType,
    work_mode: workMode,
    location_text: location,
    country_code: clean(body.countryCode, 2).toUpperCase() || null,
    salary_min: salaryMin,
    salary_max: salaryMax,
    salary_currency: currency || null,
    salary_period: clean(body.salaryPeriod, 20) || null,
    application_url: applicationUrl,
    source_name: 'Red Planet Employer Portal',
    source_url: null,
    external_id: null,
    status: 'draft',
    published_at: null,
    expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
    created_by: auth.userId,
  };

  try {
    const rows = await supabaseAdmin<Record<string, unknown>[]>('rp_jobs', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(record),
    });
    return NextResponse.json({
      ok: true,
      job: rows[0] ?? null,
      message: 'Job saved as a draft. Red Planet will review it before it appears in public search.',
    }, { status: 201 });
  } catch (error) {
    console.error('Employer job submission failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not save the job. Please try again.' }, { status: 503 });
  }
}
