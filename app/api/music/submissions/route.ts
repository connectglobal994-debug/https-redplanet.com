import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE_BUCKET = 'rp-music-private';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const AUDIO_EXTENSIONS = new Set(['mp3','wav','m4a','mp4','aac','ogg','flac','webm']);
const IMAGE_EXTENSIONS = new Set(['jpg','jpeg','png','webp']);

type SubmissionBody = {
  submissionId?: unknown;
  artistName?: unknown;
  title?: unknown;
  submissionType?: unknown;
  description?: unknown;
  genre?: unknown;
  releaseDate?: unknown;
  audioPath?: unknown;
  artworkPath?: unknown;
  rightsDeclaration?: unknown;
  aiAssistanceDisclosed?: unknown;
  sampleDisclosure?: unknown;
  contributorCredits?: unknown;
  action?: unknown;
};

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

function encodePath(path: string) {
  return path.split('/').map(encodeURIComponent).join('/');
}

function env() {
  return {
    url: process.env.SUPABASE_URL?.endsWith('/') ? process.env.SUPABASE_URL.slice(0, -1) : process.env.SUPABASE_URL,
    anon: process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY,
  };
}

function getAccessToken(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  return authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
    ?? request.cookies.get('rp_access_token')?.value
    ?? null;
}

async function userRest<T>(url: string, anon: string, token: string, path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('apikey', anon);
  headers.set('Authorization', 'Bearer ' + token);
  headers.set('Content-Type', 'application/json');
  const response = await fetch(url + '/rest/v1/' + path, {
    ...init, headers, cache: 'no-store', signal: AbortSignal.timeout(10000),
  });
  const raw = await response.text();
  if (!response.ok) throw new Error('Supabase request failed (' + response.status + '): ' + raw.slice(0, 240));
  return (raw ? JSON.parse(raw) : undefined) as T;
}

async function removePrivateObject(url: string, anon: string, token: string, objectPath: string) {
  // Storage RLS limits this cleanup to the authenticated artist's own folder.
  await fetch(url + '/storage/v1/object/' + PRIVATE_BUCKET + '/' + encodePath(objectPath), {
    method: 'DELETE',
    headers: { apikey: anon, Authorization: 'Bearer ' + token },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  }).catch(() => undefined);
}

