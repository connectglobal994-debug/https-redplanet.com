// app/ai/page.tsx
//
// Red Planet chat workspace: authorized conversation storage and explicit model consent.

'use client';

import { useState, useRef, useEffect } from 'react';
import VoiceRecorder from '@/components/ai/VoiceRecorder';
import { normalizedMime, isMediaMime, attachmentValid } from '@/lib/aiAttachments';
import { type AnswerDepth, type ModelAccess } from '@/lib/aiModelAccess';

type Message = { id: string; role: 'user' | 'assistant'; content: string; mode?: string; provider?: string; sources?: Array<{ title: string; course_code: string }> };
type AttachedFile = { id: string; name: string; mimeType: string };

type AIProvider = { id: string; name: string; configured: boolean };
type Conversation = {id:string;title:string;mode?:string};
type SavedMessage = {id:string;role:'user'|'assistant';content:string;provider?:string;metadata?:{sources?:Array<{title:string;course_code:string}>}};
const CAREER_PROMPT = 'Act as a career preparation coach. Ask me what kind of work I want and what skills I actually have. Suggest a realistic learning plan and interview practice. Do not invent qualifications, guarantee a job, or submit any application.';
const SUGGESTIONS=[{label:'Career coach',prompt:CAREER_PROMPT},{label:'Research',prompt:'Help me plan research on a topic, with clear questions and sources to verify.'},{label:'Creative',prompt:'Help me draft an original creative campaign brief for Red Planet.'},{label:'Engineering',prompt:'Help me create a deployment acceptance checklist for a web application.'},{label:'Learning',prompt:'Explain the next steps in learning automation and AI engineering.'}];

const INITIAL_MESSAGES: Message[] = [{id:'m1',role:'assistant',content:"What would you like to work on?"}];

