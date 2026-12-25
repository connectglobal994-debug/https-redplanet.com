export const TEAM_ROLES = [
  {key:'video_editor',label:'Video editors',description:'Editing, post-production, motion and storytelling.'},
  {key:'social_media_manager',label:'Social media managers',description:'Publishing calendars, community and channel performance.'},
  {key:'marketer',label:'Marketers',description:'Campaign strategy, analytics and audience development.'},
  {key:'creative_collaborator',label:'Creative collaborators',description:'Design, photography, creative direction and partnerships.'},
  {key:'ai_automation',label:'AI & systems engineers',description:'Automation, website engineering and secure integrations.'},
  {key:'music_production',label:'Music & sound',description:'Original production, recording, mixing and creative support.'},
  {key:'operations',label:'Operations & project support',description:'Coordination, documentation and reliable delivery.'},
] as const;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const AGREEMENT_CONSENT = 'I have reviewed this exact agreement, agree to its terms, consent to electronic records and intend my typed name to be my electronic signature.';
export const CONSENT_VERSION = 'rp-esign-v1';
export const textField = (v: unknown, max: number, min = 1): string | null => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v) ? v.trim() : null;
export const normalizedName = (v: unknown) => textField(v,120,2)?.replace(/\s+/g,' ') ?? null;
export function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
export function applicationInput(input: Record<string, unknown>) {
  if (!TEAM_ROLES.some(role => role.key === input.roleKey) || input.consent !== true) return null;
  const name = normalizedName(input.fullName), experience = textField(input.experience,3000,10), availability = textField(input.availability,300,2);
  if (!name || !experience || !availability) return null;
  let portfolio: string | null = null;
  if (input.portfolioUrl !== '' && input.portfolioUrl !== undefined && input.portfolioUrl !== null) {
    const url = textField(input.portfolioUrl,500);
    if (!url) return null;
    try {
      const p = new URL(url);
      if (p.protocol !== 'https:' || p.username || p.password || [...p.searchParams.keys()].some(k=>!['v','t','feature','usp','id','si'].includes(k)) || p.hash || !p.hostname || !p.hostname.includes('.') || p.hostname === 'localhost') return null;
      portfolio = p.href;
      if (portfolio.length > 500) return null;
    } catch { return null; }
  }
  return {role_key: input.roleKey as string, full_name:name, experience, availability, portfolio_url:portfolio};
}
export function offerInput(input: Record<string, unknown>, applicantName: string) {
  const title=textField(input.title,160,3), company=textField(input.companyLegalName,180,2), signer=normalizedName(input.companySignerName), body=textField(input.body,50000,200);
  if (input.termsConfirmed !== true || !title || !company || !signer || !body || /_{3,}|\[(?:insert|choose|fill|company|contractor|date|amount|jurisdiction|payment|tbd)\b[^\]]*\]|jurisdiction to be confirmed/i.test(body)) return null;
  const lower=body.toLowerCase();
  if (![company,signer,applicantName].every(name=>lower.includes(name.toLowerCase()))) return null;
  return { title, company_legal_name:company, company_signer_name:signer, body, contractor_name:applicantName };
}
export type AgreementSnapshot = {
  id:string; applicant_id:string; issuer_user_id:string; status:string; body_hash:string;
  contractor_name:string; company_signer_name:string; consent_version:string;
};
export type AgreementActor = {userId:string; canIssue:boolean; recentAuth:boolean};
export function signaturePatch(contract:AgreementSnapshot, actor:AgreementActor, input:Record<string,unknown>, now:string, enabled:boolean) {
  if (!enabled || !actor.recentAuth || input.consent !== true || input.bodyHash !== contract.body_hash || contract.consent_version !== CONSENT_VERSION) return null;
  const name=normalizedName(input.signature);
  if (!name) return null;
  if (actor.userId === contract.applicant_id && contract.status === 'issued' && name.toLowerCase() === contract.contractor_name.toLowerCase()) {
    return {status:'contractor_signed', contractor_signed_by:actor.userId, contractor_signed_at:now, contractor_signature:name};
  }
  if (actor.canIssue && actor.userId === contract.issuer_user_id && contract.status === 'contractor_signed' && name.toLowerCase() === contract.company_signer_name.toLowerCase()) {
    return {status:'signed',company_signed_by:actor.userId,company_signed_at:now,company_signature:name,closed_at:now};
  }
  return null;
}
export function recentPasswordAuth(claims: unknown, nowMs: number) {
  if (!isObject(claims) || !Array.isArray(claims.amr)) return false;
  return claims.amr.some(entry => isObject(entry) && ['password','otp','totp'].includes(String(entry.method)) && typeof entry.timestamp === 'number' &&
    Number.isFinite(entry.timestamp) && nowMs-entry.timestamp*1000 >= 0 && nowMs-entry.timestamp*1000 <= 15*60*1000);
}
