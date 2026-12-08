import { NextRequest, NextResponse } from 'next/server';
import { musicError, musicUserRest, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const AUDIO_MIME = new Set(['audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/x-m4a','audio/aac','audio/ogg','audio/flac','audio/webm']);

export async function POST(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { projectId?: unknown; title?: unknown; trackNumber?: unknown; audioObjectPath?: unknown; mimeType?: unknown; durationSeconds?: unknown; explicitContent?: unknown; isrc?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const projectId = typeof body.projectId === 'string' ? body.projectId : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const number = Number(body.trackNumber);
  const path = typeof body.audioObjectPath === 'string' ? body.audioObjectPath : '';
  const mime = typeof body.mimeType === 'string' ? body.mimeType.toLowerCase() : '';
  const duration = body.durationSeconds == null ? null : Number(body.durationSeconds);
  if (!UUID.test(projectId) || title.length < 1 || title.length > 180 || !Number.isInteger(number) || number < 1 || number > 100) return musicError('Project, track title and track number are required.', 400);
  if (!AUDIO_MIME.has(mime)) return musicError('Unsupported audio type.', 400);
  const match = path.match(new RegExp('^' + result.session.userId + '/' + projectId + '/audio-([0-9a-f-]{36})\\.([a-z0-9]+)$','i'));
  if (!match || !['mp3','wav','m4a','mp4','aac','ogg','flac','webm'].includes(match[2]!.toLowerCase())) return musicError('Audio object path is invalid or not owned by this Music account.', 400);
  if (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 7200)) return musicError('Track duration is invalid.', 400);
  const isrc = typeof body.isrc === 'string' ? body.isrc.trim().toUpperCase() : null;
  if (isrc && !/^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$/.test(isrc)) return musicError('ISRC must follow the standard 12-character format.', 400);
  try {
    const projects = await musicUserRest<Array<{ id: string }>>(result.session,
      'rp_music_projects?select=id&music_account_id=in.(select)&id=eq.' + encodeURIComponent(projectId) + '&limit=1');
    // The project ownership check is performed with an explicit parent-account query below.
    const accounts = await musicUserRest<Array<{ id: string }>>(result.session,
      'rp_music_accounts?select=id&user_id=eq.' + encodeURIComponent(result.session.userId) + '&limit=1');
    if (!accounts[0]) return musicError('Music ID not found.', 404);
    const ownedProjects = await musicUserRest<Array<{ id: string }>>(result.session,
      'rp_music_projects?select=id&music_account_id=eq.' + encodeURIComponent(accounts[0].id) + '&id=eq.' + encodeURIComponent(projectId)
      + '&status=in.(draft,needs_changes)&limit=1');
    if (!ownedProjects[0]) return musicError('Project not found or locked for review.', 404);
    const storagePath = path.split('/').map(encodeURIComponent).join('/');
    const info = await fetch(result.session.url + '/storage/v1/object/info/rp-music-private/' + storagePath, {
      headers: { apikey: result.session.key, Authorization: 'Bearer ' + result.session.token },
      cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    if (!info.ok) return musicError('Upload the audio master before adding it to the track list.', 400);
    const metadata = await info.json().catch(() => ({})) as { size?: unknown; mimetype?: unknown; metadata?: { size?: unknown; mimetype?: unknown } };
    const size = Number(metadata.size ?? metadata.metadata?.size ?? 0);
    const uploadedMime = String(metadata.mimetype ?? metadata.metadata?.mimetype ?? '');
    if (!Number.isFinite(size) || size <= 0 || size > 50*1024*1024 || (uploadedMime && uploadedMime !== mime)) return musicError('Uploaded audio failed its size or MIME verification.', 400);
    const rows = await musicUserRest<Array<Record<string, unknown>>>(result.session, 'rp_music_project_tracks', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        project_id: projectId, title, track_number: number, audio_object_path: path,
        duration_seconds: duration, explicit_content: body.explicitContent === true, isrc,
      }),
    });
    return NextResponse.json({ track: rows[0] }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Track could not be added. Check its number is unique in this release.', 409);
  }
}
