import { NextRequest, NextResponse } from 'next/server';
import { hasAnyRedPlanetRole } from '@/lib/roleAuthorization';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';
import { canCreateProductionMuxStream, createMuxLiveStream, deleteMuxLiveStream, hasMuxConfig, muxTestMode } from '@/lib/mux';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RTMPS_INGEST_URL = 'rtmps://global-live.mux.com:443/app';

export async function GET(request: NextRequest) {
  if (!await hasAnyRedPlanetRole(request,['administrator','platform_owner'])) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'TV administration is not configured.' }, { status: 503 });
  try {
    const streams = await supabaseAdmin<Array<Record<string, unknown>>>(
      'rp_tv_live_streams?select=id,channel_id,provider,provider_stream_id,playback_id,playback_url,status,test_mode,active_asset_id,last_event_type,last_event_at,created_at,updated_at&order=created_at.desc&limit=100'
    );
    return NextResponse.json({ streams, status: 'ok', configured:hasMuxConfig()&&Boolean(process.env.MUX_WEBHOOK_SIGNING_SECRET), testEnabled:process.env.RP_TV_TEST_PROVISIONING_ENABLED==='true' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('TV live stream list failed');
    return NextResponse.json({ error: 'Live streams could not be loaded.' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!await hasAnyRedPlanetRole(request,['administrator','platform_owner'])) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'TV administration is not configured.' }, { status: 503 });
  if (!hasMuxConfig() || !process.env.MUX_WEBHOOK_SIGNING_SECRET) return NextResponse.json({ error: 'Mux provider is not configured. Add MUX_TOKEN_ID and MUX_TOKEN_SECRET as server-side Vercel secrets.' }, { status: 503 });

  let body: { channelId?: unknown; productionMode?: unknown; confirmProduction?: unknown; confirmTest?:unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const channelId = typeof body.channelId === 'string' ? body.channelId.trim() : '';
  if (!UUID.test(channelId)) return NextResponse.json({ error: 'A valid published channel ID is required.' }, { status: 400 });

  const requestProduction = body.productionMode === true;
  if(!requestProduction && (process.env.VERCEL_ENV!=='preview'||process.env.RP_TV_TEST_PROVISIONING_ENABLED!=='true'||body.confirmTest!==true)) return NextResponse.json({error:'Test provisioning must be explicitly enabled in Preview and confirmed by the owner.'},{status:409});
  if(requestProduction) return NextResponse.json({error:'Production stream provisioning is locked pending commercial release review.'},{status:409});
  if (requestProduction && muxTestMode()) {
    return NextResponse.json({ error: 'Production mode is still disabled. Set MUX_LIVE_TEST_MODE=false before requesting a production broadcast.' }, { status: 403 });
  }
  const testMode = !requestProduction;
  if (!testMode && (!canCreateProductionMuxStream() || body.confirmProduction !== true)) {
    return NextResponse.json({ error: 'Production broadcasting is disabled. Set MUX_LIVE_PRODUCTION_ENABLED=true and explicitly confirm production mode.' }, { status: 403 });
  }

  let streamId = '';
  try {
    const channels = await supabaseAdmin<Array<{ id: string; title: string; status: string; channel_type: string }>>(
      'tv_channels?id=eq.' + channelId + '&select=id,title,status,channel_type&limit=1'
    );
    const channel = channels[0];
    if (!channel) return NextResponse.json({ error: 'TV channel not found.' }, { status: 404 });
    if (channel.status !== 'draft' || channel.channel_type !== 'live') {
      return NextResponse.json({ error: 'Only draft live channels can receive a test stream.' }, { status: 409 });
    }

    const existing = await supabaseAdmin<Array<{ id: string; provider_stream_id: string; playback_id: string; status: string; test_mode: boolean }>>(
      'rp_tv_live_streams?channel_id=eq.' + channelId + '&select=id,provider_stream_id,playback_id,status,test_mode&limit=1'
    );
    if (existing[0]) {
      return NextResponse.json({
        error: 'This channel already has a Mux stream. Reuse it or reset its stream key from the Mux dashboard.',
        stream: existing[0],
      }, { status: 409 });
    }

    const mux = await createMuxLiveStream({ title: channel.title, channelId, test: testMode });
    streamId = mux.id;
    const playbackId = mux.playback_ids?.find((item) => item.policy === 'public')?.id;
    if (!playbackId) throw new Error('Mux did not return a public playback ID.');

    const playbackUrl = 'https://stream.mux.com/' + encodeURIComponent(playbackId) + '.m3u8';
    const rows = await supabaseAdmin<Array<Record<string, unknown>>>('rp_tv_live_streams', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        channel_id: channelId,
        provider: 'mux',
        provider_stream_id: mux.id,
        playback_id: playbackId,
        playback_policy: 'public',
        ingest_url: RTMPS_INGEST_URL,
        playback_url: playbackUrl,
        status: 'idle',
        test_mode: testMode,
      }),
    });

    if (!rows[0]) throw new Error('Mux stream was created but the local stream record was not returned.');
    // Stream key is deliberately returned once and is never stored in Supabase or logs.
    return NextResponse.json({
      ok: true,
      stream: rows[0],
      ingestUrl: RTMPS_INGEST_URL,
      streamKey: mux.stream_key,
      playbackUrl,
      testMode,
      streamKeyHandling: 'Copy this key into OBS now. Red Planet does not retain it.',
    }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (streamId) {
      try { await deleteMuxLiveStream(streamId); }
      catch (cleanupError) {
        console.error('Mux orphan cleanup failed');
      }
    }
    console.error('TV Mux live stream provisioning failed');
    return NextResponse.json({ error: 'The live stream could not be provisioned. Check the TV provider configuration and channel state.' }, { status: 503 });
  }
}
