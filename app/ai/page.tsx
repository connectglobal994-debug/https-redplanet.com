// app/ai/page.tsx
//
// Enterprise-Grade Red Planet Neural AI Core & Autonomous Command Center
// Founders: Deblaq & Win | Core Builder: Deblaq
// Intelligent layer featuring live news digestion, workflow automations, performance signals,
// and real-time neural chat integration across the Red Planet ecosystem.

'use client';

import { useState, useRef, useEffect } from 'react';
import VoiceRecorder from '@/components/ai/VoiceRecorder';
import { normalizedMime, isMediaMime, attachmentValid } from '@/lib/aiAttachments';
import { MEMBERSHIP_PLANS } from '@/supabase/functions/_shared/membership-catalog';
import { PLAN_LIMITS, type AnswerDepth, type ModelAccess } from '@/lib/aiModelAccess';

type Message = { id: string; role: 'user' | 'assistant'; content: string; mode?: string; provider?: string; sources?: Array<{ title: string; course_code: string }> };
type AttachedFile = { id: string; name: string; mimeType: string };

type Automation = {
  id: string;
  workflow_key: string;
  name: string;
  category: string;
  description: string;
  integration_key: string;
  trigger_type: string;
  trigger_config: Record<string, unknown>;
  requires_approval: boolean;
  enabled: boolean;
  status: 'needs_setup' | 'draft' | 'enabled' | 'paused' | 'error';
  last_run_at: string | null;
};

type AccountIdentity = {
  authenticated?: boolean;
  roles?: string[];
  isAdministrator?: boolean;
};

type AIProvider = { id: string; name: string; configured: boolean };
type Conversation = {id:string;title:string;mode?:string};
type SavedMessage = {id:string;role:'user'|'assistant';content:string;provider?:string;metadata?:{sources?:Array<{title:string;course_code:string}>}};
const CAREER_PROMPT = 'Act as a career preparation coach. Ask me what kind of work I want and what skills I actually have. Suggest a realistic learning plan and interview practice. Do not invent qualifications, guarantee a job, or submit any application.';
const SUGGESTIONS=[{label:'Career coach',prompt:CAREER_PROMPT},{label:'Research',prompt:'Help me plan research on a topic, with clear questions and sources to verify.'},{label:'Creative',prompt:'Help me draft an original creative campaign brief for Red Planet.'},{label:'Engineering',prompt:'Help me create a deployment acceptance checklist for a web application.'},{label:'Learning',prompt:'Explain the next steps in learning automation and AI engineering.'}];

type Feature = {
  icon: string;
  title: string;
  description: string;
  gradient: string;
};

const FEATURES: Feature[] = [
  {
    icon: 'ti-news',
    title: 'Live news digest',
    description: 'Open the news workspace and use approved stories for research and planning. Live ingestion depends on connected providers.',
    gradient: 'gradient-mars',
  },
  {
    icon: 'ti-bolt',
    title: 'Automation workflows',
    description: 'Plan workflow triggers, draft content and route approvals. External actions remain disabled until their integrations are configured.',
    gradient: 'gradient-violet',
  },
  {
    icon: 'ti-message-2',
    title: 'Conversational assistant',
    description: 'Ask everyday questions, develop ideas and draft work. Reference mode retrieves approved sources; generated answers require an enabled model.',
    gradient: 'gradient-sky',
  },
  {
    icon: 'ti-chart-line',
    title: 'Performance signals',
    description: 'Shows live platform health and catalogue checks. Social engagement and music performance metrics appear only after their provider accounts are connected.',
    gradient: 'gradient-amber',
  },
];

const INITIAL_MESSAGES: Message[] = [
  {
    id: 'm1',
    role: 'assistant',
    content:
      "Welcome to Red Planet AI. Offline reference mode is available at no model cost. Sign in to retrieve approved Red Planet training material. These are source excerpts, not AI-generated answers.",
  },
];

