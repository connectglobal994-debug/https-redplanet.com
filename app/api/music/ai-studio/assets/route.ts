import { NextRequest, NextResponse } from 'next/server';
import { musicError, musicUserRest, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;
const TYPES = new Set(['beat','stem','reference_audio','lyrics','style_guide','prompt_notes']);

async function signPrivateReference(session: {url:string;key:string;token:string}, objectPath: string): Promise<string|null> {
  if (!objectPath || objectPath.length > 1024 || objectPath.startsWith('/')) return null;
  const safe = objectPath.split('/').map(encodeURIComponent).join('/');
  const response = await fetch(session.url + '/storage/v1/object/sign/rp-music-ai-training-private/' + safe, {
    method:'POST',
    headers:{apikey:session.key,Authorization:'Bearer '+session.token,'Content-Type':'application/json'},
    body:JSON.stringify({expiresIn:300}),
    cache:'no-store',
    signal:AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  const data = await response.json().catch(()=>({})) as {signedURL?:unknown;signedUrl?:unknown};
  const signed = typeof data.signedURL==='string' ? data.signedURL : typeof data.signedUrl==='string' ? data.signedUrl : null;
  if (!signed) return null;
  try { return new URL(signed,session.url).toString(); } catch { return null; }
}

export async function GET(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  try {
    const [own, shared] = await Promise.all([
      musicUserRest<Array<Record<string,unknown>>>(result.session,
        'rp_music_ai_training_assets?select=id,title,asset_type,file_name,mime_type,file_size_bytes,description,usage_scope,rights_confirmed,training_consent,status,provider_sync_status,error_code,created_at&owner_user_id=eq.'
        + encodeURIComponent(result.session.userId) + '&order=created_at.desc&limit=100'),
      musicUserRest<Array<Record<string,unknown>>>(result.session,
        'rp_music_ai_training_assets?select=id,title,asset_type,file_name,mime_type,file_size_bytes,description,usage_scope,status,provider_sync_status,created_at&usage_scope=eq.team_training_candidate&status=eq.approved_for_shared_library&order=created_at.desc&limit=100'),
    ]);
    const enriched = await Promise.all(own.map(async (asset) => ({
      ...asset,
      preview_url: typeof asset.object_path === 'string' ? await signPrivateReference(result.session, asset.object_path) : null,
    })));
    return NextResponse.json({ assets: enriched, sharedLibrary: shared }, { headers:{'Cache-Control':'private, no-store'} });
  } catch {
    return musicError('AI Music reference library could not be loaded.',503);
  }
}

export async function POST(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: {
    assetId?: unknown; title?: unknown; assetType?: unknown; fileName?: unknown; mimeType?: unknown;
    fileSizeBytes?: unknown; objectPath?: unknown; description?: unknown; usageScope?: unknown;
    rightsConfirmed?: unknown; trainingConsent?: unknown;
  };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.',400); }
  const assetId = typeof body.assetId === 'string' ? body.assetId : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const assetType = String(body.assetType ?? '');
  const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0,180) : '';
  const mime = typeof body.mimeType === 'string' ? body.mimeType.toLowerCase() : '';
  const fileSize = Number(body.fileSizeBytes);
  const objectPath = typeof body.objectPath === 'string' ? body.objectPath : '';
  const usageScope = body.usageScope === 'team_training_candidate' ? 'team_training_candidate' : 'private_reference';
  const rightsConfirmed = body.rightsConfirmed === true;
  const trainingConsent = body.trainingConsent === true;
  if (!UUID.test(assetId) || title.length < 2 || title.length > 180 || !TYPES.has(assetType) || !fileName) return musicError('Enter a title, asset type and valid uploaded file.',400);
  if (!rightsConfirmed) return musicError('Confirm that you own or have permission to store this reference material.',400);
  if (usageScope === 'team_training_candidate' && !trainingConsent) return musicError('Explicit model-training and Red Planet sharing consent is required for team candidates.',400);
  if (usageScope === 'private_reference' && trainingConsent) return musicError('Choose team training candidate scope to request shared training review.',400);
  if (!Number.isSafeInteger(fileSize) || fileSize <= 0 || fileSize > 100*1024*1024) return musicError('Reference file must be 100 MB or smaller.',413);
  const audioAsset = ['beat','stem','reference_audio'].includes(assetType);
  const allowedMime = audioAsset
    ? new Set(['audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/x-m4a','audio/flac','audio/ogg'])
    : new Set(['text/plain','application/pdf']);
  const extension = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';
  const extensionsByMime: Record<string,string[]> = {
    'audio/mpeg':['mp3'], 'audio/wav':['wav'], 'audio/x-wav':['wav'],
    'audio/mp4':['m4a','mp4'], 'audio/x-m4a':['m4a'],
    'audio/flac':['flac'], 'audio/ogg':['ogg'],
    'text/plain':['txt','md'], 'application/pdf':['pdf'],
  };
  if (!allowedMime.has(mime) || !extensionsByMime[mime]?.includes(extension)) {
    return musicError('Asset type, MIME type and file extension do not match.',400);
  }
  try {
    const accounts = await musicUserRest<Array<{id:string;account_status:string}>>(result.session,
      'rp_music_accounts?select=id,account_status&user_id=eq.' + encodeURIComponent(result.session.userId) + '&limit=1');
    const account = accounts[0];
    if (!account || account.account_status !== 'active') return musicError('Active Music ID not found.',409);
    const parts = objectPath.split('/');
    const fileParts = fileName.split('.');
    const extension = fileParts.length > 1 ? fileParts.pop()!.toLowerCase() : '';
    if (parts.length !== 3 || parts[0] !== result.session.userId || parts[1] !== account.id
      || !parts[2]?.startsWith(assetId + '.') || parts[2] !== assetId + '.' + extension) {
      return musicError('AI reference object path is not owned by this Music ID.',400);
    }
    const storagePath = parts.map(encodeURIComponent).join('/');
    const infoResponse = await fetch(result.session.url + '/storage/v1/object/info/rp-music-ai-training-private/' + storagePath, {
      headers:{apikey:result.session.key,Authorization:'Bearer '+result.session.token},
      cache:'no-store',signal:AbortSignal.timeout(10000),
    });
    if (!infoResponse.ok) return musicError('Uploaded reference file was not found in private storage.',400);
    const info = await infoResponse.json().catch(()=>({})) as {size?:unknown;mimetype?:unknown;metadata?:{size?:unknown;mimetype?:unknown}};
    const actualSize = Number(info.size ?? info.metadata?.size ?? 0);
    const actualMime = String(info.mimetype ?? info.metadata?.mimetype ?? '');
    if (actualSize !== fileSize || actualMime && actualMime !== mime) return musicError('Stored reference size or MIME type does not match the submitted metadata.',400);
    const status = usageScope === 'team_training_candidate' ? 'pending_review' : 'private_reference';
    const rows = await musicUserRest<Array<Record<string,unknown>>>(result.session,'rp_music_ai_training_assets',{
      method:'POST',headers:{Prefer:'return=representation'},
      body:JSON.stringify({
        id:assetId,owner_user_id:result.session.userId,music_account_id:account.id,
        title,asset_type:assetType,object_path:objectPath,file_name:fileName,mime_type:mime,
        file_size_bytes:fileSize,description:typeof body.description==='string'?body.description.trim().slice(0,3000)||null:null,
        usage_scope:rightsConfirmed?usageScope:'private_reference',rights_confirmed:true,
        training_consent:trainingConsent,status,provider_sync_status:'not_connected',
      }),
    });
    return NextResponse.json({
      asset:rows[0],
      message:status==='pending_review'
        ? 'Reference stored privately and submitted for team training review. No AI model has been trained or updated.'
        : 'Private AI Music reference saved. It is not used for model training unless you later grant explicit consent.',
    },{status:201,headers:{'Cache-Control':'private, no-store'}});
  } catch {
    return musicError('AI Music reference could not be saved. Check the storage and Music AI migration.',503);
  }
}

export async function DELETE(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body:{assetId?:unknown};
  try{body=await request.json() as typeof body;}catch{return musicError('A valid JSON request is required.',400);}
  const assetId=typeof body.assetId==='string'?body.assetId:'';
  if(!UUID.test(assetId))return musicError('A valid reference asset ID is required.',400);
  try{
    const rows=await musicUserRest<Array<{id:string;object_path:string;status:string}>>(result.session,
      'rp_music_ai_training_assets?select=id,object_path,status&id=eq.'+encodeURIComponent(assetId)+'&owner_user_id=eq.'+encodeURIComponent(result.session.userId)+'&limit=1');
    const asset=rows[0];
    if(!asset)return musicError('Reference asset not found.',404);
    if(!['private_reference','needs_changes','rejected','archived'].includes(asset.status))return musicError('A team-reviewed training candidate cannot be deleted while in review or approved; contact Music staff to withdraw it.',409);
    const storagePath=asset.object_path.split('/').map(encodeURIComponent).join('/');
    const deleted=await fetch(result.session.url+'/storage/v1/object/rp-music-ai-training-private/'+storagePath,{
      method:'DELETE',headers:{apikey:result.session.key,Authorization:'Bearer '+result.session.token},
      cache:'no-store',signal:AbortSignal.timeout(10000),
    });
    if(!deleted.ok&&deleted.status!==404)return musicError('The private reference file could not be deleted.',503);
    await musicUserRest(result.session,'rp_music_ai_training_assets?id=eq.'+encodeURIComponent(assetId)+'&owner_user_id=eq.'+encodeURIComponent(result.session.userId),{method:'DELETE'});
    return NextResponse.json({ok:true});
  }catch{
    return musicError('AI Music reference could not be removed.',503);
  }
}
