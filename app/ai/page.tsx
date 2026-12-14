'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  provider?: string;
  mode?: string;
  sources?: Array<{ title: string; course_code?: string; url?: string }>;
};
type Conversation = { id: string; title: string; mode?: string; updated_at?: string };
type Attachment = { id: string; name: string; mimeType: string };

const WELCOME: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content: 'Hello. I’m Red Planet AI. I can help you reason through questions, explain complex topics, write and improve ideas, analyse documents, plan projects and work through follow-up questions. What would you like to explore?',
};
const PROMPTS = [
  { title: 'Understand something', detail: 'Explain a complex topic clearly, step by step.', prompt: 'Explain a complex topic to me step by step, with a practical example.' },
  { title: 'Build an idea', detail: 'Turn an early idea into an actionable plan.', prompt: 'Help me develop an idea into a practical plan. Ask me the important questions one at a time.' },
  { title: 'Write and create', detail: 'Draft, edit, brainstorm or improve content.', prompt: 'Help me create a strong first draft. Ask for any essential context you need.' },
  { title: 'Analyse a document', detail: 'Extract key points, risks and recommendations.', prompt: 'I want to analyse a document. Tell me what you can extract and how you will separate evidence from assumptions.' },
];

function prettyDate(value?: string) {
  if (!value) return 'Recent';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recent';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function RedPlanetAIPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [activeProject, setActiveProject] = useState<{id:string;title:string} | null>(null);
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [modelAvailable, setModelAvailable] = useState(false);
  const [researchMode, setResearchMode] = useState(false);
  const [mode, setMode] = useState<'model' | 'reference'>('model');
  const [error, setError] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const filteredConversations = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return conversations.filter((item) => !needle || item.title.toLowerCase().includes(needle));
  }, [conversations, query]);

  const loadConversations = useCallback(async () => {
    const response = await fetch('/api/ai/conversations', { cache: 'no-store' });
    if (!response.ok) return;
    const data = await response.json();
    setConversations(Array.isArray(data.conversations) ? data.conversations : []);
  }, []);

  const loadConversation = useCallback(async (id: string) => {
    setHistoryLoading(true);
    setError('');
    try {
      const response = await fetch('/api/ai/conversations/' + id + '/messages', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load this conversation.');
      const saved = Array.isArray(data.messages) ? data.messages.map((item: any) => ({
        id: String(item.id),
        role: item.role === 'user' ? 'user' : 'assistant',
        content: String(item.content || ''),
        provider: item.provider || undefined,
        sources: Array.isArray(item.metadata?.sources) ? item.metadata.sources : [],
        mode: item.provider === 'reference' ? 'offline_reference' : undefined,
      })) : [];
      setConversationId(id);
      setMessages(saved.length ? saved : [WELCOME]);
      setAttachments([]);
      setMobileSidebar(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load this conversation.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialise() {
      try {
        const projectId = new URLSearchParams(window.location.search).get('project');
        if (projectId) {
          const projectResponse = await fetch('/api/ai/projects?id=' + encodeURIComponent(projectId), { cache: 'no-store' });
          const projectData = await projectResponse.json();
          if (projectResponse.ok && projectData.project) setActiveProject({ id: projectData.project.id, title: projectData.project.title });
          else if (active) setError(projectData.error || 'The selected project could not be loaded.');
        }
        const sessionResponse = await fetch('/api/account/session', { cache: 'no-store' });
        const session = await sessionResponse.json();
        if (!active) return;
        const signedIn = session.authenticated === true;
        setAuthenticated(signedIn);
        setSessionReady(true);
        if (!signedIn) return;
        const [statusResponse, historyResponse] = await Promise.all([
          fetch('/api/chat/status', { cache: 'no-store' }),
          fetch('/api/ai/conversations', { cache: 'no-store' }),
        ]);
        if (!active) return;
        if (statusResponse.ok) {
          const status = await statusResponse.json();
          const providers = Array.isArray(status.providers) ? status.providers : [];
          setModelAvailable(providers.some((provider: any) => provider.configured === true));
          setMode(providers.some((provider: any) => provider.configured === true) ? 'model' : 'reference');
        }
        if (historyResponse.ok) {
          const data = await historyResponse.json();
          const items = Array.isArray(data.conversations) ? data.conversations : [];
          setConversations(items);
          if (items[0]?.id) await loadConversation(items[0].id);
        }
      } catch {
        if (active) setError('The AI workspace could not finish loading. Refresh and try again.');
      }
    }
    void initialise();
    return () => { active = false; };
  }, [loadConversation]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  function resizeInput() {
    const node = textareaRef.current;
    if (!node) return;
    node.style.height = 'auto';
    node.style.height = Math.min(node.scrollHeight, 180) + 'px';
  }

  async function newChat() {
    setConversationId(null);
    setMessages([WELCOME]);
    setAttachments([]);
    setInput('');
    setError('');
    setMobileSidebar(false);
    textareaRef.current?.focus();
  }

  async function sendMessage(textOverride?: string) {
    const prompt = (textOverride ?? input).trim();
    if (!prompt || loading || !authenticated) return;
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: 'user', content: prompt };
    const transcript = [...messages.filter((message) => message.id !== 'welcome'), userMessage];
    setMessages((current) => [...current, userMessage]);
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: transcript.map(({ role, content }) => ({ role, content })),
          allowExternalLLM: mode === 'model',
          researchMode,
          conversationId,
          attachmentIds: attachments.map((item) => item.id),
          projectId: activeProject?.id,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'The assistant could not answer this request.');
      if (typeof data.conversationId === 'string') setConversationId(data.conversationId);
      setMessages((current) => [...current, {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: String(data.reply || ''),
        provider: data.source,
        mode: data.mode,
        sources: Array.isArray(data.sources) ? data.sources : [],
      }]);
      setAttachments([]);
      setResearchMode(false);
      await loadConversations();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Connection failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function uploadFile(file?: File) {
    if (!file || !authenticated || uploading) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const mimeMap: Record<string, string> = { txt: 'text/plain', md: 'text/markdown', markdown: 'text/markdown', csv: 'text/csv', json: 'application/json' };
    const mime = file.type || mimeMap[ext] || '';
    if (!['text/plain', 'text/markdown', 'text/csv', 'application/json'].includes(mime)) {
      setError('This release supports TXT, Markdown, CSV and JSON files. PDF and image analysis are not enabled yet.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) { setError('Each file must be 5 MB or smaller.'); return; }
    setUploading(true); setError('');
    try {
      let activeId = conversationId;
      if (!activeId) {
        const created = await fetch('/api/ai/conversations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: file.name, mode }) });
        const createdData = await created.json();
        if (!created.ok) throw new Error(createdData.error || 'Could not create a conversation.');
        activeId = createdData.conversation.id;
        setConversationId(activeId);
      }
      const intentResponse = await fetch('/api/ai/attachments/upload-url', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: activeId, fileName: file.name, contentType: mime, size: file.size }),
      });
      const intent = await intentResponse.json();
      if (!intentResponse.ok) throw new Error(intent.error || 'Could not prepare the upload.');
      const uploadResponse = await fetch(intent.uploadUrl, { method: 'PUT', headers: { 'Content-Type': mime, 'x-upsert': 'false' }, body: file });
      if (!uploadResponse.ok) throw new Error('Private upload failed (' + uploadResponse.status + ').');
      const finalizeResponse = await fetch('/api/ai/attachments', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: activeId, objectPath: intent.objectPath, fileName: file.name, contentType: mime, size: file.size }),
      });
      const finalized = await finalizeResponse.json();
      if (!finalizeResponse.ok) throw new Error(finalized.error || 'Could not save file metadata.');
      setAttachments((current) => [...current, { id: finalized.attachment.id, name: finalized.attachment.original_filename, mimeType: finalized.attachment.mime_type }].slice(-3));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'File upload failed.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function copyMessage(value: string) {
    void navigator.clipboard?.writeText(value).catch(() => setError('Could not copy this response.'));
  }

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#080b12] text-white">
      <div className="mx-auto flex min-h-[calc(100vh-72px)] max-w-[1600px]">
        {mobileSidebar && <button aria-label="Close sidebar" onClick={() => setMobileSidebar(false)} className="fixed inset-0 z-30 bg-black/60 md:hidden" />}
        <aside className={`fixed inset-y-0 left-0 z-40 flex w-[290px] flex-col border-r border-white/10 bg-[#0c111b] p-4 transition-transform md:static md:z-auto md:translate-x-0 ${mobileSidebar ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="mb-7 flex items-center gap-3 px-2 pt-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-orange-400 text-sm font-black">R</div>
            <div><p className="text-sm font-semibold tracking-wide">RED PLANET</p><p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Intelligence workspace</p></div>
          </div>
          <button onClick={() => void newChat()} disabled={!authenticated} className="flex items-center justify-between rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3 text-left text-sm font-medium hover:bg-white/10 disabled:opacity-40">
            <span>＋ New chat</span><span className="text-xs text-slate-500">⌘ K</span>
          </button>
          <div className="mt-5">
            <label className="mb-2 block px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Search conversations</label>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a conversation" className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 text-xs outline-none placeholder:text-slate-600 focus:border-cyan-400/50" />
          </div>
          <div className="mt-6 min-h-0 flex-1 overflow-y-auto">
            <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Recent conversations</p>
            {!authenticated && sessionReady && <p className="px-2 py-3 text-xs leading-5 text-slate-500">Sign in to save and revisit private chats.</p>}
            {filteredConversations.map((item) => (
              <button key={item.id} onClick={() => void loadConversation(item.id)} className={`mb-1 w-full rounded-lg px-3 py-2.5 text-left transition hover:bg-white/[0.06] ${conversationId === item.id ? 'bg-white/[0.08] text-white' : 'text-slate-400'}`}>
                <span className="block truncate text-xs">{item.title || 'New conversation'}</span>
                <span className="mt-1 block text-[10px] text-slate-600">{prettyDate(item.updated_at)}</span>
              </button>
            ))}
            {authenticated && !filteredConversations.length && <p className="px-2 py-3 text-xs text-slate-600">Your conversations will appear here.</p>}
          </div>
          <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.025] p-3">
            <p className="text-xs font-medium text-slate-300">Knowledge & privacy</p>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">Private chat history is tied to your signed-in account. Internal RED PLANET answers use approved knowledge sources when available.</p>
          </div>
          <a href="/ai/projects" className="mt-3 flex items-center justify-between rounded-lg px-3 py-2 text-xs text-slate-400 hover:bg-white/[0.05] hover:text-white"><span>Projects</span><span>↗</span></a>
          <a href="/ai-jobs" className="mt-1 flex items-center justify-between rounded-lg px-3 py-2 text-xs text-slate-400 hover:bg-white/[0.05] hover:text-white"><span>AI work marketplace</span><span>↗</span></a>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-[#080b12]/90 px-4 py-3 backdrop-blur-xl sm:px-7">
            <div className="flex items-center gap-3">
              <button onClick={() => setMobileSidebar(true)} className="rounded-lg border border-white/10 px-2.5 py-2 text-sm text-slate-300 md:hidden" aria-label="Open sidebar">☰</button>
              <div><h1 className="text-sm font-semibold tracking-wide">Red Planet AI</h1><p className="text-[10px] text-slate-500">Ask, explore, create and solve</p></div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`hidden rounded-full border px-2.5 py-1 text-[10px] sm:inline-flex ${mode === 'model' ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-300' : 'border-amber-400/20 bg-amber-400/5 text-amber-200'}`}>{mode === 'model' ? 'AI model' : 'Reference only'}</span>
              <select aria-label="AI response mode" value={mode} onChange={(event) => setMode(event.target.value as 'model' | 'reference')} className="rounded-lg border border-white/10 bg-[#111827] px-2.5 py-2 text-xs text-slate-300 outline-none">
                <option value="model" disabled={!modelAvailable}>AI model</option><option value="reference">Reference only</option>
              </select>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-8">
            <div className="mx-auto max-w-3xl">
              {activeProject && <div className="mb-5 flex items-center justify-between rounded-xl border border-cyan-300/20 bg-cyan-300/[0.04] px-4 py-3"><div><p className="text-[10px] uppercase tracking-wider text-cyan-300">Working in project</p><p className="mt-1 text-sm font-medium text-slate-100">{activeProject.title}</p></div><a href="/ai/projects" className="text-xs text-slate-400 hover:text-white">Manage</a></div>}
              {historyLoading && <p className="mb-4 text-center text-xs text-slate-500">Loading conversation…</p>}
              {messages.length === 1 && messages[0]?.id === 'welcome' ? (
                <div className="flex min-h-[58vh] flex-col justify-center">
                  <div className="mb-8 text-center">
                    <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500/20 to-cyan-400/20 text-2xl">✦</div>
                    <p className="text-xs font-medium uppercase tracking-[0.22em] text-cyan-300">RED PLANET INTELLIGENCE</p>
                    <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">What can I help you with?</h2>
                    <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-400">Ask a question, explore an idea, learn something new or work through a challenge. You can ask follow-up questions naturally.</p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {PROMPTS.map((item) => <button key={item.title} onClick={() => void sendMessage(item.prompt)} disabled={!authenticated || loading} className="rounded-2xl border border-white/10 bg-white/[0.025] p-4 text-left transition hover:border-cyan-300/30 hover:bg-white/[0.045] disabled:opacity-40"><span className="block text-sm font-semibold">{item.title}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{item.detail}</span></button>)}
                  </div>
                </div>
              ) : (
                <div className="space-y-8 pb-8">
                  {messages.filter((message) => message.id !== 'welcome').map((message) => (
                    <article key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}>
                      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${message.role === 'assistant' ? 'bg-gradient-to-br from-rose-500 to-orange-400' : 'bg-slate-700'}`}>{message.role === 'assistant' ? 'R' : 'You'}</div>
                      <div className={`min-w-0 max-w-[88%] rounded-2xl px-4 py-3.5 ${message.role === 'user' ? 'bg-[#202b3b]' : 'bg-white/[0.035]'}`}>
                        <div className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-200">{message.content}</div>
                        {message.sources?.length ? <div className="mt-4 border-t border-white/10 pt-3"><p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-cyan-300">Sources</p>{message.sources.map((source) => <p key={(source.url || source.course_code || '') + source.title} className="mb-1 text-xs text-slate-500">{source.url ? <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline decoration-cyan-300/30 underline-offset-2 hover:text-white">{source.title} ↗</a> : <span>{source.course_code ? source.course_code + ' · ' : ''}{source.title}</span>}</p>)}</div> : null}
                        {message.role === 'assistant' && <div className="mt-3 flex items-center gap-3 text-[10px] text-slate-600"><span>{message.provider || message.mode || 'Red Planet AI'}</span><button onClick={() => copyMessage(message.content)} className="hover:text-slate-300">Copy response</button></div>}
                      </div>
                    </article>
                  ))}
                  {loading && <div className="flex gap-3"><div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-orange-400 text-xs font-bold">R</div><div className="rounded-2xl bg-white/[0.035] px-4 py-3.5 text-sm text-slate-400">Thinking through your request…</div></div>}
                  <div ref={bottomRef} />
                </div>
              )}
              {!authenticated && sessionReady && <div className="mt-6 rounded-xl border border-amber-300/20 bg-amber-300/5 p-4 text-center text-xs text-amber-100">Sign in to start conversations and save your history.</div>}
              {error && <div role="alert" className="mt-5 rounded-xl border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-200">{error}</div>}
            </div>
          </div>

          <div className="border-t border-white/10 bg-[#080b12] px-4 py-4 sm:px-8">
            <div className="mx-auto max-w-3xl">
              {attachments.length > 0 && <div className="mb-2 flex flex-wrap gap-2">{attachments.map((file) => <span key={file.id} className="rounded-lg border border-cyan-300/20 bg-cyan-300/5 px-2.5 py-1.5 text-[11px] text-cyan-100">{file.name}<button className="ml-2 text-slate-500 hover:text-white" onClick={() => setAttachments((items) => items.filter((item) => item.id !== file.id))} aria-label={'Remove ' + file.name}>×</button></span>)}</div>}
              {uploading && <p className="mb-2 text-[11px] text-slate-500">Uploading privately…</p>}
              <div className="rounded-2xl border border-white/15 bg-[#111827] p-2 shadow-2xl focus-within:border-cyan-300/40">
                <textarea ref={textareaRef} value={input} onChange={(event) => { setInput(event.target.value); resizeInput(); }} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendMessage(); } }} placeholder={authenticated ? 'Message Red Planet AI…' : 'Sign in to use Red Planet AI'} rows={1} disabled={!authenticated || loading} className="max-h-[180px] min-h-[48px] w-full resize-none bg-transparent px-3 py-3 text-sm leading-6 text-white outline-none placeholder:text-slate-600 disabled:opacity-50" />
                <div className="flex items-center justify-between px-2 pb-1">
                  <div className="flex items-center gap-2">
                    <button onClick={() => fileRef.current?.click()} disabled={!authenticated || uploading || loading} className="rounded-lg px-2.5 py-2 text-xs text-slate-400 hover:bg-white/5 hover:text-white disabled:opacity-40">＋ Attach</button>
                    <button type="button" aria-pressed={researchMode} title="Use live web search and return source links. This uses your AI model allowance." onClick={() => setResearchMode((current) => !current)} disabled={!authenticated || !modelAvailable || mode !== 'model' || loading} className={`rounded-lg border px-2.5 py-2 text-xs transition disabled:opacity-40 ${researchMode ? 'border-cyan-300/40 bg-cyan-300/10 text-cyan-200' : 'border-white/10 text-slate-400 hover:bg-white/5 hover:text-white'}`}>⌕ Web research {researchMode ? 'On' : ''}</button>
                    <input ref={fileRef} type="file" accept=".txt,.md,.markdown,.csv,.json,text/plain,text/markdown,text/csv,application/json" className="hidden" onChange={(event) => void uploadFile(event.target.files?.[0])} />
                    <span className="hidden text-[10px] text-slate-600 sm:inline">TXT · MD · CSV · JSON · max 5 MB</span>
                  </div>
                  <button onClick={() => void sendMessage()} disabled={!input.trim() || !authenticated || loading} className="rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-30">{loading ? 'Working…' : 'Send ↑'}</button>
                </div>
              </div>
              <p className="mt-2 text-center text-[10px] text-slate-600">AI can make mistakes. Verify important information. Do not share passwords, API keys or sensitive personal data.</p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
