import { NextRequest, NextResponse } from 'next/server';
import { musicError, musicUserRest, requireMusicSession, validTrackRef } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type PlaylistRow = {
  id: string; title: string; description: string | null; visibility: 'private' | 'unlisted' | 'public';
  cover_object_path: string | null; collaborative: boolean; created_at: string; updated_at: string;
};

export async function GET(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  try {
    const playlists = await musicUserRest<PlaylistRow[]>(result.session,
      'rp_music_playlists?select=id,title,description,visibility,cover_object_path,collaborative,created_at,updated_at&owner_user_id=eq.'
      + encodeURIComponent(result.session.userId) + '&order=updated_at.desc&limit=100');
    let items: Array<{ playlist_id: string; track_ref: string; position: number; added_at: string }> = [];
    if (playlists.length) {
      const ids = playlists.map((p) => p.id).filter((id) => UUID.test(id));
      items = await musicUserRest<typeof items>(result.session,
        'rp_music_playlist_items?select=playlist_id,track_ref,position,added_at&playlist_id=in.(' + ids.join(',') + ')&order=position.asc&limit=1000');
    }
    return NextResponse.json({ playlists: playlists.map((playlist) => ({
      ...playlist, tracks: items.filter((item) => item.playlist_id === playlist.id).map((item) => item.track_ref),
    })) }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Could not load your playlists.', 503);
  }
}

export async function POST(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { title?: unknown; description?: unknown; visibility?: unknown; trackRef?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 1000) : null;
  const visibility = ['private','unlisted','public'].includes(String(body.visibility)) ? String(body.visibility) : 'private';
  if (title.length < 1 || title.length > 120) return musicError('Playlist name must be 1–120 characters.', 400);
  if (body.trackRef !== undefined && !validTrackRef(body.trackRef)) return musicError('Invalid starting track reference.', 400);
  try {
    const rows = await musicUserRest<PlaylistRow[]>(result.session, 'rp_music_playlists', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ owner_user_id: result.session.userId, title, description, visibility }),
    });
    const playlist = rows[0];
    if (!playlist) return musicError('Playlist was not created.', 503);
    if (validTrackRef(body.trackRef)) {
      await musicUserRest(result.session, 'rp_music_playlist_items', {
        method: 'POST', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ playlist_id: playlist.id, track_ref: body.trackRef.trim(), position: 0, added_by: result.session.userId }),
      });
    }
    return NextResponse.json({ playlist: { ...playlist, tracks: validTrackRef(body.trackRef) ? [body.trackRef.trim()] : [] } }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Playlist could not be created.', 503);
  }
}

export async function PATCH(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { playlistId?: unknown; action?: unknown; trackRef?: unknown; position?: unknown; title?: unknown; visibility?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const playlistId = typeof body.playlistId === 'string' ? body.playlistId : '';
  if (!UUID.test(playlistId)) return musicError('A valid playlist is required.', 400);
  try {
    const owned = await musicUserRest<PlaylistRow[]>(result.session,
      'rp_music_playlists?select=id,title,description,visibility,cover_object_path,collaborative,created_at,updated_at&id=eq.'
      + encodeURIComponent(playlistId) + '&owner_user_id=eq.' + encodeURIComponent(result.session.userId) + '&limit=1');
    if (!owned[0]) return musicError('Playlist not found or access denied.', 404);

    if (body.action === 'add') {
      if (!validTrackRef(body.trackRef)) return musicError('Choose a valid track.', 400);
      const positions = await musicUserRest<Array<{ position: number }>>(result.session,
        'rp_music_playlist_items?select=position&playlist_id=eq.' + playlistId + '&order=position.desc&limit=1');
      const position = (positions[0]?.position ?? -1) + 1;
      await musicUserRest(result.session, 'rp_music_playlist_items', {
        method: 'POST', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ playlist_id: playlistId, track_ref: body.trackRef.trim(), position, added_by: result.session.userId }),
      });
    } else if (body.action === 'remove') {
      if (!validTrackRef(body.trackRef)) return musicError('Choose a valid track.', 400);
      await musicUserRest(result.session, 'rp_music_playlist_items?playlist_id=eq.' + playlistId
        + '&track_ref=eq.' + encodeURIComponent(body.trackRef.trim()), { method: 'DELETE' });
    } else if (body.action === 'update') {
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (typeof body.title === 'string') {
        const title = body.title.trim(); if (!title || title.length > 120) return musicError('Playlist name must be 1–120 characters.', 400);
        patch.title = title;
      }
      if (['private','unlisted','public'].includes(String(body.visibility))) patch.visibility = body.visibility;
      await musicUserRest(result.session, 'rp_music_playlists?id=eq.' + playlistId
        + '&owner_user_id=eq.' + encodeURIComponent(result.session.userId), {
          method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch),
        });
    } else {
      return musicError('Unsupported playlist action.', 400);
    }
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Playlist changes could not be saved. Check for duplicate tracks or track positions.', 409);
  }
}

export async function DELETE(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { playlistId?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const playlistId = typeof body.playlistId === 'string' ? body.playlistId : '';
  if (!UUID.test(playlistId)) return musicError('A valid playlist is required.', 400);
  try {
    await musicUserRest(result.session, 'rp_music_playlists?id=eq.' + playlistId
      + '&owner_user_id=eq.' + encodeURIComponent(result.session.userId), { method: 'DELETE' });
    return NextResponse.json({ ok: true });
  } catch {
    return musicError('Playlist could not be deleted.', 503);
  }
}
