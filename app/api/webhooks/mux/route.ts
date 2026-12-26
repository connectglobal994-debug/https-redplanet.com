import { NextRequest, NextResponse } from 'next/server';
import { verifyMuxSignature } from '@/lib/muxWebhookPolicy';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 1024 * 1024;

const EVENT_STATUS: Record<string, string> = {
  'video.live_stream.connected': 'connected',
  'video.live_stream.recording': 'recording',
  'video.live_stream.active': 'active',
  'video.live_stream.disconnected': 'disconnected',
  'video.live_stream.idle': 'idle',
  'video.live_stream.disabled': 'disabled',
  'video.live_stream.deleted': 'disabled',
};

export async function POST(request: NextRequest) {
  const secret = process.env.MUX_WEBHOOK_SIGNING_SECRET;
  if (!secret || !hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: 'Mux webhook service is not configured.' }, { status: 503 });
  }

  if(Number(request.headers.get('content-length')||0)>MAX_BODY_BYTES) return NextResponse.json({error:'Webhook body too large.'},{status:413});
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Webhook body is too large.' }, { status: 413 });
  }
  if (!verifyMuxSignature(rawBody, request.headers.get('mux-signature'), secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  let event: {
    id?: unknown;
    type?: unknown;
    created_at?: unknown;
    data?: { id?: unknown; active_asset_id?: unknown; status?: unknown };
  };
  try { event = JSON.parse(rawBody) as typeof event; }
  catch { return NextResponse.json({ error: 'Invalid webhook JSON.' }, { status: 400 }); }

  const eventId = typeof event.id === 'string' ? event.id : '';
  const eventType = typeof event.type === 'string' ? event.type : '';
  const streamId = typeof event.data?.id === 'string' ? event.data.id : '';
  const nextStatus = EVENT_STATUS[eventType] ?? (eventType === 'video.live_stream.warning' ? 'warning' : null);

  if (!/^[A-Za-z0-9_-]{6,255}$/.test(eventId) || !eventType.startsWith('video.live_stream.') || !/^[A-Za-z0-9_-]{6,255}$/.test(streamId) || !nextStatus) {
    return NextResponse.json({ received: true, ignored: true }, { status: 200 });
  }

  const rawTime=event.created_at;
  const eventTime=typeof rawTime==='string' && /^\d+$/.test(rawTime) ? Number(rawTime)*1000 : typeof rawTime==='string'?Date.parse(rawTime):typeof rawTime==='number'?rawTime*1000:NaN;
  if(!Number.isFinite(eventTime)||eventTime>Date.now()+300000||eventTime<0)return NextResponse.json({error:'Invalid event time.'},{status:400});
  const eventAt=new Date(eventTime).toISOString();
  try {
    const patch: Record<string, unknown> = {
      last_event_type: eventType,
      last_event_at: eventAt,
      updated_at: new Date().toISOString(),
    };
    if (nextStatus !== 'warning') patch.status = nextStatus;
    if (typeof event.data?.active_asset_id === 'string') patch.active_asset_id = event.data.active_asset_id;

    const rows = await supabaseAdmin<Array<Record<string, unknown>>>(
      'rp_tv_live_streams?provider=eq.mux&provider_stream_id=eq.' + encodeURIComponent(streamId)+'&or=(last_event_at.is.null,last_event_at.lt.'+encodeURIComponent(eventAt)+')',
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(patch),
      },
    );

    if (!rows.length) {
      // A valid event for a stream not yet registered locally is acknowledged but not trusted.
      return NextResponse.json({ received: true, ignored: true }, { status: 200 });
    }

    // Store only safe metadata. Mux webhook payloads can include stream_key, so the
    // raw event is deliberately never retained.
    await supabaseAdmin<Array<Record<string, unknown>>>('rp_tv_live_stream_events', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify({
        provider: 'mux',
        provider_event_id: eventId,
        provider_stream_id: streamId,
        event_type: eventType,
        provider_created_at: eventAt,
        payload: {
          status: nextStatus,
          active_asset_id: typeof event.data?.active_asset_id === 'string' ? event.data.active_asset_id : null,
        },
      }),
    });

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error('Mux webhook processing failed');
    return NextResponse.json({ error: 'Webhook processing failed. Provider may retry.' }, { status: 503 });
  }
}
