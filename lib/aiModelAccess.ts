export type AIProviderId = 'openai' | 'anthropic' | 'gemini';
export type AnswerDepth = 'concise' | 'balanced' | 'detailed';
export type ChatMessage = { role: 'user' | 'assistant'; content: string };
export type ModelAccess = { tier:'free'|'basic'|'pro'; minuteLimit:number; dayLimit:number; requestChars:number; outputTokens:number; minuteUsed:number; dayUsed:number; resetAt:string };
export type ModelConfig = { provider:AIProviderId; model:string; key:string; dailyCap:number };
export const PLAN_LIMITS = { free:{minuteLimit:3,dayLimit:10,requestChars:12000,outputTokens:1024}, basic:{minuteLimit:10,dayLimit:100,requestChars:40000,outputTokens:2048}, pro:{minuteLimit:20,dayLimit:500,requestChars:100000,outputTokens:4096} } as const;
const PROVIDERS = [{id:'openai',name:'OpenAI',key:'OPENAI_API_KEY',model:'OPENAI_MODEL'},{id:'anthropic',name:'Claude',key:'ANTHROPIC_API_KEY',model:'ANTHROPIC_MODEL'},{id:'gemini',name:'Gemini',key:'GEMINI_API_KEY',model:'GEMINI_MODEL'}] as const;
export function providerInventory(env:Record<string,string|undefined>) {
  return PROVIDERS.map(p=>({id:p.id,name:p.name,configured:Boolean(env[p.key]?.trim() && validModel(env[p.model]))}));
}
function validModel(value:string|undefined):value is string { return Boolean(value && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value)); }
export function modelConfig(env:Record<string,string|undefined>):ModelConfig|null {
  if(env.RP_AI_MODEL_ENABLED !== 'true') return null;
  const p=PROVIDERS.find(x=>x.id===env.RP_AI_MODEL_PROVIDER);
  const cap=Number(env.RP_AI_GLOBAL_DAILY_REQUEST_LIMIT);
  if (!p || !Number.isSafeInteger(cap) || cap<1 || cap>10000) return null;
  const key=env[p.key]?.trim(), model=env[p.model];
  if (!key || !validModel(model)) return null;
  return {provider:p.id,model,key,dailyCap:cap};
}
export function parseAccess(raw:unknown):ModelAccess|null {
  if(!raw || typeof raw!=='object' || Array.isArray(raw)) return null;
  const a=raw as Record<string,unknown>;
  if(a.tier!=='free' && a.tier!=='basic' && a.tier!=='pro') return null;
  const limit=PLAN_LIMITS[a.tier];
  if(Object.keys(limit).some(k=>a[k]!==limit[k as keyof typeof limit])) return null;
  if(!Number.isSafeInteger(a.minuteUsed)||Number(a.minuteUsed)<0||!Number.isSafeInteger(a.dayUsed)||Number(a.dayUsed)<0 || typeof a.resetAt!=='string'||!Number.isFinite(Date.parse(a.resetAt))) return null;
  return {tier:a.tier,...limit,minuteUsed:Number(a.minuteUsed),dayUsed:Number(a.dayUsed),resetAt:a.resetAt};
}
export function validatedReservation(raw:unknown):ModelAccess|null {
  return raw && typeof raw==='object' && (raw as Record<string,unknown>).allowed===true ? parseAccess(raw):null;
}
export function answerDepth(value:unknown):AnswerDepth { return value==='concise'||value==='detailed'?value:'balanced'; }
export function outputCap(access:ModelAccess,depth:AnswerDepth) {return Math.min(access.outputTokens,depth==='concise'?512:depth==='balanced'?2048:4096);}
export function validatedMessages(value:unknown):ChatMessage[]|null {
  if(!Array.isArray(value)||!value.length||value.length>20)return null;
  const out:ChatMessage[]=[];
  for(const m of value){
    if(!m||typeof m!=='object'||(m.role!=='user'&&m.role!=='assistant')||typeof m.content!=='string'||!m.content.trim()||m.content.length>(m.role==='user'?8000:20000)) return null;
    out.push({role:m.role,content:m.content.trim()});
  }
  return out.at(-1)?.role==='user'?out:null;
}
export function fitModelContext(messages:ChatMessage[],base:string,attachment:string,knowledge:string,limit:number) {
  const last=messages.at(-1); if(!last||last.role!=='user')return null;
  let remaining=limit-base.length-last.content.length-64;
  if(remaining<0)return null;
  // Attached excerpts receive priority; never truncate the actual current question.
  const fileContext=attachment.slice(0,Math.min(remaining,12000)); remaining-=fileContext.length;
  const references=knowledge.slice(0,Math.min(remaining,12000)); remaining-=references.length;
  const history:ChatMessage[]=[last];
  for(let i=messages.length-2;i>=0;i--){
    const msg=messages[i];
    if(!msg || msg.content.length+32>remaining)break;
    history.unshift(msg);remaining-=msg.content.length+32;
  }
  const prompt=base+fileContext+references;
  return {messages:history,prompt,chars:prompt.length+history.reduce((n,m)=>n+m.content.length+32,0),contextLimited:fileContext.length<attachment.length||references.length<knowledge.length||history.length<messages.length};
}
export function extractOpenAI(raw:unknown):string|null {
  if(!raw||typeof raw!=='object')return null;
  const r=raw as {status?:string;output?:Array<{type?:string;content?:Array<{type?:string;text?:string}>}>};
  if(r.status!=='completed'&&r.status!=='incomplete')return null;
  const result=(Array.isArray(r.output)?r.output:[]).filter(o=>o.type==='message').flatMap(o=>Array.isArray(o.content)?o.content:[]).filter(c=>c.type==='output_text'&&typeof c.text==='string').map(c=>c.text).join('\n').trim();
  return result||null;
}
export function safeExternalText(value:string) {
  return value.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,'[REDACTED_EMAIL]')
    .replace(/\b(?:\+?\d[\d .()/-]{7,}\d)\b/g,'[REDACTED_PHONE]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi,'Bearer [REDACTED_TOKEN]')
    .replace(/\b(?:api[_-]?key|secret|password|token)\s*[:=]\s*[^\s,;]+/gi,'[REDACTED_SECRET]')
    .replace(/\b(?:sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|sb_secret_[A-Za-z0-9_-]+)\b/g,'[REDACTED_TOKEN]');
}
