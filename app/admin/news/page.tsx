'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';

type Article = {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  category: string;
  published: boolean;
  published_at: string | null;
  editorial_rights_confirmed: boolean;
  editorial_rights_note: string | null;
  created_at: string;
  updated_at: string;
};

const CATEGORIES = ['MARS','GLOBAL','SYNDICATE','MARKETS','TECH'];

const EMPTY = {
  title: '',
  summary: '',
  url: '',
  source: '',
  category: 'GLOBAL',
  publish: false,
  editorialRightsConfirmed: false,
  editorialRightsNote: '',
};

export default function AdminNewsPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/news', { cache: 'no-store' });
      const data = await response.json();
      if (response.status === 401 || response.status === 403) {
        setAccessDenied(true);
        throw new Error(data.error || 'Administrator or editor access is required.');
      }
      if (!response.ok) throw new Error(data.error || 'Could not load the newsroom.');
      setAccessDenied(false);
      setArticles(Array.isArray(data.articles) ? data.articles : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the newsroom.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const response = await fetch('/api/admin/news', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, id: editingId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save this article.');
      setForm(EMPTY);
      setEditingId(null);
      setStatus(form.publish ? 'Article published.' : 'Draft saved privately in the newsroom.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this article.');
    } finally {
      setBusy(false);
    }
  }

  function edit(article: Article) {
    setEditingId(article.id);
    setForm({
      title: article.title,
      summary: article.summary,
      url: article.url,
      source: article.source,
      category: article.category,
      publish: article.published,
      editorialRightsConfirmed: article.editorial_rights_confirmed,
      editorialRightsNote: article.editorial_rights_note || '',
    });
    setStatus('');
    setError('');
  }

  async function remove(article: Article) {
    if (!window.confirm('Delete this news article permanently?')) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const response = await fetch('/api/admin/news', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: article.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not delete this article.');
      setArticles((current) => current.filter((item) => item.id !== article.id));
      if (editingId === article.id) {
        setEditingId(null);
        setForm(EMPTY);
      }
      setStatus('Article deleted.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete this article.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white md:px-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/control-center" className="text-sm text-neonCyan hover:text-white">← Control Center</Link>
        <p className="mt-8 text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet / Editorial Operations</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold md:text-5xl">Newsroom editor</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-400">Create, revise, publish or remove News articles. Every write is checked against the signed-in account’s database-backed editor or administrator role.</p>
          </div>
          <button type="button" disabled={loading} onClick={() => void load()} className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold disabled:opacity-50">{loading ? 'Refreshing…' : '↻ Refresh'}</button>
        </div>

        {error && <p role="alert" className="mt-5 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-300">{error}</p>}
        {status && <p role="status" className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-sm text-emerald-300">{status}</p>}

        {!accessDenied && <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:p-7">
          <h2 className="text-xl font-semibold">{editingId ? 'Edit article' : 'Create article'}</h2>
          <form onSubmit={save} className="mt-5 grid gap-4">
            <label className="block text-xs text-neutral-400">Headline
              <input required minLength={5} maxLength={220} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white"/>
            </label>
            <label className="block text-xs text-neutral-400">Summary
              <textarea required minLength={20} maxLength={1200} rows={4} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white"/>
            </label>
            <div className="grid gap-4 md:grid-cols-3">
              <label className="block text-xs text-neutral-400">Original source URL
                <input required type="url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white"/>
              </label>
              <label className="block text-xs text-neutral-400">Source / publisher
                <input required maxLength={160} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white"/>
              </label>
              <label className="block text-xs text-neutral-400">Category
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white">
                  {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </label>
            </div>
            <label className="block text-xs text-neutral-400">Rights / permission basis
              <textarea required minLength={10} maxLength={800} rows={2} value={form.editorialRightsNote} onChange={(e) => setForm({ ...form, editorialRightsNote: e.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white" placeholder="Describe why Red Planet may use this summary and source link."/>
            </label>
            <label className="flex items-start gap-3 text-xs text-neutral-300">
              <input type="checkbox" required checked={form.editorialRightsConfirmed} onChange={(e) => setForm({ ...form, editorialRightsConfirmed: e.target.checked })} className="mt-0.5"/>
              I confirm Red Planet has permission to use this summary and source link, and I have recorded the basis above.
            </label>
            <label className="flex items-start gap-3 text-xs text-neutral-300">
              <input type="checkbox" checked={form.publish} onChange={(e) => setForm({ ...form, publish: e.target.checked })} className="mt-0.5"/>
              Publish immediately (otherwise save as draft)
            </label>
            <div className="flex flex-wrap gap-3">
              <button disabled={busy} className="rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold disabled:opacity-50">{busy ? 'Saving…' : editingId ? 'Save changes' : 'Save article'}</button>
              {editingId && <button type="button" disabled={busy} onClick={() => { setEditingId(null); setForm(EMPTY); }} className="rounded-xl border border-white/15 px-5 py-3 text-sm disabled:opacity-50">Cancel edit</button>}
            </div>
            <p className="text-[11px] leading-5 text-neutral-500">Only the headline, summary and source are stored here. This does not represent a full article body or automatic external news ingestion. Confirm you have rights to republish or link to the source.</p>
          </form>
        </section>}

        {!accessDenied && <section className="mt-9">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="text-xl font-semibold">Editorial queue</h2><p className="mt-1 text-xs text-neutral-400">{articles.length} records</p></div>
          </div>
          {loading ? <p className="mt-4 text-sm text-neutral-400">Loading articles…</p> : (
            <div className="mt-4 space-y-3">
              {articles.map((article) => (
                <article key={article.id} className="rounded-2xl border border-white/10 bg-white/[0.025] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{article.title}</h3>
                        <span className={`rounded-full border px-2 py-1 text-[9px] uppercase ${article.published ? 'border-emerald-400/30 text-emerald-300' : 'border-amber-400/30 text-amber-300'}`}>{article.published ? 'Published' : 'Draft'}</span>
                        <span className="rounded-full border border-white/10 px-2 py-1 text-[9px] uppercase text-neutral-400">{article.category}</span>
                      </div>
                      <p className="mt-2 text-xs leading-5 text-neutral-400">{article.summary}</p>
                      <a href={article.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex text-xs text-neonCyan underline">{article.source} ↗</a>
                      <p className="mt-2 text-[10px] text-neutral-500">{article.editorial_rights_confirmed ? 'Rights basis recorded: ' + (article.editorial_rights_note || 'Yes') : 'Rights basis not yet recorded'}</p>
                    </div>
                    <div className="flex flex-shrink-0 gap-2">
                      <button type="button" disabled={busy} onClick={() => edit(article)} className="rounded-lg border border-white/15 px-3 py-2 text-[10px] font-bold uppercase disabled:opacity-40">Edit</button>
                      <button type="button" disabled={busy} onClick={() => void remove(article)} className="rounded-lg border border-red-400/30 px-3 py-2 text-[10px] font-bold uppercase text-red-300 disabled:opacity-40">Delete</button>
                    </div>
                  </div>
                </article>
              ))}
              {articles.length === 0 && <p className="rounded-2xl border border-white/10 p-6 text-sm text-neutral-400">No newsroom records yet. Create the first editorial draft above.</p>}
            </div>
          )}
        </section>}
      </div>
    </main>
  );
}
