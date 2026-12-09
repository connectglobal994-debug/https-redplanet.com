import { NextRequest, NextResponse } from 'next/server';
import { musicError, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;

  let body: { projectId?: unknown };
  try { body = await request.json() as { projectId?: unknown }; }
  catch { return musicError('A valid JSON request is required.', 400); }

  const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(projectId)) {
    return musicError('A valid Music release project is required.', 400);
  }

  try {
    const response = await fetch(result.session.url + '/functions/v1/music-create-checkout', {
      method: 'POST',
      headers: {
        apikey: result.session.key,
        Authorization: 'Bearer ' + result.session.token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ projectId }),
      cache: 'no-store',
      signal: AbortSignal.timeout(35000),
    });
    const data = await response.json().catch(() => ({})) as {
      error?: unknown; code?: unknown; checkoutUrl?: unknown; orderId?: unknown; alreadyPaid?: unknown; product?: unknown;
    };
    if (!response.ok) {
      return NextResponse.json({
        error: typeof data.error === 'string' ? data.error : 'Music checkout is unavailable.',
        code: typeof data.code === 'string' ? data.code : 'MUSIC_CHECKOUT_FAILED',
      }, { status: response.status, headers: { 'Cache-Control': 'no-store' } });
    }
    if (data.alreadyPaid === true) return NextResponse.json({ alreadyPaid: true, orderId: data.orderId });
    if (typeof data.checkoutUrl !== 'string' || !data.checkoutUrl.startsWith('https://checkout.flutterwave.com/')) {
      return musicError('The payment provider returned an invalid checkout link.', 502);
    }
    return NextResponse.json({
      orderId: data.orderId,
      checkoutUrl: data.checkoutUrl,
      product: data.product,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return musicError('Music checkout could not be reached. Your private release remains saved.', 503);
  }
}
