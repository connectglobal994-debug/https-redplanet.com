import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';
import { musicError, musicUserRest, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE_BUCKET = 'rp-music-video-private';
const PUBLIC_BUCKET = 'rp-music-video-public';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MIME_EXTENSION: Record<string,string> = {
  'video/mp4':'mp4',
  'video/webm':'webm',
  'video/quicktime':'mov',
};

function encodedPath(path:string) {
  return path.split('/').map(encodeURIComponent).join('/');
}
function publicUrl(base:string,path:string) {
  return base.replace(/\/$/,'') + '/storage/v1/object/public/' + PUBLIC_BUCKET + '/' + encodedPath(path);
}

async function removeDeliveryObject(session:{url:string;key:string;token:string},path:string) {
  await fetch(session.url + '/storage/v1/object/' + PUBLIC_BUCKET + '/' + encodedPath(path), {
    method:'DELETE',
    headers:{apikey:session.key,Authorization:'Bearer '+session.token},
    cache:'no-store',
    signal:AbortSignal.timeout(10000),
  }).catch(()=>undefined);
}

export async function POST(request:NextRequest) {
  const result=await requireMusicSession(request);
  if('response' in result)return result.response;
  const identity=await getVerifiedRedPlanetRoles(request);
  if(!identity||!identity.roles.some((role)=>['administrator','platform_owner','editor'].includes(role))) {
    return musicError('Only an administrator or editor can publish Music videos.',403);
  }

  let body:{videoId?:unknown;visibility?:unknown};
  try{body=await request.json() as typeof body;}catch{return musicError('A valid JSON request is required.',400);}
  const videoId=typeof body.videoId==='string'?body.videoId:'';
  const visibility=body.visibility==='unlisted'?'unlisted':body.visibility==='public'?'public':'';
  if(!UUID.test(videoId)||!visibility)return musicError('Choose a video and set its visibility to public or unlisted.',400);

  let destinationPath:string|null=null;
  let copyCreated=false;
  try {
    const videos=await musicUserRest<Array<{
      id:string;music_account_id:string;project_id:string|null;title:string;description:string|null;
      video_object_path:string;mime_type:string|null;status:string;visibility:string;
      delivery_object_path:string|null;duration_seconds:number|null;
    }>>(result.session,
      'rp_music_project_videos?select=id,music_account_id,project_id,title,description,video_object_path,mime_type,status,visibility,delivery_object_path,duration_seconds&id=eq.'
      +encodeURIComponent(videoId)+'&limit=1');
    const video=videos[0];
    if(!video)return musicError('Music video not found.',404);
    if(video.status==='published'&&video.delivery_object_path) {
      const url=publicUrl(result.session.url,video.delivery_object_path);
      return NextResponse.json({
        ok:true,alreadyPublished:true,videoId,visibility:video.visibility,
        videoUrl:url,youtubeStatus:'not_connected',
        message:'This video is already published on Red Planet. YouTube has not been connected.',
      },{headers:{'Cache-Control':'private, no-store'}});
    }
    if(video.status!=='approved')return musicError('Only an approved video can be published. Complete the video review first.',409);
    if(!video.project_id)return musicError('Link this video to an approved Music release project before publishing.',409);
    const extension=video.mime_type?MIME_EXTENSION[video.mime_type]:undefined;
    if(!extension)return musicError('The video does not have a verified supported MIME type. Ask the artist to re-upload it.',409);

    const accounts=await musicUserRest<Array<{id:string;user_id:string;artist_name:string;handle:string}>>(result.session,
      'rp_music_accounts?select=id,user_id,artist_name,handle&id=eq.'
      +encodeURIComponent(video.music_account_id)+'&limit=1');
    const account=accounts[0];
    if(!account)return musicError('The artist Music ID could not be found.',409);

    const sourceParts=video.video_object_path.split('/');
    if(
      sourceParts.length!==3 ||
      sourceParts[0]!==account.user_id ||
      sourceParts[1]!==video.project_id ||
      !new RegExp('^video-[0-9a-f-]{36}\\.'+extension+'$','i').test(sourceParts[2]||'')
    )return musicError('The private video object path does not match its owning artist and release.',409);

    const sourceKey=encodedPath(video.video_object_path);
    const infoResponse=await fetch(result.session.url+'/storage/v1/object/info/'+PRIVATE_BUCKET+'/'+sourceKey,{
      headers:{apikey:result.session.key,Authorization:'Bearer '+result.session.token},
      cache:'no-store',signal:AbortSignal.timeout(10000),
    });
    if(!infoResponse.ok)return musicError('The original private video file could not be verified.',409);
    const info=await infoResponse.json().catch(()=>({})) as {size?:unknown;mimetype?:unknown;metadata?:{size?:unknown;mimetype?:unknown}};
    const fileSize=Number(info.size??info.metadata?.size??0);
    const sourceMime=String(info.mimetype??info.metadata?.mimetype??'');
    if(!Number.isSafeInteger(fileSize)||fileSize<=0||fileSize>250*1024*1024)return musicError('The video does not meet the public delivery size limit.',413);
    if(sourceMime&&sourceMime!==video.mime_type)return musicError('The private master MIME type changed after review. Re-review the asset.',409);

    destinationPath='music-videos/'+videoId+'/master.'+extension;
    const copied=await fetch(result.session.url+'/storage/v1/object/copy',{
      method:'POST',
      headers:{apikey:result.session.key,Authorization:'Bearer '+result.session.token,'Content-Type':'application/json'},
      body:JSON.stringify({
        bucketId:PRIVATE_BUCKET,
        sourceKey:video.video_object_path,
        destinationBucket:PUBLIC_BUCKET,
        destinationKey:destinationPath,
        copyMetadata:true,
      }),
      cache:'no-store',signal:AbortSignal.timeout(30000),
    });
    if(!copied.ok) {
      console.error('Music video copy failed:',copied.status);
      return musicError('Could not copy the approved master to the public delivery bucket. Check Storage reviewer permissions.',502);
    }
    copyCreated=true;

    const url=publicUrl(result.session.url,destinationPath);
    const publicHead=await fetch(url,{method:'HEAD',cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!publicHead.ok) {
      await removeDeliveryObject(result.session,destinationPath);
      copyCreated=false;
      return musicError('The public video object could not be verified after copying.',502);
    }

    const updated=await musicUserRest<Array<{id:string;status:string;visibility:string;delivery_object_path:string;published_at:string}>>(
      result.session,
      'rp_music_project_videos?id=eq.'+encodeURIComponent(videoId)+'&status=eq.approved&select=id,status,visibility,delivery_object_path,published_at',
      {
        method:'PATCH',
        headers:{Prefer:'return=representation'},
        body:JSON.stringify({
          status:'published',
          visibility,
          delivery_object_path:destinationPath,
          published_at:new Date().toISOString(),
          published_by:identity.userId,
          updated_at:new Date().toISOString(),
          youtube_upload_status:'not_connected',
          artist_display_name:account.artist_name,
          artist_handle:account.handle,
        }),
      }
    );
    if(!updated.length) {
      await removeDeliveryObject(result.session,destinationPath);
      copyCreated=false;
      return musicError('The video was copied but its publication record was not updated. The copied file was removed; review the item again.',409);
    }

    return NextResponse.json({
      ok:true,videoId,visibility,videoUrl:url,
      youtubeStatus:'not_connected',
      message:'Video is now published on Red Planet. YouTube upload remains disconnected and has not been attempted.',
    },{status:201,headers:{'Cache-Control':'private, no-store'}});
  } catch(error) {
    if(copyCreated&&destinationPath)await removeDeliveryObject(result.session,destinationPath);
    console.error('Music video publication failed:',error instanceof Error?error.message:'unknown error');
    return musicError('Video publication failed. The private source remains in the artist library.',503);
  }
}
