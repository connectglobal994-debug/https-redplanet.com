'use client';

import { useEffect, useState } from 'react';

type Item = {
  id: string; status: string; submitted_at: string; cover_letter?: string | null;
  resume_snapshot?: Record<string, unknown>;
  job?: { title?: string; company_name?: string; location_text?: string } | null;
  candidate?: { full_name?: string; headline?: string; location_text?: string; skills?: string[] } | null;
};
const statuses = ['viewed','shortlisted','interview','offered','rejected'];

export default function CareerReviewPage() {
  const [items,setItems]=useState<Item[]>([]);
  const [status,setStatus]=useState('submitted');
  const [note,setNote]=useState<Record<string,string>>({});
  const [message,setMessage]=useState('Loading reviewer queue…');
  const [busy,setBusy]=useState<string|null>(null);

  async function load() {
    setMessage('Loading reviewer queue…');
    try {
      const response=await fetch('/api/admin/career/applications?status='+encodeURIComponent(status),{cache:'no-store'});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||'Could not load queue.');
      setItems(data.applications||[]);
      setMessage('Showing '+(data.applications?.length||0)+' applications.');
    } catch(e) { setMessage(e instanceof Error?e.message:'Could not load reviewer queue.'); }
  }
  useEffect(()=>{ void load(); },[status]);

  async function update(item:Item,nextStatus:string) {
    setBusy(item.id);
    try {
      const response=await fetch('/api/admin/career/applications',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({applicationId:item.id,status:nextStatus,note:note[item.id]||''})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||'Review update failed.');
      setMessage('Application status updated and audit event recorded.');
      await load();
    } catch(e) { setMessage(e instanceof Error?e.message:'Review update failed.'); }
    finally { setBusy(null); }
  }

  return <main className="min-h-screen bg-obsidian px-5 py-12 text-white"><section className="mx-auto max-w-6xl">
    <p className="text-xs uppercase tracking-[0.3em] text-neonCyan">Red Planet · Talent</p>
    <h1 className="mt-3 text-4xl font-semibold">Application reviewer queue</h1>
    <p className="mt-3 text-sm text-neutral-400">Private applicant information is visible only to authenticated administrator, platform-owner and jobs-reviewer accounts.</p>
    <div className="mt-7 flex flex-wrap items-center gap-3"><label className="text-sm text-neutral-400">Filter status <select value={status} onChange={e=>setStatus(e.target.value)} className="ml-2 rounded-lg border border-white/15 bg-black px-3 py-2 text-white"><option value="submitted">Submitted</option><option value="viewed">Viewed</option><option value="shortlisted">Shortlisted</option><option value="interview">Interview</option><option value="offered">Offered</option><option value="rejected">Rejected</option></select></label><button onClick={()=>void load()} className="rounded-lg border border-white/15 px-4 py-2 text-sm">Refresh</button></div>
    <p role="status" className="mt-4 text-sm text-neutral-400">{message}</p>
    <div className="mt-5 space-y-4">{items.map(item=><article key={item.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex flex-wrap justify-between gap-3"><div><h2 className="text-xl font-semibold">{item.candidate?.full_name||'Candidate'}</h2><p className="mt-1 text-sm text-neutral-400">{item.candidate?.headline||'No headline'} · {item.candidate?.location_text||'Location not supplied'}</p><p className="mt-2 text-sm text-neonCyan">{item.job?.title||'Job'} · {item.job?.company_name||'Employer'}</p></div><span className="rounded-full border border-white/15 px-3 py-1 text-xs uppercase">{item.status}</span></div>
      {item.candidate?.skills?.length ? <p className="mt-3 text-xs text-neutral-400">Skills: {item.candidate.skills.join(', ')}</p>:null}
      {item.cover_letter ? <p className="mt-3 whitespace-pre-wrap text-sm text-neutral-300">{item.cover_letter}</p>:null}
      <details className="mt-4"><summary className="cursor-pointer text-sm text-neonCyan">View submitted CV snapshot</summary><pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-black/40 p-3 text-xs text-neutral-300">{JSON.stringify(item.resume_snapshot||{},null,2)}</pre></details>
      <label className="mt-4 block text-xs text-neutral-400">Internal review note<textarea value={note[item.id]||''} onChange={e=>setNote(v=>({...v,[item.id]:e.target.value}))} maxLength={2000} rows={2} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 p-3 text-sm text-white"/></label>
      <div className="mt-3 flex flex-wrap gap-2">{statuses.map(s=><button key={s} disabled={busy===item.id||item.status==='offered'||item.status==='rejected'} onClick={()=>void update(item,s)} className="rounded-lg border border-white/15 px-3 py-2 text-xs capitalize disabled:opacity-40">{busy===item.id?'Saving…':s}</button>)}</div>
    </article>)}</div>
    {items.length===0&&<div className="mt-5 rounded-xl border border-white/10 p-8 text-sm text-neutral-400">No applications in this status.</div>}
  </section></main>;
}
