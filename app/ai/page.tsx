// app/ai/page.tsx
//
// Enterprise-Grade Red Planet Neural AI Core & Autonomous Command Center
// Founders: Deblaq & Win | Core Builder: Deblaq
// Intelligent layer featuring live news digestion, workflow automations, performance signals,
// and real-time neural chat integration across the Red Planet ecosystem.

'use client';

import { useState, useRef, useEffect } from 'react';

type ChatSource = { title: string; course_code?: string; url?: string };
type Message = { id: string; role: 'user' | 'assistant'; content: string; mode?: string; provider?: string; sources?: ChatSource[] };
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
  readiness?: { ready: boolean; missing: string[]; reason: string };
};

type AccountIdentity = {
  authenticated?: boolean;
  roles?: string[];
  isAdministrator?: boolean;
};

type AIProvider = { id: string; name: string; configured: boolean; model?: string };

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
    description: 'Pulls and summarizes stories relevant to your brand, music rollouts, and algorithmic trading operations, refreshed continuously.',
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
    description: 'Ask questions about your content, schedule, or performance and get direct answers backed by the neural core.',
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
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [attachmentMessage, setAttachmentMessage] = useState('');
  const [libraryRightsConsent, setLibraryRightsConsent] = useState(false);
  const [libraryRightsBasis, setLibraryRightsBasis] = useState('');
  const [librarySavingId, setLibrarySavingId] = useState<string | null>(null);
  const [aiMode, setAiMode] = useState<'reference' | 'model'>('reference');
  const [providers, setProviders] = useState<AIProvider[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<'auto' | 'openai' | 'anthropic' | 'gemini' | 'qwen' | 'deepseek'>('auto');
  const [error, setError] = useState<string | null>(null);
  const [automations, setAutomations] = useState<Automation[]>([]);
  const [automationLoading, setAutomationLoading] = useState(true);
  const [automationError, setAutomationError] = useState('');
  const [n8nConfigured, setN8nConfigured] = useState(false);
  const [identity, setIdentity] = useState<AccountIdentity | null>(null);
  const [automationActionId, setAutomationActionId] = useState<string | null>(null);
  const [typingMessageId, setTypingMessageId] = useState<string | null>(null);
  const [typedCharacters, setTypedCharacters] = useState(0);
  const feedRef = useRef<HTMLDivElement>(null);

  // The API currently returns a completed JSON response. Reveal it progressively in the UI
  // so the text flows downward; this is not upstream provider token streaming.
  useEffect(() => {
    if (!typingMessageId) return;
    const activeMessage = messages.find((message) => message.id === typingMessageId);
    if (!activeMessage || activeMessage.role !== 'assistant') {
      setTypingMessageId(null);
      return;
    }
    if (typedCharacters >= activeMessage.content.length) {
      setTypingMessageId(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setTypedCharacters((current) => Math.min(activeMessage.content.length, current + 4));
    }, 12);
    return () => window.clearTimeout(timer);
  }, [messages, typingMessageId, typedCharacters]);

  // Keep the newest answer in the chat pane, not underneath the fixed global player.
  useEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    feed.scrollTo({ top: feed.scrollHeight, behavior: typingMessageId ? 'auto' : 'smooth' });
  }, [messages, loading, typedCharacters, typingMessageId]);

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
        if (!signedIn) {
          setAutomationLoading(false);
          return;
        }

        const [identityResponse, automationResponse, providerResponse, conversationsResponse] = await Promise.all([
          fetch('/api/account/identity', { cache: 'no-store' }),
          fetch('/api/automations', { cache: 'no-store' }),
          fetch('/api/chat/status', { cache: 'no-store' }),
          fetch('/api/ai/conversations', { cache: 'no-store' }),
        ]);
        if (!active) return;
        if (identityResponse.ok) setIdentity(await identityResponse.json() as AccountIdentity);
        let availableProviders: AIProvider[] = [];
        if (providerResponse.ok) {
          const providerData = await providerResponse.json() as { providers?: AIProvider[] };
          availableProviders = Array.isArray(providerData.providers) ? providerData.providers : [];
          setProviders(availableProviders);
        }
        if (conversationsResponse.ok) {
          const conversationData = await conversationsResponse.json() as { conversations?: Array<{ id: string; mode?: string }> };
          const latest = Array.isArray(conversationData.conversations) ? conversationData.conversations[0] : null;
          if (latest?.id) {
            setConversationId(latest.id);
            if (latest.mode === 'model' && availableProviders.some((provider) => provider.configured)) setAiMode('model');
            const historyResponse = await fetch('/api/ai/conversations/' + latest.id + '/messages', { cache: 'no-store' });
            if (historyResponse.ok) {
              const history = await historyResponse.json() as { messages?: Array<{ id: string; role: 'user' | 'assistant'; content: string; provider?: string; metadata?: { sources?: ChatSource[] } }> };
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
      } catch (cause) {
        if (active) setAutomationError(cause instanceof Error ? cause.message : 'Automation service is unavailable.');
      } finally {
        if (active) setAutomationLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  async function sendMessage() {
    const trimmed = input.trim();
    if (!trimmed || loading || typingMessageId || !sessionReady || !authenticated) return;

    const userMsg: Message = { id: crypto.randomUUID(), role: 'user', content: trimmed };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: aiMode === 'model' ? 'text/event-stream, application/json' : 'application/json',
        },
        body: JSON.stringify({
          messages: nextMessages.filter((m) => m.id !== 'm1').map((m) => ({ role: m.role, content: m.content })),
          allowExternalLLM: aiMode === 'model',
          provider: selectedProvider,
          conversationId,
          attachmentIds: attachments.map((item) => item.id),
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('text/event-stream')) {
        const assistantId = crypto.randomUUID();
        setTypingMessageId(null);
        setMessages((prev) => [...prev, {
          id: assistantId,
          role: 'assistant',
          content: '',
          mode: 'model',
          provider: selectedProvider,
          sources: [],
        }]);

        const reader = res.body?.getReader();
        if (!reader) throw new Error('The AI response stream was unavailable.');
        const decoder = new TextDecoder();
        let buffer = '';
        let completed = false;
        let streamError = '';

        const processEvent = (block: string) => {
          const data = block
            .split(/\r?\n/)
            .filter((line) => line.startsWith('data:'))
            .map((line) => line.slice(5).trimStart())
            .join('\n');
          if (!data) return;
          const event = JSON.parse(data) as {
            type?: string;
            delta?: string;
            conversationId?: string;
            source?: string;
            provider?: string;
            mode?: string;
            sources?: ChatSource[];
            error?: string;
          };

          if (event.type === 'delta' && typeof event.delta === 'string') {
            setMessages((current) => current.map((item) =>
              item.id === assistantId ? { ...item, content: item.content + event.delta } : item
            ));
          } else if (event.type === 'done') {
            completed = true;
            if (typeof event.conversationId === 'string') setConversationId(event.conversationId);
            setMessages((current) => current.map((item) => item.id === assistantId ? {
              ...item,
              mode: event.mode || 'model',
              provider: event.provider || event.source || selectedProvider,
              sources: Array.isArray(event.sources) ? event.sources : [],
            } : item));
          } else if (event.type === 'error') {
            streamError = event.error || 'The AI response stream was interrupted.';
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let boundary: RegExpExecArray | null;
          while ((boundary = /\r?\n\r?\n/.exec(buffer)) !== null) {
            const block = buffer.slice(0, boundary.index);
            buffer = buffer.slice(boundary.index + boundary[0].length);
            processEvent(block);
          }
        }
        buffer += decoder.decode();
        if (buffer.trim()) processEvent(buffer);
        if (streamError) setError(streamError);
        else if (!completed) setError('The AI response ended before the provider confirmed completion. Please retry.');
        setAttachments([]);
        setAttachmentMessage('');
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Neural link failure. Check system channels.');
        return;
      }

      if (typeof data.conversationId === 'string') setConversationId(data.conversationId);
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: typeof data.reply === 'string' ? data.reply : 'The assistant returned an empty response.',
        mode: data.mode,
        provider: data.source,
        sources: Array.isArray(data.sources) ? data.sources : [],
      };
      setMessages((prev) => [...prev, assistantMessage]);
      setTypedCharacters(0);
      setTypingMessageId(assistantMessage.id);
      setAttachments([]);
      setAttachmentMessage('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not reach the Red Planet neural cluster. Check connection and try again.');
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

  async function saveAttachmentToLibrary(item: AttachedFile) {
    if (!authenticated || librarySavingId) return;
    if (!libraryRightsConsent || libraryRightsBasis.trim().length < 10) {
      setError('Confirm that you own this file or have permission to store and analyse it, and provide a short rights basis.');
      return;
    }
    setLibrarySavingId(item.id);
    setError(null);
    setAttachmentMessage('');
    try {
      const response = await fetch('/api/ai/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attachmentId: item.id,
          title: item.name,
          tags: ['ai-chat-upload'],
          rightsConfirmed: true,
          rightsBasis: libraryRightsBasis.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save this file to your library.');
      setAttachmentMessage('Saved privately to your AI Library: ' + item.name);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this file to your AI Library.');
    } finally {
      setLibrarySavingId(null);
    }
  }

  async function pinCurrentConversation() {
    if (!authenticated || !conversationId || loading) return;
    try {
      const firstUserMessage = messages.find((item) => item.role === 'user')?.content || 'AI conversation';
      const response = await fetch('/api/ai/pins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId, label: firstUserMessage.slice(0, 120) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not pin this conversation.');
      setAttachmentMessage('Conversation pinned in your private AI workspace.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not pin this conversation.');
    }
  }

  async function startNewConversation() {
    try {
      const response = await fetch('/api/ai/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New conversation', mode: aiMode }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not start a new conversation.');
      setConversationId(data.conversation.id);
      setMessages(INITIAL_MESSAGES);
      setTypingMessageId(null);
      setTypedCharacters(0);
      setAttachments([]);
      setError(null);
      setAttachmentMessage('New private conversation started.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start a new conversation.');
    }
  }

  async function uploadAttachment(file: File) {
    if (!authenticated || attachmentBusy) return;
    setAttachmentBusy(true);
    setAttachmentMessage('Preparing private upload…');
    setError(null);
    try {
      const extension = file.name.split('.').pop()?.toLowerCase() || '';
      const inferredMime: Record<string, string> = {
        txt: 'text/plain', md: 'text/markdown', markdown: 'text/markdown', csv: 'text/csv', json: 'application/json',
        pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      };
      const contentType = file.type || inferredMime[extension] || '';
      if (!contentType) throw new Error('Choose a supported text file, PDF, Office document or image.');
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
      setAttachmentMessage('Saved privately: ' + attachment.original_filename + '. Add a question and transmit to analyse it in AI model mode.');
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
    if (workflow.status === 'enabled' && workflow.enabled && n8nConfigured && workflow.readiness?.ready) return 'Connected · enabled';
    if (workflow.status === 'paused') return 'Paused';
    if (workflow.status === 'error') return 'Error · check logs';
    if (workflow.status === 'draft') return 'Draft';
    return 'Needs setup';
  }

  return (
    <main className="flex-1 flex flex-col px-4 py-8 pb-40 sm:px-6 max-w-5xl mx-auto w-full min-h-screen space-y-16 font-mono">
      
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
            Free offline learning mode | Signed-in access to approved Red Planet material
          </p>
          <p className="mt-2 text-xs text-neutral-500">
            {!sessionReady ? 'Checking your account session…' : authenticated ? 'Your session is ready. No OpenAI, Anthropic, Gemini, Qwen or DeepSeek request will be made in this mode.' : 'Sign in to retrieve team training material.'}
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-2 bg-obsidian border border-white/10 p-2 rounded-xl text-xs">
            <span className="px-2 text-marsRed font-bold">AI MODE</span>
            <button type="button" onClick={() => setAiMode('reference')} className={`rounded-lg px-3 py-2 font-semibold ${aiMode === 'reference' ? 'bg-white/10 text-white' : 'text-neutral-400 hover:text-white'}`}>Reference</button>
            <button type="button" disabled={!providers.some((provider) => provider.configured)} onClick={() => setAiMode('model')} className={`rounded-lg px-3 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${aiMode === 'model' ? 'bg-neonCyan text-deepSpace' : 'text-neutral-400 hover:text-white'}`}>AI model</button>
          </div>
          <p className="text-[10px] text-neutral-500">
            {aiMode === 'reference' ? 'Approved training excerpts · no model billing' : 'Live model answers · provider usage may incur charges'}
            {providers.length > 0 ? ' · ' + providers.filter((provider) => provider.configured).map((provider) => provider.name).join(' + ') : ' · No provider key configured'}
          </p>
          <label className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-neutral-500">
            Model routing
            <select
              value={selectedProvider}
              onChange={(event) => setSelectedProvider(event.target.value as 'auto' | 'openai' | 'anthropic' | 'gemini' | 'qwen' | 'deepseek')}
              disabled={aiMode !== 'model'}
              className="rounded-lg border border-white/15 bg-obsidian px-2 py-2 text-[11px] normal-case text-white disabled:opacity-40"
              aria-label="Choose AI model provider"
            >
              <option value="auto">Auto select</option>
              {providers.filter((provider) => provider.configured).map((provider) => (
                <option key={provider.id} value={provider.id}>{provider.name}{provider.model ? ' · ' + provider.model : ''}</option>
              ))}
            </select>
          </label>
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
          <a href="#ai-pricing" className="btn btn-secondary text-xs uppercase font-bold">AI Chat plans</a>
          <a href="/ai/workspace" className="btn btn-secondary text-xs uppercase font-bold">My AI workspace</a>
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

      {/* AI membership preview — checkout deliberately disabled until providers and metering are configured. */}
      <section id="ai-pricing" className="space-y-6">
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.2em] text-neonCyan">AI Chat subscription</p>
          <h3 className="mt-2 text-2xl font-black uppercase tracking-wider font-sans text-white">Start free. Upgrade AI Chat separately.</h3>
          <p className="mx-auto mt-2 max-w-2xl text-xs leading-5 text-neutral-400">The prices below are proposed launch prices from the RED PLANET commercial specification. They are not final approved prices, and checkout is not active.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <p className="text-xs uppercase tracking-wider text-neutral-400">Free</p>
            <p className="mt-3 text-3xl font-black text-white">$0</p>
            <p className="mt-1 text-[11px] text-neutral-500">No charge</p>
            <ul className="mt-5 space-y-2 text-xs leading-5 text-neutral-300">
              <li>• Approved Red Planet reference material</li>
              <li>• Basic AI workspace and saved conversations</li>
              <li>• No paid model usage included</li>
            </ul>
          </article>
          <article className="rounded-2xl border border-neonCyan/30 bg-neonCyan/[0.04] p-6">
            <p className="text-xs uppercase tracking-wider text-neonCyan">AI Chat Pro monthly · proposed</p>
            <p className="mt-3 text-3xl font-black text-white">$9.99</p>
            <p className="mt-1 text-[11px] text-neutral-500">USD · monthly</p>
            <ul className="mt-5 space-y-2 text-xs leading-5 text-neutral-300">
              <li>• Higher model usage allowance</li>
              <li>• More saved chats, projects and knowledge capacity</li>
              <li>• Expanded document and media allowances as they are released</li>
            </ul>
          </article>
          <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <p className="text-xs uppercase tracking-wider text-neutral-400">AI Chat Pro annual · proposed</p>
            <p className="mt-3 text-3xl font-black text-white">$99.00</p>
            <p className="mt-1 text-[11px] text-neutral-500">USD · yearly · about $8.25/month</p>
            <ul className="mt-5 space-y-2 text-xs leading-5 text-neutral-300">
              <li>• Same proposed Pro allowances</li>
              <li>• Lower effective monthly price</li>
              <li>• Cancel and renewal terms to be confirmed before launch</li>
            </ul>
          </article>
        </div>
        <p className="rounded-xl border border-amber-400/20 bg-amber-400/[0.04] p-4 text-[11px] leading-5 text-neutral-300">
          Setup status: model-provider API keys and production usage control are still required. Reference mode is available without model charges. Private upload supports TXT, Markdown, CSV, JSON, PDF, DOCX, PPTX, XLSX and common image formats; live image/PDF analysis requires the OpenAI provider. Audio and video analysis are not included in this release. No subscription or charge can be started from this preview.
        </p>
        <article className="rounded-2xl border border-white/10 bg-white/[0.025] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-neutral-400">Separate product · AI Music</p>
              <h4 className="mt-1 text-lg font-bold text-white">Music generation subscription</h4>
              <p className="mt-2 max-w-3xl text-xs leading-5 text-neutral-400">AI Music has its own subscription, generation-credit ledger, exports and payment history. It is not bundled into AI Chat, and AI Chat membership does not unlock music generation.</p>
              <p className="mt-2 text-[11px] text-amber-200">AI Music prices and creator-credit packs still need commercial approval. Checkout is not enabled.</p>
            </div>
            <a href="/music" className="rounded-xl border border-white/15 px-4 py-3 text-xs font-bold">Open Music Studio</a>
          </div>
        </article>
      </section>

      {/* Live Assistant Terminal */}
      <section id="assistant" className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-2xl font-black uppercase tracking-wider font-sans text-white">Ask the assistant</h3>
          <div className="flex gap-2">
            <button type="button" disabled={!authenticated || !conversationId || loading} onClick={() => void pinCurrentConversation()} className="rounded-xl border border-white/15 px-3 py-2 text-[10px] font-bold uppercase text-neutral-300 hover:border-neonCyan disabled:opacity-40">Pin chat</button>
            <button type="button" disabled={!authenticated || loading} onClick={() => void startNewConversation()} className="rounded-xl border border-white/15 px-3 py-2 text-[10px] font-bold uppercase text-neutral-300 hover:border-neonCyan disabled:opacity-40">New chat</button>
          </div>
        </div>
        <div className="relative flex h-[min(72vh,780px)] min-h-[440px] flex-col overflow-hidden rounded-3xl border border-red-500/25 bg-[radial-gradient(ellipse_at_top,rgba(127,29,29,0.16),transparent_55%),rgba(7,7,12,0.96)]">

          {/* Conversation feed */}
          <div ref={feedRef} aria-live="polite" aria-relevant="additions text" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6 pb-10 sm:px-7">
            <div className="mx-auto w-full max-w-4xl space-y-7">
              {messages.map((m) => {
                const visibleContent = m.id === typingMessageId
                  ? m.content.slice(0, typedCharacters)
                  : m.content;
                return (
                  <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                    {m.role === 'user' ? (
                      <div className="max-w-[88%] rounded-2xl rounded-br-md border border-red-400/20 bg-red-950/70 px-4 py-3 text-sm leading-7 text-white shadow-[0_8px_32px_rgba(127,29,29,0.16)] whitespace-pre-wrap break-words">
                        {visibleContent}
                      </div>
                    ) : (
                      <article className="w-full max-w-4xl py-1 text-[15px] leading-8 text-neutral-100">
                        <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-red-300/90">
                          <span className="inline-block h-2 w-2 rounded-full bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.9)]" />
                          Red Planet AI
                        </div>
                        <div className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{visibleContent}</div>
                        {m.sources && m.sources.length > 0 && (
                          <div className="mt-5 border-t border-white/10 pt-3">
                            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-neonCyan">Sources</p>
                            <ul className="space-y-1">
                              {m.sources.map((source) => (
                                <li key={source.url || source.course_code || source.title} className="text-xs leading-6 text-neutral-400">
                                  {source.url ? (
                                    <a href={source.url} target="_blank" rel="noreferrer" className="underline decoration-white/30 underline-offset-2 hover:text-white">
                                      {source.title} ↗
                                    </a>
                                  ) : (
                                    <span>{source.course_code || 'Red Planet reference'} · {source.title}</span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {m.mode === 'offline_reference' && (
                          <p className="mt-3 text-[10px] uppercase tracking-wider text-emerald-300">Approved reference retrieval · no model credits used</p>
                        )}
                      </article>
                    )}
                  </div>
                );
              })}

              {loading && (
                <div role="status" className="flex items-center gap-3 py-3 text-sm text-neutral-400">
                  <span className="inline-flex h-2 w-2 animate-pulse rounded-full bg-red-500" />
                  <span>Preparing your answer…</span>
                </div>
              )}
              {typingMessageId && (
                <span className="sr-only" role="status">Revealing assistant answer</span>
              )}

              {error && (
                <div role="alert" className="rounded-xl border border-red-900/50 bg-red-950/35 px-4 py-3 text-xs text-red-300">
                  {error}
                </div>
              )}
            </div>
          </div>
          {/* Private text file attachments */}
          <div className="border-t border-white/10 px-4 pt-3 bg-obsidian/90">
            <div className="flex flex-wrap items-center gap-2">
              <label className="cursor-pointer rounded-lg border border-white/15 px-3 py-2 text-[10px] font-bold uppercase text-neutral-300 hover:border-neonCyan">
                {attachmentBusy ? 'Saving file…' : 'Attach document / photo'}
                <input type="file" accept=".txt,.md,.markdown,.csv,.json,.pdf,.docx,.pptx,.xlsx,.png,.jpg,.jpeg,.webp,.gif,text/plain,text/markdown,text/csv,application/json,application/pdf,image/png,image/jpeg,image/webp,image/gif" disabled={!authenticated || attachmentBusy} className="hidden" onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadAttachment(file);
                  event.currentTarget.value = '';
                }} />
              </label>
              {attachments.map((item) => (
                <span key={item.id} className="inline-flex items-center gap-2 rounded-lg bg-white/5 px-2 py-1 text-[10px] text-neutral-300">
                  {item.name}
                  <button
                    type="button"
                    disabled={!libraryRightsConsent || libraryRightsBasis.trim().length < 10 || librarySavingId !== null}
                    onClick={() => void saveAttachmentToLibrary(item)}
                    className="rounded border border-neonCyan/30 px-2 py-1 text-[9px] font-bold uppercase text-neonCyan disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    {librarySavingId === item.id ? 'Saving…' : 'Save to library'}
                  </button>
                </span>
              ))}
              {attachments.length > 0 && (
                <div className="mt-2 w-full space-y-2 rounded-xl border border-white/10 p-3">
                  <label className="flex items-start gap-2 text-[10px] leading-4 text-neutral-300">
                    <input type="checkbox" checked={libraryRightsConsent} onChange={(event) => setLibraryRightsConsent(event.target.checked)} className="mt-0.5" />
                    <span>I own these files or have permission to store them in my private Red Planet Library.</span>
                  </label>
                  <input
                    value={libraryRightsBasis}
                    onChange={(event) => setLibraryRightsBasis(event.target.value)}
                    maxLength={500}
                    placeholder="Rights basis, e.g. created by me or licensed with permission"
                    className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-[10px] text-white"
                  />
                </div>
              )}
              {attachmentMessage && <span role="status" className="text-[10px] text-neonCyan">{attachmentMessage}</span>}
            </div>
          </div>
          {/* Input Terminal */}
          <div className="border-t border-white/10 p-4 bg-obsidian/90 backdrop-blur flex gap-3 items-end">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={!sessionReady || !authenticated || loading || typingMessageId !== null}
              placeholder="Ask about Red Planet, team responsibilities, operating procedures or media guidelines..."
              rows={2}
              className="flex-1 resize-none bg-deepSpace border border-white/10 rounded-2xl px-4 py-3 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-neonCyan/50"
            />
            <button
              type="button"
              onClick={sendMessage}
              disabled={loading || typingMessageId !== null || !input.trim() || !sessionReady || !authenticated}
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
            {aiMode === 'reference' ? 'This mode retrieves approved team references from Supabase; it does not generate new model answers.' : 'This mode sends your prompt and recent conversation to the configured server-side AI provider. Do not include passwords or private keys.'}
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
                  {workflow.readiness && !workflow.readiness.ready && (
                    <p className="text-[10px] leading-5 text-amber-300">Still needs: {workflow.readiness.missing.join(' · ')}</p>
                  )}
                </div>
                {canManageAutomations && (
                  <div className="flex flex-shrink-0 flex-wrap gap-2">
                    {workflow.status === 'enabled' ? (
                      <button type="button" disabled={automationActionId !== null} onClick={() => void updateAutomation(workflow, 'paused')} className="rounded-xl border border-white/15 px-3 py-2 text-[10px] font-bold uppercase disabled:opacity-40">Pause</button>
                    ) : (
                      <button type="button" disabled={automationActionId !== null || !n8nConfigured || !workflow.readiness?.ready} onClick={() => void updateAutomation(workflow, 'enabled')} className="rounded-xl border border-neonCyan/30 px-3 py-2 text-[10px] font-bold uppercase text-neonCyan disabled:opacity-40">Enable</button>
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