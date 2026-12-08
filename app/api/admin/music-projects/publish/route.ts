import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';
import { musicError, musicUserRest, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const AUDIO_EXTENSIONS = new Set(['mp3','wav','m4a','mp4','aac','ogg','flac','webm']);

function slug(value: string, max = 70) {
  return value.normalize('NFKD').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, max) || 'track';
}
function encodeStoragePath(path: string) {
  return path.split('/').map(encodeURIComponent).join('/');
}

async function copyPrivateMaster(session: { url: string; key: string; token: string }, sourceKey: string, destinationKey: string) {
  const response = await fetch(session.url + '/storage/v1/object/copy', {
    method: 'POST',
    headers: { apikey: session.key, Authorization: 'Bearer ' + session.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bucketId: 'rp-music-private',
      sourceKey,
      destinationBucket: 'rp-music-public',
      destinationKey,
      copyMetadata: true,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json().catch(() => ({})) as { Key?: unknown; error?: unknown; message?: unknown };
  if (!response.ok) throw new Error('Private master copy failed (' + response.status + ').');
  return typeof data.Key === 'string' ? data.Key : destinationKey;
}

async function removePublicObjects(session: { url: string; key: string; token: string }, paths: string[]) {
  if (!paths.length) return;
  await fetch(session.url + '/storage/v1/object/rp-music-public', {
    method: 'DELETE',
    headers: { apikey: session.key, Authorization: 'Bearer ' + session.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: paths }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  }).catch(() => undefined);
}

export async function POST(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  const identity = await getVerifiedRedPlanetRoles(request);
  if (!identity || !identity.roles.some((role) => ['administrator','editor'].includes(role))) {
    return musicError('Only an administrator or editor can publish Music ID releases.', 403);
  }

  let body: { projectId?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const projectId = typeof body.projectId === 'string' ? body.projectId : '';
  if (!UUID.test(projectId)) return musicError('A valid release project is required.', 400);

  let releaseId: string | null = null;
  const copiedPaths: string[] = [];
  try {
    const projects = await musicUserRest<Array<{
      id: string; title: string; project_type: string; status: string; genre: string | null;
      description: string | null; release_date: string | null; rights_confirmed: boolean;
      upc: string | null; label_name: string | null; copyright_line: string | null;
      cover_object_path: string | null; music_account_id: string;
    }>>(result.session,
      'rp_music_projects?select=id,title,project_type,status,genre,description,release_date,rights_confirmed,upc,label_name,copyright_line,cover_object_path,music_account_id&id=eq.'
      + encodeURIComponent(projectId) + '&limit=1');
    const project = projects[0];
    if (!project) return musicError('Release project not found.', 404);
    if (project.status !== 'approved') return musicError('Only an approved release can be published. Complete editorial review first.', 409);
    if (!project.rights_confirmed) return musicError('Rights confirmation is required before publishing.', 409);

    const existing = await musicUserRest<Array<{ id: string; published: boolean }>>(result.session,
      'releases?select=id,published&music_project_id=eq.' + encodeURIComponent(projectId) + '&limit=1');
    if (existing[0]?.published) return NextResponse.json({ ok: true, releaseId: existing[0].id, alreadyPublished: true });
    if (existing[0]) return musicError('A draft catalogue release already exists for this project. Contact engineering to reconcile it before retrying.', 409);

    const accounts = await musicUserRest<Array<{ user_id: string; artist_profile_id: string | null; artist_name: string; handle: string }>>(result.session,
      'rp_music_accounts?select=user_id,artist_profile_id,artist_name,handle&id=eq.' + encodeURIComponent(project.music_account_id) + '&limit=1');
    const account = accounts[0];
    if (!account?.artist_profile_id) return musicError('The Music ID is not linked to a valid artist profile.', 409);

    const projectTracks = await musicUserRest<Array<{
      id: string; title: string; track_number: number; audio_object_path: string;
      duration_seconds: number | null; explicit_content: boolean; isrc: string | null;
    }>>(result.session,
      'rp_music_project_tracks?select=id,title,track_number,audio_object_path,duration_seconds,explicit_content,isrc&project_id=eq.'
      + encodeURIComponent(projectId) + '&order=track_number.asc&limit=100');
    if (!projectTracks.length) return musicError('Add at least one track before publishing.', 409);

    const today = new Date().toISOString().slice(0, 10);
    const releaseSlug = slug(project.title, 100) + '-' + projectId.slice(0, 8);
    const releaseRows = await musicUserRest<Array<{ id: string }>>(result.session, 'releases', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        submission_id: null,
        music_project_id: projectId,
        artist_profile_id: account.artist_profile_id,
        slug: releaseSlug,
        title: project.title,
        release_type: project.project_type,
        release_date: project.release_date || today,
        upc: project.upc,
        label_name: project.label_name,
        copyright_line: project.copyright_line,
        published: false,
      }),
    });
    releaseId = releaseRows[0]?.id ?? null;
    if (!releaseId) throw new Error('Catalogue release record was not created.');

    let artworkDeliveryPath: string | null = null;
    if (project.cover_object_path) {
      const extension = project.cover_object_path.split('.').pop()?.toLowerCase() || '';
      if (!['jpg','jpeg','png','webp'].includes(extension)) throw new Error('Release artwork format is not supported.');
      const path = 'artwork/' + releaseId + '/cover.' + extension;
      await copyPrivateMaster(result.session, project.cover_object_path, path);
      copiedPaths.push(path);
      artworkDeliveryPath = path;
    }

    const publicTracks: Array<Record<string, unknown>> = [];
    for (const track of projectTracks) {
      const parts = track.audio_object_path.split('/');
      const fileName = parts[parts.length - 1] || '';
      const extension = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';
      if (!AUDIO_EXTENSIONS.has(extension)) throw new Error('Audio file extension is not supported for track ' + track.track_number + '.');
      if (!track.audio_object_path.startsWith(account.user_id + '/' + projectId + '/')) {
        throw new Error('A release track references a file outside its owning Music account.');
      }
      const destination = 'releases/' + releaseId + '/' + String(track.track_number).padStart(2, '0')
        + '-' + slug(track.title, 50) + '.' + extension;
      await copyPrivateMaster(result.session, track.audio_object_path, destination);
      copiedPaths.push(destination);
      publicTracks.push({
        release_id: releaseId,
        title: track.title,
        track_number: track.track_number,
        audio_delivery_path: destination,
        artwork_delivery_path: artworkDeliveryPath,
        duration_seconds: track.duration_seconds,
        explicit_content: track.explicit_content,
        isrc: track.isrc,
      });
    }

    await musicUserRest(result.session, 'tracks', {
      method: 'POST', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(publicTracks),
    });

    await musicUserRest(result.session, 'releases?id=eq.' + encodeURIComponent(releaseId), {
      method: 'PATCH', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ published: true, published_at: new Date().toISOString() }),
    });
    await musicUserRest(result.session, 'rp_music_projects?id=eq.' + encodeURIComponent(projectId), {
      method: 'PATCH', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ status: 'published', published_release_id: releaseId, updated_at: new Date().toISOString() }),
    });

    return NextResponse.json({
      ok: true,
      releaseId,
      trackCount: publicTracks.length,
      message: 'Release published to Red Planet Music. External Spotify/Apple/YouTube Music delivery remains a separate distributor workflow.',
    }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (releaseId) {
      await musicUserRest(result.session, 'tracks?release_id=eq.' + encodeURIComponent(releaseId), { method: 'DELETE' }).catch(() => undefined);
      await musicUserRest(result.session, 'releases?id=eq.' + encodeURIComponent(releaseId), { method: 'DELETE' }).catch(() => undefined);
    }
    await removePublicObjects(result.session, copiedPaths);
    console.error('Music release publishing failed:', error instanceof Error ? error.message : 'unknown error');
    return musicError('Release publishing failed. No public release was confirmed; partial catalogue records and copied assets were cleaned up where possible.', 503);
  }
}
