import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasAnyRedPlanetRole } from '@/lib/roleAuthorization';
import { supabaseAdmin, hasSupabaseAdminConfig } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BUCKET = 'rp-tv-media';
const TYPES: Record<string, { mediaType: 'video' | 'image'; extensions: Set<string>; maxBytes: number }> = {
  'video/mp4': { mediaType: 'video', extensions: new Set(['mp4']), maxBytes: 50 * 1024 * 1024 },
  'video/webm': { mediaType: 'video', extensions: new Set(['webm']), maxBytes: 50 * 1024 * 1024 },
  'video/quicktime': { mediaType: 'video', extensions: new Set(['mov']), maxBytes: 50 * 1024 * 1024 },
  'image/jpeg': { mediaType: 'image', extensions: new Set(['jpg','jpeg']), maxBytes: 10 * 1024 * 1024 },
  'image/png': { mediaType: 'image', extensions: new Set(['png']), maxBytes: 10 * 1024 * 1024 },
  'image/webp': { mediaType: 'image', extensions: new Set(['webp']), maxBytes: 10 * 1024 * 1024 },
};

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

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  const access = token(request);
  const { url, key } = config();
  if (!userId || !UUID.test(userId) || !access) return fail('Sign in to register a TV upload.', 401);
  if (!await hasAnyRedPlanetRole(request,['administrator','platform_owner','tv_producer'])) return fail('Approved TV producer access required.',403);
  if (!url || !key || !hasSupabaseAdminConfig()) return fail('TV storage is not configured.', 503);

  let body: { objectPath?: unknown; fileName?: unknown; contentType?: unknown; declaredSize?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return fail('A valid JSON body is required.', 400); }

  const objectPath = typeof body.objectPath === 'string' ? body.objectPath : '';
  const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 180) : '';
  const contentType = typeof body.contentType === 'string' ? body.contentType.toLowerCase().trim() : '';
  const declaredSize = typeof body.declaredSize === 'number' ? body.declaredSize : NaN;
  const rule = TYPES[contentType];
  const extension = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';
  if (!rule || !fileName || !rule.extensions.has(extension)) return fail('The uploaded TV media type or filename is invalid.', 400);
  if (!Number.isSafeInteger(declaredSize) || declaredSize <= 0 || declaredSize > rule.maxBytes) return fail('The uploaded media exceeds the permitted size.', 413);
  if (!objectPath.startsWith(userId + '/') || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/source\.[a-z0-9]{2,5}$/.test(objectPath) || !objectPath.endsWith('/source.'+extension)) {
    return fail('Only your own private TV upload path can be registered.', 403);
  }

  try {
    const infoResponse = await fetch(url + '/storage/v1/object/info/' + BUCKET + '/' + objectPath.split('/').map(encodeURIComponent).join('/'), {
      headers: { apikey: key, Authorization: 'Bearer ' + access },
      cache: 'no-store', signal: AbortSignal.timeout(10000),
    });
    if (!infoResponse.ok) return fail('The uploaded file was not found in private TV storage.', 409);
    const info = await infoResponse.json().catch(() => ({})) as { size?: unknown; mimetype?: unknown; metadata?: { size?: unknown; mimetype?: unknown } };
    const actualSize = Number(info.size ?? info.metadata?.size ?? 0);
    const actualMime = String(info.mimetype ?? info.metadata?.mimetype ?? '');
    if (!Number.isSafeInteger(actualSize) || actualSize !== declaredSize || actualSize > rule.maxBytes) {
      return fail('The uploaded file size does not match the verified storage object.', 409);
    }
    if (actualMime !== contentType) return fail('The uploaded file content type does not match its declaration.', 409);

    const existing=await supabaseAdmin<Record<string,unknown>[]>('media_assets?department=eq.tv&object_path=eq.'+encodeURIComponent(objectPath)+'&select=id&limit=1');
    if(existing[0]) return fail('This TV media object is already registered.',409);
    const rows = await supabaseAdmin<Record<string, unknown>[]>('media_assets', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        owner_user_id: userId, department: 'tv', media_type: rule.mediaType,
        object_path: objectPath, original_filename: fileName, mime_type: contentType,
        byte_size: actualSize, visibility: 'private', moderation_status: 'pending',
      }),
    });
    return NextResponse.json({
      ok: true,
      asset: rows[0] ?? null,
      message: 'TV media uploaded and registered privately. A TV producer must approve it before use.',
    }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('TV media registration failed');
    return fail('Could not register the TV upload. The original remains private in storage.', 503);
  }
}
