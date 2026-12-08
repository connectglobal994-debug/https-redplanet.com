import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { supabaseUserRest } from '@/lib/supabaseUserRest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function classifyItem(mime: string): 'document' | 'image' | 'other' {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('text/') || mime.includes('json') || mime === 'application/pdf' || mime.includes('wordprocessingml') || mime.includes('spreadsheetml') || mime.includes('presentationml')) return 'document';
  return 'other';
}

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to open your private AI library.' }, { status: 401 });
  try {
    const items = await supabaseUserRest<Array<Record<string, unknown>>>(
      request,
      'rp_ai_library_items?owner_user_id=eq.' + userId
        + '&select=id,source_attachment_id,item_type,original_filename,mime_type,byte_size,title,tags,processing_status,created_at,updated_at'
        + '&order=created_at.desc&limit=100',
    );
    return NextResponse.json({ items }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('AI library read failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'The personal library is not available. Apply the AI workspace migration first.' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in before saving a file to your library.' }, { status: 401 });
  let body: { attachmentId?: unknown; title?: unknown; tags?: unknown; rightsConfirmed?: unknown; rightsBasis?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const attachmentId = typeof body.attachmentId === 'string' ? body.attachmentId : '';
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 180) : '';
  const rightsBasis = typeof body.rightsBasis === 'string' ? body.rightsBasis.trim().slice(0, 500) : '';
  const tags = Array.isArray(body.tags)
    ? body.tags.filter((tag): tag is string => typeof tag === 'string').map((tag) => tag.trim().slice(0, 40)).filter(Boolean).slice(0, 20)
    : [];
  if (!UUID.test(attachmentId)) return NextResponse.json({ error: 'Invalid attachment identifier.' }, { status: 400 });
  if (body.rightsConfirmed !== true || rightsBasis.length < 10) {
    return NextResponse.json({ error: 'Confirm that you own the file or have permission to store and analyse it, and provide a rights basis.' }, { status: 400 });
  }

  try {
    const attachments = await supabaseUserRest<Array<{
      id: string; object_path: string; original_filename: string; mime_type: string; byte_size: number;
    }>>(
      request,
      'rp_ai_attachments?id=eq.' + attachmentId + '&owner_user_id=eq.' + userId
        + '&select=id,object_path,original_filename,mime_type,byte_size&limit=1',
    );
    const attachment = attachments[0];
    if (!attachment || !attachment.object_path.startsWith(userId + '/')) {
      return NextResponse.json({ error: 'Attachment not found in your private storage.' }, { status: 404 });
    }
    const rows = await supabaseUserRest<Array<Record<string, unknown>>>(
      request,
      'rp_ai_library_items?on_conflict=owner_user_id,object_path',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({
          owner_user_id: userId,
          source_attachment_id: attachment.id,
          item_type: classifyItem(attachment.mime_type),
          original_filename: attachment.original_filename,
          mime_type: attachment.mime_type,
          object_path: attachment.object_path,
          byte_size: attachment.byte_size,
          title: title || attachment.original_filename,
          tags,
          rights_confirmed: true,
          rights_basis: rightsBasis,
          processing_status: 'stored',
          updated_at: new Date().toISOString(),
        }),
      },
    );
    return NextResponse.json({ ok: true, item: rows[0] }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('AI library save failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not save this private attachment to your library.' }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to manage your AI library.' }, { status: 401 });
  const id = request.nextUrl.searchParams.get('id') || '';
  if (!UUID.test(id)) return NextResponse.json({ error: 'Invalid library item identifier.' }, { status: 400 });
  try {
    await supabaseUserRest(
      request,
      'rp_ai_library_items?id=eq.' + id + '&owner_user_id=eq.' + userId,
      { method: 'DELETE', headers: { Prefer: 'return=minimal' } },
    );
    return NextResponse.json({ ok: true, message: 'Removed from your library. The original conversation attachment remains in private storage.' });
  } catch (error) {
    console.error('AI library delete failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not remove this library item.' }, { status: 503 });
  }
}
