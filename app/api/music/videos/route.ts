import { NextRequest, NextResponse } from 'next/server';
import { hasSupabasePublicConfig, supabasePublic } from '@/lib/supabaseAdmin';

export const runtime='nodejs';
export const dynamic='force-dynamic';

const SUPABASE_URL=process.env.SUPABASE_URL?.replace(/\/$/,'');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type PublicVideoRow={
  id:string;
  title:string;
  description:string|null;
  duration_seconds:number|null;
  status:string;
  visibility:'public'|'unlisted';
  mime_type:string|null;
  delivery_object_path:string|null;
  published_at:string|null;
  rp_music_accounts?:{artist_name?:string;handle?:string}|null;
};

function fail(message:string,status:number){
  return NextResponse.json({error:message},{status,headers:{'Cache-Control':'no-store'}});
}
function encodePath(value:string){
  return value.split('/').map(encodeURIComponent).join('/');
}
function present(row:PublicVideoRow){
  const videoUrl=SUPABASE_URL&&row.delivery_object_path
    ? SUPABASE_URL+'/storage/v1/object/public/rp-music-video-public/'+encodePath(row.delivery_object_path)
    : null;
  return {
    id:row.id,title:row.title,description:row.description,
    durationSeconds:row.duration_seconds,mimeType:row.mime_type,
    visibility:row.visibility,publishedAt:row.published_at,
    artist:row.rp_music_accounts?.artist_name??'Independent Artist',
    artistHandle:row.rp_music_accounts?.handle??null,
    videoUrl,
  };
}

export async function GET(request:NextRequest){
  if(!SUPABASE_URL||!hasSupabasePublicConfig())return fail('Public Music video delivery is not configured.',503);
  const id=request.nextUrl.searchParams.get('videoId');
  if(id&&!UUID.test(id))return fail('Invalid video identifier.',400);
  try{
    const filters=id
      ? '&id=eq.'+encodeURIComponent(id)+'&visibility=in.(public,unlisted)'
      : '&visibility=eq.public';
    const rows=await supabasePublic<PublicVideoRow[]>(
      'rp_music_project_videos?select=id,title,description,duration_seconds,status,visibility,mime_type,delivery_object_path,published_at,rp_music_accounts(artist_name,handle)'
      +'&status=eq.published'+filters+'&order=published_at.desc&limit='+(id?'1':'100')
    );
    const videos=rows.filter(row=>row.delivery_object_path&&row.mime_type&&row.status==='published').map(present);
    if(id&&!videos.length)return fail('This video is not public or the share link is invalid.',404);
    return NextResponse.json({videos,video:videos[0]??null},{headers:{'Cache-Control':id?'private, max-age=60':'public, max-age=60'}});
  }catch(error){
    console.error('Public Music video catalogue failed:',error instanceof Error?error.message:'unknown error');
    return fail('Music video catalogue is temporarily unavailable.',503);
  }
}
