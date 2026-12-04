import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CORS_ALLOWED_ORIGINS = new Set([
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


type ChannelRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string;
  channel_type: 'on_demand' | 'scheduled' | 'live';
  stream_url: string | null;
};

type ProgramRow = {
  id: string;
  channel_id: string;
  title: string;
  description: string | null;
  media_asset_id: string | null;
  poster_asset_id: string | null;
  program_type: string;
  published_at: string | null;
  scheduled_at: string | null;
};

type ArticleRow = {
  id: string;
  title: string;
  slug: string;
  category: string;
  summary: string;
  source_name: string | null;
  source_url: string | null;
  published_at: string | null;
};

type NewsArticleRow = {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  category: string;
  published_at: string | null;
};

type MediaAssetRow = {
  id: string;
  object_path: string;
  mime_type: string;
  media_type: 'video' | 'image' | 'audio' | 'document';
};

type LiveStreamRow = {
  channel_id: string;
  provider: 'mux';
  playback_id: string;
  playback_url: string;
  status: string;
  test_mode: boolean;
  last_event_at: string | null;
};

const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, '');
const SERVICE_ROLE_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const VIDEO_BUCKET = 'rp-tv-media';

function isHttpsUrl(value: string | null): value is string {
  if (!value) return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function safeStoragePath(value: string): string | null {
  if (!value || value.length > 1024 || value.startsWith('/')) return null;
  const parts = value.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) return null;
  return parts.map(encodeURIComponent).join('/');
}

