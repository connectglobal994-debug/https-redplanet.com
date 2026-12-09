import { NextRequest, NextResponse } from 'next/server';
import { musicError, musicUserRest, requireMusicSession, type MusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type MusicAccount = { id: string; account_status: string; artist_name: string; handle: string };
type ProjectRow = {
  id: string; title: string; project_type: string; status: string; description: string | null;
  genre: string | null; release_date: string | null; rights_confirmed: boolean;
  label_name?: string | null; upc?: string | null; copyright_line?: string | null; cover_object_path?: string | null;
  ai_assistance_disclosed: boolean; submitted_at: string | null; reviewer_notes: string | null; created_at: string;
};

async function getAccount(session: MusicSession) {
  const rows = await musicUserRest<MusicAccount[]>(session,
    'rp_music_accounts?select=id,account_status,artist_name,handle&user_id=eq.' + encodeURIComponent(session.userId) + '&limit=1');
  return rows[0] ?? null;
}

export async function GET(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  try {
    const account = await getAccount(result.session);
    if (!account) return NextResponse.json({ account: null, projects: [] }, { headers: { 'Cache-Control': 'private, no-store' } });
    const projects = await musicUserRest<ProjectRow[]>(result.session,
      'rp_music_projects?select=id,title,project_type,status,description,genre,release_date,rights_confirmed,label_name,upc,copyright_line,cover_object_path,ai_assistance_disclosed,submitted_at,reviewer_notes,created_at&music_account_id=eq.'
      + encodeURIComponent(account.id) + '&order=created_at.desc&limit=100');
    const projectIds = projects.map((p) => p.id);
    let tracks: Array<Record<string, unknown>> = [];
    if (projectIds.length) tracks = await musicUserRest<Array<Record<string, unknown>>>(result.session,
      'rp_music_project_tracks?select=id,project_id,title,track_number,duration_seconds,explicit_content,isrc,created_at&project_id=in.('
      + projectIds.join(',') + ')&order=track_number.asc&limit=1000');
    return NextResponse.json({ account, projects: projects.map((project) => ({
      ...project, tracks: tracks.filter((track) => track.project_id === project.id),
    })) }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Could not load your release projects.', 503);
  }
}

export async function POST(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { title?: unknown; projectType?: unknown; description?: unknown; genre?: unknown; releaseDate?: unknown; labelName?: unknown; upc?: unknown; copyrightLine?: unknown; rightsConfirmed?: unknown; aiAssistanceDisclosed?: unknown; samplesDisclosure?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const projectType = ['single','ep','album'].includes(String(body.projectType)) ? String(body.projectType) : '';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0,4000) : null;
  const genre = typeof body.genre === 'string' ? body.genre.trim().slice(0,100) : null;
  const releaseDate = typeof body.releaseDate === 'string' && body.releaseDate ? body.releaseDate : null;
  const labelName = typeof body.labelName === 'string' ? body.labelName.trim().slice(0,160) : '';
  const upc = typeof body.upc === 'string' ? body.upc.trim() : '';
  const copyrightLine = typeof body.copyrightLine === 'string' ? body.copyrightLine.trim().slice(0,240) : '';
  if (title.length < 2 || title.length > 180 || !projectType) return musicError('Enter a release title and select Single, EP or Album.', 400);
  if (releaseDate && (!/^\d{4}-\d{2}-\d{2}$/.test(releaseDate) || Number.isNaN(Date.parse(releaseDate)))) return musicError('Release date must be a valid date.', 400);
  if (upc && !/^\d{12,13}$/.test(upc)) return musicError('UPC/EAN must contain 12 or 13 digits.', 400);
  try {
    const account = await getAccount(result.session);
    if (!account || account.account_status !== 'active') return musicError('Create an active Music ID before starting a release.', 409);
    const rows = await musicUserRest<ProjectRow[]>(result.session, 'rp_music_projects', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        music_account_id: account.id, title, project_type: projectType, description, genre, release_date: releaseDate,
        label_name: labelName || null,
        upc: upc || null,
        copyright_line: copyrightLine || null,
        rights_confirmed: body.rightsConfirmed === true,
        ai_assistance_disclosed: body.aiAssistanceDisclosed === true,
        samples_disclosure: typeof body.samplesDisclosure === 'string' ? body.samplesDisclosure.trim().slice(0,2000) || null : null,
        status: 'draft',
      }),
    });
    return NextResponse.json({ project: rows[0] }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Release project could not be created.', 503);
  }
}