async function verifyPrivateObject(url: string, anon: string, token: string, objectPath: string, maxBytes: number, expectedTypes: string[]) {
  // Storage RLS ensures a caller can inspect only their own uploaded objects.
  const response = await fetch(
    url + '/storage/v1/object/info/' + PRIVATE_BUCKET + '/' + encodePath(objectPath),
    {
      headers: { apikey: anon, Authorization: 'Bearer ' + token },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok) return { ok: false as const, error: 'Uploaded file was not found in private music storage.' };
  const info = await response.json().catch(() => ({})) as {
    size?: unknown; contentLength?: unknown; mimetype?: unknown; metadata?: { size?: unknown; mimetype?: unknown };
  };
  const sizeValue = Number(info.size ?? info.contentLength ?? info.metadata?.size ?? 0);
  const mime = String(info.mimetype ?? info.metadata?.mimetype ?? '');
  if (!Number.isFinite(sizeValue) || sizeValue <= 0 || sizeValue > maxBytes) {
    return { ok: false as const, error: 'Uploaded file is empty or exceeds its size limit.' };
  }
  if (mime && !expectedTypes.includes(mime)) return { ok: false as const, error: 'Uploaded file type does not match the declared format.' };
  return { ok: true as const, size: sizeValue };
}

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !UUID.test(userId)) return jsonError('Sign in to view your music submissions.', 401);
  const { url, anon } = env();
  const token = getAccessToken(request);
  if (!url || !anon || !token) return jsonError('Music account configuration is incomplete.', 503);
  try {
    const profiles = await userRest<Array<{ id: string }>>(
      url, anon, token,
      'artist_profiles?select=id&owner_user_id=eq.' + userId + '&limit=1',
    );
    if (!profiles[0]) {
      return NextResponse.json({ submissions: [] }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const submissions = await userRest<Array<{
      id: string; title: string; submission_type: string; status: string;
      created_at: string; submitted_at: string | null; review_notes: string | null;
    }>>(
      url, anon, token,
      'music_submissions?select=id,title,submission_type,status,created_at,submitted_at,review_notes'
        + '&artist_profile_id=eq.' + profiles[0].id + '&order=created_at.desc&limit=50',
    );
    return NextResponse.json({ submissions }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Music submission history read failed:', error instanceof Error ? error.message : 'unknown error');
    return jsonError('Could not load your artist submissions.', 503);
  }
}

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !UUID.test(userId)) return jsonError('Sign in before submitting music.', 401);
  // Use the artist session and RLS for every profile, submission and storage action.
  const { url, anon } = env();
  const token = getAccessToken(request);
  if (!url || !anon || !token) return jsonError('Music submission configuration is incomplete.', 503);

  let body: SubmissionBody;
  try { body = await request.json() as SubmissionBody; }
  catch { return jsonError('A valid JSON request is required.', 400); }

  const submissionId = typeof body.submissionId === 'string' ? body.submissionId : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const artistName = typeof body.artistName === 'string' ? body.artistName.trim() : '';
  const submissionType = typeof body.submissionType === 'string' ? body.submissionType : 'single';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 3000) : '';
  const genre = typeof body.genre === 'string' ? body.genre.trim().slice(0, 100) : '';
  const releaseDate = typeof body.releaseDate === 'string' && body.releaseDate ? body.releaseDate : null;
  const audioPath = typeof body.audioPath === 'string' ? body.audioPath : '';
  const artworkPath = typeof body.artworkPath === 'string' && body.artworkPath ? body.artworkPath : null;
  const action = body.action === 'submit' ? 'submit' : 'draft';

  if (!UUID.test(submissionId) || title.length < 2 || title.length > 160 || artistName.length < 2 || artistName.length > 120) {
    return jsonError('Submission ID, artist name and a valid track title are required.', 400);
  }
  if (!['single','ep','album','demo','other'].includes(submissionType)) {
    return jsonError('Choose a valid submission type.', 400);
  }
  if (body.rightsDeclaration !== true) {
    return jsonError('Confirm that you own or have permission to submit this audio and artwork.', 400);
  }
  if (releaseDate && (!/^\d{4}-\d{2}-\d{2}$/.test(releaseDate) || Number.isNaN(Date.parse(releaseDate)))) {
    return jsonError('Release date must be a valid calendar date.', 400);
  }

  const audioMatch = audioPath.match(new RegExp('^' + userId + '/' + submissionId + '/audio\\.([a-z0-9]+)$'));
  const artworkMatch = artworkPath
    ? artworkPath.match(new RegExp('^' + userId + '/' + submissionId + '/artwork\\.([a-z0-9]+)$'))
    : null;
  const audioExtension = audioMatch?.[1] ?? '';
  if (!audioExtension || !AUDIO_EXTENSIONS.has(audioExtension)) return jsonError('Audio upload path is invalid. Prepare a fresh upload and try again.', 400);
  const artworkExtension = artworkMatch?.[1] ?? '';
  if (artworkPath && (!artworkExtension || !IMAGE_EXTENSIONS.has(artworkExtension))) return jsonError('Artwork upload path is invalid.', 400);

  const credits = Array.isArray(body.contributorCredits)
    ? body.contributorCredits.filter((value): value is Record<string, unknown> =>
        typeof value === 'object' && value !== null && !Array.isArray(value)
      ).slice(0, 30)
    : [];
  const aiAssistanceDisclosed = body.aiAssistanceDisclosed === true;
  const sampleDisclosure = typeof body.sampleDisclosure === 'string' ? body.sampleDisclosure.trim().slice(0, 1200) : null;

  if (action === 'submit') {
    return jsonError('Direct submission through the legacy endpoint is disabled. Continue in Music Studio, where the approved submission price and verified payment are checked before review.', 409);
  }

  try {
    const audioCheck = await verifyPrivateObject(url, anon, token, audioPath, 50 * 1024 * 1024,
      ['audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/x-m4a','audio/aac','audio/ogg','audio/flac','audio/webm']);
    if (!audioCheck.ok) return jsonError(audioCheck.error, 400);

    if (artworkPath) {
      const artworkCheck = await verifyPrivateObject(url, anon, token, artworkPath, 8 * 1024 * 1024,
        ['image/jpeg','image/png','image/webp']);
      if (!artworkCheck.ok) {
        await removePrivateObject(url, anon, token, audioPath);
        return jsonError(artworkCheck.error, 400);
      }
    }

    const existingProfiles = await userRest<Array<{ id: string; artist_name: string }>>(
      url, anon, token,
      'artist_profiles?select=id,artist_name&owner_user_id=eq.' + userId + '&limit=1',
    );
    const existingProfile = existingProfiles[0];
    let artistProfileId = existingProfile?.id;
    if (!artistProfileId) {
      const createdProfiles = await userRest<Array<{ id: string }>>(
        url, anon, token, 'artist_profiles',
        {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ owner_user_id: userId, artist_name: artistName }),
        },
      );
      artistProfileId = createdProfiles[0]?.id;
    } else if (existingProfile && existingProfile.artist_name !== artistName) {
      await userRest(url, anon, token, 'artist_profiles?id=eq.' + artistProfileId, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ artist_name: artistName, updated_at: new Date().toISOString() }),
      });
    }
    if (!artistProfileId) throw new Error('Could not create the artist profile.');

    await userRest(url, anon, token, 'music_submissions', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        id: submissionId,
        artist_profile_id: artistProfileId,
        title,
        submission_type: submissionType,
        status: 'draft',
        description: description || null,
        genre: genre || null,
        release_date: releaseDate,
        audio_object_path: audioPath,
        artwork_object_path: artworkPath,
        rights_declaration: true,
        ai_assistance_disclosed: aiAssistanceDisclosed,
        contributor_credits: credits,
        sample_disclosure: sampleDisclosure,
      }),
    });

    if (action === 'submit') {
      try {
        await userRest(url, anon, token, 'music_submissions?id=eq.' + submissionId, {
          method: 'PATCH',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ status: 'submitted', submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() }),
        });
      } catch (error) {
        console.warn('Music submission saved as draft after submit transition failed:', error instanceof Error ? error.message : 'unknown error');
        return NextResponse.json({
          ok: true,
          submissionId,
          status: 'draft',
          message: 'Your music files and draft are saved, but the submission step did not complete. You can submit it again from your artist workspace.',
        }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
      }
    }

    return NextResponse.json({
      ok: true,
      submissionId,
      status: action === 'submit' ? 'submitted' : 'draft',
      message: action === 'submit' ? 'Your music has been submitted for review.' : 'Your draft has been saved privately.',
    }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Music submission save failed:', error instanceof Error ? error.message : 'unknown error');
    await removePrivateObject(url, anon, token, audioPath);
    if (artworkPath) await removePrivateObject(url, anon, token, artworkPath);
    return jsonError('Your submission could not be saved. Your private upload was cleaned up where possible; please try again.', 503);
  }
}

