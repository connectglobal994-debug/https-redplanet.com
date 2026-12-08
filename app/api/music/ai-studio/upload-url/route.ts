import { NextRequest, NextResponse } from 'next/server';
import { musicError, musicUserRest, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const AUDIO = new Set(['audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/x-m4a','audio/flac','audio/ogg']);
const DOCS = new Set(['text/plain','application/pdf']);

function safePath(path: string) { return path.split('/').map(encodeURIComponent).join('/'); }

export async function POST(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { assetId?: unknown; fileName?: unknown; contentType?: unknown; size?: unknown; assetType?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const assetId = typeof body.assetId === 'string' ? body.assetId : '';
  const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0,180) : '';
  const mime = typeof body.contentType === 'string' ? body.contentType.toLowerCase().trim() : '';
  const assetType = ['beat','stem','reference_audio','lyrics','style_guide','prompt_notes'].includes(String(body.assetType)) ? String(body.assetType) : '';
  const size = Number(body.size);
  if (!UUID.test(assetId) || !fileName || !assetType) return musicError('A valid reference asset ID, type and file are required.',400);
  const audioAsset = ['beat','stem','reference_audio'].includes(assetType);
  if (audioAsset ? !AUDIO.has(mime) : !DOCS.has(mime)) return musicError('This asset type does not support the selected file format.',400);
  if (!Number.isSafeInteger(size) || size <= 0 || size > 100*1024*1024) return musicError('AI Music reference files must be 100 MB or smaller.',413);
  const extension = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';
  const allowedExtensions = mime === 'audio/mpeg' ? ['mp3']
    : ['audio/wav','audio/x-wav'].includes(mime) ? ['wav']
    : ['audio/mp4','audio/x-m4a'].includes(mime) ? ['m4a','mp4']
    : mime === 'audio/flac' ? ['flac']
    : mime === 'audio/ogg' ? ['ogg']
    : mime === 'text/plain' ? ['txt','md']
    : mime === 'application/pdf' ? ['pdf'] : [];
  if (!allowedExtensions.includes(extension)) return musicError('File extension does not match its format.',400);
  try {
    const accounts = await musicUserRest<Array<{ id: string; account_status: string }>>(result.session,
      'rp_music_accounts?select=id,account_status&user_id=eq.' + encodeURIComponent(result.session.userId) + '&limit=1');
    const account = accounts[0];
    if (!account || account.account_status !== 'active') return musicError('Create an active Music ID before uploading AI reference assets.',409);
    const objectPath = result.session.userId + '/' + account.id + '/' + assetId + '.' + extension;
    const response = await fetch(result.session.url + '/storage/v1/object/upload/sign/rp-music-ai-training-private/' + safePath(objectPath), {
      method: 'POST',
      headers: { apikey: result.session.key, Authorization: 'Bearer ' + result.session.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    const value = await response.json().catch(() => ({})) as { url?: unknown; token?: unknown };
    if (!response.ok || typeof value.url !== 'string' || typeof value.token !== 'string') return musicError('Could not prepare a private AI reference upload.',502);
    const origin = new URL(result.session.url).origin;
    const rawUrl = value.url.trim();
    const upload = /^https?:\/\//i.test(rawUrl) ? new URL(rawUrl)
      : rawUrl.startsWith('/storage/v1/') ? new URL(origin + rawUrl)
      : new URL(origin + '/storage/v1/' + rawUrl.replace(/^\/+/, ''));
    if (upload.origin !== origin || !upload.pathname.startsWith('/storage/v1/object/upload/sign/')) return musicError('Storage returned an unexpected upload URL.',502);
    upload.searchParams.set('token',value.token);
    return NextResponse.json({ assetId, bucket:'rp-music-ai-training-private', objectPath, uploadUrl:upload.toString(), expiresInSeconds:7200, maxBytes:100*1024*1024 }, { headers:{'Cache-Control':'no-store'} });
  } catch {
    return musicError('AI reference storage could not be reached.',503);
  }
}
