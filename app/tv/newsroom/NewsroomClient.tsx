'use client';

import { useEffect, useState } from 'react';

type Article = { id:string; title:string; slug:string; category:string; summary:string; status:string; created_at:string };
const categories = ['music','red_planet','collaborations','football','world','technology','culture'];

export default function NewsroomClient() {
  const [articles,setArticles] = useState<Article[]>([]);
  const [message,setMessage] = useState('Loading newsroom…');
  const [busy,setBusy] = useState(false);
  const [title,setTitle] = useState('');
  const [slug,setSlug] = useState('');
  const [category,setCategory] = useState('red_planet');
  const [summary,setSummary] = useState('');
  const [body,setBody] = useState('');

  async function load() {
    try {
      const response = await fetch('/api/tv/newsroom',{cache:'no-store'});
      const data = await response.json();
      if(!response.ok) throw new Error(data.error || 'Newsroom could not be loaded.');
      setArticles(data.articles || []); setMessage('');
    } catch(e) { setMessage(e instanceof Error ? e.message : 'Newsroom could not be loaded.'); }
  }
  useEffect(()=>{ void load(); },[]);

  async function save(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage('Saving private draft…');
    try {
      const response=await fetch('/api/tv/newsroom',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title,slug,category,summary,body})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error || 'Draft could not be saved.');
      setTitle('');setSlug('');setSummary('');setBody('');setMessage('Draft saved. It is not public until an editor publishes it.');await load();
    } catch(e) {setMessage(e instanceof Error?e.message:'Draft could not be saved.');}
    finally {setBusy(false);}
  }
  async function publish(id:string) {
    if(!window.confirm('Publish this story to the public RED PLANET TV feed?')) return;
    setBusy(true);
    try {
      const response=await fetch('/api/tv/newsroom',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,action:'publish'})});
      const data=await response.json(); if(!response.ok) throw new Error(data.error||'Publish was rejected.');
      setMessage('Story published.'); await load();
    } catch(e) {setMessage(e instanceof Error?e.message:'Publish was rejected.');}
    finally {setBusy(false);}
  }

  return <div className="space-y-8">
    <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6 space-y-4">
      <div><p className="text-xs uppercase tracking-widest text-neonCyan">Editorial desk</p><h2 className="text-2xl font-bold text-white">Create a TV story</h2><p className="text-sm text-neutral-400">Stories are saved as private drafts. An editor must review and publish them.</p></div>
      <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
        <label className="space-y-1 text-sm text-neutral-300">Headline<input required minLength={5} maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} className="w-full rounded-lg border border-white/15 bg-black/30 p-3 text-white"/></label>
        <label className="space-y-1 text-sm text-neutral-300">URL slug<input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={slug} onChange={e=>setSlug(e.target.value)} className="w-full rounded-lg border border-white/15 bg-black/30 p-3 text-white"/></label>
        <label className="space-y-1 text-sm text-neutral-300">Category<select value={category} onChange={e=>setCategory(e.target.value)} className="w-full rounded-lg border border-white/15 bg-black/30 p-3 text-white">{categories.map(x=><option key={x} value={x}>{x.replace('_',' ')}</option>)}</select></label>
        <label className="space-y-1 text-sm text-neutral-300 md:col-span-2">Summary<textarea required minLength={20} maxLength={500} rows={2} value={summary} onChange={e=>setSummary(e.target.value)} className="w-full rounded-lg border border-white/15 bg-black/30 p-3 text-white"/></label>
        <label className="space-y-1 text-sm text-neutral-300 md:col-span-2">Story body<textarea required minLength={50} maxLength={30000} rows={8} value={body} onChange={e=>setBody(e.target.value)} className="w-full rounded-lg border border-white/15 bg-black/30 p-3 text-white"/></label>
        <div className="md:col-span-2"><button disabled={busy} className="rounded-lg bg-marsRed px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy?'Working…':'Save private draft'}</button></div>
      </form>
    </section>
    <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold text-white">Editorial queue</h2><button onClick={()=>void load()} className="rounded-lg border border-white/20 px-3 py-2 text-sm text-white">Refresh</button></div>
      {message?<p className="text-sm text-amber-200">{message}</p>:null}
      {articles.length===0?<p className="text-sm text-neutral-400">No newsroom stories are available to this role yet.</p>:<div className="space-y-3">{articles.map(article=><article key={article.id} className="flex flex-col gap-3 rounded-xl border border-white/10 p-4 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-semibold text-white">{article.title}</h3><p className="text-xs text-neutral-500">{article.category} · {article.slug}</p><p className="mt-1 text-sm text-neutral-400">{article.summary}</p><p className="mt-2 text-xs uppercase tracking-wider text-amber-200">{article.status}</p></div>{article.status==='approved'||article.status==='in_review'?<button disabled={busy} onClick={()=>void publish(article.id)} className="rounded-lg bg-marsRed px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Publish</button>:null}</article>)}</div>}
    </section>
    <section className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm leading-6 text-neutral-300">Video uploads and channel/program scheduling remain a separate protected workflow. This newsroom currently manages editorial stories only; it does not claim that TV video ingest or live streaming is connected.</section>
  </div>;
}
