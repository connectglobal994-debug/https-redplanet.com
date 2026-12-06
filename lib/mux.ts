import 'server-only';

// Provider credentials are consumed only by server routes; never export them to client bundles.

export type MuxLiveStream = {
  id: string;
  stream_key: string;
  status: string;
  playback_ids?: Array<{ id: string; policy: string }>;
  active_asset_id?: string;
};

function authHeader() {
  const tokenId = process.env.MUX_TOKEN_ID;
  const tokenSecret = process.env.MUX_TOKEN_SECRET;
  if (!tokenId || !tokenSecret) return null;
  return 'Basic ' + Buffer.from(tokenId + ':' + tokenSecret).toString('base64');
}

export function hasMuxConfig() {
  return Boolean(authHeader());
}

export function muxTestMode() {
  return process.env.MUX_LIVE_TEST_MODE !== 'false';
}

export function canCreateProductionMuxStream() {
  return process.env.MUX_LIVE_PRODUCTION_ENABLED === 'true';
}

export async function createMuxLiveStream(input: {
  title: string;
  channelId: string;
  test: boolean;
}): Promise<MuxLiveStream> {
  const authorization = authHeader();
  if (!authorization) throw new Error('Mux server credentials are not configured.');

  const response = await fetch('https://api.mux.com/video/v1/live-streams', {
    method: 'POST',
    headers: {
      Authorization: authorization,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      playback_policies: ['public'],
      new_asset_settings: { playback_policies: ['public'] },
      latency_mode: 'standard',
      reconnect_window: 60,
      test: input.test,
      meta: {
        title: input.title.slice(0, 512),
        channel_id: input.channelId,
      },
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error('Mux create-live-stream failed (' + response.status + '): ' + detail.slice(0, 350));
  }

  const payload = await response.json() as { data?: MuxLiveStream };
  if (!payload.data?.id || !payload.data.stream_key) {
    throw new Error('Mux did not return a live stream ID and stream key.');
  }
  return payload.data;
}

export async function deleteMuxLiveStream(streamId: string): Promise<void> {
  const authorization = authHeader();
  if (!authorization) return;
  const response = await fetch('https://api.mux.com/video/v1/live-streams/' + encodeURIComponent(streamId), {
    method: 'DELETE',
    headers: { Authorization: authorization, Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok && response.status !== 404) {
    throw new Error('Mux cleanup failed with HTTP ' + response.status);
  }
}
