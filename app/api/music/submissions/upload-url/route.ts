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
  const bearer = authorization && authorization.slice(0, 7).toLowerCase() === 'bearer '
    ? authorization.slice(7).trim()
    : null;
  return bearer || request.cookies.get('rp_access_token')?.value || null;
}

function safePath(path: string) {
  return path.split('/').map(encodeURIComponent).join('/');
}

function supabaseConfig() {
  return {
    url: process.env.SUPABASE_URL?.endsWith('/') ? process.env.SUPABASE_URL.slice(0, -1) : process.env.SUPABASE_URL,
    key: process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY,
  };
}

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !UUID.test(userId)) return jsonError('Sign in before uploading music.', 401);

  const { url, key } = supabaseConfig();
  const accessToken = getAccessToken(request);
  if (!url || !key || !accessToken) return jsonError('Music account configuration is incomplete.', 503);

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

  const objectPath = userId + '/' + submissionId + '/' + mediaType + '.' + extension;
  try {
    // Create the upload token as the artist. Supabase Storage RLS restricts
    // this operation to the authenticated user's own folder.
    const response = await fetch(
      url + '/storage/v1/object/upload/sign/' + BUCKET + '/' + safePath(objectPath),
      {
        method: 'POST',
        headers: {
          apikey: key,
          Authorization: 'Bearer ' + accessToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      },
    );
    const result = await response.json().catch(() => ({})) as { url?: unknown; token?: unknown };
    if (!response.ok || typeof result.url !== 'string' || typeof result.token !== 'string') {
      console.error('Music signed-upload URL request failed:', response.status);
      return jsonError('Could not prepare secure music upload.', 502);
    }
    // The Storage API returns a path relative to its own /storage/v1 base
    // (for example: /object/upload/sign/<bucket>/<path>). Do not resolve that
    // path against the project root or the storage prefix will be lost.
    const projectOrigin = new URL(url).origin;
    const returnedUrl = result.url.trim();
    let signedUploadUrl: URL;
    if (/^https?:\/\//i.test(returnedUrl)) {
      signedUploadUrl = new URL(returnedUrl);
    } else if (returnedUrl.startsWith('/storage/v1/')) {
      signedUploadUrl = new URL(projectOrigin + returnedUrl);
    } else {
      signedUploadUrl = new URL(
        projectOrigin + '/storage/v1/' + returnedUrl.replace(/^\/+/, ''),
      );
    }

    // Only issue same-project signed upload URLs for the expected Storage path.
    if (
      signedUploadUrl.origin !== projectOrigin ||
      !signedUploadUrl.pathname.startsWith('/storage/v1/object/upload/sign/')
    ) {
      console.error('Music signed-upload URL returned an unexpected path.');
      return jsonError('Supabase returned an invalid private upload URL.', 502);
    }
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

  const { url, key } = supabaseConfig();
  const accessToken = getAccessToken(request);
  if (!url || !key || !accessToken) return jsonError('Music account configuration is incomplete.', 503);

  let body: { objectPaths?: unknown };
  try { body = await request.json() as { objectPaths?: unknown }; }
  catch { return jsonError('A valid JSON request is required.', 400); }
  const paths = Array.isArray(body.objectPaths)
    ? body.objectPaths.filter((value): value is string => typeof value === 'string').slice(0, 2)
    : [];
  const ownsPath = (value: string) => {
    const parts = value.split('/');
    const owner = parts[0] ?? '';
    const submission = parts[1] ?? '';
    const fileName = parts[2] ?? '';
    const dot = fileName.lastIndexOf('.');
    const media = dot > 0 ? fileName.slice(0, dot) : '';
    const extension = dot > 0 ? fileName.slice(dot + 1) : '';
    return parts.length === 3 && owner === userId && UUID.test(submission)
      && (media === 'audio' || media === 'artwork') && /^[a-z0-9]+$/.test(extension);
  };
  if (!paths.length || paths.some((value) => !ownsPath(value))) {
    return jsonError('Only your own incomplete submission uploads can be removed.', 400);
  }

  const results = await Promise.all(paths.map(async (objectPath) => {
    const response = await fetch(
      url + '/storage/v1/object/' + BUCKET + '/' + safePath(objectPath),
      {
        method: 'DELETE',
        headers: { apikey: key, Authorization: 'Bearer ' + accessToken },
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      },
    );
    return response.ok || response.status === 404;
  }));
  return NextResponse.json({ ok: results.every(Boolean) }, { headers: { 'Cache-Control': 'no-store' } });
}
