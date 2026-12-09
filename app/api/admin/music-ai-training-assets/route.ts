import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';
import { musicError, musicUserRest, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const REVIEW_ROLES = ['administrator','platform_owner','editor'];

async function signAsset(session: {url:string;key:string;token:string}, objectPath: string): Promise<string|null> {
  if (!objectPath || objectPath.length > 1024 || objectPath.startsWith('/')) return null;
  const safe = objectPath.split('/').map(encodeURIComponent).join('/');
  const response = await fetch(session.url + '/storage/v1/object/sign/rp-music-ai-training-private/' + safe, {
    method:'POST',
    headers:{apikey:session.key,Authorization:'Bearer '+session.token,'Content-Type':'application/json'},
    body:JSON.stringify({expiresIn:300}),
    cache:'no-store',
    signal:AbortSignal.timeout(8000),
  });
  if(!response.ok)return null;
  const data=await response.json().catch(()=>({})) as {signedURL?:unknown;signedUrl?:unknown};
  const value=typeof data.signedURL==='string'?data.signedURL:typeof data.signedUrl==='string'?data.signedUrl:null;
  if(!value)return null;
  try{return new URL(value,session.url).toString();}catch{return null;}
}

export async function GET(request:NextRequest) {
  const result=await requireMusicSession(request);
  if('response' in result)return result.response;
  const identity=await getVerifiedRedPlanetRoles(request);
  if(!identity||!identity.roles.some((role)=>REVIEW_ROLES.includes(role)))return musicError('Music AI training review staff access is required.',403);
  try{
    const rows=await musicUserRest<Array<Record<string,unknown>>>(result.session,
      'rp_music_ai_training_assets?select=id,owner_user_id,music_account_id,title,asset_type,object_path,file_name,mime_type,file_size_bytes,description,usage_scope,rights_confirmed,training_consent,status,provider_sync_status,review_notes,created_at,rp_music_accounts(artist_name,handle)&status=in.(pending_review,needs_changes)&order=created_at.asc&limit=100');
    const assets=await Promise.all(rows.map(async(asset)=>({
      ...asset,
      preview_url:typeof asset.object_path==='string'?await signAsset(result.session,asset.object_path):null,
    })));
    return NextResponse.json({assets},{headers:{'Cache-Control':'private, no-store'}});
  }catch{
    return musicError('Music AI training review queue could not be loaded.',503);
  }
}

export async function PATCH(request:NextRequest) {
  const result=await requireMusicSession(request);
  if('response' in result)return result.response;
  const identity=await getVerifiedRedPlanetRoles(request);
  if(!identity||!identity.roles.some((role)=>REVIEW_ROLES.includes(role)))return musicError('Music AI training review staff access is required.',403);
  let body:{assetId?:unknown;decision?:unknown;reviewNotes?:unknown};
  try{body=await request.json() as typeof body;}catch{return musicError('A valid JSON request is required.',400);}
  const assetId=typeof body.assetId==='string'?body.assetId:'';
  const decision=['approve','needs_changes','reject'].includes(String(body.decision))?String(body.decision):'';
  const notes=typeof body.reviewNotes==='string'?body.reviewNotes.trim().slice(0,3000):'';
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(assetId)||!decision)return musicError('A valid reference asset and review decision are required.',400);
  if(['needs_changes','reject'].includes(decision)&&notes.length<3)return musicError('Add a clear review note before requesting changes or rejecting.',400);
  try{
    const existing=await musicUserRest<Array<{id:string;rights_confirmed:boolean;training_consent:boolean;usage_scope:string}>>(result.session,
      'rp_music_ai_training_assets?select=id,rights_confirmed,training_consent,usage_scope&id=eq.'+encodeURIComponent(assetId)+'&status=in.(pending_review,needs_changes)&limit=1');
    const asset=existing[0];
    if(!asset)return musicError('Training asset was not found in the review queue.',404);
    if(decision==='approve'&&(!asset.rights_confirmed||!asset.training_consent||asset.usage_scope!=='team_training_candidate'))return musicError('Only explicitly rights-cleared team training candidates may be approved.',409);
    const status=decision==='approve'?'approved_for_shared_library':decision==='needs_changes'?'needs_changes':'rejected';
    const rows=await musicUserRest<Array<Record<string,unknown>>>(result.session,
      'rp_music_ai_training_assets?id=eq.'+encodeURIComponent(assetId)+'&status=in.(pending_review,needs_changes)&select=id,status,title',{
        method:'PATCH',
        headers:{Prefer:'return=representation'},
        body:JSON.stringify({status,review_notes:notes||null,reviewed_by:identity.userId,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}),
      });
    if(!rows.length)return musicError('The reference asset could not be updated.',409);
    return NextResponse.json({
      asset:rows[0],
      message:decision==='approve'
        ? 'Asset added to the approved shared Music AI reference library. No model was trained or updated.'
        : 'Music AI reference review decision saved.',
    },{headers:{'Cache-Control':'private, no-store'}});
  }catch{
    return musicError('Music AI reference review could not be saved.',409);
  }
}
