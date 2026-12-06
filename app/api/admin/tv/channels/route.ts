import { NextRequest, NextResponse } from 'next/server';
import { isAdminRequest } from '@/lib/adminAuth';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'TV administration is not configured.' }, { status: 503 });
  try {
    const channels = await supabaseAdmin<Array<Record<string, unknown>>>(
      'tv_channels?select=id,slug,title,description,category,channel_type,status,created_at,updated_at&order=created_at.desc&limit=100'
    );
    return NextResponse.json({ channels, status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('TV admin channel list failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'TV channels could not be loaded.' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'TV administration is not configured.' }, { status: 503 });

  let body: { title?: unknown; slug?: unknown; description?: unknown; category?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
  const slug = typeof body.slug === 'string'
    ? body.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)
    : '';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 1500) : '';
  const category = typeof body.category === 'string' ? body.category.trim().slice(0, 60) : 'general';

  if (title.length < 3 || !SLUG.test(slug)) {
    return NextResponse.json({ error: 'Provide a channel title and a valid short slug.' }, { status: 400 });
  }

  try {
    const rows = await supabaseAdmin<Array<Record<string, unknown>>>('tv_channels', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        title,
        slug,
        description: description || null,
        category: category || 'general',
        channel_type: 'live',
        status: 'published',
        stream_url: null,
      }),
    });
    if (!rows[0]) return NextResponse.json({ error: 'The channel was not saved.' }, { status: 502 });
    return NextResponse.json({ ok: true, channel: rows[0] }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('TV channel creation failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'The channel could not be created. The slug may already exist.' }, { status: 503 });
  }
}
