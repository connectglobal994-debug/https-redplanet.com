import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { databaseTargetAllowed } from '@/lib/deploymentDatabase.mjs';
import { isPublicSupabaseKey } from '@/lib/publicSupabaseKey';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!databaseTargetAllowed(process.env, new URL(request.url).hostname)) {
    return NextResponse.json({ error: 'Production account configuration is not ready.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;

  if (!url || !anonKey || !isPublicSupabaseKey(anonKey)) {
    return NextResponse.json(
      { error: 'Supabase browser configuration is not available.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.supabase.co')) {
      throw new Error('Invalid Supabase URL');
    }
  } catch {
    return NextResponse.json(
      { error: 'Supabase URL configuration is invalid.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  return NextResponse.json(
    { url, anonKey },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
