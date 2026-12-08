import { NextRequest, NextResponse } from 'next/server';
import { musicError, musicUserRest, requireMusicSession, validTrackRef } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { action?: unknown; trackRef?: unknown; rating?: unknown; playbackSessionId?: unknown; listenedSeconds?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  if (!validTrackRef(body.trackRef)) return musicError('A valid track reference is required.', 400);
  const trackRef = body.trackRef.trim();
  try {
    if (body.action === 'like') {
      await musicUserRest(result.session, 'rp_music_track_likes', {
        method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ user_id: result.session.userId, track_ref: trackRef }),
      });
      return NextResponse.json({ ok: true, liked: true });
    }
    if (body.action === 'unlike') {
      await musicUserRest(result.session, 'rp_music_track_likes?user_id=eq.' + encodeURIComponent(result.session.userId)
        + '&track_ref=eq.' + encodeURIComponent(trackRef), { method: 'DELETE' });
      return NextResponse.json({ ok: true, liked: false });
    }
    if (body.action === 'rate') {
      const rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) return musicError('Choose a rating between 1 and 5 stars.', 400);
      await musicUserRest(result.session, 'rp_music_track_ratings', {
        method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ user_id: result.session.userId, track_ref: trackRef, rating, updated_at: new Date().toISOString() }),
      });
      return NextResponse.json({ ok: true, rating });
    }
    if (body.action === 'play') {
      const sessionId = typeof body.playbackSessionId === 'string' ? body.playbackSessionId : '';
      const listenedSeconds = Number(body.listenedSeconds);
      if (!UUID.test(sessionId) || !Number.isInteger(listenedSeconds) || listenedSeconds < 30 || listenedSeconds > 14400) {
        return musicError('A listening session must contain at least 30 seconds of playback.', 400);
      }
      const isUuidTrack = UUID.test(trackRef);
      let threshold = 30;
      if (isUuidTrack) {
        const rows = await musicUserRest<Array<{ duration_seconds: number | null }>>(result.session,
          'rp_public_music_catalogue?select=duration_seconds&track_id=eq.' + encodeURIComponent(trackRef) + '&limit=1');
        const duration = Number(rows[0]?.duration_seconds ?? 0);
        if (!rows[0]) return musicError('Track is not in the public Red Planet catalogue.', 404);
        if (duration > 0) threshold = Math.max(30, Math.ceil(duration * 0.5));
      }
      if (listenedSeconds < threshold) return NextResponse.json({ ok: true, qualified: false, thresholdSeconds: threshold });
      await musicUserRest(result.session, 'rp_music_play_events', {
        method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          user_id: result.session.userId, track_ref: trackRef, playback_session_id: sessionId,
          listened_seconds: listenedSeconds, qualified_play: true,
        }),
      });
      return NextResponse.json({ ok: true, qualified: true, thresholdSeconds: threshold }, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    return musicError('Unsupported Music engagement action.', 400);
  } catch {
    return musicError('Your Music action could not be saved. Check your signed-in account and try again.', 503);
  }
}
