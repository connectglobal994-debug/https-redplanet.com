import { NextRequest, NextResponse } from 'next/server';
import { musicError, musicUserRest, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const AUDIO = new Set(['audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/x-m4a','audio/aac','audio/ogg','audio/flac','audio/webm']);
const IMAGE = new Set(['image/jpeg','image/png','image/webp']);
const VIDEO = new Set(['video/mp4','video/webm','video/quicktime']);

function safePath(path: string) { return path.split('/').map(encodeURIComponent).join('/'); }

export async function POST(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { projectId?: unknown; fileName?: unknown; contentType?: unknown; size?: unknown; mediaType?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const projectId = typeof body.projectId === 'string' ? body.projectId : '';
  const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
  const contentType = typeof body.contentType === 'string' ? body.contentType.toLowerCase().trim() : '';
  const mediaType = ['audio','cover','video'].includes(String(body.mediaType)) ? String(body.mediaType) : '';
  const size = typeof body.size === 'number' ? body.size : NaN;
  if (!UUID.test(projectId) || !fileName || fileName.length > 180 || !mediaType) return musicError('Project ID and valid file details are required.', 400);
  const allowed = mediaType === 'audio' ? AUDIO : mediaType === 'cover' ? IMAGE : VIDEO;
  const max = mediaType === 'audio' ? 50 * 1024 * 1024 : mediaType === 'cover' ? 8 * 1024 * 1024 : 250 * 1024 * 1024;
  if (!allowed.has(contentType)) return musicError('Unsupported ' + mediaType + ' MIME type.', 400);
  if (!Number.isSafeInteger(size) || size <= 0 || size > max) return musicError('File exceeds the ' + Math.round(max/1024/1024) + ' MB ' + mediaType + ' upload limit.', 413);

  try {
    const accounts = await musicUserRest<Array<{ id: string }>>(result.session,
      'rp_music_accounts?select=id&user_id=eq.' + encodeURIComponent(result.session.userId) + '&limit=1');
    if (!accounts[0]) return musicError('Create your Music ID first.', 409);
    const projects = await musicUserRest<Array<{ id: string }>>(result.session,
      'rp_music_projects?select=id&music_account_id=eq.' + encodeURIComponent(accounts[0].id)
      + '&id=eq.' + encodeURIComponent(projectId) + '&status=in.(draft,needs_changes)&limit=1');
    if (!projects[0]) return musicError('Project not found or locked for review.', 404);

    const extension = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g,'') : '';
    const allowedExtensions = mediaType === 'audio' ? ['mp3','wav','m4a','mp4','aac','ogg','flac','webm']
      : mediaType === 'cover' ? ['jpg','jpeg','png','webp'] : ['mp4','webm','mov'];
    if (!allowedExtensions.includes(extension)) return musicError('File extension does not match its media type.', 400);
    const bucket = mediaType === 'video' ? 'rp-music-video-private' : 'rp-music-private';
    const objectName = mediaType === 'cover' ? 'cover-' + crypto.randomUUID() + '.' + extension : mediaType + '-' + crypto.randomUUID() + '.' + extension;
    const objectPath = result.session.userId + '/' + projectId + '/' + objectName;
    const response = await fetch(result.session.url + '/storage/v1/object/upload/sign/' + bucket + '/' + safePath(objectPath), {
      method: 'POST',
      headers: { apikey: result.session.key, Authorization: 'Bearer ' + result.session.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    const value = await response.json().catch(() => ({})) as { url?: unknown; token?: unknown };
    if (!response.ok || typeof value.url !== 'string' || typeof value.token !== 'string') return musicError('Could not prepare a secure file upload. Check Music storage permissions.', 502);
    const origin = new URL(result.session.url).origin;
    const relative = value.url.trim();
    const upload = /^https?:\/\//i.test(relative) ? new URL(relative)
      : relative.startsWith('/storage/v1/') ? new URL(origin + relative)
      : new URL(origin + '/storage/v1/' + relative.replace(/^\/+/, ''));
    if (upload.origin !== origin || !upload.pathname.startsWith('/storage/v1/object/upload/sign/')) return musicError('Storage returned an unexpected upload URL.', 502);
    upload.searchParams.set('token', value.token);
    return NextResponse.json({ bucket, objectPath, uploadUrl: upload.toString(), expiresInSeconds: 7200, maxBytes: max }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return musicError('Secure Music upload could not be prepared.', 503);
  }
}
