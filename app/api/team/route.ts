import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';
import { isPublicSupabaseKey } from '@/lib/publicSupabaseKey';
import { UUID, isObject, applicationInput, offerInput, signaturePatch, recentPasswordAuth, type AgreementSnapshot } from '@/lib/teamRecruitment';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = {'Cache-Control':'private, no-store, max-age=0, must-revalidate','Pragma':'no-cache','Vary':'Cookie, Authorization'};
const reply = (body:unknown,status=200) => NextResponse.json(body,{status,headers});
const canSign = () => process.env.RP_TEAM_CONTRACTS_ENABLED === 'true';
const apps = 'rp_team_applications';
const contracts = 'rp_team_contracts';
const templates = 'rp_team_contract_templates';
const appSelect = 'id,user_id,role_key,full_name,email,portfolio_url,experience,availability,status,created_at,reviewed_at';
const agreementSelect = 'id,application_id,applicant_id,issuer_user_id,template_key,title,company_legal_name,company_signer_name,contractor_name,body,body_hash,status,issued_at,contractor_signed_at,contractor_signature,company_signed_at,company_signature,consent_version,closed_at';
type Application = { id:string; user_id:string; full_name:string; role_key:string; status:string };
type Contract = AgreementSnapshot & {body:string; title:string; application_id:string};
type Actor = {userId:string; email:string; canReview:boolean; canIssue:boolean; recentAuth:boolean};
async function database<T>(path:string,init:RequestInit={}) {
  return supabaseAdmin<T>(path,{...init,signal:AbortSignal.timeout(10000)});
}
async function verifiedActor(request:NextRequest):Promise<Actor|null> {
  const token=request.cookies.get('rp_access_token')?.value;
  const url=process.env.SUPABASE_URL?.replace(/\/$/,'');
  const key=process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!token || !url || !key || !isPublicSupabaseKey(key)) return null;
  try {
    const res=await fetch(url+'/auth/v1/user',{headers:{apikey:key,Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(8000)});
    if (!res.ok) return null;
    const u:unknown=await res.json();
    if (!isObject(u) || typeof u.id !== 'string' || !UUID.test(u.id) || typeof u.email !== 'string' || u.email.length>254 || typeof u.email_confirmed_at !== 'string' || !u.email_confirmed_at) return null;
    const identity=await getVerifiedRedPlanetRoles(request);
    // Fail closed if role lookup fails; never use browser-provided roles.
    if (!identity || identity.userId !== u.id) return null;
    // The same token has been validated by Supabase Auth above. Claims are used
    // only for freshness, not role authorization or identity.
    let fresh=false;
    try { fresh=recentPasswordAuth(JSON.parse(Buffer.from(token.split('.')[1] || '', 'base64url').toString('utf8')),Date.now()); } catch {}
    return {userId:u.id,email:u.email,canReview:identity.roles.some(role=>role==='administrator'||role==='platform_owner'),canIssue:identity.roles.includes('platform_owner'),recentAuth:fresh};
  } catch {return null;}
}
function ownScope(actor:Actor) {
  return actor.canIssue ? 'or=(applicant_id.eq.'+actor.userId+',issuer_user_id.eq.'+actor.userId+')' : 'applicant_id=eq.'+actor.userId;
}
function patch<T>(path:string,values:Record<string,unknown>) {
  return database<T>(path,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(values)});
}
function insert<T>(path:string,values:Record<string,unknown>) {
  return database<T>(path,{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(values)});
}
function sameOrigin(request:NextRequest) {
  return request.headers.get('sec-fetch-site') !== 'cross-site' && request.headers.get('origin')===new URL(request.url).origin;
}
export async function GET(request:NextRequest) {
  const actor=await verifiedActor(request);
  if (!actor) return reply({error:'Sign in with your confirmed Red Planet email to access your Team Hub.'},401);
  if (!hasSupabaseAdminConfig()) return reply({error:'Team Hub is not configured yet.'},503);
  try {
    const ownApps=await database<unknown[]>(apps+'?user_id=eq.'+actor.userId+'&select='+appSelect+'&order=created_at.desc&limit=20');
    const records=await database<unknown[]>(contracts+'?'+ownScope(actor)+'&select='+agreementSelect+'&order=issued_at.desc&limit=30');
    const reviewQueue=actor.canReview ? await database<unknown[]>(apps+'?select='+appSelect+'&order=created_at.desc&limit=100') : [];
    const draftTemplates=actor.canIssue ? await database<unknown[]>(templates+'?select=template_key,title,body,source_sha256&order=created_at.desc&limit=10') : [];
    return reply({actor:{userId:actor.userId,email:actor.email,canReview:actor.canReview,canIssue:actor.canIssue,recentAuth:actor.recentAuth},applications:ownApps,contracts:records,reviewQueue,templates:draftTemplates,signingEnabled:canSign()});
  } catch {return reply({error:'Team Hub is temporarily unavailable. Your existing data has not been changed.'},503);}
}
export async function POST(request:NextRequest) {
  if (!sameOrigin(request)) return reply({error:'Cross-origin request rejected.'},403);
  const actor=await verifiedActor(request);
  if (!actor) return reply({error:'Sign in with your confirmed email.'},401);
  if (!hasSupabaseAdminConfig()) return reply({error:'Team Hub is not configured yet.'},503);
  let input:Record<string,unknown>;
  try {
    const raw=await request.text();
    if (raw.length>65000) return reply({error:'Request is too large.'},413);
    const parsed:unknown=JSON.parse(raw);
    if (!isObject(parsed)) throw new Error('Expected object');
    input=parsed;
  } catch {return reply({error:'A valid JSON object is required.'},400);}
  const id=typeof input.id==='string' && UUID.test(input.id) ? input.id : null;
  try {
    if (input.action==='apply') {
      const data=applicationInput(input);
      if (!data) return reply({error:'Complete the required fields and consent. Use a public HTTPS portfolio link without access tokens.'},400);
      const existing=await database<Application[]>(apps+'?user_id=eq.'+actor.userId+'&role_key=eq.'+data.role_key+'&select=id&limit=1');
      if (existing.length) return reply({error:'You already have an application for this area.'},409);
      await insert(apps,{...data,user_id:actor.userId,email:actor.email,status:'submitted'});
      return reply({ok:true,message:'Application submitted for human review. This is not an offer of employment.'},201);
    }
    if (!id) return reply({error:'Invalid record ID.'},400);
    if (input.action==='review') {
      if (!actor.canReview) return reply({error:'Authorized reviewer required.'},403);
      if (!['reviewing','approved_for_offer','declined'].includes(String(input.status))) return reply({error:'Invalid review decision.'},400);
      const updated=await patch<Application[]>(apps+'?id=eq.'+id+'&status=in.(submitted,reviewing)&select=id,status',{status:input.status,reviewed_by:actor.userId,reviewed_at:new Date().toISOString()});
      return updated.length ? reply({ok:true,message:'Review saved.'}) : reply({error:'Application cannot be changed from its current state.'},409);
    }
    if (input.action==='issue') {
      if (!actor.canIssue) return reply({error:'Platform owner required.'},403);
      if (!canSign() || !actor.recentAuth) return reply({error:'Contract issuing is disabled or requires fresh sign-in.'},409);
      const rows=await database<Application[]>(apps+'?id=eq.'+id+'&status=eq.approved_for_offer&select=id,user_id,role_key,full_name,status&limit=1');
      const candidate=rows[0];
      if (!candidate || candidate.user_id===actor.userId) return reply({error:'An approved independent applicant is required.'},409);
      const data=offerInput(input,candidate.full_name);
      if (!data) return reply({error:'Complete all agreement fields, remove placeholders and confirm verified legal identities and terms.'},400);
      let templateKey:null|string=null;
      if (input.templateKey) {
        if (input.templateKey!=='ai-automation-trial-v1' || candidate.role_key!=='ai_automation') return reply({error:'This template is specific to the AI automation role.'},400);
        const known=await database<unknown[]>(templates+'?template_key=eq.ai-automation-trial-v1&select=template_key&limit=1');
        if (!known.length) return reply({error:'Template not available.'},409);
        templateKey='ai-automation-trial-v1';
      }
      await insert(contracts,{...data,application_id:candidate.id,applicant_id:candidate.user_id,issuer_user_id:actor.userId,template_key:templateKey,status:'issued'});
      return reply({ok:true,message:'Agreement issued privately for the contractor to review.'},201);
    }
    if (input.action==='sign' || input.action==='decline' || input.action==='withdraw') {
      if (!canSign() || !actor.recentAuth) return reply({error:'Agreement actions are disabled or require fresh sign-in.'},409);
      const found=await database<Contract[]>(contracts+'?id=eq.'+id+'&'+ownScope(actor)+'&select='+agreementSelect+'&limit=1');
      const agreement=found[0];
      if (!agreement) return reply({error:'Agreement not found.'},404);
      const now=new Date().toISOString();
      let values:Record<string,unknown>|null=null;
      if (input.action==='sign') values=signaturePatch(agreement,actor,input,now,canSign());
      else if (input.confirm===true && agreement.status==='issued' && input.bodyHash===agreement.body_hash) {
        if (input.action==='decline' && actor.userId===agreement.applicant_id) values={status:'declined',closed_at:now};
        if (input.action==='withdraw' && actor.canIssue && actor.userId===agreement.issuer_user_id) values={status:'withdrawn',closed_at:now};
      }
      if (!values) return reply({error:'The current agreement, consent, signer, or state could not be verified.'},409);
      const updated=await patch<Contract[]>(contracts+'?id=eq.'+id+'&'+ownScope(actor)+'&status=eq.'+agreement.status+'&body_hash=eq.'+agreement.body_hash+'&select=id,status',values);
      if (!updated.length) return reply({error:'Agreement changed. Refresh and review the exact version again.'},409);
      return reply({ok:true,message:input.action==='sign'?'Signature recorded. Download a copy of the agreement.':'Decision recorded.'});
    }
    return reply({error:'Unknown action.'},400);
  } catch {
    // No raw provider errors, personal data, contract text or credentials in logs.
    console.error('Team Hub operation failed');
    return reply({error:'The operation could not be completed. Refresh to check its current state before trying again.'},503);
  }
}
