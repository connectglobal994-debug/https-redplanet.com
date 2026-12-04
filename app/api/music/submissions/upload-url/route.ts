import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BUCKET = 'rp-music-private';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const AUDIO_TYPES: Record<string, string[]> = {
  'audio/mpeg': ['mp3'],
  'audio/wav': ['wav'],
  'audio/x-wav': ['wav'],
  'audio/mp4': ['m4a', 'mp4'],
  'audio/x-m4a': ['m4a'],
  'audio/aac': ['aac'],
  'audio/ogg': ['ogg'],
  'audio/flac': ['flac'],
  'audio/webm': ['webm'],
};
const ARTWORK_TYPES: Record<string, string[]> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
};

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

function getAccessToken(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  return authorization?.match(new RegExp('^Bearer\\s+(.+)
  return path.split('/').map(encodeURIComponent).join('/');
}

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !UUID.test(userId)) return jsonError('Sign in before uploading music.', 401);

  const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  const token = getAccessToken(request);
  if (!baseUrl || !publicKey || !token) return jsonError('Music account configuration is incomplete.', 503);

  let body: { submissionId?: unknown; mediaType?: unknown; fileName?: unknown; contentType?: unknown; size?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return jsonError('A valid JSON request is required.', 400); }

  const submissionId = typeof body.submissionId === 'string' ? body.submissionId : '';
  const mediaType = body.mediaType === 'artwork' ? 'artwork' : body.mediaType === 'audio' ? 'audio' : '';
  const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
  const contentType = typeof body.contentType === 'string' ? body.contentType.toLowerCase().trim() : '';
  const size = typeof body.size === 'number' ? body.size : Number.NaN;
  if (!UUID.test(submissionId) || !mediaType || !fileName || fileName.length > 180) {
    return jsonError('Submission ID and valid file details are required.', 400);
  }

  const extension = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';
  const allowed = mediaType === 'audio' ? AUDIO_TYPES : ARTWORK_TYPES;
  const maxBytes = mediaType === 'audio' ? 50 * 1024 * 1024 : 8 * 1024 * 1024;
  if (!Number.isFinite(size) || size <= 0 || size > maxBytes) {
    return jsonError(mediaType === 'audio' ? 'Audio files must be between 1 byte and 50 MB.' : 'Artwork files must be between 1 byte and 8 MB.', 413);
  }
  if (!allowed[contentType]?.includes(extension)) {
    return jsonError(mediaType === 'audio'
      ? 'Unsupported audio format. Use MP3, WAV, M4A, AAC, OGG or FLAC.'
      : 'Artwork must be a JPEG, PNG or WebP image.', 400);
  }

  const objectPath = `${userId}/${submissionId}/${mediaType}.${extension}`;
  try {
    const response = await fetch(
      `${baseUrl}/storage/v1/object/upload/sign/${BUCKET}/${safePath(objectPath)}`,
      {
        method: 'POST',
        headers: {
          apikey: publicKey,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      },
    );
    const result = await response.json().catch(() => ({})) as { url?: unknown; token?: unknown; message?: unknown };
    if (!response.ok || typeof result.url !== 'string' || typeof result.token !== 'string') {
      console.error('Music signed-upload URL request failed:', response.status);
      return jsonError('Could not prepare secure music upload.', 502);
    }
    const signedUploadUrl = new URL(result.url, baseUrl);
    // Supabase returns the signed upload token separately. The REST upload
    // request must include it as ?token=... when PUTing the object.
    signedUploadUrl.searchParams.set('token', result.token);
    return NextResponse.json({
      submissionId,
      mediaType,
      objectPath,
      uploadUrl: signedUploadUrl.toString(),
      expiresInSeconds: 7200,
      maxBytes,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Music signed-upload URL request failed:', error instanceof Error ? error.message : 'unknown error');
    return jsonError('Music storage could not be reached.', 502);
  }
}

export async function DELETE(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !UUID.test(userId)) return jsonError('Sign in to remove incomplete uploads.', 401);
  const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  const token = getAccessToken(request);
  if (!baseUrl || !publicKey || !token) return jsonError('Music account configuration is incomplete.', 503);

  let body: { objectPaths?: unknown };
  try { body = await request.json() as { objectPaths?: unknown }; }
  catch { return jsonError('A valid JSON request is required.', 400); }
  const paths = Array.isArray(body.objectPaths)
    ? body.objectPaths.filter((value): value is string => typeof value === 'string').slice(0, 2)
    : [];
  if (!paths.length || paths.some((value) => !new RegExp('^' + userId + '/[0-9a-f-]{36}/(audio|artwork)\\.[a-z0-9]+$').test(value))) {
    return jsonError('Only your own incomplete submission uploads can be removed.', 400);
  }

  const results = await Promise.all(paths.map(async (objectPath) => {
    const response = await fetch(
      baseUrl + '/storage/v1/object/' + BUCKET + '/' + safePath(objectPath),
      { method: 'DELETE', headers: { apikey: publicKey, Authorization: 'Bearer ' + token }, cache: 'no-store' },
    );
    return response.ok || response.status === 404;
  }));
  return NextResponse.json({ ok: results.every(Boolean) }, { headers: { 'Cache-Control': 'no-store' } });
}
, 'i'))?.[1]
    ?? request.cookies.get('rp_access_token')?.value
    ?? null;
}
function safePath(path: string) {
  return path.split('/').map(encodeURIComponent).join('/');
}

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !UUID.test(userId)) return jsonError('Sign in before uploading music.', 401);

  const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  const token = getAccessToken(request);
  if (!baseUrl || !publicKey || !token) return jsonError('Music account configuration is incomplete.', 503);

  let body: { submissionId?: unknown; mediaType?: unknown; fileName?: unknown; contentType?: unknown; size?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return jsonError('A valid JSON request is required.', 400); }

  const submissionId = typeof body.submissionId === 'string' ? body.submissionId : '';
  const mediaType = body.mediaType === 'artwork' ? 'artwork' : body.mediaType === 'audio' ? 'audio' : '';
  const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
  const contentType = typeof body.contentType === 'string' ? body.contentType.toLowerCase().trim() : '';
  const size = typeof body.size === 'number' ? body.size : Number.NaN;
  if (!UUID.test(submissionId) || !mediaType || !fileName || fileName.length > 180) {
    return jsonError('Submission ID and valid file details are required.', 400);
  }

  const extension = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';
  const allowed = mediaType === 'audio' ? AUDIO_TYPES : ARTWORK_TYPES;
  const maxBytes = mediaType === 'audio' ? 50 * 1024 * 1024 : 8 * 1024 * 1024;
  if (!Number.isFinite(size) || size <= 0 || size > maxBytes) {
    return jsonError(mediaType === 'audio' ? 'Audio files must be between 1 byte and 50 MB.' : 'Artwork files must be between 1 byte and 8 MB.', 413);
  }
  if (!allowed[contentType]?.includes(extension)) {
    return jsonError(mediaType === 'audio'
      ? 'Unsupported audio format. Use MP3, WAV, M4A, AAC, OGG or FLAC.'
      : 'Artwork must be a JPEG, PNG or WebP image.', 400);
  }

  const objectPath = `${userId}/${submissionId}/${mediaType}.${extension}`;
  try {
    const response = await fetch(
      `${baseUrl}/storage/v1/object/upload/sign/${BUCKET}/${safePath(objectPath)}`,
      {
        method: 'POST',
        headers: {
          apikey: publicKey,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      },
    );
    const result = await response.json().catch(() => ({})) as { url?: unknown; token?: unknown; message?: unknown };
    if (!response.ok || typeof result.url !== 'string' || typeof result.token !== 'string') {
      console.error('Music signed-upload URL request failed:', response.status);
      return jsonError('Could not prepare secure music upload.', 502);
    }
    const signedUploadUrl = new URL(result.url, baseUrl);
    // Supabase returns the signed upload token separately. The REST upload
    // request must include it as ?token=... when PUTing the object.
    signedUploadUrl.searchParams.set('token', result.token);
    return NextResponse.json({
      submissionId,
      mediaType,
      objectPath,
      uploadUrl: signedUploadUrl.toString(),
      expiresInSeconds: 7200,
      maxBytes,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Music signed-upload URL request failed:', error instanceof Error ? error.message : 'unknown error');
    return jsonError('Music storage could not be reached.', 502);
  }
}

export async function DELETE(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !UUID.test(userId)) return jsonError('Sign in to remove incomplete uploads.', 401);
  const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  const token = getAccessToken(request);
  if (!baseUrl || !publicKey || !token) return jsonError('Music account configuration is incomplete.', 503);

  let body: { objectPaths?: unknown };
  try { body = await request.json() as { objectPaths?: unknown }; }
  catch { return jsonError('A valid JSON request is required.', 400); }
  const paths = Array.isArray(body.objectPaths)
    ? body.objectPaths.filter((value): value is string => typeof value === 'string').slice(0, 2)
    : [];
  if (!paths.length || paths.some((value) => !new RegExp('^' + userId + '/[0-9a-f-]{36}/(audio|artwork)\\.[a-z0-9]+$').test(value))) {
    return jsonError('Only your own incomplete submission uploads can be removed.', 400);
  }

  const results = await Promise.all(paths.map(async (objectPath) => {
    const response = await fetch(
      baseUrl + '/storage/v1/object/' + BUCKET + '/' + safePath(objectPath),
      { method: 'DELETE', headers: { apikey: publicKey, Authorization: 'Bearer ' + token }, cache: 'no-store' },
    );
    return response.ok || response.status === 404;
  }));
  return NextResponse.json({ ok: results.every(Boolean) }, { headers: { 'Cache-Control': 'no-store' } });
}
