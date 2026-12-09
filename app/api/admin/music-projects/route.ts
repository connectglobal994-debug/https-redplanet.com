import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';
import { musicError, musicUserRest, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function signPrivateAudio(session: { url: string; key: string; token: string }, objectPath: string): Promise<string | null> {
  if (!objectPath || objectPath.length > 1024 || objectPath.startsWith('/')) return null;
  const safePath = objectPath.split('/').map(encodeURIComponent).join('/');
  const response = await fetch(session.url + '/storage/v1/object/sign/rp-music-private/' + safePath, {
    method: 'POST',
    headers: { apikey: session.key, Authorization: 'Bearer ' + session.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: 300 }),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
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
  if (!identity || !identity.roles.some((role) => ['administrator','platform_owner','editor','moderator'].includes(role))) {
    return musicError('Music review staff access is required.', 403);
  }
  try {
    const projects = await musicUserRest<Array<Record<string, unknown>>>(result.session,
      'rp_music_projects?select=id,music_account_id,title,project_type,status,description,genre,release_date,rights_confirmed,ai_assistance_disclosed,samples_disclosure,submitted_at,reviewer_notes,created_at,rp_music_accounts(artist_name,handle,user_id),rp_music_project_tracks(id,title,track_number,duration_seconds,explicit_content,isrc,audio_object_path)&status=in.(submitted,in_review,needs_changes,approved)&order=submitted_at.asc.nullsfirst&limit=100');
    const hydrated = await Promise.all(projects.map(async (project) => {
      const rawTracks = Array.isArray(project.rp_music_project_tracks) ? project.rp_music_project_tracks as Array<Record<string, unknown>> : [];
      const tracks = await Promise.all(rawTracks.map(async (track) => ({
        ...track,
        preview_url: typeof track.audio_object_path === 'string'
          ? await signPrivateAudio(result.session, track.audio_object_path)
          : null,
      })));
      return { ...project, rp_music_project_tracks: tracks };
    }));
    return NextResponse.json({ projects: hydrated }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Music project review queue could not be loaded.', 503);
  }
}

export async function PATCH(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  const identity = await getVerifiedRedPlanetRoles(request);
  if (!identity || !identity.roles.some((role) => ['administrator','platform_owner','editor','moderator'].includes(role))) {
    return musicError('Music review staff access is required.', 403);
  }
  let body: { projectId?: unknown; decision?: unknown; reviewerNotes?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const projectId = typeof body.projectId === 'string' ? body.projectId : '';
  const decision = ['approved','needs_changes','rejected','in_review'].includes(String(body.decision)) ? String(body.decision) : '';
  const reviewerNotes = typeof body.reviewerNotes === 'string' ? body.reviewerNotes.trim().slice(0,3000) : '';
  if (!UUID.test(projectId) || !decision) return musicError('A project and valid review decision are required.', 400);
  if (['needs_changes','rejected'].includes(decision) && reviewerNotes.length < 3) return musicError('Write a clear review note before requesting changes or rejecting.', 400);
  if (decision === 'approved' && !identity.roles.some((role) => ['administrator','platform_owner','editor'].includes(role))) {
    return musicError('Only an administrator or editor may approve a release.', 403);
  }
  try {
    const rows = await musicUserRest<Array<Record<string, unknown>>>(result.session,
      'rp_music_projects?id=eq.' + encodeURIComponent(projectId) + '&status=in.(submitted,in_review,needs_changes)&select=id,status,title', {
        method: 'PATCH', headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          status: decision, reviewer_notes: reviewerNotes || null,
          reviewed_at: new Date().toISOString(), reviewed_by: identity.userId,
          updated_at: new Date().toISOString(),
        }),
      });
    if (!rows.length) return musicError('Project was not found in the review queue.', 404);
    return NextResponse.json({
      project: rows[0],
      message: decision === 'approved'
        ? 'Release approved. It still needs publishing into the public Red Planet catalogue before listeners can stream it.'
        : 'Review decision recorded.',
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Review decision could not be saved. Check the database review policy.', 409);
  }
}
