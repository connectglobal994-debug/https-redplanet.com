import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type StudioApplication = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  website_url: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

const clean = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

function isHttpsUrl(value: string) {
  if (!value) return true;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function slugPart(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'studio';
}

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to view your studio applications.' }, { status: 401 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Studio application service is not configured.' }, { status: 503 });

  try {
    const applications = await supabaseAdmin<StudioApplication[]>(
      'studios?select=id,name,slug,description,website_url,status,created_at,updated_at'
        + '&owner_user_id=eq.' + encodeURIComponent(userId)
        + '&order=created_at.desc&limit=20',
    );
    return NextResponse.json({ applications }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Studio application history failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Your studio applications could not be loaded.' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in before applying to operate a studio.' }, { status: 401 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Studio application service is not configured.' }, { status: 503 });

  let body: { name?: unknown; description?: unknown; websiteUrl?: unknown };
  try {
    body = await request.json() as typeof body;
  } catch {
    return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 });
  }

  const name = clean(body.name, 100);
  const description = clean(body.description, 3000);
  const websiteUrl = clean(body.websiteUrl, 2048);
  if (name.length < 2) return NextResponse.json({ error: 'Enter a studio name with at least two characters.' }, { status: 400 });
  if (description.length < 30) return NextResponse.json({ error: 'Describe your studio in at least 30 characters.' }, { status: 400 });
  if (!isHttpsUrl(websiteUrl)) return NextResponse.json({ error: 'The studio website must use HTTPS.' }, { status: 400 });

  try {
    const slug = slugPart(name) + '-' + userId.slice(0, 8) + '-' + Date.now().toString(36);
    const rows = await supabaseAdmin<StudioApplication[]>('studios', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        owner_user_id: userId,
        name,
        slug,
        description,
        website_url: websiteUrl || null,
        status: 'pending',
      }),
    });
    if (!rows[0]) return NextResponse.json({ error: 'The application was not saved. Please try again.' }, { status: 502 });
    return NextResponse.json({
      ok: true,
      application: rows[0],
      message: 'Your studio application has been received and is waiting for administrator review.',
    }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Studio application submission failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Your studio application could not be saved. Please try again later.' }, { status: 503 });
  }
}