export async function DELETE(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !UUID.test(userId)) return jsonError('Sign in to delete your private music draft.', 401);

  const { url, anon } = env();
  const token = getAccessToken(request);
  if (!url || !anon || !token) return jsonError('Music account configuration is incomplete.', 503);

  let body: { submissionId?: unknown };
  try { body = await request.json() as { submissionId?: unknown }; }
  catch { return jsonError('A valid JSON request is required.', 400); }

  const submissionId = typeof body.submissionId === 'string' ? body.submissionId : '';
  if (!UUID.test(submissionId)) return jsonError('A valid submission ID is required.', 400);

  try {
    // RLS returns only submissions the signed-in artist is allowed to read.
    const rows = await userRest<Array<{
      id: string;
      artist_profile_id: string;
      audio_object_path: string | null;
      artwork_object_path: string | null;
      status: string;
    }>>(
      url, anon, token,
      'music_submissions?select=id,artist_profile_id,audio_object_path,artwork_object_path,status'
        + '&id=eq.' + submissionId + '&limit=1',
    );
    const submission = rows[0];
    if (!submission) return jsonError('This submission was not found in your account.', 404);
    if (!['draft', 'needs_changes', 'rejected', 'withdrawn'].includes(submission.status)) {
      return jsonError('Only unpublished drafts or rejected/withdrawn submissions can be deleted. Contact the review team for a submitted or published release.', 409);
    }

    const profiles = await userRest<Array<{ id: string }>>(
      url, anon, token,
      'artist_profiles?select=id&owner_user_id=eq.' + userId + '&limit=1',
    );
    if (!profiles.some((profile) => profile.id === submission.artist_profile_id)) {
      return jsonError('This submission does not belong to your artist account.', 404);
    }

    const objectPaths = [submission.audio_object_path, submission.artwork_object_path].filter(
      (path): path is string => typeof path === 'string' && path.length > 0,
    );
    for (const objectPath of objectPaths) {
      const response = await fetch(
        url + '/storage/v1/object/' + PRIVATE_BUCKET + '/' + encodePath(objectPath),
        {
          method: 'DELETE',
          headers: { apikey: anon, Authorization: 'Bearer ' + token },
          cache: 'no-store',
          signal: AbortSignal.timeout(10000),
        },
      );
      if (!response.ok && response.status !== 404) {
        console.error('Private music object deletion failed:', response.status);
        return jsonError('The stored audio could not be deleted. Your submission record has been kept.', 503);
      }
    }

    await userRest(url, anon, token, 'music_submissions?id=eq.' + submissionId, {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' },
    });

    return NextResponse.json(
      { ok: true, submissionId, message: 'Your private music draft and stored files have been deleted.' },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('Music submission deletion failed:', error instanceof Error ? error.message : 'unknown error');
    return jsonError('The music draft could not be deleted. Please try again.', 503);
  }
}
