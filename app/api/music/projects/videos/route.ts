import { NextRequest, NextResponse } from 'next/server';
import { musicError, musicUserRest, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { projectId?: unknown; title?: unknown; description?: unknown; videoObjectPath?: unknown; durationSeconds?: unknown; visibility?: unknown; mimeType?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const projectId = typeof body.projectId === 'string' && UUID.test(body.projectId) ? body.projectId : null;
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const videoObjectPath = typeof body.videoObjectPath === 'string' ? body.videoObjectPath : '';
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType.toLowerCase().trim() : '';
  const extensions: Record<string,string> = { 'video/mp4':'mp4', 'video/webm':'webm', 'video/quicktime':'mov' };
  if (!extensions[mimeType]) return musicError('Supported video formats are MP4, WebM and MOV.', 400);
  const match = videoObjectPath.match(new RegExp('^' + result.session.userId + '/([0-9a-f-]{36})/video-([0-9a-f-]{36})\\.(mp4|webm|mov)$','i'));
  if (title.length < 2 || title.length > 180 || !match || !projectId || match[1] !== projectId || match[2] == null || match[0].split('.').pop()?.toLowerCase() !== extensions[mimeType]) return musicError('Video title, MIME type and private upload path do not match.', 400);
  const duration = body.durationSeconds == null ? null : Number(body.durationSeconds);
  if (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 14400)) return musicError('Video duration is invalid.', 400);
  try {
    const accounts = await musicUserRest<Array<{ id: string }>>(result.session,
      'rp_music_accounts?select=id&user_id=eq.' + encodeURIComponent(result.session.userId) + '&limit=1');
    if (!accounts[0]) return musicError('Create your Music ID first.', 409);
    const infoPath = videoObjectPath.split('/').map(encodeURIComponent).join('/');
    const info = await fetch(result.session.url + '/storage/v1/object/info/rp-music-video-private/' + infoPath, {
      headers: { apikey: result.session.key, Authorization: 'Bearer ' + result.session.token },
      cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    if (!info.ok) return musicError('Upload the video before submitting it.', 400);
    const meta = await info.json().catch(() => ({})) as { size?: unknown; mimetype?: unknown; metadata?: { size?: unknown; mimetype?: unknown } };
    const size = Number(meta.size ?? meta.metadata?.size ?? 0);
    const storedMime = String(meta.mimetype ?? meta.metadata?.mimetype ?? '');
    if (!Number.isFinite(size) || size <= 0 || size > 250*1024*1024) return musicError('Video failed its storage size verification.', 400);
    if (storedMime && storedMime !== mimeType) return musicError('The uploaded video MIME type does not match the declared file type.', 400);
    const rows = await musicUserRest<Array<Record<string, unknown>>>(result.session, 'rp_music_project_videos', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        music_account_id: accounts[0].id, project_id: projectId, title,
        description: typeof body.description === 'string' ? body.description.trim().slice(0,5000) || null : null,
        video_object_path: videoObjectPath, mime_type: mimeType, duration_seconds: duration,
        visibility: ['private','unlisted','public'].includes(String(body.visibility)) ? body.visibility : 'private',
        status: 'submitted',
      }),
    });
    return NextResponse.json({ video: rows[0], message: 'Video uploaded privately and submitted for review.' }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Music video could not be submitted.', 503);
  }
}