const STEPS = [
  { step: '01', title: 'Connect your sources', description: 'Link your content channels, news feeds, and team tools.' },
  { step: '02', title: 'Set your automations', description: 'Define triggers and the actions that should follow them.' },
  { step: '03', title: 'Run approved workflows', description: 'Once integrations and scheduled workers are configured, jobs can monitor approved sources and act within defined permissions.' },
  { step: '04', title: 'Review and refine', description: 'Check what it did, approve drafts, and adjust automations over time.' },
];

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
  const [dispatchReady,setDispatchReady]=useState(false);
  const [error, setError] = useState<string | null>(null);
  const [automations, setAutomations] = useState<Automation[]>([]);
  const [automationLoading, setAutomationLoading] = useState(true);
  const [automationError, setAutomationError] = useState('');
  const [n8nConfigured, setN8nConfigured] = useState(false);
  const [identity, setIdentity] = useState<AccountIdentity | null>(null);
  const [automationActionId, setAutomationActionId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch('/api/account/session', { cache: 'no-store' });
        const session = await response.json();
        if (!active) return;
        const signedIn = session.authenticated === true;
        setAuthenticated(signedIn);
        setSessionReady(true);
        if (window.location.hash === '#career-coach') setInput(previous => previous || CAREER_PROMPT);
        if (!signedIn) {
          setAutomationLoading(false);
          return;
        }

        setHistoryBusy(true);
        const [identityResponse, automationResponse, providerResponse, conversationsResponse] = await Promise.all([
          fetch('/api/account/identity', { cache: 'no-store' }),
          fetch('/api/automations', { cache: 'no-store' }),
          fetch('/api/chat/status', { cache: 'no-store' }),
          fetch('/api/ai/conversations', { cache: 'no-store' }),
        ]);
        if (!active) return;
        if (identityResponse.ok) setIdentity(await identityResponse.json() as AccountIdentity);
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
        const automationData = await automationResponse.json();
        if (!automationResponse.ok) throw new Error(automationData.error || 'Automation catalogue is unavailable.');
        setAutomations(Array.isArray(automationData.workflows) ? automationData.workflows : []);
        setN8nConfigured(automationData.integration?.configured === true);
        setDispatchReady(automationData.integration?.dispatchReady === true);
      } catch (cause) {
        if (active) setAutomationError(cause instanceof Error ? cause.message : 'Automation service is unavailable.');
      } finally {
        if (active) {setAutomationLoading(false);setHistoryBusy(false);}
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
      setError('Could not reach the Red Planet neural cluster. Check connection and try again.');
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
      setConversationId(id);setMessages([...INITIAL_MESSAGES,...d.messages.map(m=>({...m,sources:m.metadata?.sources||[]}))]);setAiMode('reference');setAttachments([]);setMediaConsent(false);setAttachmentMessage('');setInput('');
    }catch(cause){setError(cause instanceof Error?cause.message:'Could not load conversation.');}finally{setHistoryBusy(false);}
  }
  function exportConversation(){
    const content=messages.filter(m=>m.id!=='m1').map(m=>m.role.toUpperCase()+'\n'+m.content).join('\n\n---\n\n');
    const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='red-planet-conversation.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('Conversation export prepared.');
  }
  async function copyAnswer(content:string){try{await navigator.clipboard.writeText(content);setNotice('Answer copied.');}catch{setNotice('Clipboard is unavailable; select the answer text to copy.');}}
  async function startNewConversation() {
    if(!authenticated||loading||historyBusy||attachmentBusy)return;
    setHistoryBusy(true);setNotice('');
    try {
      const response = await fetch('/api/ai/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New conversation', mode: 'reference' }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not start a new conversation.');
      setConversationId(data.conversation.id);
      setMessages(INITIAL_MESSAGES);
      setAttachments([]);setMediaConsent(false);
      setError(null);
      setAiMode('reference');setInput('');
      setAttachmentMessage('New private conversation started.');void refreshConversations();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start a new conversation.');
    }finally{setHistoryBusy(false);}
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

  const canManageAutomations = (identity?.roles || []).some((role) =>
    ['administrator', 'platform_owner', 'department_manager'].includes(role)
  );

  async function updateAutomation(workflow: Automation, nextStatus: 'enabled' | 'paused') {
    if (!canManageAutomations || automationActionId) return;
    setAutomationActionId(workflow.id);
    setAutomationError('');
    try {
      const response = await fetch('/api/automations/' + workflow.id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update this workflow.');
      setAutomations((current) => current.map((item) =>
        item.id === workflow.id ? { ...item, ...data.workflow } : item
      ));
    } catch (cause) {
      setAutomationError(cause instanceof Error ? cause.message : 'Could not update this workflow.');
    } finally {
      setAutomationActionId(null);
    }
  }

  function statusLabel(workflow: Automation) {
    if (workflow.status === 'enabled' && workflow.enabled && dispatchReady) return 'Enabled · reviewed dispatch gate';
    if(workflow.enabled&&!dispatchReady)return 'Enabled setting · dispatch paused';
    if (workflow.status === 'paused') return 'Paused';
    if (workflow.status === 'error') return 'Error · check logs';
    if (workflow.status === 'draft') return 'Draft';
    return 'Needs setup';
  }

  return (
    <main className="flex-1 flex flex-col px-6 py-8 max-w-5xl mx-auto w-full min-h-screen space-y-16 font-mono">
      
      {/* Header Command Area */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-white/10 pb-6 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="h-3 w-3 rounded-full bg-neonCyan animate-ping" />
            <h1 className="text-3xl font-black tracking-wider uppercase text-white font-sans">
              Red Planet // <span className="text-neonCyan">Neural AI Core</span>
            </h1>
          </div>
          <p className="text-sm text-neutral-400 mt-1">
            Private conversations · research, drafting and learning
          </p>
          <p className="mt-2 text-xs text-neutral-500">
            {!sessionReady ? 'Checking your account session…' : authenticated ? (aiMode==='reference'?'Your secure session is ready. Reference mode does not call an external model.':'External model mode selected. Review what you share.') : 'Sign in to retrieve team training material.'}
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-2 bg-obsidian border border-white/10 p-2 rounded-xl text-xs">
            <span className="px-2 text-marsRed font-bold">AI MODE</span>
            <button type="button" disabled={loading||historyBusy} onClick={() => setAiMode('reference')} className={`rounded-lg px-3 py-2 font-semibold ${aiMode === 'reference' ? 'bg-white/10 text-white' : 'text-neutral-400 hover:text-white'}`}>Reference</button>
            <button type="button" disabled={!modelAvailable||loading||historyBusy} onClick={() => setAiMode('model')} className={`rounded-lg px-3 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${aiMode === 'model' ? 'bg-neonCyan text-deepSpace' : 'text-neutral-400 hover:text-white'}`}>AI model</button>
          </div>
          <p className="text-[10px] text-neutral-500">
            {aiMode === 'reference' ? 'Approved training excerpts · no model billing' : 'Live model answers · provider usage may incur charges'}
            {modelAvailable ? ' · '+(providers.find(p=>p.id===activeProvider)?.name||'Selected provider')+' configured' : ' · Model release paused or unavailable'}
          </p>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative px-6 py-16 text-center overflow-hidden rounded-3xl glass-panel border border-white/15 bg-gradient-to-b from-deepSpace to-obsidian shadow-2xl">
        <div className="absolute inset-0 gradient-violet opacity-10 blur-3xl pointer-events-none" />
        <p className="text-eyebrow mb-3 relative z-10">Red Planet AI</p>
        <h2 className="text-3xl sm:text-5xl font-black uppercase tracking-tight max-w-2xl mx-auto mb-4 relative z-10 font-sans text-white">
          Your own intelligent layer, built into Red Planet
        </h2>
        <p className="text-neutral-400 max-w-xl mx-auto mb-8 relative z-10 text-xs sm:text-sm">
          An AI workspace for learning, research and approved Red Planet workflows. Live actions require configured integrations and explicit permissions.
        </p>
        <div className="flex items-center justify-center gap-3 relative z-10">
          <a href="#assistant" className="btn btn-primary text-xs uppercase font-bold">
            <i className="ti ti-sparkles" /> Try the assistant
          </a>
          <a href="#automations" className="btn btn-secondary text-xs uppercase font-bold">See automations</a>
          <a href="#ai-pricing" className="btn btn-secondary text-xs uppercase font-bold">AI plans</a>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="space-y-6">
        <h3 className="text-2xl font-black uppercase tracking-wider text-center font-sans text-white">What it does</h3>
        <div className="grid sm:grid-cols-2 gap-5 stagger">
          {FEATURES.map((f) => (
            <a key={f.title} href={
              f.title === 'Live news digest' ? '/news'
                : f.title === 'Automation workflows' ? '/automations'
                : f.title === 'Conversational assistant' ? '#assistant'
                : '/control-center'
            } className="card animate-fade-in-up glass-panel border border-white/10 p-6 rounded-3xl block transition hover:border-neonCyan/40 hover:bg-white/[0.035] focus:outline-none focus:ring-2 focus:ring-neonCyan">
              <div className={`w-11 h-11 rounded-xl ${f.gradient} flex items-center justify-center mb-4 shadow-lg`}>
                <i className={`ti ${f.icon} text-lg text-white`} />
              </div>
              <h4 className="text-base font-bold text-white uppercase mb-1 font-sans">{f.title}</h4>
              <p className="text-xs text-neutral-400 leading-relaxed">{f.description}</p>
              <span className="mt-4 inline-flex text-[10px] uppercase tracking-wider text-neonCyan">Open workspace ↗</span>
            </a>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="space-y-6">
        <h3 className="text-2xl font-black uppercase tracking-wider text-center font-sans text-white">How it works</h3>
        <div className="grid sm:grid-cols-4 gap-5">
          {STEPS.map((s) => (
            <div key={s.step} className="glass-panel p-6 rounded-3xl border border-white/10 space-y-2">
              <span className="text-mono-data text-marsRed-bright text-xs font-bold">{s.step}</span>
              <h4 className="text-sm font-bold text-white uppercase font-sans">{s.title}</h4>
              <p className="text-xs text-neutral-400 leading-relaxed">{s.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Red Planet connected workspaces" className="space-y-4">
        <h3 className="text-2xl font-black text-white">Your Red Planet workspace</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[{title:'Red Planet TV',href:'/tv',text:'Open the broadcast and media catalogue.'},{title:'Automation',href:'/automations',text:dispatchReady?'Dispatch gate configured; provider acceptance required.':'Dispatch remains gated pending setup.'},{title:'Music',href:'/music',text:'Explore music and creator workspaces.'},{title:'Membership & billing',href:'/membership',text:'Manage plans through the separate account and payment flow.'}].map(item=><a key={item.href} href={item.href} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 hover:border-neonCyan/50"><h4 className="font-bold text-white">{item.title}</h4><p className="mt-2 text-xs text-neutral-400">{item.text}</p></a>)}
        </div><p className="text-xs text-neutral-500">The assistant drafts and explains; it cannot independently publish TV content, start workflows, transfer funds, or alter subscriptions.</p>
      </section>
      {/* AI access levels — server-enforced entitlement codes remain unchanged. */}
      <section id="ai-pricing" className="space-y-6">
        <div className="text-center">
          <h3 className="text-2xl font-black font-sans text-white">Choose your AI access level</h3>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-neutral-400">Three allowance levels. Live answers require a configured model, an owner-approved release and remaining platform capacity.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {MEMBERSHIP_PLANS.map(plan=><article key={plan.code} className={'rounded-2xl border p-6 '+(plan.tier==='basic'?'border-neonCyan/35 bg-neonCyan/[0.045]':'border-white/10 bg-white/[0.03]')}>
            <p className="text-xs font-bold uppercase tracking-wider text-neonCyan">{plan.label}</p>
            <p className="mt-3 text-3xl font-black text-white">{PLAN_LIMITS[plan.tier].dayLimit}<span className="ml-2 text-xs font-normal text-neutral-400">requests/day</span></p>
            <p className="mt-2 text-sm text-neutral-300">{plan.note}</p>
            <ul className="mt-5 space-y-2 text-xs leading-5 text-neutral-300"><li>{PLAN_LIMITS[plan.tier].minuteLimit} requests per minute</li><li>Up to {PLAN_LIMITS[plan.tier].outputTokens.toLocaleString()} response tokens</li><li>Up to {PLAN_LIMITS[plan.tier].requestChars.toLocaleString()} context characters per request</li></ul>
            <p className="mt-4 text-xs text-neutral-400">${plan.amount_minor/100} USD / month</p>
          </article>)}
        </div>
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.04] p-4 text-xs leading-6 text-neutral-300">
          <p className="font-semibold">Live-model budget and access</p>
          <p>Reference mode has no external model charge. Live responses are subject to account and shared platform request limits. These are usage allowances, not a verified cash balance or a dollar spending cap. Provider-side billing and spending controls must be confirmed separately. Checkout is not active. <a href="/membership" className="underline text-neonCyan">Membership and billing</a>.</p>
          <p className="mt-2">Private text uploads support TXT, Markdown, CSV and JSON; PDF, image, audio and video analysis are not enabled here.</p>
        </div>
      </section>

      {/* Live Assistant Terminal */}
      <section id="assistant" className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-2xl font-black uppercase tracking-wider font-sans text-white">Ask the assistant</h3>
          <button type="button" disabled={!authenticated || loading || historyBusy || attachmentBusy} onClick={() => void startNewConversation()} className="rounded-xl border border-white/15 px-3 py-2 text-[10px] font-bold uppercase text-neutral-300 hover:border-neonCyan disabled:opacity-40">New chat</button>
        </div>
        <div className="rounded-2xl border border-white/10 p-4 bg-white/[0.03] space-y-3">
          <div className="flex flex-wrap gap-2 items-center justify-between">
            <div><p className="text-xs uppercase text-neutral-400">Account model allowance</p><p className="mt-1 text-sm font-bold text-white">{usage?(usage.tier==='basic'?'Recommended':usage.tier==='pro'?'Pro':'Free')+' · '+Math.max(0,usage.dayLimit-usage.dayUsed)+' / '+usage.dayLimit+' requests remaining today':'Usage not verified'}</p></div>
            <span className={'rounded-full px-3 py-1 text-xs '+(modelAvailable?'bg-emerald-500/10 text-emerald-300':'bg-amber-400/10 text-amber-300')}>{modelAvailable?'Model configured':'Reference only'}</span>
          </div>
          {usage&&<><progress aria-label="Daily model requests used" className="w-full h-2 accent-cyan-400" max={usage.dayLimit} value={Math.min(usage.dayLimit,usage.dayUsed)}/><p className="text-[11px] text-neutral-400">Resets {new Date(usage.resetAt).toLocaleString()} · {usage.minuteLimit}/min · failed provider attempts count. Platform limits also apply.</p></>}
          <div className="flex flex-wrap gap-2 items-center">
            <label className="text-xs text-neutral-300">Saved chats <select aria-label="Saved chats" value={conversationId||''} disabled={!authenticated||loading||historyBusy||attachmentBusy} onChange={e=>void openConversation(e.target.value)} className="ml-2 max-w-[220px] rounded-lg bg-obsidian text-white border border-white/10 p-2"><option value="">Select a conversation</option>{conversations.map(c=><option key={c.id} value={c.id}>{c.title||'New chat'}</option>)}</select></label>
            <button type="button" disabled={messages.length<2||loading||historyBusy} onClick={exportConversation} className="border border-white/15 rounded-lg px-3 py-2 text-xs disabled:opacity-40">Export chat</button>
            <label className="text-xs text-neutral-300 ml-auto">Answer style <select value={depth} disabled={loading||aiMode!=='model'} onChange={e=>setDepth(e.target.value as AnswerDepth)} className="ml-2 bg-obsidian border border-white/10 rounded-lg p-2 text-white"><option value="concise">Concise</option><option value="balanced">Balanced</option><option value="detailed">Detailed</option></select></label>
          </div>
          {notice&&<p role="status" className="text-xs text-neonCyan">{notice}</p>}
        </div>
        {messages.length<2&&<div className="grid gap-2 sm:grid-cols-4">{SUGGESTIONS.map(s=><button type="button" key={s.label} disabled={!authenticated||loading||historyBusy} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-left hover:border-neonCyan disabled:opacity-40" onClick={()=>setInput(s.prompt)}><strong className="text-sm text-white">{s.label}</strong><span className="block mt-1 text-xs text-neutral-400">{s.prompt}</span></button>)}</div>}
        <div className="glass-panel-strong rounded-3xl border border-white/15 overflow-hidden flex flex-col shadow-2xl h-[600px]">
          
          {/* Chat Feed */}
          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-5 py-4 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-marsRed text-white shadow-mars'
                      : 'bg-obsidian border border-white/10 text-neutral-200 shadow-glass'
                  }`}
                >
                  {m.role === 'assistant' && (
                    <div className="text-[10px] text-neonCyan mb-1 uppercase tracking-widest font-bold">
                      [RED PLANET INTELLIGENCE NODE]
                    </div>
                  )}
                  <div className="whitespace-pre-wrap break-words">{m.content}</div>
                  {m.role==='assistant'&&m.id!=='m1'&&<button type="button" onClick={()=>void copyAnswer(m.content)} className="mt-3 rounded-md border border-white/10 px-2 py-1 text-[10px] text-neutral-300 hover:text-white">Copy answer</button>}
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
                  {m.mode === 'offline_reference' && (
                    <p className="mt-3 text-[10px] uppercase tracking-wider text-emerald-300">Offline reference · no model credits used</p>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-obsidian border border-white/10 rounded-2xl px-5 py-4 text-sm text-neutral-400 flex items-center gap-2">
                  <span className="text-neonCyan">Processing Neural Matrix</span>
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

            <div ref={bottomRef} />
          </div>

          {/* Private text file attachments */}
          <div className="border-t border-white/10 px-4 pt-3 bg-obsidian/90">
            <div className="flex flex-wrap items-center gap-2">
              <label className="cursor-pointer rounded-lg border border-white/15 px-3 py-2 text-[10px] font-bold uppercase text-neutral-300 hover:border-neonCyan">
                {attachmentBusy ? 'Saving file…' : 'Attach file or video'}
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
            {hasMedia&&<div className="my-3 text-xs text-neutral-300">{aiMode==='reference'?'Media stays in private storage; no external analysis in reference mode.':mediaAvailable?<label className="flex items-start gap-2"><input type="checkbox" checked={mediaConsent} onChange={e=>setMediaConsent(e.target.checked)}/> I consent to sending the attached audio/video to the configured Gemini model. Media may contain personal information and cannot be automatically redacted.</label>:'Live audio/video analysis is not enabled. Switch to Reference to save the message privately.'}</div>}
          </div>
          {/* Input Terminal */}
          <div className="border-t border-white/10 p-4 bg-obsidian/90 backdrop-blur flex gap-3 items-end">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={8000}
              disabled={!sessionReady || !authenticated || loading || historyBusy}
              placeholder={aiMode==='model'?'Ask a question, draft a plan or analyse a document…':'Search approved Red Planet knowledge…'}
              rows={2}
              className="flex-1 resize-none bg-deepSpace border border-white/10 rounded-2xl px-4 py-3 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-neonCyan/50"
            />
            <button
              type="button"
              onClick={sendMessage}
              disabled={loading || historyBusy || attachmentBusy || (!input.trim()&&!attachments.length) || mediaBlocked || !sessionReady || !authenticated || (aiMode==='model'&&!modelAvailable)}
              className="bg-neonCyan hover:bg-neonCyan/80 disabled:opacity-40 disabled:cursor-not-allowed text-deepSpace font-bold px-6 py-4 rounded-2xl text-xs uppercase tracking-wider transition-all shadow-cyan"
            >
              Transmit
            </button>
          </div>
        </div>
        {!sessionReady ? (
          <p className="text-xs text-neutral-400 text-center">Checking secure account session…</p>
        ) : !authenticated ? (
          <p className="text-xs text-amber-300 text-center">
            Sign in to use the Red Planet knowledge assistant. <a href="/account" className="underline text-neonCyan">Open account sign-in</a>
          </p>
        ) : (
          <p className="text-[11px] text-neutral-500 text-center">
            {aiMode === 'reference' ? 'This mode retrieves approved team references from Supabase; it does not generate new model answers.' : 'This mode sends the question, selected file excerpts, recent context and relevant approved references to the configured provider. Do not include confidential data, passwords or private keys.'}
          </p>
        )}
      </section>

      {/* Database-backed automations */}
      <section id="automations" className="space-y-6 pb-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-2xl font-black uppercase tracking-wider font-sans text-white">Automation workflows</h3>
            <p className="mt-2 text-xs text-neutral-400">Live workflow records from Supabase. A workflow is not called active until n8n is connected and its status is enabled.</p>
          </div>
          <a href="/automations" className="btn btn-secondary rounded-xl px-4 py-2 text-[10px] uppercase font-bold">Manage workflows ↗</a>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-obsidian p-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white">n8n integration</p>
            <p className="mt-1 text-[11px] text-neutral-400">{n8nConfigured ? 'Webhook credentials are configured. Individual workflows still need activation and connection tests.' : 'Not connected. Workflows are saved but cannot execute until the secure n8n webhook is configured.'}</p>
          </div>
          <span className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase ${n8nConfigured ? 'border-emerald-400/30 text-emerald-300' : 'border-amber-400/30 text-amber-300'}`}>
            {n8nConfigured ? 'Configured' : 'Needs setup'}
          </span>
        </div>

        {automationError && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-xs text-red-300">{automationError}</p>}

        {automationLoading ? (
          <p className="text-xs text-neutral-400">Loading workflows from Supabase…</p>
        ) : !authenticated ? (
          <p className="text-xs text-amber-300">Sign in to view the workflow catalogue. <a className="underline" href="/account">Sign in</a></p>
        ) : automations.length === 0 ? (
          <p className="text-xs text-neutral-400">No workflow definitions were returned from Supabase.</p>
        ) : (
          <div className="glass-panel divide-y divide-white/10 rounded-3xl border border-white/15 overflow-hidden">
            {automations.map((workflow) => (
              <div key={workflow.id} className="flex flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-white uppercase font-sans">{workflow.name}</p>
                    <span className={`rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase ${workflow.status === 'enabled' ? 'border-emerald-400/30 text-emerald-300' : 'border-amber-400/30 text-amber-300'}`}>{statusLabel(workflow)}</span>
                  </div>
                  <p className="text-xs text-neutral-400">{workflow.description}</p>
                  <p className="text-[10px] uppercase tracking-wider text-neutral-500">{workflow.category} · {workflow.integration_key} · {workflow.trigger_type} · {workflow.requires_approval ? 'Approval required' : 'No approval gate'}</p>
                </div>
                {canManageAutomations && (
                  <div className="flex flex-shrink-0 flex-wrap gap-2">
                    {workflow.status === 'enabled' ? (
                      <button type="button" disabled={automationActionId !== null} onClick={() => void updateAutomation(workflow, 'paused')} className="rounded-xl border border-white/15 px-3 py-2 text-[10px] font-bold uppercase disabled:opacity-40">Pause</button>
                    ) : (
                      <button type="button" disabled={automationActionId !== null || !dispatchReady} onClick={() => void updateAutomation(workflow, 'enabled')} className="rounded-xl border border-neonCyan/30 px-3 py-2 text-[10px] font-bold uppercase text-neonCyan disabled:opacity-40">Enable</button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        <p className="text-[11px] leading-5 text-neutral-500">All external publishing and messaging workflows remain approval-gated. Trading monitoring is read-only: it cannot place, close or modify trades. Health checks can retry transient tasks but cannot deploy code or change production settings on their own.</p>
      </section>

    </main>
  );
}