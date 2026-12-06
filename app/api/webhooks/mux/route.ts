import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SIGNATURE_TOLERANCE_SECONDS = 300;
const MAX_BODY_BYTES = 1024 * 1024;

function verifyMuxSignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header) return false;
  const parts = header.split(',').map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith('t='))?.slice(2);
  const signature = parts.find((part) => part.startsWith('v1='))?.slice(3);
  if (!timestamp || !signature || !/^\d+$/.test(timestamp) || !/^[a-f0-9]{64}$/i.test(signature)) return false;

  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds) || Math.abs(Math.floor(Date.now() / 1000) - timestampSeconds) > SIGNATURE_TOLERANCE_SECONDS) return false;

  const expected = createHmac('sha256', secret).update(timestamp + '.' + rawBody).digest();
  const actual = Buffer.from(signature, 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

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

  if (!eventId || !eventType.startsWith('video.live_stream.') || !streamId || !nextStatus) {
    return NextResponse.json({ received: true, ignored: true }, { status: 200 });
  }

  try {
    const patch: Record<string, unknown> = {
      last_event_type: eventType,
      last_event_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    if (nextStatus !== 'warning') patch.status = nextStatus;
    if (typeof event.data?.active_asset_id === 'string') patch.active_asset_id = event.data.active_asset_id;

    const rows = await supabaseAdmin<Array<Record<string, unknown>>>(
      'rp_tv_live_streams?provider=eq.mux&provider_stream_id=eq.' + encodeURIComponent(streamId),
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
        provider_created_at: typeof event.created_at === 'string' ? event.created_at : null,
        payload: {
          status: nextStatus,
          active_asset_id: typeof event.data?.active_asset_id === 'string' ? event.data.active_asset_id : null,
        },
      }),
    });

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error('Mux webhook processing failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Webhook processing failed. Provider may retry.' }, { status: 503 });
  }
}