export default function RedPlanetAIPage() {
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<AttachedFile[]>([]);
  const [mediaAvailable,setMediaAvailable]=useState(false);
  const [mediaConsent,setMediaConsent]=useState(false);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [attachmentMessage, setAttachmentMessage] = useState('');
  const [aiMode, setAiMode] = useState<'reference' | 'model'>('reference');
  const [providers, setProviders] = useState<AIProvider[]>([]);
  const [modelAvailable,setModelAvailable]=useState(false);
  const [activeProvider,setActiveProvider]=useState<string|null>(null);
  const [usage,setUsage]=useState<ModelAccess|null>(null);
  const [depth,setDepth]=useState<AnswerDepth>('balanced');
  const [conversations,setConversations]=useState<Conversation[]>([]);
  const [historyBusy,setHistoryBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [error, setError] = useState<string | null>(null);
  const [accountId,setAccountId]=useState('');
  const [pinned,setPinned]=useState<string[]>([]);
  const [chatSearch,setChatSearch]=useState('');
  const [libraryOpen,setLibraryOpen]=useState(false);
  const [navigationOpen,setNavigationOpen]=useState(false);
  const inputRef=useRef<HTMLTextAreaElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const feed=feedRef.current;
    if(feed)feed.scrollTo({top:feed.scrollHeight,behavior:'smooth'});
  }, [messages, loading]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch('/api/account/session', { cache: 'no-store' });
        if(!response.ok)throw Error('Could not check account session.');
        const session = await response.json();
        if (!active) return;
        const signedIn = session.authenticated === true;
        setAuthenticated(signedIn);
        setSessionReady(true);
        if (window.location.hash === '#career-coach') setInput(previous => previous || CAREER_PROMPT);
        if (window.location.hash === '#math') setInput('Solve 2x + 3 = 11');
        if (window.location.hash === '#academy') setInput('Help me study the Red Planet operating standards. Explain one concept, then ask me a practice question.');
        if (!signedIn) {
          return;
        }

        setHistoryBusy(true);
        const [identityResponse, providerResponse, conversationsResponse] = await Promise.all([
          fetch('/api/account/identity', { cache: 'no-store' }),
          fetch('/api/chat/status', { cache: 'no-store' }),
          fetch('/api/ai/conversations', { cache: 'no-store' }),
        ]);
        if (!active) return;
        if (identityResponse.ok) {
          const identity=await identityResponse.json();
          if(typeof identity.user?.id==='string'){
            const id=identity.user.id;setAccountId(id);
            try {const saved=JSON.parse(localStorage.getItem('rp-ai-pins:'+id)||'[]');if(Array.isArray(saved))setPinned(saved.filter(x=>typeof x==='string'));}catch{}
          }
        }
        if (providerResponse.ok) {
          const providerData=await providerResponse.json() as {providers?:AIProvider[];modelModeAvailable?:boolean;mediaModeAvailable?:boolean;activeProvider?:string;usage?:ModelAccess};
          setProviders(Array.isArray(providerData.providers)?providerData.providers:[]);
          setModelAvailable(providerData.modelModeAvailable===true);
          setMediaAvailable(providerData.mediaModeAvailable===true);
          setActiveProvider(providerData.activeProvider??null);
          setUsage(providerData.usage??null);
        }
        if (conversationsResponse.ok) {
          const conversationData = await conversationsResponse.json() as { conversations?: Conversation[] };
          const savedChats=Array.isArray(conversationData.conversations)?conversationData.conversations:[];
          setConversations(savedChats);
          const latest=savedChats[0];
          if (latest?.id) {
            setConversationId(latest.id);
            // Opening a saved chat never silently restores consent to external model calls.
            const historyResponse = await fetch('/api/ai/conversations/' + latest.id + '/messages', { cache: 'no-store' });
            if (!active) return;
            if (historyResponse.ok) {
              const history = await historyResponse.json() as { messages?: Array<{ id: string; role: 'user' | 'assistant'; content: string; provider?: string; metadata?: { sources?: Array<{ title: string; course_code: string }> } }> };
              const saved = Array.isArray(history.messages) ? history.messages.map((item) => ({
                id: item.id,
                role: item.role,
                content: item.content,
                provider: item.provider,
                sources: item.metadata?.sources || [],
              })) : [];
              setMessages([...INITIAL_MESSAGES, ...saved]);
            }
          }
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Workspace unavailable.');
      } finally {
        if (active) {setSessionReady(true);setHistoryBusy(false);}
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  const hasMedia=attachments.some(a=>isMediaMime(a.mimeType));
  const mediaBlocked=hasMedia&&aiMode==='model'&&(!mediaAvailable||!mediaConsent);
  async function sendMessage() {
    const trimmed = input.trim() || (attachments.length ? (aiMode==='model'&&hasMedia ? 'Transcribe or describe the attached media and answer any question in it.' : 'Review the attached file.') : '');
    if (!trimmed || mediaBlocked || loading || historyBusy || attachmentBusy || !sessionReady || !authenticated || (aiMode==='model'&&!modelAvailable)) return;

    const userMsg: Message = { id: crypto.randomUUID(), role: 'user', content: trimmed };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    setError(null);
    setNotice('');

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({messages:nextMessages.filter(m=>m.id!=='m1').slice(-20).map(m=>({role:m.role,content:m.role==='user'?m.content.slice(0,8000):m.content.slice(0,20000)})),allowExternalLLM:aiMode==='model',allowMediaProcessing:mediaConsent&&aiMode==='model',answerDepth:depth,conversationId,attachmentIds:attachments.map(item=>item.id)}),
      });

      const data = await res.json();

      if(typeof data.conversationId==='string')setConversationId(data.conversationId);
      if(data.usage)setUsage(data.usage);
      if(!res.ok){setError(data.error??'The assistant could not respond.');setNotice('Review the saved chat before retrying a model request.');return;}
      if(typeof data.reply!=='string')throw new Error('Invalid assistant answer');
      setNotice([data.saved===false?'This answer could not be completely saved; copy it if needed.':'',data.contextLimited?'Some earlier context or excerpts were shortened to fit your plan.':'',data.outputLimited?'The answer reached the output allowance. Ask a follow-up to continue.':''].filter(Boolean).join(' '));
      void refreshConversations();
      setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: 'assistant', content: data.reply, mode: data.mode, provider: data.source, sources: Array.isArray(data.sources) ? data.sources : [] }]);
      setAttachments([]);setMediaConsent(false);
      setAttachmentMessage('');
    } catch {
      setError('Could not reach Red Planet. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  async function refreshConversations(){
    try{const r=await fetch('/api/ai/conversations',{cache:'no-store'});if(r.ok){const d=await r.json();if(Array.isArray(d.conversations))setConversations(d.conversations);}}catch{}
  }
  async function openConversation(id:string){
    if(!id||loading||historyBusy||attachmentBusy)return;
    setHistoryBusy(true);setError(null);setNotice('');
    try{
      const r=await fetch('/api/ai/conversations/'+encodeURIComponent(id)+'/messages',{cache:'no-store'});
      const d=await r.json() as {messages?:SavedMessage[];error?:string};
      if(!r.ok||!Array.isArray(d.messages))throw new Error(d.error||'Could not load conversation.');
      setNavigationOpen(false);setConversationId(id);setMessages([...INITIAL_MESSAGES,...d.messages.map(m=>({...m,sources:m.metadata?.sources||[]}))]);setAiMode('reference');setAttachments([]);setMediaConsent(false);setAttachmentMessage('');setInput('');
    }catch(cause){setError(cause instanceof Error?cause.message:'Could not load conversation.');}finally{setHistoryBusy(false);}
  }
  function exportConversation(){
    const content=messages.filter(m=>m.id!=='m1').map(m=>m.role.toUpperCase()+'\n'+m.content).join('\n\n---\n\n');
    const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='red-planet-conversation.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('Conversation export prepared.');
  }
  async function copyAnswer(content:string){try{await navigator.clipboard.writeText(content);setNotice('Answer copied.');}catch{setNotice('Clipboard is unavailable; select the answer text to copy.');}}
  function startNewConversation() {
    if(!authenticated||loading||historyBusy||attachmentBusy)return;
    setNavigationOpen(false);setConversationId(null);setMessages(INITIAL_MESSAGES);setAttachments([]);setMediaConsent(false);
    setError(null);setInput('');setAttachmentMessage('');setNotice('');setAiMode('reference');inputRef.current?.focus();
  }
  function togglePin(id:string){
    if(!accountId)return;
    const next=pinned.includes(id)?pinned.filter(p=>p!==id):[id,...pinned];
    try {localStorage.setItem('rp-ai-pins:'+accountId,JSON.stringify(next));setPinned(next);}catch{setNotice('Device pin storage is unavailable.');}
  }
  async function uploadAttachment(file: File) {
    if (!authenticated || attachmentBusy || loading || historyBusy) return;
    setAttachmentBusy(true);
    setAttachmentMessage('Preparing private upload…');
    setError(null);
    try {
      const extension = file.name.split('.').pop()?.toLowerCase() || '';
      const inferredMime: Record<string, string> = {
        txt: 'text/plain', md: 'text/markdown', markdown: 'text/markdown', csv: 'text/csv', json: 'application/json', mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',mp4:'video/mp4',webm:'video/webm',
      };
      const contentType = normalizedMime(file.type || inferredMime[extension] || '');
      if (!attachmentValid(file.name,contentType,file.size)) throw new Error('Choose supported text, audio up to 2 MB or video up to 6 MB.');
      if(isMediaMime(contentType)&&hasMedia)throw new Error('Attach one audio or video clip per message.');
      setMediaConsent(false);
      let activeConversationId = conversationId;
      if (!activeConversationId) {
        const created = await fetch('/api/ai/conversations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: 'New conversation', mode: aiMode }),
        });
        const createdData = await created.json();
        if (!created.ok) throw new Error(createdData.error || 'Could not prepare conversation storage.');
        activeConversationId = createdData.conversation.id;
        setConversationId(activeConversationId);
      }
      const intentResponse = await fetch('/api/ai/attachments/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: activeConversationId,
          fileName: file.name,
          contentType,
          size: file.size,
        }),
      });
      const intent = await intentResponse.json();
      if (!intentResponse.ok) throw new Error(intent.error || 'Could not prepare file upload.');
      const uploadResponse = await fetch(intent.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType, 'x-upsert': 'false' },
        body: file,
      });
      if (!uploadResponse.ok) throw new Error('Private file upload failed (' + uploadResponse.status + ').');
      const finalizeResponse = await fetch('/api/ai/attachments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: activeConversationId,
          objectPath: intent.objectPath,
          fileName: file.name,
          contentType,
          size: file.size,
        }),
      });
      const finalized = await finalizeResponse.json();
      if (!finalizeResponse.ok) throw new Error(finalized.error || 'Could not save attachment metadata.');
      const attachment = finalized.attachment as { id: string; original_filename: string; mime_type: string };
      setAttachments((current) => [...current, { id: attachment.id, name: attachment.original_filename, mimeType: attachment.mime_type }].slice(-3));
      setAttachmentMessage('Saved privately: ' + attachment.original_filename + '. Add a question or send the attachment. Media analysis requires an enabled provider and your consent.');
    } catch (cause) {
      setAttachmentMessage('');
      setError(cause instanceof Error ? cause.message : 'Could not upload this file.');
    } finally {
      setAttachmentBusy(false);
    }
  }

  const visibleChats=conversations.filter(c=>c.title.toLowerCase().includes(chatSearch.trim().toLowerCase())).sort((a,b)=>Number(pinned.includes(b.id))-Number(pinned.includes(a.id)));
  return <main className="mx-auto w-full max-w-[1600px] px-3 py-4 sm:px-6 pb-28">
    <div className="mb-3 flex items-center justify-between gap-3 lg:hidden"><button type="button" aria-expanded={navigationOpen} aria-controls="ai-chat-navigation" onClick={()=>setNavigationOpen(v=>!v)} className="rounded-lg border border-white/15 px-3 py-2 text-sm">{navigationOpen?'Close chats':'☰ Chats & projects'}</button><button type="button" disabled={!authenticated||loading||historyBusy||attachmentBusy} onClick={startNewConversation} className="rounded-lg border border-white/15 px-3 py-2 text-sm font-semibold disabled:opacity-40">+ New chat</button></div>
    <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside id="ai-chat-navigation" aria-label="Chat navigation" className={(navigationOpen?'block':'hidden')+' lg:block rounded-2xl border border-white/10 bg-[#11131b] p-4 lg:self-start lg:sticky lg:top-4'}>
        <a href="/ai" className="text-lg font-bold">Red Planet <span className="text-marsRed">AI</span></a>
        <button type="button" disabled={!authenticated||loading||historyBusy||attachmentBusy} onClick={startNewConversation} className="mt-5 w-full rounded-xl bg-marsRed px-4 py-3 text-left font-semibold disabled:opacity-40">+ New chat</button>
        <nav className="mt-5 space-y-1 text-sm">
          {[['Projects & research','/research'],['Knowledge & training','/academy'],['Career coach','/jobs'],['News & media','/news'],['TV / RNN','/tv'],['Automation desk','/automations']].map(([title,href])=><a key={href} href={href} className="block rounded-lg px-3 py-2 text-neutral-300 hover:bg-white/10">{title} ↗</a>)}
        </nav>
        <div className="mt-6 border-t border-white/10 pt-4"><label className="text-xs font-bold text-neutral-400" htmlFor="chat-search">Saved conversations</label>
          <input id="chat-search" value={chatSearch} onChange={e=>setChatSearch(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 p-2 text-sm" placeholder="Search chats"/>
          <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">{visibleChats.map(c=><div key={c.id} className={'flex items-center rounded-lg '+(conversationId===c.id?'bg-white/10':'hover:bg-white/5')}><button type="button" disabled={loading||historyBusy||attachmentBusy} onClick={()=>void openConversation(c.id)} className="min-w-0 flex-1 truncate px-2 py-2 text-left text-sm disabled:opacity-40">{c.title||'New chat'}</button><button type="button" disabled={!accountId} aria-label={(pinned.includes(c.id)?'Unpin ':'Pin ')+c.title} aria-pressed={pinned.includes(c.id)} onClick={()=>togglePin(c.id)} className="px-2 py-2 text-lg text-amber-200 disabled:opacity-40">{pinned.includes(c.id)?'★':'☆'}</button></div>)}
          {!visibleChats.length&&<p className="py-2 text-xs text-neutral-500">{authenticated?'No matching conversations.':'Sign in to see your chats.'}</p>}</div>
          <p className="mt-2 text-xs text-neutral-500">Chats are saved to your account. Pins are kept on this device.</p>
        </div>
        <div className="mt-5 border-t border-white/10 pt-4"><a href="/account" className="block rounded-lg px-3 py-2 text-sm hover:bg-white/10">{authenticated?'Account settings':'Sign in / Create account'}</a><a href="/membership" className="block rounded-lg px-3 py-2 text-sm font-semibold text-neonCyan hover:bg-white/10">Plans & billing →</a></div>
      </aside>
      <section id="assistant" className="min-w-0 space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold">Red Planet Assistant</h1><p className="mt-1 text-sm text-neutral-400">{!sessionReady?'Checking access…':!authenticated?'Sign in to start a conversation':modelAvailable?'Quick answers or a connected model':'Calculations and Academy references · model connection pending'}</p></div>
          <div className="flex flex-wrap items-center gap-2 text-sm"><button type="button" aria-pressed={aiMode==='reference'} disabled={loading||historyBusy} onClick={()=>{setAiMode('reference');setMediaConsent(false);}} className={'rounded-lg border border-white/10 px-3 py-2 '+(aiMode==='reference'?'bg-white/10':'')}>Quick answers</button><button type="button" aria-pressed={aiMode==='model'} disabled={!modelAvailable||loading||historyBusy} onClick={()=>setAiMode('model')} className={'rounded-lg border border-white/10 px-3 py-2 disabled:opacity-40 '+(aiMode==='model'?'bg-neonCyan/15 text-neonCyan':'')}>Model answers</button></div>
        </header>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 p-3 text-xs text-neutral-400">
          <span>{usage?(usage.tier==='basic'?'Recommended':usage.tier==='pro'?'Pro':'Free')+' · '+Math.max(0,usage.dayLimit-usage.dayUsed)+' / '+usage.dayLimit+' requests left today':'Usage not verified'}</span>
          {modelAvailable&&<span>{providers.find(p=>p.id===activeProvider)?.name||'Model configured'}</span>}
          <label className="sm:ml-auto">Answer style <select value={depth} disabled={loading||aiMode!=='model'} onChange={e=>setDepth(e.target.value as AnswerDepth)} className="rounded-lg border border-white/10 bg-obsidian p-2 text-white"><option value="concise">Concise</option><option value="balanced">Balanced</option><option value="detailed">Detailed</option></select></label>
          <button type="button" disabled={messages.length<2||loading||historyBusy} onClick={exportConversation} className="rounded-lg border border-white/10 px-3 py-2 disabled:opacity-40">Export</button>
        </div>
        {notice&&<p role="status" className="text-xs text-neonCyan">{notice}</p>}
        <div className="rounded-3xl border border-white/10 overflow-hidden flex flex-col bg-[#10121b] h-[min(770px,76vh)] min-h-[490px]">
          
          {/* Chat Feed */}
          <div ref={feedRef} role="log" aria-live="polite" aria-label="Conversation" className="flex-1 overflow-y-auto px-4 py-5 sm:px-8 space-y-6">
            {messages.length===1&&<div className="mx-auto flex h-full min-h-48 max-w-xl flex-col items-center justify-center gap-5 text-center"><div className="grid h-12 w-12 place-items-center rounded-2xl border border-marsRed/30 bg-marsRed/10 text-xl text-marsRed">✦</div><h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">{INITIAL_MESSAGES[0]?.content}</h2><p className="text-sm text-neutral-400">Start with a question or choose a workspace.</p>{sessionReady&&!authenticated&&<a href="/account" className="rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold">Sign in to start</a>}<div className="flex flex-wrap justify-center gap-2">{[{label:'Math tutor',prompt:'Solve 2x + 3 = 11'},{label:'Calculate',prompt:'What is 17% of 250?'},...SUGGESTIONS].map(s=><button key={s.label} disabled={!authenticated||loading||historyBusy} onClick={()=>{setInput(s.prompt);inputRef.current?.focus();}} className="rounded-full border border-white/15 px-3 py-2 text-xs hover:border-marsRed disabled:opacity-40">{s.label}</button>)}</div></div>}
            {messages.filter(m=>m.id!=='m1').map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  data-message-role={m.role} className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3 text-sm sm:text-base leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-marsRed/15 border border-marsRed/30 text-white'
                      : 'bg-[#171b26] border border-white/10 text-neutral-200'
                  }`}
                >
                  {m.role === 'assistant' && (
                    <div className="text-[10px] text-neonCyan mb-1 uppercase tracking-widest font-bold">
                      Red Planet Assistant
                    </div>
                  )}
                  <div className="whitespace-pre-wrap break-words">{m.content}</div>
                  {m.role==='assistant'&&m.id!=='m1'&&<button type="button" onClick={()=>void copyAnswer(m.content)} className="mt-3 rounded-md border border-white/10 px-2 py-1 text-[10px] text-neutral-300 hover:text-white">Copy answer</button>}
                  {(m.mode==='math'||m.provider==='deterministic_math')&&<p className="mt-2 text-xs text-emerald-300">Calculated directly</p>}
                  {m.sources && m.sources.length > 0 && (
                    <div className="mt-4 border-t border-white/10 pt-3">
                      <p className="mb-2 text-[10px] uppercase tracking-wider text-neonCyan">Retrieved training references</p>
                      <ul className="space-y-1">
                        {m.sources.map((source) => (
                          <li key={source.course_code} className="text-[11px] text-neutral-400">
                            {source.course_code} · {source.title}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {(m.mode === 'offline_reference'||m.provider==='reference') && (
                    <p className="mt-3 text-[10px] uppercase tracking-wider text-emerald-300">Academy reference</p>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-obsidian border border-white/10 rounded-2xl px-5 py-4 text-sm text-neutral-400 flex items-center gap-2">
                  <span className="text-neonCyan">Preparing your answer…</span>
                  <span className="inline-flex gap-1">
                    <span className="animate-pulse text-marsRed">●</span>
                    <span className="animate-pulse [animation-delay:150ms] text-marsRed">●</span>
                    <span className="animate-pulse [animation-delay:300ms] text-marsRed">●</span>
                  </span>
                </div>
              </div>
            )}

            {error && (
              <div className="text-xs text-red-400 bg-red-950/40 border border-red-900/50 rounded-xl px-4 py-3">
                {error}
              </div>
            )}


          </div>

          {/* Private text file attachments */}
          <div className="border-t border-white/10 px-4 pt-3 bg-obsidian/90">
            <div className="flex flex-wrap items-center gap-2">
              <label className="cursor-pointer rounded-lg border border-white/15 px-3 py-2 text-[10px] font-bold uppercase text-neutral-300 hover:border-neonCyan">
                {attachmentBusy ? 'Saving file…' : 'Attach file'}
                <input type="file" accept=".txt,.md,.markdown,.csv,.json,.mp3,.wav,.m4a,.mp4,.webm,text/plain,text/markdown,text/csv,application/json,audio/mpeg,audio/wav,audio/mp4,audio/webm,video/mp4,video/webm" disabled={!authenticated || attachmentBusy || loading || historyBusy} className="hidden" onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadAttachment(file);
                  event.currentTarget.value = '';
                }} />
              </label>
              <VoiceRecorder disabled={!authenticated||attachmentBusy||loading||historyBusy||hasMedia} onAttach={uploadAttachment}/>
              {attachments.map((item) => (
                <button type="button" key={item.id} disabled={loading||historyBusy} aria-label={'Remove '+item.name+' from next question'} onClick={()=>{setAttachments(a=>a.filter(v=>v.id!==item.id));setMediaConsent(false);}} className="rounded-lg bg-white/5 px-2 py-1 text-[10px] text-neutral-300">{item.name} ×</button>
              ))}
              {attachmentMessage && <span role="status" className="text-[10px] text-neonCyan">{attachmentMessage}</span>}
            </div>
            {hasMedia&&<div className="my-3 text-xs text-neutral-300">{aiMode==='reference'?'Media stays in private storage; no external analysis in reference mode.':mediaAvailable?<label className="flex items-start gap-2"><input type="checkbox" checked={mediaConsent} onChange={e=>setMediaConsent(e.target.checked)}/> I consent to sending the attached audio/video to the configured Gemini model. Media may contain personal information and cannot be automatically redacted.</label>:'Live audio/video analysis is not enabled. Use Quick answers to save the message privately.'}</div>}
          </div>
          {/* Input Terminal */}
          <div className="border-t border-white/10 p-4 bg-obsidian/90 backdrop-blur flex gap-3 items-end">
            <textarea
              ref={inputRef}
              aria-label="Your question"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={8000}
              disabled={!sessionReady || !authenticated || loading || historyBusy}
              placeholder={aiMode==='model'?'Ask a question, draft a plan or analyse a document…':'Ask a question or enter a calculation…'}
              rows={2}
              className="min-w-0 flex-1 resize-none bg-deepSpace border border-white/10 rounded-2xl px-4 py-3 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-neonCyan/50"
            />
            <button
              type="button"
              onClick={sendMessage}
              disabled={loading || historyBusy || attachmentBusy || (!input.trim()&&!attachments.length) || mediaBlocked || !sessionReady || !authenticated || (aiMode==='model'&&!modelAvailable)}
              className="bg-neonCyan hover:bg-neonCyan/80 disabled:opacity-40 disabled:cursor-not-allowed text-deepSpace font-bold px-4 sm:px-6 py-4 rounded-2xl text-xs uppercase tracking-wider transition-all shadow-cyan"
            >
              Send
            </button>
          </div>
        </div>
        {!sessionReady ? (
          <p className="text-xs text-neutral-400 text-center">Checking secure account session…</p>
        ) : !authenticated ? (
          <p className="text-xs text-amber-300 text-center">
            Sign in to use the assistant. <a href="/account" className="underline text-neonCyan">Open account sign-in</a>
          </p>
        ) : (
          <p className="text-[11px] text-neutral-500 text-center">
            {aiMode === 'reference' ? 'Quick answers calculates supported maths and retrieves approved Academy references. General model answers require a connected provider.' : 'This mode sends the question, selected file excerpts, recent context and relevant approved references to the configured provider. Do not include confidential data, passwords or private keys.'}
          </p>
        )}

        <div className="rounded-xl border border-white/10 p-4"><button type="button" className="text-sm font-semibold" aria-expanded={libraryOpen} onClick={()=>setLibraryOpen(v=>!v)}>Research & voice {libraryOpen?'−':'+'}</button>{libraryOpen&&<div className="mt-3 space-y-2 text-sm text-neutral-400"><p><a href="/research" className="text-neonCyan underline">Open research projects</a> or <a href="/news" className="text-neonCyan underline">browse published news</a>. Live web and people search are not connected to chat.</p><p>Voice notes can be attached using the recorder; connected audio analysis requires your consent and an approved provider. Real-time phone calls are not enabled.</p><p><a href="/membership" className="text-neonCyan underline">Compare account limits and billing</a>.</p></div>}</div>
      </section>
    </div>
  </main>;
}