async function signTVAsset(objectPath: string): Promise<string | null> {
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) return null;
  const safePath = safeStoragePath(objectPath);
  if (!safePath) return null;

  const response = await fetch(
    `${SUPABASE_URL}/storage/v1/object/sign/${VIDEO_BUCKET}/${safePath}`,
    {
      method: 'POST',
      headers: {
        apikey: SERVICE_ROLE_KEY,
        ...(SERVICE_ROLE_KEY.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + SERVICE_ROLE_KEY }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn: 3600 }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    },
  );

  if (!response.ok) {
    console.error('TV media signing failed:', response.status);
    return null;
  }

  const body = await response.json().catch(() => ({})) as { signedURL?: unknown; signedUrl?: unknown };
  const signedPath = typeof body.signedURL === 'string'
    ? body.signedURL
    : typeof body.signedUrl === 'string'
      ? body.signedUrl
      : null;

  if (!signedPath) return null;
  try {
    return new URL(signedPath, SUPABASE_URL).toString();
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  if (!hasSupabaseAdminConfig() || !SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return jsonResponse(request, 
      { status: 'not_configured', message: 'TV catalogue service is not configured.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const [channels, programs, tvArticles, newsArticles, liveStreams] = await Promise.all([
      supabaseAdmin<ChannelRow[]>(
        'tv_channels?select=id,slug,title,description,category,channel_type,stream_url&status=eq.published&order=created_at.asc&limit=100',
      ),
      supabaseAdmin<ProgramRow[]>(
        'tv_programs?select=id,channel_id,title,description,media_asset_id,poster_asset_id,program_type,published_at,scheduled_at&status=eq.published&order=published_at.desc&limit=200',
      ),
      supabaseAdmin<ArticleRow[]>(
        'tv_articles?select=id,title,slug,category,summary,source_name,source_url,published_at&status=eq.published&order=published_at.desc&limit=50',
      ),
      supabaseAdmin<NewsArticleRow[]>(
        'news_articles?select=id,title,summary,url,source,category,published_at&published=eq.true&order=published_at.desc&limit=50',
      ),
      supabaseAdmin<LiveStreamRow[]>(
        'rp_tv_live_streams?select=channel_id,provider,playback_id,playback_url,status,test_mode,last_event_at&order=updated_at.desc&limit=100',
      ),
    ]);
    const liveStreamByChannel = new Map(liveStreams.map((stream) => [stream.channel_id, stream]));

    const assetIds = [...new Set(
      programs.flatMap((program) => [program.media_asset_id, program.poster_asset_id])
        .filter((id): id is string => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id)),
    )];

    let assetUrls = new Map<string, string>();
    if (assetIds.length > 0) {
      const idFilter = assetIds.map((id) => id).join(',');
      const assets = await supabaseAdmin<MediaAssetRow[]>(
        'media_assets?select=id,object_path,mime_type,media_type'
        + `&id=in.(${idFilter})&department=eq.tv&moderation_status=eq.approved&visibility=eq.public`,
      );

      const signed = await Promise.all(
        assets
          .filter((asset) =>
            (asset.media_type === 'video' && asset.mime_type.startsWith('video/'))
            || (asset.media_type === 'image' && asset.mime_type.startsWith('image/')),
          )
          .map(async (asset) => [asset.id, await signTVAsset(asset.object_path)] as const),
      );

      assetUrls = new Map(
        signed.filter((item): item is readonly [string, string] => typeof item[1] === 'string'),
      );
    }

    const publicPrograms = programs.map((program) => ({
      id: program.id,
      channelId: program.channel_id,
      title: program.title,
      description: program.description,
      programType: program.program_type,
      publishedAt: program.published_at,
      scheduledAt: program.scheduled_at,
      mediaUrl: program.media_asset_id ? assetUrls.get(program.media_asset_id) ?? null : null,
      posterUrl: program.poster_asset_id ? assetUrls.get(program.poster_asset_id) ?? null : null,
    }));

    const publicChannels = channels.map((channel) => {
      const channelPrograms = publicPrograms.filter((program) => program.channelId === channel.id);
      const currentProgram = channelPrograms[0] ?? null;
      const liveStream = liveStreamByChannel.get(channel.id) ?? null;
      const muxIsActive = liveStream?.provider === 'mux' && liveStream.status === 'active';
      const muxPlaybackUrl = muxIsActive && isHttpsUrl(liveStream.playback_url)
        ? liveStream.playback_url
        : null;
      const staticStreamUrl = !liveStream && isHttpsUrl(channel.stream_url)
        ? channel.stream_url
        : null;
      const videoUrl = muxPlaybackUrl
        ?? staticStreamUrl
        ?? currentProgram?.mediaUrl
        ?? null;
      return {
        id: channel.id,
        slug: channel.slug,
        title: channel.title,
        subtitle: currentProgram?.title ?? channel.description ?? '',
        description: channel.description,
        category: channel.category,
        channelType: channel.channel_type,
        videoUrl,
        playbackType: muxPlaybackUrl ? 'hls' : 'file',
        liveStatus: liveStream?.status ?? (videoUrl ? 'available' : 'waiting'),
        liveTestMode: liveStream?.test_mode ?? null,
        posterUrl: currentProgram?.posterUrl ?? null,
        currentProgram,
        programs: channelPrograms,
      };
    });

    const tvFeed = tvArticles.map((article) => ({
      id: 'tv-' + article.id,
      title: article.title,
      slug: article.slug,
      category: article.category,
      summary: article.summary,
      source: article.source_name,
      sourceUrl: isHttpsUrl(article.source_url) ? article.source_url : null,
      publishedAt: article.published_at,
    }));
    const newsFeed = newsArticles.map((article) => ({
      id: 'news-' + article.id,
      title: article.title,
      slug: article.id,
      category: article.category,
      summary: article.summary,
      source: article.source,
      sourceUrl: isHttpsUrl(article.url) ? article.url : null,
      publishedAt: article.published_at,
    }));

    // Combine only published TV editorial and published News stories. Prefer TV's
    // reviewed editorial version when a URL or headline is duplicated.
    const seenArticles = new Set<string>();
    const publicArticles = [...tvFeed, ...newsFeed]
      .sort((a, b) => Date.parse(b.publishedAt ?? '') - Date.parse(a.publishedAt ?? ''))
      .filter((article) => {
        const rawKey = (article.sourceUrl || article.title).trim().toLowerCase();
        const key = rawKey.endsWith('/') ? rawKey.slice(0, -1) : rawKey;
        if (seenArticles.has(key)) return false;
        seenArticles.add(key);
        return true;
      })
      .slice(0, 50);

    return jsonResponse(request, 
      {
        status: 'ok',
        channels: publicChannels,
        programs: publicPrograms,
        articles: publicArticles,
        counts: {
          channels: publicChannels.length,
          programs: publicPrograms.length,
          articles: publicArticles.length,
        },
        timestamp: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    console.error('TV catalogue retrieval failed:', error instanceof Error ? error.message : 'unknown error');
    return jsonResponse(request, 
      { status: 'unavailable', message: 'TV catalogue is temporarily unavailable.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
