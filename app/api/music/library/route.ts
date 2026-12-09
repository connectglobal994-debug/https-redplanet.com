import { NextRequest, NextResponse } from 'next/server';
import { musicError, musicUserRest, requireMusicSession, validTrackRef } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type LibraryRow = { track_ref: string; source: string; added_at: string };

export async function GET(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  try {
    const [items, playlists, recentRows] = await Promise.all([
      musicUserRest<LibraryRow[]>(result.session,
        'rp_music_library_items?select=track_ref,source,added_at&user_id=eq.' + encodeURIComponent(result.session.userId) + '&order=added_at.desc&limit=500'),
      musicUserRest<Array<Record<string, unknown>>>(result.session,
        'rp_music_playlists?select=id,title,description,visibility,cover_object_path,collaborative,created_at,updated_at&owner_user_id=eq.'
        + encodeURIComponent(result.session.userId) + '&order=updated_at.desc&limit=100'),
      musicUserRest<Array<{ track_ref: string; listened_seconds: number; created_at: string }>>(result.session,
        'rp_music_play_events?select=track_ref,listened_seconds,created_at&user_id=eq.'
        + encodeURIComponent(result.session.userId) + '&order=created_at.desc&limit=50'),
    ]);
    const recentSeen = new Set<string>();
    const recentlyPlayed = recentRows.filter((row) => {
      if (recentSeen.has(row.track_ref)) return false;
      recentSeen.add(row.track_ref);
      return true;
    });
    return NextResponse.json({ items, playlists, recentlyPlayed }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Your Music Library could not be loaded. Check the Music Platform migration.', 503);
  }
}

export async function POST(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { trackRef?: unknown; source?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  if (!validTrackRef(body.trackRef)) return musicError('A valid track reference is required.', 400);
  const source = 'red_planet';
  try {
    await musicUserRest(result.session, 'rp_music_library_items', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: result.session.userId, track_ref: body.trackRef.trim(), source }),
    });
    return NextResponse.json({ ok: true, saved: true }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('This track could not be saved to your account library.', 503);
  }
}

export async function DELETE(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { trackRef?: unknown; source?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  if (!validTrackRef(body.trackRef)) return musicError('A valid track reference is required.', 400);
  const source = ['red_planet','spotify','apple_music','youtube'].includes(String(body.source)) ? String(body.source) : 'red_planet';
  try {
    await musicUserRest(result.session, 'rp_music_library_items?user_id=eq.' + encodeURIComponent(result.session.userId)
      + '&track_ref=eq.' + encodeURIComponent(body.trackRef.trim()) + '&source=eq.' + encodeURIComponent(source),
      { method: 'DELETE' });
    return NextResponse.json({ ok: true, saved: false }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('This track could not be removed from your library.', 503);
  }
}
