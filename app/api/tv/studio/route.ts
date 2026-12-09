import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STAFF_ROLES = ['administrator', 'platform_owner', 'tv_producer'] as const;
const CHANNEL_TYPES = new Set(['on_demand', 'scheduled', 'live']);
const PROGRAM_TYPES = new Set(['episode', 'film', 'music_video', 'sports', 'talent', 'documentary', 'live_event', 'other']);

type Session = { userId: string; access: string; url: string; key: string };
type AuthResult = { session: Session } | { response: NextResponse };

function config() {
  return {
    url: process.env.SUPABASE_URL?.replace(/\/$/, ''),
    key: process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY,
  };
}

function token(request: NextRequest) {
  return request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
    ?? request.cookies.get('rp_access_token')?.value ?? null;
}

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

async function userRest<T>(session: Session, path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('apikey', session.key);
  headers.set('Authorization', 'Bearer ' + session.access);
  headers.set('Content-Type', 'application/json');
  const response = await fetch(session.url + '/rest/v1/' + path, {
    ...init, headers, cache: 'no-store', signal: AbortSignal.timeout(10000),
  });
  const raw = await response.text();
  if (!response.ok) throw new Error('Supabase request failed (' + response.status + '): ' + raw.slice(0, 250));
  return (raw ? JSON.parse(raw) : undefined) as T;
}

async function requireTVStaff(request: NextRequest): Promise<AuthResult> {
  const userId = await getAuthenticatedUserId(request);
  const access = token(request);
  const { url, key } = config();
  if (!userId || !UUID.test(userId) || !access) {
    return { response: fail('Sign in to access TV Studio.', 401) };
  }
  if (!url || !key) return { response: fail('TV Studio is not configured.', 503) };

  const session: Session = { userId, access, url, key };
  try {
    const allowed = await userRest<boolean>(session, 'rpc/has_redplanet_role', {
      method: 'POST',
      body: JSON.stringify({ required_roles: STAFF_ROLES }),
    });
    if (allowed !== true) return { response: fail('TV Producer, Administrator or Platform Owner access is required.', 403) };
  } catch (error) {
    console.error('TV Studio role verification failed:', error instanceof Error ? error.message : 'unknown error');
    return { response: fail('Could not verify TV Studio permissions.', 503) };
  }
  return { session };
}

function httpsUrl(value: unknown): string | null | false {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' ? url.toString() : false;
  } catch { return false; }
}

