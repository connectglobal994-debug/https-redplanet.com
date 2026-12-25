'use client';
import Link from 'next/link';
import { useCallback,useEffect,useState, type FormEvent } from 'react';
import { TEAM_ROLES, AGREEMENT_CONSENT, CONSENT_VERSION } from '@/lib/teamRecruitment';
type Application={id:string;user_id:string;role_key:string;full_name:string;email:string;portfolio_url:string|null;experience:string;availability:string;status:string;created_at:string};
type Contract={id:string;application_id:string;applicant_id:string;issuer_user_id:string;title:string;company_legal_name:string;company_signer_name:string;contractor_name:string;body:string;body_hash:string;status:string;issued_at:string;contractor_signed_at:string|null;contractor_signature:string|null;company_signed_at:string|null;company_signature:string|null;consent_version:string;closed_at:string|null};
type Template={template_key:string;title:string;body:string};
type Hub={actor:{userId:string;email:string;canReview:boolean;canIssue:boolean;recentAuth:boolean};applications:Application[];contracts:Contract[];reviewQueue:Application[];templates:Template[];signingEnabled:boolean};
const field='mt-2 w-full rounded-xl border border-white/15 bg-black/30 p-3 text-sm text-white focus:outline-none focus:border-neonCyan';
const action='rounded-xl bg-marsRed px-4 py-3 text-sm font-semibold text-white disabled:opacity-40';
const secondary='rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold hover:border-neonCyan disabled:opacity-40';
const panel='rounded-2xl border border-white/10 bg-[#111116] p-5 sm:p-7';
const roleName=(role:string)=>TEAM_ROLES.find(r=>r.key===role)?.label||role.replaceAll('_',' ');
const label=(status:string)=>status.replaceAll('_',' ');
const date=(value:string|null)=>value?new Date(value).toLocaleString():'Not signed';
function exportAgreement(contract:Contract){
  const text=[contract.title,contract.body,'--- ELECTRONIC SIGNATURE RECORD ---','Agreement ID: '+contract.id,'SHA-256: '+contract.body_hash,'Status: '+label(contract.status),'Issued: '+contract.issued_at,'Consent version: '+contract.consent_version,AGREEMENT_CONSENT,'Contractor: '+(contract.contractor_signature||'Not signed'),'Contractor time (UTC): '+(contract.contractor_signed_at||'Not signed'),'Company: '+contract.company_legal_name,'Company representative: '+(contract.company_signature||'Not signed'),'Company time (UTC): '+(contract.company_signed_at||'Not signed')].join('\n\n');
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='Red-Planet-agreement-'+contract.id+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function TeamHub(){
  const [hub,setHub]=useState<Hub|null>(null),[loading,setLoading]=useState(true),[signedOut,setSignedOut]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  const [role,setRole]=useState<string>(TEAM_ROLES[0].key);
  const [offerId,setOfferId]=useState(''),[templateKey,setTemplateKey]=useState(''),[offerBody,setOfferBody]=useState(''),[offerTitle,setOfferTitle]=useState('');
  const refresh=useCallback(async()=>{
    setLoading(true);
    try{
      const res=await fetch('/api/team',{cache:'no-store'});
      const data=await res.json();
      if(res.status===401){setHub(null);setSignedOut(true);return;}
      if(!res.ok)throw new Error(data.error||'Team Hub could not be loaded.');
      setHub(data as Hub);setSignedOut(false);
    }catch(e){setHub(null);setError(e instanceof Error?e.message:'Team Hub unavailable.');}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{void refresh();},[refresh]);
  async function submit(values:Record<string,unknown>){
    if(busy)return false;
    setBusy(true);setError('');setMessage('');
    try{
      const result=await fetch('/api/team',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});
      const data=await result.json();
      if(!result.ok)throw new Error(data.error||'Request failed.');
      setMessage(data.message||'Saved.');await refresh();return true;
    }catch(e){setError(e instanceof Error?e.message:'Request failed.');return false;}
    finally{setBusy(false);}
  }
  async function apply(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const form=e.currentTarget,d=new FormData(form);
    if(await submit({action:'apply',roleKey:role,fullName:d.get('name'),portfolioUrl:d.get('portfolio'),experience:d.get('experience'),availability:d.get('availability'),consent:d.get('consent')==='on'}))form.reset();
  }
  const target=hub?.reviewQueue.find(a=>a.id===offerId);
  async function issue(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const d=new FormData(e.currentTarget);
    if(await submit({action:'issue',id:offerId,templateKey:templateKey||null,title:offerTitle,companyLegalName:d.get('company'),companySignerName:d.get('representative'),body:offerBody,termsConfirmed:d.get('confirmed')==='on'})){setOfferId('');setOfferBody('');setOfferTitle('');setTemplateKey('');}
  }
  return <main className="min-h-screen bg-obsidian text-white">
    <section className="border-b border-white/10 bg-gradient-to-br from-[#260e13] via-[#101018] to-[#08080b] px-5 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-300"><Link className="hover:text-neonCyan" href="/jobs">Careers</Link><span>/</span><span>Red Planet team</span></div>
        <h1 className="mt-6 max-w-4xl text-4xl font-semibold tracking-tight sm:text-6xl">Build the future of music, media and technology.</h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-neutral-300">Join our talent community. Tell us what you create and how you work. Approved candidates can review individual agreements in their private Red Planet account.</p>
        <a href="#apply" className="mt-8 inline-block rounded-xl bg-marsRed px-6 py-3 text-sm font-semibold">Apply to collaborate</a>
        <p className="mt-4 text-xs text-neutral-400">Applications are free. Applying does not guarantee an engagement, compensation or staff access.</p>
      </div>
    </section>
    <div className="mx-auto max-w-6xl space-y-9 px-5 py-12">
      <section aria-labelledby="areas-heading">
        <h2 id="areas-heading" className="text-2xl font-semibold">Choose your area</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TEAM_ROLES.map(r=><button type="button" key={r.key} aria-pressed={role===r.key} onClick={()=>setRole(r.key)} className={'text-left rounded-2xl border p-5 transition '+(role===r.key?'border-marsRed bg-[#2a1519]':'border-white/10 bg-white/[0.025] hover:border-white/30')}><span className="font-semibold">{r.label}</span><span className="mt-2 block text-sm leading-6 text-neutral-400">{r.description}</span></button>)}
        </div>
      </section>
      <section id="apply" className={panel}>
        <h2 className="text-2xl font-semibold">Apply to Red Planet</h2>
        {loading?<p className="mt-4 text-neutral-400">Checking your account…</p>:signedOut?<div className="mt-4"><p className="text-sm text-neutral-300">Sign in or create an account using your verified email address. Return here to apply, track your application and review any offer.</p><Link href="/account" className="mt-4 inline-block rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold">Sign in or register</Link></div>:!hub?<div className="mt-4"><p className="text-sm text-neutral-300">Applications are temporarily unavailable.</p><button type="button" onClick={()=>void refresh()} className={'mt-3 '+secondary}>Retry</button></div>:
          <form onSubmit={apply} className="mt-6 grid gap-4 md:grid-cols-2">
            <label className="text-sm">Area<select value={role} onChange={e=>setRole(e.target.value)} className={field}>{TEAM_ROLES.map(r=><option key={r.key} value={r.key}>{r.label}</option>)}</select></label>
            <label className="text-sm">Full legal name<input name="name" autoComplete="name" minLength={2} maxLength={120} required className={field}/></label>
            <label className="text-sm md:col-span-2">Portfolio link (optional)<input name="portfolio" type="url" maxLength={500} placeholder="https://your-portfolio.example" className={field}/><span className="mt-1 block text-xs text-neutral-400">Use a publicly viewable link without passwords or private access tokens.</span></label>
            <label className="text-sm md:col-span-2">Experience and skills<textarea name="experience" rows={5} required minLength={10} maxLength={3000} className={field}/></label>
            <label className="text-sm md:col-span-2">Availability and time zone<input name="availability" minLength={2} maxLength={300} required className={field}/></label>
            <p className="md:col-span-2 text-xs text-neutral-400">Your verified account email ({hub.actor.email}) will be used with your application. Do not enter payment credentials, identity documents or passwords.</p>
            <label className="md:col-span-2 flex items-start gap-3 text-sm text-neutral-300"><input name="consent" type="checkbox" required className="mt-1 accent-red-500"/>I agree that authorized Red Planet recruitment staff may review these details for my application.</label>
            <button type="submit" disabled={busy} className={action}>Submit application</button>
          </form>}
      </section>
      {error&&<p role="alert" className="rounded-xl border border-red-400/30 bg-red-950/30 p-4 text-sm text-red-200">{error}</p>}
      {message&&<p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-950/30 p-4 text-sm text-emerald-200">{message}</p>}
      {hub&&<>
        <section className={panel}>
          <h2 className="text-2xl font-semibold">My applications</h2>
          {hub.applications.length===0?<p className="mt-3 text-sm text-neutral-400">You haven&apos;t applied yet.</p>:<div className="mt-4 divide-y divide-white/10">{hub.applications.map(a=><div key={a.id} className="flex flex-wrap justify-between gap-3 py-4"><div><p className="font-semibold">{roleName(a.role_key)}</p><p className="text-xs text-neutral-400">{date(a.created_at)}</p></div><span className="rounded-full border border-neonCyan/30 px-3 py-1 text-xs capitalize text-neonCyan">{label(a.status)}</span></div>)}</div>}
        </section>
        <section className={panel}>
          <h2 className="text-2xl font-semibold">My agreements</h2>
          {!hub.signingEnabled&&<p className="mt-3 rounded-xl border border-amber-500/25 bg-amber-950/25 p-3 text-sm text-amber-200">Electronic contract issuing and signing are not yet released. No agreement can be accepted here until the owner completes activation.</p>}
          {hub.contracts.length===0?<p className="mt-4 text-sm text-neutral-400">No agreements have been issued to this account.</p>:<div className="mt-5 space-y-5">{hub.contracts.map(c=>{
            const contractor=c.applicant_id===hub.actor.userId,company=c.issuer_user_id===hub.actor.userId&&hub.actor.canIssue;
            const signable=(contractor&&c.status==='issued')||(company&&c.status==='contractor_signed');
            return <article key={c.id} className="rounded-xl border border-white/10 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold">{c.title}</h3><span className="text-xs uppercase text-neonCyan">{label(c.status)}</span></div>
              <p className="mt-2 text-sm text-neutral-300">{c.company_legal_name} · {c.contractor_name}</p>
              <details className="mt-4 rounded-xl border border-white/10 bg-black/30 p-3"><summary className="cursor-pointer text-sm font-semibold">Read exact agreement</summary><pre className="mt-3 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-neutral-200">{c.body}</pre></details>
              <p className="mt-3 break-all text-xs text-neutral-400">Document SHA-256: {c.body_hash}</p>
              <div className="mt-3 grid gap-3 rounded-lg border border-white/10 p-3 text-xs md:grid-cols-2"><div>Contractor signature: {c.contractor_signature||'Pending'}<p className="mt-1 text-neutral-400">{date(c.contractor_signed_at)}</p></div><div>Company signature: {c.company_signature||'Pending'}<p className="mt-1 text-neutral-400">{date(c.company_signed_at)}</p></div></div>
              <button className={'mt-3 '+secondary} onClick={()=>exportAgreement(c)}>Download agreement &amp; signature record</button>
              {signable&&hub.signingEnabled&&<form className="mt-5 space-y-3 border-t border-white/10 pt-4" onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);void submit({action:'sign',id:c.id,bodyHash:c.body_hash,signature:d.get('signature'),consent:d.get('consent')==='on'});}}>
                {!hub.actor.recentAuth&&<p className="text-sm text-amber-200">Sign out and sign in again before signing. <Link className="underline" href="/account">Account</Link></p>}
                <label className="block text-sm">Type your full legal name<input name="signature" autoComplete="name" minLength={2} maxLength={120} required className={field}/></label>
                <label className="flex items-start gap-2 text-sm text-neutral-300"><input required type="checkbox" name="consent" className="mt-1 accent-red-500"/>{AGREEMENT_CONSENT} ({CONSENT_VERSION})</label>
                <button type="submit" disabled={busy||!hub.actor.recentAuth} className={action}>{contractor?'Sign agreement':'Countersign as company representative'}</button>
              </form>}
              {hub.signingEnabled&&c.status==='issued'&&(contractor||company)&&<button type="button" className={'mt-3 '+secondary} disabled={busy||!hub.actor.recentAuth} onClick={()=>{if(window.confirm(contractor?'Decline this unsigned offer?':'Withdraw this unsigned offer?'))void submit({action:contractor?'decline':'withdraw',id:c.id,bodyHash:c.body_hash,confirm:true});}}>{contractor?'Decline offer':'Withdraw unsigned offer'}</button>}
            </article>;
          })}</div>}
        </section>
        {hub.actor.canReview&&<section className={panel}>
          <h2 className="text-2xl font-semibold">Recruitment review</h2><p className="mt-2 text-sm text-neutral-400">Review and decide manually. Approval for an offer is not employment or permission to enter internal workspaces.</p>
          <div className="mt-5 space-y-4">{hub.reviewQueue.map(a=><article key={a.id} className="rounded-xl border border-white/10 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold">{a.full_name}</h3><p className="text-xs text-neutral-300">{a.email} · {roleName(a.role_key)}</p></div><span className="text-xs capitalize text-neonCyan">{label(a.status)}</span></div>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm text-neutral-300">{a.experience}</p><p className="mt-2 text-xs text-neutral-400">Availability: {a.availability}</p>
            {a.portfolio_url&&<p className="mt-2 break-all text-xs text-neutral-400">Portfolio (review before opening): {a.portfolio_url}</p>}
            {(a.status==='submitted'||a.status==='reviewing')&&<div className="mt-4 flex flex-wrap gap-2">{[['reviewing','Mark reviewing'],['approved_for_offer','Approve for offer'],['declined','Decline']].map(([status,text])=><button type="button" disabled={busy} key={status} className={secondary} onClick={()=>{if(window.confirm('Save this application decision?'))void submit({action:'review',id:a.id,status});}}>{text}</button>)}</div>}
            {a.status==='approved_for_offer'&&hub.actor.canIssue&&<button type="button" disabled={busy} className={'mt-4 '+secondary} onClick={()=>{setOfferId(a.id);setTemplateKey('');setOfferBody('');setOfferTitle('');}}>Prepare private offer</button>}
          </article>)}</div>
          {hub.reviewQueue.length===0&&<p className="mt-4 text-sm text-neutral-400">No applications to review.</p>}
        </section>}
        {target&&hub.actor.canIssue&&<section className={panel}>
          <h2 className="text-2xl font-semibold">Prepare offer for {target.full_name}</h2>
          <p className="mt-2 text-sm text-neutral-400">Enter the agreed scope, compensation, schedule, jurisdiction and legal company details. Never include passwords or financial account details. The AI automation template is only for that role.</p>
          <form onSubmit={issue} className="mt-5 space-y-4">
            {target.role_key==='ai_automation'&&hub.templates.map(t=><button type="button" className={secondary} key={t.template_key} onClick={()=>{setTemplateKey(t.template_key);setOfferBody(t.body);setOfferTitle(t.title);}}>Load private AI automation draft</button>)}
            <label className="block text-sm">Agreement title<input value={offerTitle} onChange={e=>setOfferTitle(e.target.value)} maxLength={160} minLength={3} required className={field}/></label>
            <label className="block text-sm">Verified legal company name<input name="company" maxLength={180} required className={field}/></label>
            <label className="block text-sm">Authorized company signatory (your legal name)<input name="representative" maxLength={120} required className={field}/></label>
            <label className="block text-sm">Complete agreement text<textarea value={offerBody} onChange={e=>setOfferBody(e.target.value)} rows={16} minLength={200} maxLength={50000} required className={field}/></label>
            <p className="text-xs text-neutral-400">Replace all blanks and proposed legal choices; remove physical signature blank lines since signatures are recorded separately. Include the exact legal company name, representative and contractor in the document.</p>
            <label className="flex items-start gap-2 text-sm text-neutral-300"><input type="checkbox" name="confirmed" required className="mt-1 accent-red-500"/>I am authorized to issue this offer and have verified the legal parties, schedule, scope, compensation, payment method, jurisdiction and completed terms.</label>
            <button type="submit" disabled={busy||!hub.signingEnabled||!hub.actor.recentAuth} className={action}>Issue agreement privately</button>
            {(!hub.signingEnabled||!hub.actor.recentAuth)&&<p className="text-sm text-amber-200">Issuing requires a released contract service and recent sign-in.</p>}
          </form>
        </section>}
      </>}
    </div>
  </main>;
}
