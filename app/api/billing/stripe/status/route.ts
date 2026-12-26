import {NextRequest} from 'next/server';
import {getAuthenticatedUserId} from '@/lib/supabaseUser';
import {stripeJson,getStripeTestConfig,attemptByUser} from '@/lib/stripeSandbox';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
  const user=await getAuthenticatedUserId(req);
  const config=getStripeTestConfig();
  if(!user)return stripeJson({authenticated:false,configured:!!config,eligible:false,testMode:true},200);
  if(!config||!config.allowed.includes(user))return stripeJson({authenticated:true,configured:!!config,eligible:false,testMode:true});
  try{
    const a=await attemptByUser(user);
    return stripeJson({authenticated:true,configured:true,eligible:true,testMode:true,attempt:a?{plan:a.plan_code,status:a.status,hasSession:!!a.session_id}:null});
  }catch{return stripeJson({authenticated:true,configured:false,eligible:false,testMode:true,error:'Test billing storage is unavailable'},503);}
}
