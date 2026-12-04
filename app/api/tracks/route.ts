import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CORS_ALLOWED_ORIGINS = new Set([
  'https://redplanet.tv',
  'https://www.redplanet.tv',
  'https://redplanet.com',
  'https://www.redplanet.com',
]);

function withPublicCors(request: NextRequest, response: NextResponse) {
  const origin = request.headers.get('origin');
  response.headers.set('Vary', 'Origin');
  if (origin && CORS_ALLOWED_ORIGINS.has(origin)) {
    response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'apikey, authorization, content-type');
    response.headers.set('Access-Control-Max-Age', '86400');
  }
  return response;
}

function jsonResponse(request: NextRequest, body: unknown, init?: ResponseInit) {
  return withPublicCors(request, NextResponse.json(body, init));
}

export async function OPTIONS(request: NextRequest) {
  return withPublicCors(request, new NextResponse(null, { status: 204 }));
}


const DELIVERY_BUCKET = 'rp-music-public';
const MAX_LIMIT = 200;

type CatalogueRow = {
  track_id: string;
  release_id: string;
  track_title: string;
  track_number: number;
  audio_delivery_path: string;
  artwork_delivery_path: string | null;
  duration_seconds: number | null;
  explicit_content: boolean;
  release_slug: string;
  release_title: string;
  release_type: 'single' | 'ep' | 'album';
  release_date: string | null;
  published_at: string | null;
  artist_name: string;
  genre: string | null;
  description: string | null;
};

function safeStoragePath(value: string): string | null {
  if (!value || value.length > 1024 || value.startsWith('/')) return null;
  const parts = value.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) return null;
  return parts.map(encodeURIComponent).join('/');
}

async function signPublishedObject(
  baseUrl: string,
  publishableKey: string,
  objectPath: string,
  expiresIn = 3600,
): Promise<string | null> {
  const safePath = safeStoragePath(objectPath);
  if (!safePath) return null;
  const response = await fetch(
    baseUrl + '/storage/v1/object/sign/' + DELIVERY_BUCKET + '/' + safePath,
    {
      method: 'POST',
      headers: {
        apikey: publishableKey,
        ...(publishableKey.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + publishableKey }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok) {
    console.warn('Published music signing failed:', response.status);
    return null;
  }
  const body = await response.json().catch(() => ({})) as { signedURL?: unknown; signedUrl?: unknown };
  const signed = typeof body.signedURL === 'string'
    ? body.signedURL
    : typeof body.signedUrl === 'string'
      ? body.signedUrl
      : null;
  if (!signed) return null;
  try { return new URL(signed, baseUrl).toString(); }
  catch { return null; }
}

function durationLabel(seconds: number | null): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return 'Duration pending';
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export async function GET(request: NextRequest) {
  const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!baseUrl || !publishableKey) {
    return jsonResponse(request, 
      { status: 'not_configured', tracks: [], message: 'Music catalogue configuration is not available.' },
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
    const columns = [
      'track_id','release_id','track_title','track_number','audio_delivery_path',
      'artwork_delivery_path','duration_seconds','explicit_content','release_slug',
      'release_title','release_type','release_date','published_at','artist_name','genre','description',
    ].join(',');
    const response = await fetch(
      baseUrl + '/rest/v1/rp_public_music_catalogue?select=' + columns
        + '&order=published_at.desc.nullslast&limit=500',
      {
        headers: {
          apikey: publishableKey,
          ...(publishableKey.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + publishableKey }),
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!response.ok) {
      console.error('Published music catalogue view returned:', response.status);
      return jsonResponse(request, 
        { status: 'unavailable', tracks: [], message: 'The published music catalogue is temporarily unavailable.' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const rows = await response.json() as CatalogueRow[];
    if (!rows.length) {
      return jsonResponse(request, {
        status: 'catalog_empty',
        totalTracks: 0,
        returned: 0,
        limit,
        offset,
        tracks: [],
        storage: 'supabase',
        message: 'No music releases have been published yet. Approved Red Planet releases will appear here and in RedPlanet.TV.',
        timestamp: new Date().toISOString(),
      }, { headers: { 'Cache-Control': 'private, no-store' } });
    }

    let filteredRows = rows;
    if (query) {
      filteredRows = filteredRows.filter((row) =>
        row.track_title.toLowerCase().includes(query)
        || row.artist_name.toLowerCase().includes(query)
        || row.release_title.toLowerCase().includes(query)
        || (row.genre ?? '').toLowerCase().includes(query)
        || (row.description ?? '').toLowerCase().includes(query),
      );
    }
    if (artistFilter) {
      filteredRows = filteredRows.filter((row) => row.artist_name.toLowerCase() === artistFilter);
    }

    filteredRows.sort((a, b) => {
      if (sort === 'artist') return a.artist_name.localeCompare(b.artist_name) || a.track_title.localeCompare(b.track_title);
      if (sort === 'title') return a.track_title.localeCompare(b.track_title);
      return String(b.release_date ?? b.published_at ?? '').localeCompare(String(a.release_date ?? a.published_at ?? ''))
        || a.track_title.localeCompare(b.track_title);
    });

    const total = filteredRows.length;
    // Only sign URLs for the requested page, not the entire release catalogue.
    const pageRows = filteredRows.slice(offset, offset + limit);
    const signed = await Promise.all(pageRows.map(async (row) => {
      const [audioUrl, artworkUrl] = await Promise.all([
        signPublishedObject(baseUrl, publishableKey, row.audio_delivery_path),
        row.artwork_delivery_path
          ? signPublishedObject(baseUrl, publishableKey, row.artwork_delivery_path)
          : Promise.resolve(null),
      ]);
      if (!audioUrl) return null;
      return {
        id: row.track_id,
        title: row.track_title,
        duration: durationLabel(row.duration_seconds),
        description: row.description ?? '',
        audioUrl,
        coverUrl: artworkUrl ?? undefined,
        artist: row.artist_name || 'Red Planet Artist',
        album: row.release_title,
        genre: row.genre ?? 'Unspecified',
        releaseDate: row.release_date ?? row.published_at ?? undefined,
        featured: false,
        streamingStandard: 'Red Planet published delivery',
        mediaType: 'audio' as const,
        explicitContent: row.explicit_content,
        trackNumber: row.track_number,
        releaseSlug: row.release_slug,
        releaseType: row.release_type,
      };
    }));
    const page = signed.filter((track): track is NonNullable<typeof track> => Boolean(track));

    return jsonResponse(request, {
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
    return jsonResponse(request, 
      { status: 'unavailable', tracks: [], message: 'The published music catalogue is temporarily unavailable.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
