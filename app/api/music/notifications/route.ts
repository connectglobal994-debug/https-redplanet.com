import { NextRequest, NextResponse } from 'next/server';
import { musicError, musicUserRest, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type NotificationRow = {
  id: string;
  project_id: string | null;
  event_key: string;
  title: string;
  message: string;
  read_at: string | null;
  created_at: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  try {
    const notifications = await musicUserRest<NotificationRow[]>(
      result.session,
      'rp_music_notifications?select=id,project_id,event_key,title,message,read_at,created_at'
        + '&user_id=eq.' + encodeURIComponent(result.session.userId)
        + '&order=created_at.desc&limit=50'
    );
    return NextResponse.json({
      notifications,
      unreadCount: notifications.filter((item) => !item.read_at).length,
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Your Music notifications could not be loaded.', 503);
  }
}

export async function PATCH(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { notificationId?: unknown; markAllRead?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return musicError('A valid JSON request is required.', 400); }

  const queryBase = 'rp_music_notifications?user_id=eq.' + encodeURIComponent(result.session.userId) + '&read_at=is.null';
  if (body.markAllRead === true) {
    try {
      await musicUserRest(result.session, queryBase, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ read_at: new Date().toISOString() }),
      });
      return NextResponse.json({ ok: true, marked: 'all' }, { headers: { 'Cache-Control': 'private, no-store' } });
    } catch {
      return musicError('Unread Music notifications could not be updated.', 503);
    }
  }

  const notificationId = typeof body.notificationId === 'string' ? body.notificationId : '';
  if (!UUID.test(notificationId)) return musicError('A valid notification ID is required.', 400);
  try {
    await musicUserRest(result.session,
      queryBase + '&id=eq.' + encodeURIComponent(notificationId),
      {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ read_at: new Date().toISOString() }),
      });
    return NextResponse.json({ ok: true, notificationId }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('This Music notification could not be marked as read.', 503);
  }
}
