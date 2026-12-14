'use client';

import { useCallback, useEffect, useState } from 'react';

type Project = { id: string; title: string; payload: { description?: string; instructions?: string }; updated_at?: string; created_at?: string };

export default function AIProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/ai/projects', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load projects.');
      setProjects(Array.isArray(data.projects) ? data.projects : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Project service unavailable.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  function reset() { setTitle(''); setDescription(''); setInstructions(''); setEditing(null); setError(''); }

  async function save() {
    if (title.trim().length < 2 || saving) return;
    setSaving(true); setError('');
    try {
      const response = await fetch('/api/ai/projects', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editing || undefined, title, description, instructions }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save project.');
      reset(); await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save project.');
    } finally { setSaving(false); }
  }

  function edit(project: Project) {
    setEditing(project.id); setTitle(project.title);
    setDescription(project.payload?.description || '');
    setInstructions(project.payload?.instructions || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function remove(project: Project) {
    if (!window.confirm('Delete the project "' + project.title + '"? This cannot be undone.')) return;
    setError('');
    try {
      const response = await fetch('/api/ai/projects?id=' + encodeURIComponent(project.id), { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not delete project.');
      setProjects((current) => current.filter((item) => item.id !== project.id));
      if (editing === project.id) reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete project.');
    }
  }

  return (
    <main className="min-h-screen bg-[#080b12] px-5 py-10 text-white sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-cyan-300">RED PLANET AI WORKSPACE</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Projects</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">Keep work organised around a goal. Give each project its own brief, instructions and working context.</p></div>
          <a href="/ai" className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/5">← Back to AI chat</a>
        </div>

        <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-7">
          <div className="mb-5"><h2 className="text-lg font-semibold">{editing ? 'Edit project' : 'Create a project'}</h2><p className="mt-1 text-xs text-slate-500">Projects are private to your signed-in account.</p></div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-xs font-medium text-slate-400 md:col-span-2">Project name<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={180} placeholder="e.g. Launch a new business" className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none focus:border-cyan-300/40" /></label>
            <label className="text-xs font-medium text-slate-400">Project overview<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={4} placeholder="What are you trying to achieve?" className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none focus:border-cyan-300/40" /></label>
            <label className="text-xs font-medium text-slate-400">Instructions for this project<textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} maxLength={4000} rows={4} placeholder="Preferred approach, constraints, tone, sources or success criteria…" className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none focus:border-cyan-300/40" /></label>
          </div>
          {error && <p role="alert" className="mt-4 rounded-xl border border-rose-300/20 bg-rose-300/5 p-3 text-xs text-rose-200">{error}</p>}
          <div className="mt-5 flex flex-wrap gap-3"><button onClick={() => void save()} disabled={saving || title.trim().length < 2} className="rounded-xl bg-white px-5 py-3 text-xs font-semibold text-slate-950 hover:bg-cyan-100 disabled:opacity-40">{saving ? 'Saving…' : editing ? 'Save changes' : 'Create project'}</button>{editing && <button onClick={reset} className="rounded-xl border border-white/15 px-5 py-3 text-xs text-slate-300 hover:bg-white/5">Cancel</button>}</div>
        </section>

        <section className="mt-10">
          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Your projects</h2><button onClick={() => void refresh()} className="text-xs text-cyan-300 hover:text-white">Refresh</button></div>
          {loading && <p className="py-10 text-center text-xs text-slate-500">Loading your projects…</p>}
          {!loading && !projects.length && <div className="mt-4 rounded-2xl border border-dashed border-white/15 px-6 py-12 text-center"><p className="text-sm font-medium text-slate-300">Your project space is ready.</p><p className="mt-2 text-xs text-slate-500">Create your first project above to keep a goal and its instructions together.</p></div>}
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {projects.map((project) => <article key={project.id} className="rounded-2xl border border-white/10 bg-white/[0.025] p-5"><p className="text-[10px] uppercase tracking-wider text-cyan-300">AI project</p><h3 className="mt-2 text-base font-semibold">{project.title}</h3><p className="mt-2 line-clamp-3 whitespace-pre-wrap text-xs leading-6 text-slate-400">{project.payload?.description || 'No project overview added yet.'}</p>{project.payload?.instructions && <p className="mt-3 line-clamp-2 text-[11px] text-slate-500">Project instructions saved</p>}<div className="mt-5 flex gap-3 border-t border-white/5 pt-4"><a href={"/ai?project=" + encodeURIComponent(project.id)} className="text-xs font-medium text-cyan-300 hover:text-white">Open in AI ↗</a><button onClick={() => edit(project)} className="text-xs font-medium text-slate-300 hover:text-white">Edit</button><button onClick={() => void remove(project)} className="text-xs text-slate-500 hover:text-rose-300">Delete</button></div></article>)}
          </div>
        </section>
      </div>
    </main>
  );
}
