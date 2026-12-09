import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';
import { musicError, musicUserRest, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function allowedReview(role: string) {
  return ['administrator','platform_owner','editor','moderator'].includes(role);
}
async function signPrivateVideo(session: { url: string; key: string; token: string }, objectPath: string): Promise<string | null> {
  if (!objectPath || objectPath.length > 1024 || objectPath.startsWith('/')) return null;
  const safe = objectPath.split('/').map(encodeURIComponent).join('/');
  const response = await fetch(session.url + '/storage/v1/object/sign/rp-music-video-private/' + safe, {
    method: 'POST', headers: { apikey: session.key, Authorization: 'Bearer ' + session.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: 300 }), cache: 'no-store', signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  const data = await response.json().catch(() => ({})) as { signedURL?: unknown; signedUrl?: unknown };
  const signed = typeof data.signedURL === 'string' ? data.signedURL : typeof data.signedUrl === 'string' ? data.signedUrl : null;
  if (!signed) return null;
  try { return new URL(signed, session.url).toString(); } catch { return null; }
}

export async function GET(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  const identity = await getVerifiedRedPlanetRoles(request);
  if (!identity || !identity.roles.some(allowedReview)) return musicError('Music review staff access is required.', 403);
  try {
    const videos = await musicUserRest<Array<Record<string, unknown>>>(result.session,
      'rp_music_project_videos?select=id,music_account_id,project_id,title,description,video_object_path,duration_seconds,mime_type,visibility,status,delivery_object_path,published_at,reviewed_at,reviewer_notes,created_at,rp_music_accounts(artist_name,handle,user_id)&status=in.(submitted,in_review,needs_changes,approved)&order=created_at.asc&limit=100');
    const enriched = await Promise.all(videos.map(async (video) => ({
      ...video,
      preview_url: typeof video.video_object_path === 'string'
        ? await signPrivateVideo(result.session, video.video_object_path)
        : null,
    })));
    return NextResponse.json({ videos: enriched }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Music video review queue could not be loaded.', 503);
  }
}

export async function PATCH(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  const identity = await getVerifiedRedPlanetRoles(request);
  if (!identity || !identity.roles.some(allowedReview)) return musicError('Music review staff access is required.', 403);
  let body: { videoId?: unknown; decision?: unknown; reviewerNotes?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const videoId = typeof body.videoId === 'string' ? body.videoId : '';
  const decision = ['approved','needs_changes','rejected','in_review'].includes(String(body.decision)) ? String(body.decision) : '';
  const notes = typeof body.reviewerNotes === 'string' ? body.reviewerNotes.trim().slice(0,3000) : '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(videoId) || !decision) {
    return musicError('A video and valid review decision are required.', 400);
  }
  if (['needs_changes','rejected'].includes(decision) && notes.length < 3) {
    return musicError('Write a clear review note before requesting changes or rejecting.', 400);
  }
  if (decision === 'approved' && !identity.roles.some((role) => ['administrator','platform_owner','editor'].includes(role))) {
    return musicError('Only an administrator or editor may approve a video.', 403);
  }
  try {
    const rows = await musicUserRest<Array<Record<string, unknown>>>(result.session,
      'rp_music_project_videos?id=eq.' + encodeURIComponent(videoId) + '&status=in.(submitted,in_review,needs_changes)&select=id,status,title', {
        method: 'PATCH', headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ status: decision, reviewer_notes: notes || null, reviewed_at: new Date().toISOString(), reviewed_by: identity.userId, updated_at: new Date().toISOString() }),
      });
    if (!rows.length) return musicError('Video was not found in the review queue.', 404);
    return NextResponse.json({
      video: rows[0],
      message: decision === 'approved'
        ? 'Video approved for the Red Planet media publishing stage. It is not public yet.'
        : 'Video review decision recorded.',
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Video review decision could not be saved.', 409);
  }
}
