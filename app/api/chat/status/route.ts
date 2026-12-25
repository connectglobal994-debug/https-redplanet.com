import {NextRequest,NextResponse} from 'next/server';
import {getAuthenticatedUserId} from '@/lib/supabaseUser';
import {hasSupabaseAdminConfig,supabaseAdmin} from '@/lib/supabaseAdmin';
import {modelConfig,providerInventory,parseAccess} from '@/lib/aiModelAccess';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store, max-age=0, must-revalidate','Vary':'Cookie, Authorization'};
export async function GET(request:NextRequest){
  const userId=await getAuthenticatedUserId(request);
  if(!userId)return NextResponse.json({error:'Sign in to view AI access.'},{status:401,headers});
  const config=modelConfig(process.env);
  let usage=null;
  try{
    if(hasSupabaseAdminConfig())usage=parseAccess(await supabaseAdmin<unknown>('rpc/rp_ai_model_access',{method:'POST',body:JSON.stringify({p_user_id:userId}),signal:AbortSignal.timeout(8000)}));
  }catch{ /* Storage and privileges must be verified before paid usage is possible. */ }
  return NextResponse.json({providers:providerInventory(process.env),activeProvider:config?.provider??null,modelModeAvailable:Boolean(config&&usage),usage,defaultMode:'reference',releaseState:!config?'paused':!usage?'usage_control_unavailable':'configured'}, {headers});
}