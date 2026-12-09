import { NextRequest, NextResponse } from 'next/server';
import { TRACKS, type Track } from '@/lib/tracks';
import { getUploadedTracks } from '@/lib/trackStorage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DELIVERY_BUCKET = 'rp-music-public';
const MAX_LIMIT = 200;
const CORS_ALLOWED_ORIGINS = new Set(['https://redplanet.com', 'https://www.redplanet.com']);

type CatalogueRow = {
  track_id: string; release_id: string; track_title: string; track_number: number;
  audio_delivery_path: string; artwork_delivery_path: string | null;
  duration_seconds: number | null; explicit_content: boolean; release_slug: string;
  release_title: string; release_type: 'single' | 'ep' | 'album';
  release_date: string | null; published_at: string | null; artist_name: string;
  genre: string | null; description: string | null;
};

type CatalogueEntry = {
  id: string; title: string; artist: string; album: string; genre: string;
  description: string; releaseDate: string; legacyTrack?: Track; row?: CatalogueRow;
};

function response(request: NextRequest, body: unknown, status = 200) {
  const result = NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
  result.headers.set('Vary', 'Origin');
  const origin = request.headers.get('origin');
  if (origin && CORS_ALLOWED_ORIGINS.has(origin)) {
    result.headers.set('Access-Control-Allow-Origin', origin);
    result.headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
    result.headers.set('Access-Control-Allow-Headers', 'apikey, authorization, content-type');
  }
  return result;
}

export async function OPTIONS(request: NextRequest) {
  const result = new NextResponse(null, { status: 204 });
  result.headers.set('Vary', 'Origin');
  const origin = request.headers.get('origin');
  if (origin && CORS_ALLOWED_ORIGINS.has(origin)) {
    result.headers.set('Access-Control-Allow-Origin', origin);
    result.headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
    result.headers.set('Access-Control-Allow-Headers', 'apikey, authorization, content-type');
    result.headers.set('Access-Control-Max-Age', '86400');
  }
  return result;
}

function safeStoragePath(value: string): string | null {
  if (!value || value.length > 1024 || value.startsWith('/')) return null;
  const parts = value.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) return null;
  return parts.map(encodeURIComponent).join('/');
}

function apiHeaders(key: string): HeadersInit {
  return { apikey: key, ...(key.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + key }) };
}

async function signPublishedObject(baseUrl: string, key: string, objectPath: string): Promise<string | null> {
  const safePath = safeStoragePath(objectPath);
  if (!safePath) return null;
  const result = await fetch(baseUrl + '/storage/v1/object/sign/' + DELIVERY_BUCKET + '/' + safePath, {
    method: 'POST', headers: { ...apiHeaders(key), 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: 3600 }), cache: 'no-store', signal: AbortSignal.timeout(10000),
  });
  if (!result.ok) return null;
  const body = await result.json().catch(() => ({})) as { signedURL?: unknown; signedUrl?: unknown };
  const signed = typeof body.signedURL === 'string' ? body.signedURL : typeof body.signedUrl === 'string' ? body.signedUrl : null;
  if (!signed) return null;
  try { return new URL(signed, baseUrl).toString(); } catch { return null; }
}