function clean(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export async function GET(request: NextRequest) {
  const auth = await requireTVStaff(request);
  if ('response' in auth) return auth.response;
  try {
    const [channels, programs, assets] = await Promise.all([
      userRest<Record<string, unknown>[]>(auth.session,
        'tv_channels?select=id,slug,title,description,category,channel_type,status,stream_url,created_at&order=created_at.desc&limit=100'),
      userRest<Record<string, unknown>[]>(auth.session,
        'tv_programs?select=id,channel_id,title,description,media_asset_id,poster_asset_id,program_type,status,scheduled_at,published_at,created_at&order=created_at.desc&limit=200'),
      userRest<Record<string, unknown>[]>(auth.session,
        'media_assets?department=eq.tv&select=id,media_type,original_filename,mime_type,byte_size,visibility,moderation_status,created_at&order=created_at.desc&limit=100'),
    ]);
    return NextResponse.json({ channels, programs, assets }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('TV Studio load failed:', error instanceof Error ? error.message : 'unknown error');
    return fail('Could not load TV Studio records. Check the TV database migration and staff access.', 503);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireTVStaff(request);
  if ('response' in auth) return auth.response;

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return fail('A valid JSON body is required.', 400); }

  const action = clean(body.action, 40);
  try {
    if (action === 'preview_media') {
      const assetId = clean(body.id, 64);
      if (!UUID.test(assetId)) return fail('A valid media asset identifier is required.', 400);
      const assets = await userRest<Record<string, unknown>[]>(auth.session,
        'media_assets?id=eq.' + encodeURIComponent(assetId)
        + '&department=eq.tv&select=id,object_path,moderation_status&limit=1');
      if (!assets[0] || assets[0].moderation_status === 'removed') return fail('TV media asset not found.', 404);
      const objectPath = clean(assets[0].object_path, 1024);
      if (!objectPath || objectPath.startsWith('/') || objectPath.split('/').some(part => !part || part === '.' || part === '..')) {
        return fail('TV media storage path is invalid.', 409);
      }
      const signedResponse = await fetch(auth.session.url + '/storage/v1/object/sign/rp-tv-media/'
        + objectPath.split('/').map(encodeURIComponent).join('/'), {
          method: 'POST',
          headers: { apikey: auth.session.key, Authorization: 'Bearer ' + auth.session.access, 'Content-Type': 'application/json' },
          body: JSON.stringify({ expiresIn: 900 }),
          cache: 'no-store',
          signal: AbortSignal.timeout(10000),
        });
      const signedBody = await signedResponse.json().catch(() => ({})) as { signedURL?: unknown; signedUrl?: unknown };
      if (!signedResponse.ok) return fail('A private TV preview URL could not be created.', 502);
      const rawUrl = typeof signedBody.signedURL === 'string' ? signedBody.signedURL
        : typeof signedBody.signedUrl === 'string' ? signedBody.signedUrl : '';
      if (!rawUrl) return fail('TV Storage did not return a signed preview URL.', 502);
      let previewUrl: URL;
      try { previewUrl = new URL(rawUrl, auth.session.url); } catch { return fail('TV Storage returned an invalid preview URL.', 502); }
      if (previewUrl.origin !== new URL(auth.session.url).origin
        || !previewUrl.pathname.startsWith('/storage/v1/object/sign/rp-tv-media/')) {
        return fail('TV Storage returned an unexpected preview URL.', 502);
      }
      return NextResponse.json({ previewUrl: previewUrl.toString(), expiresInSeconds: 900 }, {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }

    if (action === 'create_channel') {
      const title = clean(body.title, 160);
      const slug = clean(body.slug, 120).toLowerCase();
      const description = clean(body.description, 2000);
      const category = clean(body.category, 80) || 'general';
      const channelType = clean(body.channelType, 30) || 'on_demand';
      const streamUrl = httpsUrl(body.streamUrl);
      if (title.length < 2 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !CHANNEL_TYPES.has(channelType)) {
        return fail('Enter a channel title, a URL-safe slug and a valid channel type.', 400);
      }
      if (streamUrl === false) return fail('Stream URLs must be valid HTTPS URLs.', 400);
      if (channelType === 'live' && !streamUrl) return fail('A live channel needs a verified HTTPS HLS playback URL before it can be published.', 400);
      const existing = await userRest<Record<string, unknown>[]>(auth.session,
        'tv_channels?slug=eq.' + encodeURIComponent(slug) + '&select=id&limit=1');
      if (existing.length) return fail('That channel slug is already in use.', 409);
      const rows = await userRest<Record<string, unknown>[]>(auth.session, 'tv_channels', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          title, slug, description: description || null, category, channel_type: channelType,
          stream_url: streamUrl, status: 'draft', created_by: auth.session.userId,
        }),
      });
      return NextResponse.json({ ok: true, channel: rows[0] ?? null, message: 'Channel saved as a private draft.' }, { status: 201 });
    }

    if (action === 'create_program') {
      const channelId = clean(body.channelId, 64);
      const title = clean(body.title, 180);
      const description = clean(body.description, 4000);
      const programType = clean(body.programType, 30) || 'episode';
      const mediaAssetId = clean(body.mediaAssetId, 64);
      const posterAssetId = clean(body.posterAssetId, 64);
      const scheduledAt = clean(body.scheduledAt, 50);
      if (!UUID.test(channelId) || title.length < 2 || !PROGRAM_TYPES.has(programType)) {
        return fail('Choose a channel, programme title and valid programme type.', 400);
      }
      if (scheduledAt && Number.isNaN(Date.parse(scheduledAt))) return fail('The scheduled time is invalid.', 400);
      if (programType !== 'live_event' && !UUID.test(mediaAssetId)) {
        return fail('Choose an approved TV video asset before creating this programme.', 400);
      }
      if (mediaAssetId && !UUID.test(mediaAssetId)) return fail('The selected video asset identifier is invalid.', 400);
      if (posterAssetId && !UUID.test(posterAssetId)) return fail('The selected poster asset identifier is invalid.', 400);

      const channels = await userRest<Record<string, unknown>[]>(auth.session,
        'tv_channels?id=eq.' + encodeURIComponent(channelId) + '&select=id,channel_type,stream_url,status&limit=1');
      if (!channels[0]) return fail('The selected TV channel was not found.', 404);
      if (programType === 'live_event' && (channels[0].channel_type !== 'live' || !channels[0].stream_url)) {
        return fail('Live-event programmes require a live channel with an HTTPS playback URL.', 409);
      }

      if (mediaAssetId) {
        const video = await userRest<Record<string, unknown>[]>(auth.session,
          'media_assets?id=eq.' + encodeURIComponent(mediaAssetId)
          + '&department=eq.tv&media_type=eq.video&moderation_status=eq.approved&visibility=eq.public'
          + '&select=id&limit=1');
        if (!video[0]) return fail('The selected video has not passed TV media review.', 409);
      }
      if (posterAssetId) {
        const poster = await userRest<Record<string, unknown>[]>(auth.session,
          'media_assets?id=eq.' + encodeURIComponent(posterAssetId)
          + '&department=eq.tv&media_type=eq.image&moderation_status=eq.approved&visibility=eq.public'
          + '&select=id&limit=1');
        if (!poster[0]) return fail('The selected poster has not passed TV media review.', 409);
      }

      const rows = await userRest<Record<string, unknown>[]>(auth.session, 'tv_programs', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          channel_id: channelId, title, description: description || null, media_asset_id: mediaAssetId || null,
          poster_asset_id: posterAssetId || null, program_type: programType,
          status: 'draft', scheduled_at: scheduledAt || null, created_by: auth.session.userId,
        }),
      });
      return NextResponse.json({ ok: true, program: rows[0] ?? null, message: 'Programme saved as a private draft.' }, { status: 201 });
    }

    return fail('Choose a supported TV Studio action.', 400);
  } catch (error) {
    console.error('TV Studio save failed:', error instanceof Error ? error.message : 'unknown error');
    return fail('Could not save the TV Studio record.', 503);
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireTVStaff(request);
  if ('response' in auth) return auth.response;

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return fail('A valid JSON body is required.', 400); }

  const action = clean(body.action, 40);
  const id = clean(body.id, 64);
  if (!UUID.test(id)) return fail('A valid record identifier is required.', 400);

  try {
    if (action === 'moderate_media') {
      const decision = clean(body.decision, 20);
      if (!['approve', 'reject'].includes(decision)) return fail('Choose approve or reject.', 400);
      const patch = decision === 'approve'
        ? { moderation_status: 'approved', visibility: 'public' }
        : { moderation_status: 'rejected', visibility: 'private' };
      const rows = await userRest<Record<string, unknown>[]>(auth.session,
        'media_assets?id=eq.' + encodeURIComponent(id)
        + '&department=eq.tv&moderation_status=eq.pending',
        { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(patch) });
      if (!rows[0]) return fail('TV media is not pending review. Refresh the media queue before making another decision.', 409);
      return NextResponse.json({ ok: true, asset: rows[0], message: decision === 'approve' ? 'TV media approved for programme use.' : 'TV media rejected and kept private.' });
    }

    if (action === 'publish_channel') {
      const channels = await userRest<Record<string, unknown>[]>(auth.session,
        'tv_channels?id=eq.' + encodeURIComponent(id) + '&select=id,channel_type,stream_url,status&limit=1');
      const channel = channels[0];
      if (!channel) return fail('TV channel not found.', 404);
      if (channel.channel_type === 'live' && !httpsUrl(channel.stream_url)) {
        return fail('Live channel playback must have a verified HTTPS stream URL.', 409);
      }
      const programmes = await userRest<Record<string, unknown>[]>(auth.session,
        'tv_programs?channel_id=eq.' + encodeURIComponent(id) + '&select=id&limit=1');
      if (channel.channel_type !== 'live' && !programmes.length) {
        return fail('Add at least one programme before publishing an on-demand or scheduled channel.', 409);
      }
      const rows = await userRest<Record<string, unknown>[]>(auth.session,
        'tv_channels?id=eq.' + encodeURIComponent(id),
        { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status: 'published', updated_at: new Date().toISOString() }) });
      if (!rows[0]) return fail('Channel was not found or cannot be published.', 404);
      return NextResponse.json({ ok: true, channel: rows[0], message: 'TV channel published.' });
    }

    if (action === 'publish_program') {
      const programs = await userRest<Record<string, unknown>[]>(auth.session,
        'tv_programs?id=eq.' + encodeURIComponent(id)
        + '&select=id,channel_id,media_asset_id,poster_asset_id,program_type,status,scheduled_at&limit=1');
      const program = programs[0];
      if (!program) return fail('TV programme not found.', 404);
      if (program.scheduled_at && Date.parse(String(program.scheduled_at)) > Date.now()) {
        return fail('This programme is scheduled for the future. Publish it when the scheduled time is reached.', 409);
      }
      const channels = await userRest<Record<string, unknown>[]>(auth.session,
        'tv_channels?id=eq.' + encodeURIComponent(String(program.channel_id))
        + '&select=id,status,channel_type,stream_url&limit=1');
      if (!channels[0] || channels[0].status !== 'published') return fail('Publish the parent channel before publishing this programme.', 409);
      if (program.program_type === 'live_event') {
        if (channels[0].channel_type !== 'live' || !httpsUrl(channels[0].stream_url)) {
          return fail('A live event needs a live channel and verified HTTPS playback URL.', 409);
        }
      } else {
        const videos = await userRest<Record<string, unknown>[]>(auth.session,
          'media_assets?id=eq.' + encodeURIComponent(String(program.media_asset_id))
          + '&department=eq.tv&media_type=eq.video&moderation_status=eq.approved&visibility=eq.public&select=id&limit=1');
        if (!videos[0]) return fail('This programme has no approved public video asset.', 409);
        if (program.poster_asset_id) {
          const posters = await userRest<Record<string, unknown>[]>(auth.session,
            'media_assets?id=eq.' + encodeURIComponent(String(program.poster_asset_id))
            + '&department=eq.tv&media_type=eq.image&moderation_status=eq.approved&visibility=eq.public&select=id&limit=1');
          if (!posters[0]) return fail('This programme poster is no longer approved for public display.', 409);
        }
      }
      const now = new Date().toISOString();
      const rows = await userRest<Record<string, unknown>[]>(auth.session,
        'tv_programs?id=eq.' + encodeURIComponent(id),
        { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status: 'published', published_at: now }) });
      if (!rows[0]) return fail('Programme was not found or cannot be published.', 404);
      return NextResponse.json({ ok: true, program: rows[0], message: 'TV programme published.' });
    }

    return fail('Choose a supported TV Studio moderation action.', 400);
  } catch (error) {
    console.error('TV Studio moderation failed:', error instanceof Error ? error.message : 'unknown error');
    return fail('Could not update the TV Studio record.', 503);
  }
}
