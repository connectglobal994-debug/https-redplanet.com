import { NextRequest, NextResponse } from 'next/server';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE_BUCKET = 'rp-music-private';
const DELIVERY_BUCKET = 'rp-music-public';
const MAX_LIMIT = 200;

type ReleaseRow = {
  id: string;
  slug: string;
  title: string;
  release_type: 'single' | 'ep' | 'album';
  release_date: string | null;
  published_at: string | null;
  artist_profile_id: string;
  submission_id: string;
};

type TrackRow = {
  id: string;
  release_id: string;
  title: string;
  track_number: number;
  audio_delivery_path: string | null;
  duration_seconds: number | null;
  explicit_content: boolean;
};

type ArtistRow = { id: string; artist_name: string };
type SubmissionRow = {
  id: string;
  genre: string | null;
  description: string | null;
  artwork_object_path: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function safeStoragePath(value: string): string | null {
  if (!value || value.length > 1024 || value.startsWith('/')) return null;
  const parts = value.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) return null;
  return parts.map(encodeURIComponent).join('/');
}

async function signMusicObject(bucket: string, objectPath: string, expiresIn = 3600): Promise<string | null> {
  const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const safePath = safeStoragePath(objectPath);
  if (!baseUrl || !serviceKey || !safePath) return null;

  const response = await fetch(
    `${baseUrl}/storage/v1/object/sign/${bucket}/${safePath}`,
    {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok) {
    console.error('Music delivery signing failed:', response.status, bucket);
    return null;
  }
  const body = await response.json().catch(() => ({})) as { signedURL?: unknown; signedUrl?: unknown };
  const signedUrl = typeof body.signedURL === 'string'
    ? body.signedURL
    : typeof body.signedUrl === 'string'
      ? body.signedUrl
      : null;
  if (!signedUrl) return null;
  try { return new URL(signedUrl, baseUrl).toString(); }
  catch { return null; }
}

function durationLabel(seconds: number | null): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return 'Duration pending';
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export async function GET(request: NextRequest) {
  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json(
      { status: 'not_configured', tracks: [], message: 'Music catalogue storage is not configured.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') ?? '').trim().toLowerCase().slice(0, 120);
  const artistFilter = (searchParams.get('artist') ?? '').trim().toLowerCase().slice(0, 120);
  const sort = searchParams.get('sort') ?? 'newest';
  const parsedLimit = Number.parseInt(searchParams.get('limit') ?? '50', 10);
  const parsedOffset = Number.parseInt(searchParams.get('offset') ?? '0', 10);
  const limit = Math.min(Math.max(Number.isFinite(parsedLimit) ? parsedLimit : 50, 1), MAX_LIMIT);
  const offset = Math.max(Number.isFinite(parsedOffset) ? parsedOffset : 0, 0);

  try {
    const releases = await supabaseAdmin<ReleaseRow[]>(
      'releases?select=id,slug,title,release_type,release_date,published_at,artist_profile_id,submission_id'
      + '&published=eq.true&order=published_at.desc.nullslast&limit=200',
    );

    if (!releases.length) {
      return NextResponse.json({
        status: 'catalog_empty',
        totalTracks: 0,
        returned: 0,
        limit,
        offset,
        tracks: [],
        storage: 'supabase',
        message: 'No music releases have been published yet. Approved and published Red Planet releases will appear here.',
        timestamp: new Date().toISOString(),
      }, { headers: { 'Cache-Control': 'private, no-store' } });
    }

    const releaseIds = releases.map((row) => row.id).filter((id) => UUID.test(id));
    const artistIds = [...new Set(releases.map((row) => row.artist_profile_id).filter((id) => UUID.test(id)))];
    const submissionIds = [...new Set(releases.map((row) => row.submission_id).filter((id) => UUID.test(id)))];

    const [trackRows, artists, submissions] = await Promise.all([
      releaseIds.length
        ? supabaseAdmin<TrackRow[]>(
            'tracks?select=id,release_id,title,track_number,audio_delivery_path,duration_seconds,explicit_content'
            + `&release_id=in.(${releaseIds.join(',')})&order=track_number.asc&limit=500`,
          )
        : Promise.resolve([] as TrackRow[]),
      artistIds.length
        ? supabaseAdmin<ArtistRow[]>(
            'artist_profiles?select=id,artist_name' + `&id=in.(${artistIds.join(',')})`,
          )
        : Promise.resolve([] as ArtistRow[]),
      submissionIds.length
        ? supabaseAdmin<SubmissionRow[]>(
            'music_submissions?select=id,genre,description,artwork_object_path'
            + `&id=in.(${submissionIds.join(',')})`,
          )
        : Promise.resolve([] as SubmissionRow[]),
    ]);

    const releaseById = new Map(releases.map((row) => [row.id, row]));
    const artistById = new Map(artists.map((row) => [row.id, row]));
    const submissionById = new Map(submissions.map((row) => [row.id, row]));

    const playable = trackRows.filter((row) => {
      const release = releaseById.get(row.release_id);
      return release?.published === undefined && Boolean(row.audio_delivery_path);
    });

    const signedAudio = await Promise.all(playable.map(async (row) => ({
      id: row.id,
      url: await signMusicObject(DELIVERY_BUCKET, row.audio_delivery_path!),
    })));
    const audioByTrackId = new Map(signedAudio.filter((item): item is { id: string; url: string } => Boolean(item.url)).map((item) => [item.id, item.url]));

    const artworkPaths = [...new Set(
      releases.map((release) => submissionById.get(release.submission_id)?.artwork_object_path)
        .filter((value): value is string => typeof value === 'string' && value.length > 0),
    )];
    const signedArtwork = await Promise.all(artworkPaths.map(async (path) => ({
      path,
      url: await signMusicObject(PRIVATE_BUCKET, path),
    })));
    const artworkByPath = new Map(signedArtwork.filter((item): item is { path: string; url: string } => Boolean(item.url)).map((item) => [item.path, item.url]));

    const allTracks = playable.flatMap((row) => {
      const audioUrl = audioByTrackId.get(row.id);
      const release = releaseById.get(row.release_id);
      if (!audioUrl || !release) return [];
      const artist = artistById.get(release.artist_profile_id);
      const submission = submissionById.get(release.submission_id);
      const artwork = submission?.artwork_object_path ? artworkByPath.get(submission.artwork_object_path) : undefined;
      return [{
        id: row.id,
        title: row.title,
        duration: durationLabel(row.duration_seconds),
        description: submission?.description ?? '',
        audioUrl,
        coverUrl: artwork,
        artist: artist?.artist_name ?? 'Red Planet Artist',
        album: release.title,
        genre: submission?.genre ?? 'Unspecified',
        releaseDate: release.release_date ?? release.published_at ?? undefined,
        featured: false,
        streamingStandard: 'Red Planet published delivery',
        mediaType: 'audio' as const,
        explicitContent: row.explicit_content,
        trackNumber: row.track_number,
        releaseSlug: release.slug,
        releaseType: release.release_type,
      }];
    });

    let filtered = allTracks;
    if (query) {
      filtered = filtered.filter((track) =>
        track.title.toLowerCase().includes(query)
        || track.artist.toLowerCase().includes(query)
        || track.album.toLowerCase().includes(query)
        || track.genre.toLowerCase().includes(query)
        || track.description.toLowerCase().includes(query),
      );
    }
    if (artistFilter) filtered = filtered.filter((track) => track.artist.toLowerCase() === artistFilter);

    filtered.sort((a, b) => {
      if (sort === 'artist') return a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title);
      if (sort === 'title') return a.title.localeCompare(b.title);
      return String(b.releaseDate ?? '').localeCompare(String(a.releaseDate ?? '')) || a.title.localeCompare(b.title);
    });

    const total = filtered.length;
    const page = filtered.slice(offset, offset + limit);
    return NextResponse.json({
      status: 'success',
      totalTracks: total,
      returned: page.length,
      limit,
      offset,
      tracks: page,
      storage: 'supabase',
      timestamp: new Date().toISOString(),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Published music catalogue retrieval failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json(
      { status: 'unavailable', tracks: [], message: 'The published music catalogue is temporarily unavailable.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
