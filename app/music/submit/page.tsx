'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';

type Submission = {
  id: string;
  title: string;
  submission_type: string;
  status: string;
  created_at: string;
  submitted_at: string | null;
  review_notes: string | null;
};

type UploadIntent = { objectPath: string; uploadUrl: string };

const AUDIO_TYPES = new Set([
  'audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/x-m4a',
  'audio/aac','audio/ogg','audio/flac','audio/webm',
]);
const ARTWORK_TYPES = new Set(['image/jpeg','image/png','image/webp']);

export default function MusicSubmissionPage() {
  const [sessionReady, setSessionReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [artistName, setArtistName] = useState('');
  const [title, setTitle] = useState('');
  const [submissionType, setSubmissionType] = useState('single');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [artworkFile, setArtworkFile] = useState<File | null>(null);
  const [rightsDeclaration, setRightsDeclaration] = useState(false);
  const [aiAssistanceDisclosed, setAiAssistanceDisclosed] = useState(false);
  const [sampleDisclosure, setSampleDisclosure] = useState('');
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function loadSubmissions() {
    let response: Response;
    try {
      response = await fetch('/api/music/submissions', { cache: 'no-store' });
    } catch {
      throw new Error('Could not refresh your submissions list because the network connection failed.');
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Could not load your artist submissions.');
    setSubmissions(Array.isArray(data.submissions) ? data.submissions : []);
  }

  useEffect(() => {
    return () => {
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    };
  }, [audioPreviewUrl]);

  useEffect(() => {
    let active = true;
    fetch('/api/account/session', { cache: 'no-store' })
      .then((response) => response.json())
      .then(async (data) => {
        if (!active) return;
        const signedIn = data.authenticated === true;
        setAuthenticated(signedIn);
        setSessionReady(true);
        if (signedIn) {
          try { await loadSubmissions(); } catch { /* the upload form remains usable */ }
        }
      })
      .catch(() => {
        if (!active) return;
        setAuthenticated(false);
        setSessionReady(true);
      });
    return () => { active = false; };
  }, []);

  async function prepareUpload(submissionId: string, mediaType: 'audio' | 'artwork', file: File): Promise<UploadIntent> {
    let response: Response;
    try {
      response = await fetch('/api/music/submissions/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId,
          mediaType,
          fileName: file.name,
          contentType: file.type,
          size: file.size,
        }),
      });
    } catch {
      throw new Error('Could not reach Red Planet while preparing the ' + mediaType + ' upload link. Your file has not been uploaded yet.');
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Could not prepare the private ' + mediaType + ' upload.');
    if (typeof data.objectPath !== 'string' || typeof data.uploadUrl !== 'string') {
      throw new Error('Red Planet returned an incomplete ' + mediaType + ' upload link. No file was uploaded.');
    }
    return { objectPath: data.objectPath, uploadUrl: data.uploadUrl };
  }

  async function uploadToSignedUrl(intent: UploadIntent, file: File, mediaType: 'audio' | 'artwork') {
    let response: Response;
    try {
      response = await fetch(intent.uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': file.type,
          'x-upsert': 'false',
          'cache-control': 'max-age=3600',
        },
        body: file,
      });
    } catch {
      throw new Error('Could not reach private Supabase storage while uploading ' + mediaType + '. Check the network/storage connection and retry. The submission record has not been saved.');
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error('Private ' + mediaType + ' upload failed (' + response.status + '). ' + detail.slice(0, 160));
    }
  }

  async function cleanupUploads(paths: string[]) {
    if (!paths.length) return;
    await fetch('/api/music/submissions/upload-url', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ objectPaths: paths }),
    }).catch(() => undefined);
  }

  async function saveSubmission(event: FormEvent<HTMLFormElement> | undefined, action: 'draft' | 'submit') {
    event?.preventDefault();
    if (!authenticated || loading) return;
    setError('');
    setStatus('');
    if (!audioFile) { setError('Choose an audio master before saving.'); return; }
    if (!AUDIO_TYPES.has(audioFile.type)) { setError('Upload a supported audio file: MP3, WAV, M4A, AAC, OGG, FLAC or WebM.'); return; }
    if (audioFile.size > 50 * 1024 * 1024) { setError('Audio files must be 50 MB or smaller.'); return; }
    if (artworkFile && (!ARTWORK_TYPES.has(artworkFile.type) || artworkFile.size > 8 * 1024 * 1024)) {
      setError('Artwork must be JPEG, PNG or WebP and 8 MB or smaller.');
      return;
    }
    if (!rightsDeclaration) { setError('Confirm your rights to the audio, artwork and included samples before continuing.'); return; }

    setLoading(true);
    const submissionId = crypto.randomUUID();
    const uploadedPaths: string[] = [];
    let preserveUploadedFiles = false;
    try {
      setStatus('Preparing a secure audio upload link…');
      const audioIntent = await prepareUpload(submissionId, 'audio', audioFile);
      uploadedPaths.push(audioIntent.objectPath);
      setStatus('Uploading audio to private storage…');
      await uploadToSignedUrl(audioIntent, audioFile, 'audio');

      let artworkPath: string | null = null;
      if (artworkFile) {
        setStatus('Preparing a secure artwork upload link…');
        const artworkIntent = await prepareUpload(submissionId, 'artwork', artworkFile);
        uploadedPaths.push(artworkIntent.objectPath);
        setStatus('Uploading artwork to private storage…');
        await uploadToSignedUrl(artworkIntent, artworkFile, 'artwork');
        artworkPath = artworkIntent.objectPath;
      }

      setStatus(action === 'submit' ? 'Saving your submission for editorial review…' : 'Saving your private draft…');
      let response: Response;
      try {
        response = await fetch('/api/music/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId,
          artistName,
          title,
          submissionType,
          description,
          genre,
          releaseDate: releaseDate || null,
          audioPath: audioIntent.objectPath,
          artworkPath,
          rightsDeclaration,
          aiAssistanceDisclosed,
          sampleDisclosure,
          contributorCredits: [],
          action,
        }),
        });
      } catch {
        // The server may have committed the record before the connection dropped.
        // Preserve uploaded media so a refresh can confirm the saved submission.
        preserveUploadedFiles = true;
        throw new Error('The connection dropped while saving your submission. Your private audio is being preserved because the submission may already have been saved. Refresh your submissions before trying again.');
      }
      if (response.ok) preserveUploadedFiles = true;
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Red Planet could not save your music submission.');

      const savedMessage = data.message || (action === 'submit' ? 'Submitted for review.' : 'Draft saved.');
      setStatus(savedMessage);
      setTitle('');
      setDescription('');
      setReleaseDate('');
      setSampleDisclosure('');
      setAudioFile(null);
      setAudioPreviewUrl(null);
      setArtworkFile(null);
      const audioInput = document.getElementById('music-audio-file') as HTMLInputElement | null;
      const artworkInput = document.getElementById('music-artwork-file') as HTMLInputElement | null;
      if (audioInput) audioInput.value = '';
      if (artworkInput) artworkInput.value = '';
      try {
        await loadSubmissions();
      } catch {
        setStatus(savedMessage + ' Your file and submission are saved, but the submissions list could not refresh. Refresh this page to see the saved record.');
      }
    } catch (cause) {
      if (!preserveUploadedFiles) await cleanupUploads(uploadedPaths);
      setError(cause instanceof Error ? cause.message : 'Music submission failed.');
      setStatus('');
    } finally {
      setLoading(false);
    }
  }

  async function deleteSubmission(submissionId: string) {
    if (deletingId) return;
    const confirmed = window.confirm('Delete this unpublished music draft and its stored audio/artwork? This cannot be undone.');
    if (!confirmed) return;
    setDeletingId(submissionId);
    setError('');
    setStatus('');
    try {
      const response = await fetch('/api/music/submissions', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not delete this music draft.');
      setSubmissions((current) => current.filter((item) => item.id !== submissionId));
      setStatus(data.message || 'Your private music draft was deleted.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete this music draft.');
    } finally {
      setDeletingId(null);
    }
  }

  const inputClass = 'mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white focus:border-neonCyan/60 focus:outline-none';
  const labelClass = 'block text-xs text-neutral-400';

  return (
    <main className="min-h-screen bg-obsidian px-5 py-12 text-white">
      <section className="mx-auto max-w-4xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-neonCyan">Red Planet Music · Artist submissions</p>
            <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">Submit your music</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-400">
              Upload a private master for review. Nothing becomes public until an authorized editor approves and publishes the release.
            </p>
          </div>
          <Link href="/music" className="rounded-xl border border-white/15 px-4 py-2 text-sm hover:bg-white/5">Back to Music</Link>
        </div>

        {!sessionReady ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-neutral-400">Checking your secure account session…</div>
        ) : !authenticated ? (
          <div className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-6">
            <h2 className="text-lg font-semibold">Sign in to submit music</h2>
            <p className="mt-2 text-sm text-neutral-300">Your audio masters are stored privately and associated with your account.</p>
            <Link href="/account" className="mt-4 inline-flex rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold">Open account sign-in</Link>
          </div>
        ) : (
          <>
            <form className="grid gap-5 rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7" onSubmit={(event) => void saveSubmission(event, 'submit')}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>Artist / project name
                  <input required minLength={2} maxLength={120} value={artistName} onChange={(event) => setArtistName(event.target.value)} className={inputClass} placeholder="Your artist name"/>
                </label>
                <label className={labelClass}>Track / release title
                  <input required minLength={2} maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} className={inputClass} placeholder="Release title"/>
                </label>
                <label className={labelClass}>Submission type
                  <select value={submissionType} onChange={(event) => setSubmissionType(event.target.value)} className={inputClass}>
                    <option value="single">Single</option><option value="ep">EP</option><option value="album">Album</option><option value="demo">Demo</option><option value="other">Other</option>
                  </select>
                </label>
                <label className={labelClass}>Genre
                  <input maxLength={100} value={genre} onChange={(event) => setGenre(event.target.value)} className={inputClass} placeholder="e.g. Afrobeat, alternative hip-hop"/>
                </label>
                <label className={labelClass}>Planned release date (optional)
                  <input type="date" value={releaseDate} onChange={(event) => setReleaseDate(event.target.value)} className={inputClass}/>
                </label>
              </div>

              <label className={labelClass}>Description / release notes
                <textarea rows={4} maxLength={3000} value={description} onChange={(event) => setDescription(event.target.value)} className={inputClass} placeholder="Tell the review team about the release, credits or intended presentation."/>
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>Audio master · up to 50 MB
                  <input id="music-audio-file" required type="file" accept=".mp3,.wav,.m4a,.mp4,.aac,.ogg,.flac,.webm,audio/*" onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    setAudioFile(file);
                    setAudioPreviewUrl(file ? URL.createObjectURL(file) : null);
                  }} className={inputClass}/>
                  {audioFile && <span className="mt-1 block text-[11px] text-neutral-500">{audioFile.name} · {(audioFile.size / 1024 / 1024).toFixed(1)} MB</span>}
                </label>
                {audioPreviewUrl && (
                  <div className="sm:col-span-2 rounded-xl border border-neonCyan/20 bg-black/20 p-4">
                    <p className="mb-2 text-xs font-semibold text-neonCyan">Private local preview · not uploaded yet</p>
                    <audio controls preload="metadata" src={audioPreviewUrl} className="w-full" aria-label="Preview selected audio master" />
                    <p className="mt-2 text-[11px] text-neutral-500">Listen before submitting. The audio is stored in your private Red Planet account only after you choose Save private draft or Submit for review.</p>
                  </div>
                )}
                <label className={labelClass}>Artwork · optional, up to 8 MB
                  <input id="music-artwork-file" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={(event) => setArtworkFile(event.target.files?.[0] ?? null)} className={inputClass}/>
                  {artworkFile && <span className="mt-1 block text-[11px] text-neutral-500">{artworkFile.name} · {(artworkFile.size / 1024 / 1024).toFixed(1)} MB</span>}
                </label>
              </div>

              <label className={labelClass}>Sample / third-party material disclosure (if applicable)
                <textarea rows={2} maxLength={1200} value={sampleDisclosure} onChange={(event) => setSampleDisclosure(event.target.value)} className={inputClass} placeholder="Identify samples or third-party material and their clearance status."/>
              </label>

              <div className="space-y-3 rounded-xl border border-white/10 p-4">
                <label className="flex items-start gap-3 text-xs text-neutral-300">
                  <input type="checkbox" checked={rightsDeclaration} onChange={(event) => setRightsDeclaration(event.target.checked)} className="mt-0.5"/>
                  I own or have permission to submit this recording, artwork and any samples or third-party material.
                </label>
                <label className="flex items-start gap-3 text-xs text-neutral-300">
                  <input type="checkbox" checked={aiAssistanceDisclosed} onChange={(event) => setAiAssistanceDisclosed(event.target.checked)} className="mt-0.5"/>
                  AI tools were used in creating or materially editing this submission.
                </label>
              </div>

              {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-300">{error}</p>}
              {status && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-sm text-emerald-200">{status}</p>}

              <div className="flex flex-wrap gap-3">
                <button type="button" disabled={loading} onClick={() => void saveSubmission(undefined, 'draft')} className="rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold disabled:opacity-50">
                  Save private draft
                </button>
                <button type="submit" disabled={loading || !rightsDeclaration} className="rounded-xl bg-marsRed px-5 py-3 text-sm font-semibold disabled:opacity-50">
                  {loading ? 'Uploading securely…' : 'Submit for review'}
                </button>
              </div>
              <p className="text-[11px] leading-5 text-neutral-500">
                Audio and artwork stay in private storage while under review. External streaming distribution is not automatic; publication here does not send files to Spotify, Apple Music or YouTube Music.
              </p>
            </form>

            <section className="mt-10">
              <h2 className="text-xl font-semibold">Your submissions</h2>
              <div className="mt-4 space-y-3">
                {submissions.map((item) => (
                  <article key={item.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-semibold">{item.title}</h3>
                        <p className="mt-1 text-xs text-neutral-500">{item.submission_type.toUpperCase()} · {new Date(item.created_at).toLocaleDateString()}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] uppercase tracking-wide">{item.status.replace('_', ' ')}</span>
                        {['draft', 'needs_changes', 'rejected', 'withdrawn'].includes(item.status) && (
                          <button
                            type="button"
                            disabled={deletingId !== null}
                            onClick={() => void deleteSubmission(item.id)}
                            className="rounded-lg border border-red-500/30 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-red-300 hover:bg-red-500/10 disabled:opacity-40"
                          >
                            {deletingId === item.id ? 'Deleting…' : 'Delete draft'}
                          </button>
                        )}
                      </div>
                    </div>
                    {item.review_notes && <p className="mt-3 text-xs text-neutral-400">Review note: {item.review_notes}</p>}
                    {['submitted', 'approved', 'scheduled', 'published'].includes(item.status) && (
                      <p className="mt-3 text-[11px] text-neutral-500">This item is in or past editorial review. Contact the Red Planet review team for withdrawal or takedown requests.</p>
                    )}
                  </article>
                ))}
                {submissions.length === 0 && <p className="text-sm text-neutral-500">No music submissions yet.</p>}
              </div>
            </section>
          </>
        )}
      </section>
    </main>
  );
}
