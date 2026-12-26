'use client';
import {useEffect,useState} from 'react';
type TestStatus={authenticated:boolean;configured:boolean;eligible:boolean;attempt?:{plan:string;status:string}|null};
export default function StripeTestButton({plan}:{plan:'basic_monthly'|'pro_monthly'}){
 const [state,setState]=useState<TestStatus|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let active=true;void fetch('/api/billing/stripe/status',{cache:'no-store'}).then(r=>r.json()).then((s:TestStatus)=>{if(active)setState(s);}).catch(()=>{if(active)setState(null);});return()=>{active=false;};},[]);
 async function start(){
  setBusy(true);setError('');
  try{const r=await fetch('/api/billing/stripe/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan})});const data=await r.json();
   if(!r.ok||data.testMode!==true||typeof data.url!=='string')throw new Error(typeof data.error==='string'?data.error:'Test checkout unavailable.');
   const url=new URL(data.url);if(url.origin!=='https://checkout.stripe.com'||!url.pathname.startsWith('/c/pay/cs_test_'))throw new Error('Unexpected test checkout URL.');
   window.location.assign(url.href);
  }catch(e){setError(e instanceof Error?e.message:'Test checkout unavailable.');}finally{setBusy(false);}
 }
 const attempt=state?.attempt;
 return <div className="space-y-2">
  {state?.eligible&&(!attempt||attempt.plan===plan&&attempt.status==='reserved')?<button type="button" disabled={busy} onClick={()=>void start()} className="w-full rounded-xl bg-marsRed px-4 py-3 text-sm font-bold disabled:opacity-50">{busy?'Preparing Stripe…':'Stripe test checkout'}</button>:<span className="block rounded-xl border border-white/15 px-4 py-3 text-center text-sm text-neutral-300">{state?.eligible&&attempt?.plan===plan?'Sandbox: '+attempt.status.replaceAll('_',' '):'Stripe checkout pending'}</span>}
  {state?.configured&&!state.authenticated&&<a href="/account" className="block text-center text-xs text-neonCyan">Sign in to your approved test account</a>}
  {error&&<p role="alert" className="text-xs text-red-300">{error}</p>}
 </div>;
}