function durationLabel(seconds: number | null): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return 'Duration pending';
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function legacyEntries(tracks: Track[]): CatalogueEntry[] {
  return tracks.map((track) => ({
    id: track.id, title: track.title, artist: track.artist ?? 'Independent Artist',
    album: track.album ?? '', genre: track.genre ?? 'Unspecified',
    description: track.description ?? '', releaseDate: track.releaseDate ?? '', legacyTrack: track,
  }));
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') ?? '').trim().toLowerCase().slice(0, 120);
  const artistFilter = (searchParams.get('artist') ?? '').trim().toLowerCase().slice(0, 120);
  const genreFilter = (searchParams.get('genre') ?? '').trim().toLowerCase().slice(0, 80);
  const requestedIds = searchParams.has('ids')
    ? new Set((searchParams.get('ids') ?? '').split(',').map((id) => id.trim())
        .filter((id) => /^[A-Za-z0-9_-]{1,100}$/.test(id)).slice(0, 100))
    : null;
  const sort = searchParams.get('sort') ?? 'newest';
  const parsedLimit = Number.parseInt(searchParams.get('limit') ?? '50', 10);
  const parsedOffset = Number.parseInt(searchParams.get('offset') ?? '0', 10);
  const limit = Math.min(Math.max(Number.isFinite(parsedLimit) ? parsedLimit : 50, 1), MAX_LIMIT);
  const offset = Math.max(Number.isFinite(parsedOffset) ? parsedOffset : 0, 0);

  const uploaded = await getUploadedTracks().catch((error) => {
    console.warn('Blob music manifest unavailable; using verified bundled uploads:', error instanceof Error ? error.message : 'unknown error');
    return [] as Track[];
  });
  const uploadedIds = new Set(uploaded.map((track) => track.id));
  const legacy = [...TRACKS.filter((track) => !uploadedIds.has(track.id)), ...uploaded];

  const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  let rows: CatalogueRow[] = [];
  let supabaseAvailable = false;
  if (baseUrl && publishableKey) {
    try {
      const columns = [
        'track_id','release_id','track_title','track_number','audio_delivery_path',
        'artwork_delivery_path','duration_seconds','explicit_content','release_slug',
        'release_title','release_type','release_date','published_at','artist_name','genre','description',
      ].join(',');
      const catalogueUrl = new URL(baseUrl + '/rest/v1/rp_public_music_catalogue');
      catalogueUrl.searchParams.set('select', columns);
      if (requestedIds) {
        // Resolve saved member-library IDs directly, even when a catalogue grows beyond the browse window.
        catalogueUrl.searchParams.set('track_id', 'in.(' + [...requestedIds].join(',') + ')');
        catalogueUrl.searchParams.set('limit', '100');
      } else {
        catalogueUrl.searchParams.set('order', 'published_at.desc.nullslast');
        catalogueUrl.searchParams.set('limit', '500');
      }
      const res = await fetch(catalogueUrl.toString(),
        { headers: apiHeaders(publishableKey), cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (res.ok) { rows = await res.json() as CatalogueRow[]; supabaseAvailable = true; }
      else console.warn('Supabase published music catalogue returned:', res.status);
    } catch (error) {
      console.warn('Supabase published music catalogue unavailable:', error instanceof Error ? error.message : 'unknown error');
    }
  }

  // Keep existing Blob/repository releases visible while the Supabase catalogue is empty.
  // Supabase-published entries take precedence where the same track ID exists.
  const entries = new Map<string, CatalogueEntry>();
  for (const entry of legacyEntries(legacy)) entries.set(entry.id, entry);
  for (const row of rows) entries.set(row.track_id, {
    id: row.track_id, title: row.track_title, artist: row.artist_name || 'Red Planet Artist',
    album: row.release_title, genre: row.genre ?? 'Unspecified', description: row.description ?? '',
    releaseDate: row.release_date ?? row.published_at ?? '', row,
  });

  let filtered = [...entries.values()];
  if (query) filtered = filtered.filter((item) => item.title.toLowerCase().includes(query)
    || item.artist.toLowerCase().includes(query) || item.album.toLowerCase().includes(query)
    || item.genre.toLowerCase().includes(query) || item.description.toLowerCase().includes(query));
  if (artistFilter) filtered = filtered.filter((item) => item.artist.toLowerCase() === artistFilter);
  if (genreFilter) filtered = filtered.filter((item) => item.genre.toLowerCase().includes(genreFilter));
  if (requestedIds) filtered = filtered.filter((item) => requestedIds.has(item.id));
  filtered.sort((a, b) => {
    if (sort === 'artist') return a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title);
    if (sort === 'title') return a.title.localeCompare(b.title);
    if (sort === 'oldest') return a.releaseDate.localeCompare(b.releaseDate) || a.title.localeCompare(b.title);
    return b.releaseDate.localeCompare(a.releaseDate) || a.title.localeCompare(b.title);
  });

  const total = filtered.length;
  const pageEntries = filtered.slice(offset, offset + limit);
  const tracks = (await Promise.all(pageEntries.map(async (entry) => {
    if (entry.legacyTrack) return entry.legacyTrack;
    if (!baseUrl || !publishableKey || !entry.row) return null;
    const [audioUrl, coverUrl] = await Promise.all([
      signPublishedObject(baseUrl, publishableKey, entry.row.audio_delivery_path),
      entry.row.artwork_delivery_path
        ? signPublishedObject(baseUrl, publishableKey, entry.row.artwork_delivery_path)
        : Promise.resolve(null),
    ]);
    if (!audioUrl) return null;
    return {
      id: entry.row.track_id, title: entry.row.track_title, duration: durationLabel(entry.row.duration_seconds),
      description: entry.row.description ?? '', audioUrl, coverUrl: coverUrl ?? undefined,
      artist: entry.row.artist_name || 'Red Planet Artist', album: entry.row.release_title,
      genre: entry.row.genre ?? 'Unspecified', releaseDate: entry.row.release_date ?? entry.row.published_at ?? undefined,
      featured: false, streamingStandard: 'Red Planet published delivery', mediaType: 'audio' as const,
      explicitContent: entry.row.explicit_content, trackNumber: entry.row.track_number,
      releaseSlug: entry.row.release_slug, releaseType: entry.row.release_type,
    };
  }))).filter((track): track is NonNullable<typeof track> => Boolean(track));

  const storage = rows.length && legacy.length ? 'mixed' : rows.length ? 'supabase' : uploaded.length ? 'cloud' : 'bundle';
  return response(request, {
    status: 'success', totalTracks: total, returned: tracks.length, limit, offset,
    hasMore: offset + limit < total, tracks, storage,
    message: tracks.length ? undefined : 'No playable releases are published yet.',
    timestamp: new Date().toISOString(),
  });
}
