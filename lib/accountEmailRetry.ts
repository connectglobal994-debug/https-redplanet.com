export const RESEND_COOLDOWN_KEY='rp-account-email-retry-until';
export const MINIMUM_RESEND_SECONDS=60;
export function retryDeadline(now:number,retryAfter?:unknown){
 const seconds=typeof retryAfter==='number'&&Number.isFinite(retryAfter)?Math.max(MINIMUM_RESEND_SECONDS,Math.min(retryAfter,3600)):MINIMUM_RESEND_SECONDS;
 return now+seconds*1000;
}
export function restoredRetryDeadline(raw:string|null,now:number){
 const value=Number(raw);
 return Number.isFinite(value)&&value>now&&value<=now+3600_000?value:0;
}
export function emailErrorKind(error:unknown){
 const e=error as {code?:string;status?:number}|null;
 if(e?.code==='email_not_confirmed')return 'unconfirmed';
 if(e?.status===429||['over_email_send_rate_limit','over_request_rate_limit'].includes(e?.code||''))return 'rate-limit';
 if(['email_address_not_authorized','email_address_invalid','smtp_error','email_send_failed'].includes(e?.code||''))return 'delivery';
 return 'other';
}
