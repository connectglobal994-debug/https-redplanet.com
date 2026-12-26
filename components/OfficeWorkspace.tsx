'use client';
import Link from 'next/link';
import {useCallback,useEffect,useState} from 'react';
import {officeSummary,PRIORITIES,TASK_STATUSES,type OfficeTask,type TaskStatus,type Priority} from '@/lib/officeWorkspace';
const desks={
 win:{name:'WIN',title:'Creative & culture office',description:'Coordinate releases, audience growth, interviews and programming.',links:[['Music & studios','/music'],['Audience & growth','/growth'],['TV & programming','/tv'],['Newsroom','/news'],['Learning & skills','/academy'],['People & KPIs','/operations/kpis']]},
 deblaq:{name:'DEBLAQ',title:'Engineering & systems office',description:'Organize platform engineering, release readiness, knowledge and operational work.',links:[['Control Center','/control-center'],['Workflow approvals','/automations'],['AI workspace','/ai'],['Research desk','/research'],['Trading workspace','/trading'],['People & KPIs','/operations/kpis']]}
} as const;
const statusLabel={todo:'To do',doing:'In progress',blocked:'Blocked',done:'Done'};
const field='w-full rounded-lg border border-white/15 bg-[#151922] p-3 text-sm text-white focus:border-cyan-400 focus:outline-none';
const card='rounded-2xl border border-white/10 bg-white/[0.035] p-5';
const button='rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold hover:border-cyan-300 disabled:opacity-50';
export default function OfficeWorkspace({office}:{office:'win'|'deblaq'}){
 const desk=desks[office];const [data,setData]=useState<{tasks:OfficeTask[];note:string;today:string;truncated?:boolean}|null>(null);
 const [account,setAccount]=useState<'loading'|'signed-out'|'ready'|'error'>('loading');
 const [note,setNote]=useState(''),[title,setTitle]=useState(''),[description,setDescription]=useState(''),[priority,setPriority]=useState<Priority>('normal'),[due,setDue]=useState('');
 const [filter,setFilter]=useState<'all'|TaskStatus>('all'),[search,setSearch]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const load=useCallback(async()=>{
  setBusy(true);setError('');
  try{
   const session=await fetch('/api/account/session',{cache:'no-store'});if(!session.ok)throw Error('Could not verify your session.');
   const verified=await session.json();if(!verified.authenticated){setAccount('signed-out');setData(null);return;}
   const response=await fetch('/api/office',{cache:'no-store'});const payload=await response.json();
   if(!response.ok)throw Error(payload.error||'Could not load tasks.');
   setData(payload);setNote(payload.note);setAccount('ready');
  }catch(e){setError(e instanceof Error?e.message:'Office unavailable.');setAccount('error');}finally{setBusy(false);}
 },[]);
 useEffect(()=>{void load();},[load]);
 async function save(body:object,method='POST'){
  setBusy(true);setError('');setMessage('');
  try{
   const response=await fetch('/api/office',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   const result=await response.json();if(!response.ok)throw Error(result.error||'Could not save.');
   if(result.task){setData(old=>old?{...old,tasks:[result.task,...old.tasks.filter(t=>t.id!==result.task.id)]}:old);setMessage('Task saved.');}
   else if(typeof result.note==='string'){setNote(result.note);setData(old=>old?{...old,note:result.note}:old);setMessage('Daily update saved.');}
   return true;
  }catch(e){setError(e instanceof Error?e.message:'Could not save.');return false;}finally{setBusy(false);}
 }
 const summary=data?officeSummary(data.tasks,data.today):null;
 const visible=(data?.tasks||[]).filter(t=>(filter==='all'||filter===t.status)&&[t.title,t.description||''].join(' ').toLowerCase().includes(search.toLowerCase()));
 return <main className="min-h-screen bg-[#0d1017] px-5 py-10 text-white md:px-9"><div className="mx-auto max-w-7xl">
  <header className={'overflow-hidden rounded-3xl border border-white/10 p-7 md:p-10 '+(office==='win'?'bg-gradient-to-br from-[#43202b] via-[#1b131b] to-[#0e1119]':'bg-gradient-to-br from-[#17303e] via-[#131b25] to-[#0e1119]')}>
   <div className="flex flex-wrap gap-3 text-sm"><Link href="/control-center" className="text-neutral-300 hover:text-white">← Control Center</Link><Link href={office==='win'?'/office/deblaq':'/office/win'} className="text-cyan-200 hover:text-white">Switch to {office==='win'?'Deblaq':'WIN'} Office →</Link></div>
   <p className="mt-12 text-xs font-semibold uppercase tracking-[.25em] text-cyan-200">{desk.name} / RED PLANET OFFICE</p><h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-5xl">{desk.title}</h1><p className="mt-3 max-w-2xl text-neutral-300">{desk.description}</p>
   <div className="mt-6 flex flex-wrap gap-2">{desk.links.map(([label,href])=><Link key={href} href={href} className={button}>{label} ↗</Link>)}</div>
  </header>
  {account!=='ready'||!data||!summary?<section className={card+' mt-6'}><h2 className="text-xl font-semibold">{account==='signed-out'?'Sign in to your workspace':account==='error'?'Office unavailable':'Verifying your account…'}</h2><p className="mt-2 text-sm text-neutral-400">{error||'Your assignments and updates are private to your authenticated account.'}</p>{account==='signed-out'?<Link className={button+' mt-4 inline-flex'} href="/account">Sign in →</Link>:account==='error'?<button className={button+' mt-4'} onClick={()=>void load()}>Retry</button>:null}</section>:<>
   <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-neutral-400">Your assigned tasks · shared across office views · {data.today} (Nairobi)</p><button className={button} disabled={busy||note!==data.note} onClick={()=>void load()}>Refresh</button></div>
   {data.truncated&&<p className="mt-2 text-sm text-amber-200">Showing the most recent 500 assignments; counts reflect these results.</p>}
   <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{[['Open',summary.open],['Completed',summary.done],['Overdue',summary.overdue],['Blocked',summary.blocked]].map(([label,value])=><div key={label} className={card}><p className="text-xs text-neutral-400">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p></div>)}</div>
   <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
    <section className={card}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Task board</h2><Link href="/operations/kpis" className="text-sm text-cyan-200">Review KPIs →</Link></div>
     <form className="mt-5 grid gap-3" onSubmit={async e=>{e.preventDefault();if(await save({action:'task',title,description,priority,dueDate:due||null})){setTitle('');setDescription('');setDue('');setPriority('normal');setFilter('all');setSearch('');}}}>
      <input className={field} aria-label="Task title" placeholder="Add a new task" required maxLength={140} value={title} onChange={e=>setTitle(e.target.value)}/>
      <textarea className={field} aria-label="Task details" placeholder="Details (optional)" maxLength={1000} rows={2} value={description} onChange={e=>setDescription(e.target.value)}/>
      <div className="grid gap-2 sm:grid-cols-2"><label className="text-xs text-neutral-400">Priority<select className={field+' mt-1'} value={priority} onChange={e=>setPriority(e.target.value as Priority)}>{PRIORITIES.map(p=><option key={p}>{p}</option>)}</select></label><label className="text-xs text-neutral-400">Due date<input type="date" className={field+' mt-1'} value={due} onChange={e=>setDue(e.target.value)}/></label></div>
      <button disabled={busy||!title.trim()} className="rounded-lg bg-[#ce303d] px-4 py-3 font-semibold disabled:opacity-50">Create task</button>
     </form>
     <div className="mt-7 grid gap-2 sm:grid-cols-2"><input className={field} aria-label="Search tasks" placeholder="Search tasks" value={search} onChange={e=>setSearch(e.target.value)}/><select className={field} aria-label="Filter task status" value={filter} onChange={e=>setFilter(e.target.value as typeof filter)}><option value="all">All statuses</option>{TASK_STATUSES.map(s=><option key={s} value={s}>{statusLabel[s]}</option>)}</select></div>
     <div className="mt-4 space-y-2">{visible.length?visible.map(t=><article key={t.id} className="rounded-xl border border-white/10 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-semibold">{t.title}</h3><p className="mt-1 text-xs capitalize text-neutral-400">{t.priority} priority{t.due_at?' · Due '+t.due_at:''}</p></div><select disabled={busy} aria-label={'Status of '+t.title} className="rounded-lg border border-white/15 bg-[#151922] px-2 py-2 text-sm" value={t.status} onChange={e=>void save({id:t.id,status:e.target.value},'PATCH')}>{TASK_STATUSES.map(s=><option key={s} value={s}>{statusLabel[s]}</option>)}</select></div>{t.description&&<p className="mt-2 whitespace-pre-wrap break-words text-sm text-neutral-300">{t.description}</p>}</article>):<p className="rounded-xl border border-dashed border-white/15 p-5 text-sm text-neutral-400">No matching tasks. Create an assignment to get started.</p>}</div>
    </section>
    <aside className="space-y-5"><section className={card}><h2 className="text-lg font-semibold">Priority brief</h2><p className="mt-2 text-xs text-neutral-400">Ranked by deadline, blockers and urgency.</p><div className="mt-3 space-y-3">{summary.next.length?summary.next.map(t=><div key={t.id} className="border-l-2 border-cyan-500/50 pl-3"><p className="break-words text-sm font-semibold">{t.title}</p><p className="text-xs capitalize text-neutral-400">{t.priority} · {statusLabel[t.status]}{t.due_at?' · '+t.due_at:''}</p></div>):<p className="text-sm text-neutral-400">No open items.</p>}</div></section>
     <section className={card}><h2 className="text-lg font-semibold">Daily update</h2><p className="mt-2 text-sm text-neutral-400">Record progress, blockers and the next milestone.</p><textarea className={field+' mt-4'} aria-label="Daily update" rows={6} maxLength={1200} value={note} onChange={e=>setNote(e.target.value)}/><p className="mt-1 text-right text-xs text-neutral-400">{note.length}/1200</p><button className={button+' mt-3 w-full'} disabled={busy||!note.trim()||note===data.note} onClick={()=>void save({action:'note',body:note,date:data.today})}>Save daily update</button></section>
     <section className={card}><h2 className="text-lg font-semibold">Plan next steps</h2><p className="mt-2 text-sm text-neutral-400">Ask the assistant for help with planning, writing or analysis. Office notes are not automatically transmitted to it.</p><Link href="/ai" className={button+' mt-4 inline-flex'}>Open assistant →</Link></section>
    </aside>
   </div>
   <div className="sticky bottom-3 mt-4" aria-live="polite">{error&&<p role="alert" className="rounded-lg border border-red-400/30 bg-[#351c24] p-3 text-sm">{error}</p>}{message&&!error&&<p className="rounded-lg border border-emerald-400/30 bg-[#152b25] p-3 text-sm">{message}</p>}</div>
  </>}
 </div></main>;
}
