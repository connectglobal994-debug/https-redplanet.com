'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';

type Lesson = { id:string; title:string; content:string; lesson_type:string; estimated_minutes:number; published:boolean; progress?:{status:string}|null };
type Module = { id:string; title:string; description:string; lessons:Lesson[] };
type Course = { id:string; code:string; title:string; description:string; level:string; status:string; modules:Module[] };
type Cohort = { id:string; name:string; capacity:number; status:string };\ntype AcademyData = { courses:Course[]; cohorts:Cohort[]; enrollments:{cohort_id:string;status:string}[]; permissions:{canManage:boolean} };

export default function AcademyLearningPage() {
  const [data,setData]=useState<AcademyData>({courses:[],cohorts:[],enrollments:[],permissions:{canManage:false}});
  const [message,setMessage]=useState('Loading learning workspace…');
  const [busy,setBusy]=useState(false);
  const [code,setCode]=useState('');
  const [title,setTitle]=useState('');
  const [description,setDescription]=useState('');
  const [moduleTitles,setModuleTitles]=useState<Record<string,string>>({});
  const [lessonTitles,setLessonTitles]=useState<Record<string,string>>({});

  const load=useCallback(async()=>{
    try {
      const response=await fetch('/api/academy',{cache:'no-store'});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||'Could not load Academy.');
      setData(result); setMessage('Your learning workspace is ready.');
    } catch(error) { setMessage(error instanceof Error?error.message:'Academy unavailable.'); }
  },[]);
  useEffect(()=>{void load();},[load]);

  async function action(payload:Record<string,unknown>) {
    setBusy(true);
    try {
      const response=await fetch('/api/academy',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||'Action failed.');
      setMessage('Saved successfully.'); await load();
    } catch(error) { setMessage(error instanceof Error?error.message:'Action failed.'); }
    finally { setBusy(false); }
  }
  async function createCourse(event:FormEvent) {
    event.preventDefault();
    await action({action:'create_course',code,title,description});
    setCode('');setTitle('');setDescription('');
  }

  return <main className="min-h-screen bg-obsidian px-5 py-12 text-white"><div className="mx-auto max-w-6xl">
    <p className="font-mono text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet · Academy</p>
    <h1 className="mt-3 text-4xl font-black uppercase">Learning workspace</h1>
    <p role="status" className="mt-3 text-sm text-neutral-400">{message}</p>
    {data.permissions.canManage&&<section className="mt-8 rounded-2xl border border-neonCyan/20 bg-white/[0.03] p-6">
      <h2 className="text-xl font-bold">Create a course</h2>
      <form onSubmit={createCourse} className="mt-4 grid gap-3 md:grid-cols-2">
        <input required minLength={2} maxLength={60} value={code} onChange={e=>setCode(e.target.value)} placeholder="Course code (e.g. RP-AI-01)" className="rounded-lg border border-white/15 bg-black/30 p-3 text-sm"/>
        <input required minLength={3} maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Course title" className="rounded-lg border border-white/15 bg-black/30 p-3 text-sm"/>
        <textarea value={description} onChange={e=>setDescription(e.target.value)} maxLength={5000} placeholder="Course description" className="rounded-lg border border-white/15 bg-black/30 p-3 text-sm md:col-span-2"/>
        <button disabled={busy} className="rounded-lg bg-marsRed px-5 py-3 text-sm font-bold disabled:opacity-50 md:col-span-2">Create draft course</button>
      </form>
    </section>}
    <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6">\n      <h2 className="text-xl font-bold">Cohorts and enrollment</h2>\n      {data.permissions.canManage&&<form onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget);void action({action:"create_cohort",name:String(fd.get("name")||""),capacity:Number(fd.get("capacity")||12)});e.currentTarget.reset();}} className="mt-4 flex flex-wrap gap-2">\n        <input name="name" required minLength={2} maxLength={120} placeholder="Cohort name" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/30 p-3 text-sm"/>\n        <input name="capacity" type="number" min="1" max="500" defaultValue="12" className="w-24 rounded-lg border border-white/15 bg-black/30 p-3 text-sm"/>\n        <button disabled={busy} className="rounded-lg bg-marsRed px-4 py-2 text-xs font-bold">Open cohort</button>\n      </form>}\n      <div className="mt-4 space-y-2">{data.cohorts.map(cohort=><div key={cohort.id} className="flex items-center justify-between gap-3 rounded-lg bg-black/20 p-3"><div><p className="text-sm font-medium">{cohort.name}</p><p className="text-xs text-neutral-500">{cohort.status} · {cohort.capacity} seats</p></div>{data.enrollments.some(enrollment=>enrollment.cohort_id===cohort.id&&enrollment.status!=="withdrawn")?<span className="text-xs text-neonCyan">Enrolled</span>:cohort.status==="open"?<button disabled={busy} onClick={()=>void action({action:"enroll",cohortId:cohort.id})} className="rounded-lg border border-neonCyan/30 px-3 py-2 text-xs">Join cohort</button>:null}</div>)}</div>\n      {data.cohorts.length===0&&<p className="mt-3 text-sm text-neutral-400">No open cohorts yet.</p>}\n    </section>\n    <section className="mt-8 space-y-5">
      {data.courses.map(course=><article key={course.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-xs text-neonCyan">{course.code} · {course.level}</p><h2 className="mt-2 text-2xl font-bold">{course.title}</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-400">{course.description}</p></div><span className="rounded-full border border-white/15 px-3 py-1 text-xs uppercase">{course.status}</span></div>
        {data.permissions.canManage&&course.status!=='published'&&<button disabled={busy} onClick={()=>void action({action:'publish_course',courseId:course.id,published:true})} className="mt-4 rounded-lg border border-neonCyan/40 px-4 py-2 text-xs font-bold">Publish course</button>}
        {data.permissions.canManage&&<form onSubmit={e=>{e.preventDefault();const value=moduleTitles[course.id]?.trim();if(value)void action({action:'create_module',courseId:course.id,title:value});setModuleTitles(v=>({...v,[course.id]:''}));}} className="mt-5 flex flex-wrap gap-2"><input value={moduleTitles[course.id]||''} onChange={e=>setModuleTitles(v=>({...v,[course.id]:e.target.value}))} placeholder="New module title" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/30 p-2 text-sm"/><button disabled={busy} className="rounded-lg border border-white/20 px-4 py-2 text-xs">Add module</button></form>}
        <div className="mt-5 space-y-4">{course.modules.map(module=><section key={module.id} className="rounded-xl border border-white/10 p-4"><h3 className="font-semibold">{module.title}</h3>{module.description&&<p className="mt-1 text-xs text-neutral-400">{module.description}</p>}
          {data.permissions.canManage&&<form onSubmit={e=>{e.preventDefault();const value=lessonTitles[module.id]?.trim();if(value)void action({action:'create_lesson',moduleId:module.id,title:value,lessonType:'reading',published:false});setLessonTitles(v=>({...v,[module.id]:''}));}} className="mt-3 flex flex-wrap gap-2"><input value={lessonTitles[module.id]||''} onChange={e=>setLessonTitles(v=>({...v,[module.id]:e.target.value}))} placeholder="New lesson title" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/30 p-2 text-xs"/><button disabled={busy} className="rounded-lg border border-white/20 px-3 py-2 text-xs">Add draft lesson</button></form>}
          <div className="mt-3 space-y-2">{module.lessons.map(lesson=><div key={lesson.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-black/20 p-3"><div><p className="text-sm font-medium">{lesson.title}</p><p className="mt-1 text-xs text-neutral-500">{lesson.lesson_type} · {lesson.estimated_minutes} min · {lesson.progress?.status||'Not started'}</p></div><div className="flex gap-2">{data.permissions.canManage&&!lesson.published&&<button disabled={busy} onClick={()=>void action({action:'publish_lesson',lessonId:lesson.id,published:true})} className="rounded-md border border-neonCyan/30 px-3 py-2 text-xs">Publish</button>}{lesson.published&&<button disabled={busy} onClick={()=>void action({action:'progress',lessonId:lesson.id,status:'completed'})} className="rounded-md bg-white/10 px-3 py-2 text-xs">Mark complete</button>}</div></div>)}</div>
        </section>)}</div>
      </article>)}
      {data.courses.length===0&&<div className="rounded-2xl border border-white/10 p-8 text-sm text-neutral-400">No published courses are available yet. Academy managers can create the first course after the database migrations are applied.</div>}
    </section>
  </div></main>;
}
