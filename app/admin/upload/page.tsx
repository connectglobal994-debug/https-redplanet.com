// app/admin/upload/page.tsx
//
// Enterprise-Grade Red Planet Admin Upload Studio & Security Gateway (Apple / Sony / Epic Scale)
// Founders: Deblaq & Win | Core Architecture & Satellite Engineering: Deblaq
// Client-side secure password verification against backend /api/auth endpoint, multipart track & cover art uploads,
// live network deployment confirmation, and session management.

'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';

export default function AdminUploadPage() {
  // Authentication State for Admin Security Gateway
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState(false);
  const [authenticating, setAuthenticating] = useState(false);

  // Track Upload States
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [storageCheck, setStorageCheck] = useState<'idle' | 'checking' | 'ready' | 'error'>('idle');
  const [storageMessage, setStorageMessage] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  const PRIMARY_ADMIN_EMAIL = 'redplanetcodes@gmail.com';

  async function lockSession() {
    try {
      await fetch('/api/auth', { method: 'DELETE' });
    } catch {
      // The local UI still locks; the server cookie expires naturally if the request cannot complete.
    } finally {
      setIsAuthenticated(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordInput.trim() || authenticating) return;

    setAuthenticating(true);
    setAuthError(false);

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        setAuthError(true);
      } else {
        setIsAuthenticated(true);
        setAuthError(false);
      }
    } catch {
      setAuthError(true);
    } finally {
      setAuthenticating(false);
    }
  }

  async function handleStorageCheck() {
    setStorageCheck('checking');
    setStorageMessage('');
    try {
      const response = await fetch('/api/upload', { cache: 'no-store' });
      const raw = await response.text();
      let data: { ok?: boolean; error?: string; uploadedTracks?: number; message?: string } = {};
      try { data = raw ? JSON.parse(raw) as typeof data : {}; }
      catch { throw new Error(`Storage check returned an invalid response (HTTP ${response.status}).`); }
      if (!response.ok || !data.ok) throw new Error(data.error || `Storage check failed (HTTP ${response.status}).`);
      setStorageCheck('ready');
      setStorageMessage(`Storage is responding. ${data.uploadedTracks ?? 0} uploaded tracks are in the catalogue manifest.`);
    } catch (error) {
      setStorageCheck('error');
      setStorageMessage(error instanceof Error ? error.message : 'Storage check failed.');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!audioFile) {
      setStatus('error');
      setErrorMsg('Choose an audio file first.');
      return;
    }

    setStatus('uploading');
    setErrorMsg('');

    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('audio', audioFile);
    if (coverFile) formData.append('cover', coverFile);

    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const raw = await res.text();
      let data: { ok?: boolean; error?: string } = {};
      try { data = raw ? JSON.parse(raw) as typeof data : {}; }
      catch { throw new Error(`Upload endpoint returned an invalid response (HTTP ${res.status}).`); }

      if (!res.ok || !data.ok) {
        setStatus('error');
        setErrorMsg(data.error ?? 'Upload failed.');
        return;
      }

      setStatus('done');
      setTitle('');
      setDescription('');
      setAudioFile(null);
      setCoverFile(null);
      formRef.current?.reset();
    } catch (error) {
      setStatus('error');
      setErrorMsg(error instanceof Error ? error.message : 'Upload request failed. Check the connection and try again.');
    }
  }

  // --- SECURED ADMIN GATEWAY LOCKSCREEN ---
  if (!isAuthenticated) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 max-w-md mx-auto w-full min-h-screen font-mono">
        <div className="glass-panel rounded-3xl border border-white/15 p-8 w-full shadow-2xl space-y-6 bg-gradient-to-b from-obsidian to-deepSpace">
          <div className="text-center space-y-2">
            <div className="h-14 w-14 mx-auto rounded-2xl bg-marsRed/20 border border-marsRed/40 flex items-center justify-center text-marsRed text-xl shadow-lg">
              🔒
            </div>
            <h1 className="text-xl font-black tracking-wider uppercase text-white font-sans">
              Admin Command Gate
            </h1>
            <p className="text-xs text-neutral-400">
              Restricted Area. Authorized Access Only (<span className="text-neonCyan">{PRIMARY_ADMIN_EMAIL}</span>).
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs uppercase text-neutral-400 mb-2">
                Security Password
              </label>
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter admin password..."
                className="w-full bg-deepSpace border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-marsRed font-mono"
              />
            </div>

            {authError && (
              <div className="text-xs text-red-400 bg-red-950/40 border border-red-900/50 rounded-xl px-4 py-3">
                Access Denied. Incorrect security key or verification failure.
              </div>
            )}

            <button
              type="submit"
              disabled={authenticating}
              className="w-full bg-marsRed hover:bg-marsRed/80 disabled:opacity-40 text-white font-bold py-3 px-6 rounded-xl text-xs uppercase tracking-widest transition-all glow-mars shadow-lg"
            >
              {authenticating ? 'Verifying Key...' : 'Authenticate & Unlock Studio'}
            </button>
          </form>

          <div className="pt-4 border-t border-white/5 text-center text-[10px] text-neutral-500">
            Protected by Red Planet Security Syndicate Protocol.
          </div>
        </div>
      </main>
    );
  }

  // --- SECURED UPLOAD STUDIO ---
  return (
    <main className="flex-1 flex flex-col px-6 py-12 max-w-4xl mx-auto w-full min-h-screen space-y-8 font-mono">
      
      {/* Header with Security Status */}
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-white/10 pb-6 gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-[10px] text-emerald-400 uppercase tracking-widest font-bold">SECURE SESSION ACTIVE</span>
          </div>
          <h1 className="text-3xl font-black tracking-wider uppercase text-white font-sans">
            Upload <span className="text-marsRed">Catalog Track</span>
          </h1>
          <p className="text-xs text-neutral-400">
            Direct audio injection for <Link href="/music" className="text-neonCyan underline">/music</Link> stream network. Managed by Deblaq & Win.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/admin/jobs" className="px-4 py-2 rounded-xl bg-marsRed/15 hover:bg-marsRed/25 text-xs text-white border border-marsRed/30 transition-colors uppercase font-bold">Manage Jobs</Link>
          <Link href="/admin/ai-knowledge" className="px-4 py-2 rounded-xl bg-neonCyan/10 hover:bg-neonCyan/20 text-xs text-white border border-neonCyan/30 transition-colors uppercase font-bold">Train AI</Link>
          <button
            type="button"
            onClick={() => void handleStorageCheck()}
            disabled={storageCheck === 'checking'}
            className="px-4 py-2 rounded-xl bg-neonCyan/10 hover:bg-neonCyan/20 disabled:opacity-50 text-xs text-white border border-neonCyan/30 transition-colors uppercase font-bold"
          >
            {storageCheck === 'checking' ? 'Testing Storage…' : 'Test Storage'}
          </button>
          <button
            type="button"
            onClick={() => void lockSession()}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-neutral-400 hover:text-white border border-white/10 transition-colors uppercase font-bold"
          >
            Lock Session
          </button>
        </div>
      </header>

      {storageMessage && (
        <div role="status" className={`rounded-xl border px-4 py-3 text-xs ${storageCheck === 'ready' ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-300' : 'border-red-500/30 bg-red-950/20 text-red-300'}`}>
          {storageMessage}
        </div>
      )}

      {/* Upload Form Container */}
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="glass-panel rounded-3xl border border-white/15 p-6 sm:p-10 flex flex-col gap-6 shadow-2xl bg-gradient-to-b from-obsidian to-deepSpace"
      >
        <div>
          <label className="block text-xs uppercase text-neutral-400 mb-2">
            Track Title *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-deepSpace border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-marsRed font-mono"
            placeholder="e.g. RED PLANET ANTHEM (SOL 08)"
          />
        </div>

        <div>
          <label className="block text-xs uppercase text-neutral-400 mb-2">
            Description & Rollout Notes
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-deepSpace border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-marsRed resize-none font-mono"
            placeholder="Details on genre, artist credits, or global distribution notes..."
          />
        </div>

        <div>
          <label className="block text-xs uppercase text-neutral-400 mb-2">
            Master Audio File <span className="text-marsRed">*</span>
          </label>
          <input
            type="file"
            required
            accept="audio/mpeg,audio/wav,audio/mp4,audio/aac,audio/ogg,.mp3,.wav,.m4a,.ogg"
            onChange={(e) => setAudioFile(e.target.files?.[0] ?? null)}
            className="w-full text-xs text-neutral-300 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:bg-marsRed file:text-white file:text-xs file:font-bold file:uppercase file:cursor-pointer hover:file:bg-marsRed/80 transition-all font-mono"
          />
          <p className="text-[10px] text-neutral-500 mt-1.5">Accepted formats: MP3, WAV, M4A, OGG (Maximum 50MB).</p>
        </div>

        <div>
          <label className="block text-xs uppercase text-neutral-400 mb-2">
            Cover Art Asset (Optional)
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
            className="w-full text-xs text-neutral-300 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:bg-white/10 file:text-white file:text-xs file:font-bold file:uppercase file:cursor-pointer hover:file:bg-white/20 transition-all font-mono"
          />
        </div>

        {status === 'error' && (
          <div className="text-xs text-red-400 bg-red-950/40 border border-red-900/50 rounded-xl px-4 py-3">
            {errorMsg}
          </div>
        )}

        {status === 'done' && (
          <div className="text-xs text-emerald-400 bg-emerald-950/30 border border-emerald-900/40 rounded-xl px-4 py-3 flex items-center justify-between">
            <span>✓ Track successfully stored in the Red Planet music catalogue.</span>
            <Link href="/music" className="underline font-bold text-white hover:text-neonCyan">
              View /music
            </Link>
          </div>
        )}

        <button
          type="submit"
          disabled={status === 'uploading'}
          className="bg-marsRed hover:bg-marsRed/80 disabled:opacity-40 text-white font-bold py-4 px-8 rounded-xl text-xs tracking-widest uppercase transition-all glow-mars shadow-lg"
        >
          {status === 'uploading' ? 'Uploading Track…' : 'Deploy Track to Global Network'}
        </button>
      </form>

      <div className="p-4 rounded-2xl bg-obsidian border border-white/10 text-xs text-neutral-400 flex justify-between items-center">
        <span>Admin Identity: <strong className="text-white">{PRIMARY_ADMIN_EMAIL}</strong></span>
        <span className="text-emerald-400 font-bold">Security Gate: Secure & Verified</span>
      </div>
    </main>
  );
}