export async function PATCH(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { projectId?: unknown; action?: unknown; rightsConfirmed?: unknown; aiAssistanceDisclosed?: unknown; samplesDisclosure?: unknown; title?: unknown; description?: unknown; genre?: unknown; releaseDate?: unknown; labelName?: unknown; upc?: unknown; copyrightLine?: unknown; coverObjectPath?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const projectId = typeof body.projectId === 'string' ? body.projectId : '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(projectId)) return musicError('A valid project ID is required.', 400);
  try {
    const accounts = await musicUserRest<MusicAccount[]>(result.session,
      'rp_music_accounts?select=id&user_id=eq.' + encodeURIComponent(result.session.userId) + '&limit=1');
    if (!accounts[0]) return musicError('Music ID not found.', 404);
    const projects = await musicUserRest<ProjectRow[]>(result.session,
      'rp_music_projects?select=id,title,project_type,status,rights_confirmed,ai_assistance_disclosed,cover_object_path&music_account_id=eq.'
      + encodeURIComponent(accounts[0].id) + '&id=eq.' + encodeURIComponent(projectId) + '&limit=1');
    const project = projects[0];
    if (!project) return musicError('Project not found or access denied.', 404);
    if (body.action === 'submit') {
      if (body.rightsConfirmed !== true && project.rights_confirmed !== true) return musicError('Confirm that you control the rights to all recordings, artwork, samples and included material.', 400);
      if (project.status !== 'draft' && project.status !== 'needs_changes') {
        return musicError('This release is already in the review or publication workflow.', 409);
      }
      const tracks = await musicUserRest<Array<{ id: string }>>(result.session,
        'rp_music_project_tracks?select=id&project_id=eq.' + encodeURIComponent(projectId) + '&limit=100');
      if (!tracks.length) return musicError('Add at least one finished audio track before submitting this release.', 400);

      const productKey = project.project_type === 'single' ? 'single_submission'
        : project.project_type === 'ep' ? 'ep_submission'
        : project.project_type === 'album' ? 'album_submission' : '';
      if (!productKey) return musicError('This release type cannot be submitted.', 400);
      const products = await musicUserRest<Array<{ product_key: string; name: string; description: string; currency: string; price_minor: number | null; active: boolean }>>(
        result.session,
        'rp_music_submission_products?select=product_key,name,description,currency,price_minor,active&product_key=eq.'
          + encodeURIComponent(productKey) + '&active=eq.true&limit=1'
      );
      const product = products[0];
      if (!product || product.price_minor === null || !Number.isSafeInteger(Number(product.price_minor)) || Number(product.price_minor) <= 0) {
        return NextResponse.json({
          error: 'Red Planet has not published an approved price for this submission type yet. Your private draft and uploaded masters remain saved.',
          code: 'MUSIC_PRICE_PENDING',
          productKey,
        }, { status: 402, headers: { 'Cache-Control': 'no-store' } });
      }

      const paidOrders = await musicUserRest<Array<{ id: string; amount_minor: number; currency: string; verified_at: string | null }>>(
        result.session,
        'rp_music_checkout_orders?select=id,amount_minor,currency,verified_at&user_id=eq.'
          + encodeURIComponent(result.session.userId)
          + '&project_id=eq.' + encodeURIComponent(projectId)
          + '&product_key=eq.' + encodeURIComponent(productKey)
          + '&status=eq.completed&verified_at=not.is.null'
          + '&amount_minor=eq.' + encodeURIComponent(String(product.price_minor))
          + '&currency=eq.' + encodeURIComponent(String(product.currency).trim().toUpperCase())
          + '&limit=1'
      );
      if (!paidOrders.length) {
        return NextResponse.json({
          error: 'Payment is required before this release can enter editorial review.',
          code: 'MUSIC_PAYMENT_REQUIRED',
          product: { productKey, name: product.name, description: product.description, currency: String(product.currency).trim().toUpperCase(), priceMinor: Number(product.price_minor) },
        }, { status: 402, headers: { 'Cache-Control': 'no-store' } });
      }

      const patch = {
        status: 'submitted', rights_confirmed: true,
        ai_assistance_disclosed: body.aiAssistanceDisclosed === true || project.ai_assistance_disclosed,
        samples_disclosure: typeof body.samplesDisclosure === 'string' ? body.samplesDisclosure.trim().slice(0,2000) || null : undefined,
        submitted_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      };
      await musicUserRest(result.session, 'rp_music_projects?id=eq.' + encodeURIComponent(projectId), {
        method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch),
      });
      return NextResponse.json({ ok: true, status: 'submitted', message: 'Your release is in the Red Planet review queue. It is not public until approved and published.' });
    }
    if (body.action !== 'update') return musicError('Choose update or submit.', 400);
    if (project.status !== 'draft' && project.status !== 'needs_changes') return musicError('This project is locked while it is under review.', 409);
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof body.title === 'string') patch.title = body.title.trim().slice(0,180);
    if (typeof body.description === 'string') patch.description = body.description.trim().slice(0,4000) || null;
    if (typeof body.genre === 'string') patch.genre = body.genre.trim().slice(0,100) || null;
    if (typeof body.releaseDate === 'string') patch.release_date = body.releaseDate || null;
    if (typeof body.labelName === 'string') patch.label_name = body.labelName.trim().slice(0,160) || null;
    if (typeof body.upc === 'string') {
      const upc = body.upc.trim();
      if (upc && !/^\\d{12,13}$/.test(upc)) return musicError('UPC/EAN must contain 12 or 13 digits.', 400);
      patch.upc = upc || null;
    }
    if (typeof body.copyrightLine === 'string') patch.copyright_line = body.copyrightLine.trim().slice(0,240) || null;
    if (typeof body.coverObjectPath === 'string') {
      const objectPath = body.coverObjectPath;
      const parts = objectPath.split('/');
      const fileName = parts[2] ?? '';
      const dot = fileName.lastIndexOf('.');
      const fileId = fileName.startsWith('cover-') && dot > 0 ? fileName.slice(6, dot) : '';
      const extension = dot > 0 ? fileName.slice(dot + 1).toLowerCase() : '';
      if (
        parts.length !== 3 ||
        parts[0] !== result.session.userId ||
        parts[1] !== projectId ||
        !UUID.test(fileId) ||
        !['jpg','jpeg','png','webp'].includes(extension)
      ) return musicError('Cover artwork path is invalid for this Music project.', 400);
      const storagePath = parts.map(encodeURIComponent).join('/');
      const infoResponse = await fetch(result.session.url + '/storage/v1/object/info/rp-music-private/' + storagePath, {
        headers: { apikey: result.session.key, Authorization: 'Bearer ' + result.session.token },
        cache: 'no-store', signal: AbortSignal.timeout(8000),
      });
      if (!infoResponse.ok) return musicError('Upload the cover artwork before attaching it to the release.', 400);
      const info = await infoResponse.json().catch(() => ({})) as { size?: unknown; mimetype?: unknown; metadata?: { size?: unknown; mimetype?: unknown } };
      const size = Number(info.size ?? info.metadata?.size ?? 0);
      const mime = String(info.mimetype ?? info.metadata?.mimetype ?? '');
      if (!Number.isSafeInteger(size) || size <= 0 || size > 8 * 1024 * 1024) return musicError('Cover artwork must be 8 MB or smaller.', 400);
      if (mime && !['image/jpeg','image/png','image/webp'].includes(mime)) return musicError('Cover artwork must be JPEG, PNG or WebP.', 400);
      patch.cover_object_path = objectPath;
    }
    if (typeof body.rightsConfirmed === 'boolean') patch.rights_confirmed = body.rightsConfirmed;
    if (typeof body.aiAssistanceDisclosed === 'boolean') patch.ai_assistance_disclosed = body.aiAssistanceDisclosed;
    if (typeof body.samplesDisclosure === 'string') patch.samples_disclosure = body.samplesDisclosure.trim().slice(0,2000) || null;
    await musicUserRest(result.session, 'rp_music_projects?id=eq.' + encodeURIComponent(projectId), {
      method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return musicError('The release project could not be saved.', 503);
  }
}
