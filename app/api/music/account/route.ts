import { NextRequest, NextResponse } from 'next/server';
import { musicError, musicUserRest, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type AccountRow = {
  id: string;
  user_id: string;
  artist_profile_id: string | null;
  artist_name: string;
  handle: string;
  biography: string | null;
  avatar_path: string | null;
  website_url: string | null;
  country_code: string | null;
  account_status: string;
  public_profile: boolean;
  created_at: string;
};

export async function GET(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  try {
    const accounts = await musicUserRest<AccountRow[]>(result.session,
      'rp_music_accounts?select=id,user_id,artist_profile_id,artist_name,handle,biography,avatar_path,website_url,country_code,account_status,public_profile,created_at&user_id=eq.'
      + encodeURIComponent(result.session.userId) + '&limit=1');
    return NextResponse.json({ account: accounts[0] ?? null }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Could not load your Music ID.', 503);
  }
}

export async function POST(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { artistName?: unknown; handle?: unknown; biography?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const artistName = typeof body.artistName === 'string' ? body.artistName.trim() : '';
  const handle = typeof body.handle === 'string' ? body.handle.trim().toLowerCase().replace(/^@/, '') : '';
  const biography = typeof body.biography === 'string' ? body.biography.trim().slice(0, 3000) : '';
  if (artistName.length < 2 || artistName.length > 120) return musicError('Artist name must be 2–120 characters.', 400);
  if (!/^[a-z0-9][a-z0-9._-]{1,39}$/.test(handle)) return musicError('Choose a Music ID handle using letters, numbers, dots, underscores or hyphens.', 400);
  try {
    const accountId = await musicUserRest<string>(result.session, 'rpc/rp_music_register_account', {
      method: 'POST',
      body: JSON.stringify({ p_artist_name: artistName, p_handle: handle, p_biography: biography || null }),
    });
    const accounts = await musicUserRest<AccountRow[]>(result.session,
      'rp_music_accounts?select=id,user_id,artist_profile_id,artist_name,handle,biography,avatar_path,website_url,country_code,account_status,public_profile,created_at&id=eq.'
      + encodeURIComponent(String(accountId).replace(/^"|"$/g, '')) + '&limit=1');
    return NextResponse.json({ account: accounts[0] ?? null, message: 'Your dedicated Red Planet Music ID is ready.' }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.toLowerCase().includes('duplicate') || message.toLowerCase().includes('unique')) {
      return musicError('That Music ID handle is already in use. Choose another handle.', 409);
    }
    return musicError('Your Music ID could not be created. Check the Development migration and try again.', 503);
  }
}

export async function PATCH(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { artistName?: unknown; handle?: unknown; biography?: unknown; websiteUrl?: unknown; publicProfile?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.artistName === 'string') {
    const v = body.artistName.trim(); if (v.length < 2 || v.length > 120) return musicError('Artist name must be 2–120 characters.', 400);
    patch.artist_name = v;
  }
  if (typeof body.handle === 'string') {
    const v = body.handle.trim().toLowerCase().replace(/^@/, ''); if (!/^[a-z0-9][a-z0-9._-]{1,39}$/.test(v)) return musicError('Music ID handle is invalid.', 400);
    patch.handle = v;
  }
  if (typeof body.biography === 'string') patch.biography = body.biography.trim().slice(0, 3000) || null;
  if (typeof body.websiteUrl === 'string') {
    const v = body.websiteUrl.trim();
    if (v) { try { if (new URL(v).protocol !== 'https:') return musicError('Website links must use HTTPS.', 400); } catch { return musicError('Website URL is invalid.', 400); } }
    patch.website_url = v || null;
  }
  if (typeof body.publicProfile === 'boolean') patch.public_profile = body.publicProfile;
  try {
    const rows = await musicUserRest<AccountRow[]>(result.session,
      'rp_music_accounts?user_id=eq.' + encodeURIComponent(result.session.userId) + '&select=id,user_id,artist_profile_id,artist_name,handle,biography,avatar_path,website_url,country_code,account_status,public_profile,created_at',
      { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(patch) });
    return NextResponse.json({ account: rows[0] ?? null }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Music ID changes could not be saved. Check that the handle is available.', 409);
  }
}
