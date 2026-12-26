'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {COURSES} from '@/lib/academyCurriculum';
type Resource={id:string;title:string;course_code:string;body:string};
export default function AcademyPage(){
 const [selected,setSelected]=useState<string>(COURSES[0].code);
 const course=COURSES.find(c=>c.code===selected)||COURSES[0];
 const [completed,setCompleted]=useState<string[]>([]);
 const [resources,setResources]=useState<Resource[]>([]);
 const [signed,setSigned]=useState(false);
 const [answer,setAnswer]=useState(-1);
 const [feedback,setFeedback]=useState('');
 const [status,setStatus]=useState('Checking account…');
 const [busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;async function load(){try{
  await fetch('/api/account/session',{cache:'no-store'});const r=await fetch('/api/academy',{cache:'no-store'});const d=await r.json();if(!active)return;
  if(r.status===401){setStatus('Sign in to save your learning progress and access published team materials.');return;}
  if(!r.ok)throw Error(d.error);setSigned(true);setCompleted(d.progress.filter((p:{status:string})=>p.status==='completed').map((p:{course_code:string})=>p.course_code));setResources(d.materials);setStatus('Your progress is synced.');
 }catch(e){if(active)setStatus(e instanceof Error?e.message:'Learning service unavailable.');}}void load();return()=>{active=false}},[]);
 async function check(){
  if(answer<0||busy)return;
  if(answer!==course.correct){setFeedback('Not quite. Review the lesson and try again.');return;}
  if(!signed){setFeedback('Correct. Sign in to save your progress to your account.');return;}
  setBusy(true);try{const r=await fetch('/api/academy',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:course.code,answer})});const d=await r.json();if(!r.ok)throw Error(d.error);setCompleted(p=>[...new Set([...p,course.code])]);setFeedback('Correct — completion saved.');}catch(e){setFeedback(e instanceof Error?e.message:'Progress could not be saved.');}finally{setBusy(false);}
 }
 const done=COURSES.filter(c=>completed.includes(c.code)).length;
 return <main className="mx-auto w-full max-w-7xl px-5 py-9 space-y-7">
  <header className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#2a1b20] to-[#10131c] p-8 sm:p-12"><p className="text-sm font-semibold text-marsRed-bright">Red Planet Academy</p><h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Build skills that move work forward.</h1><p className="mt-4 max-w-2xl text-neutral-300">Study the operating standards, test your understanding and build a record of completed training.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/ai#academy" className="rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold">Ask the learning assistant</Link><Link href="/team-portal.html" className="rounded-xl border border-white/20 px-5 py-3 text-sm">Team OS</Link>{!signed&&<Link href="/account" className="rounded-xl border border-white/20 px-5 py-3 text-sm">Sign in</Link>}</div></header>
  <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
   <aside className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><h2 className="font-bold">Learning path</h2><p className="mt-2 text-sm text-neutral-400">{done} of {COURSES.length} completed</p><progress className="w-full accent-cyan-400" max={COURSES.length} value={done}/><p className="mt-2 text-xs text-neutral-500">{status}</p><div className="mt-5 space-y-2">{COURSES.map(c=><button key={c.code} disabled={busy} type="button" onClick={()=>{setSelected(c.code);setAnswer(-1);setFeedback('');}} className={'w-full rounded-xl border p-3 text-left text-sm '+(selected===c.code?'border-marsRed bg-marsRed/10':'border-white/10 hover:bg-white/5')}>{completed.includes(c.code)?'✓ ':''}{c.title}</button>)}</div></aside>
   <section className="rounded-2xl border border-white/10 bg-[#11131c] p-6 sm:p-8"><h2 className="text-2xl font-bold">{course.title}</h2><p className="mt-5 max-w-3xl text-base leading-8 text-neutral-300">{course.lesson}</p><fieldset className="mt-8 space-y-3"><legend className="text-lg font-semibold">{course.question}</legend>{course.choices.map((choice,i)=><label key={choice} className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 p-4 hover:bg-white/5"><input type="radio" name="answer" checked={answer===i} onChange={()=>{setAnswer(i);setFeedback('');}}/>{choice}</label>)}</fieldset><button disabled={answer<0||busy} onClick={()=>void check()} className="mt-5 rounded-xl bg-marsRed px-5 py-3 font-semibold disabled:opacity-40">{busy?'Saving…':'Check answer'}</button><p role="status" className="mt-3 text-sm text-neonCyan">{feedback}</p><div className="mt-8 border-t border-white/10 pt-5"><h3 className="font-semibold">Approved learning resources</h3>{resources.filter(r=>r.course_code===course.code).map(r=><details key={r.id} className="mt-3 rounded-xl border border-white/10 p-4"><summary className="cursor-pointer font-semibold">{r.title}</summary><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-neutral-300">{r.body}</p></details>)}{!resources.some(r=>r.course_code===course.code)&&<p className="mt-3 text-sm text-neutral-500">No additional published resources are visible for this lesson.</p>}</div></section>
  </div><p className="text-xs text-neutral-500">Completion is a learning record, not a professional certification. AI does not automatically retrain on your answers.</p>
 </main>
}
