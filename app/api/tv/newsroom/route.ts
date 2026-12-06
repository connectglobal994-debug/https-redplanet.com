import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CATEGORIES = new Set(['music','red_planet','collaborations','football','world','technology','culture']);

function config() {
  return {
    url: process.env.SUPABASE_URL?.replace(/\/$/, ''),
    key: process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY,
  };
}
function token(request: NextRequest) {
  return request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
    ?? request.cookies.get('rp_access_token')?.value ?? null;
}
function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}
async function supabase<T>(url: string, key: string, access: string, path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('apikey', key); headers.set('Authorization', 'Bearer ' + access);
  headers.set('Content-Type', 'application/json');
  const response = await fetch(url + '/rest/v1/' + path, { ...init, headers, cache: 'no-store', signal: AbortSignal.timeout(10000) });
  const raw = await response.text();
  if (!response.ok) throw new Error('Supabase request failed (' + response.status + '): ' + raw.slice(0, 180));
  return (raw ? JSON.parse(raw) : undefined) as T;
}
async function role(url: string, key: string, access: string, roles: string[]) {
  return await supabase<boolean>(url, key, access, 'rpc/has_redplanet_role', {
    method: 'POST', body: JSON.stringify({ required_roles: roles }),
  });
}
async function auth(request: NextRequest, allowed: string[]) {
  const userId = await getAuthenticatedUserId(request);
  const access = token(request);
  const { url, key } = config();
  if (!userId || !UUID.test(userId) || !access) return { error: error('Sign in to access the TV newsroom.', 401) } as const;
  if (!url || !key) return { error: error('TV newsroom is not configured.', 503) } as const;
  try {
    if (!await role(url, key, access, allowed)) return { error: error('You do not have permission to access this newsroom function.', 403) } as const;
  } catch {
    return { error: error('Could not verify newsroom permissions.', 503) } as const;
  }
  return { userId, access, url, key } as const;
}

export async function GET(request: NextRequest) {
  const session = await auth(request, ['administrator','editor','moderator']);
  if ('error' in session) return session.error;
  try {
    const articles = await supabase<Array<Record<string, unknown>>>(session.url, session.key, session.access,
      'tv_articles?select=id,title,slug,category,summary,status,author_id,reviewer_id,created_at,updated_at,published_at,editorial_notes&order=updated_at.desc&limit=100');
    return NextResponse.json({ articles }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('TV newsroom read failed:', e instanceof Error ? e.message : 'unknown error');
    return error('Could not load newsroom articles.', 503);
  }
}

export async function POST(request: NextRequest) {
  const session = await auth(request, ['administrator','editor']);
  if ('error' in session) return session.error;
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; } catch { return error('A valid JSON body is required.', 400); }
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
  const content = typeof body.body === 'string' ? body.body.trim() : '';
  const category = typeof body.category === 'string' ? body.category : '';
  const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
  if (title.length < 5 || title.length > 180 || summary.length < 20 || summary.length > 500 || content.length < 50 || content.length > 30000) {
    return error('Title, summary or article body does not meet the editorial limits.', 400);
  }
  if (!CATEGORIES.has(category) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 180) return error('Choose a valid category and URL slug.', 400);
  const sourceName = typeof body.source_name === 'string' ? body.source_name.trim().slice(0, 160) : null;
  const sourceUrl = typeof body.source_url === 'string' ? body.source_url.trim() : null;
  if (sourceUrl) { try { if (new URL(sourceUrl).protocol !== 'https:') return error('Source links must use HTTPS.', 400); } catch { return error('Source URL is invalid.', 400); } }
  try {
    const rows = await supabase<Array<{ id: string; status: string }>>(session.url, session.key, session.access, 'tv_articles', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ author_id: session.userId, title, slug, category, summary, body: content, source_name: sourceName, source_url: sourceUrl, status: 'draft' }),
    });
    return NextResponse.json({ article: rows[0] }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('TV article draft create failed:', e instanceof Error ? e.message : 'unknown error');
    return error('Could not save the article draft. Check that the slug is unique.', 503);
  }
}

export async function PATCH(request: NextRequest) {
  const session = await auth(request, ['administrator','editor','moderator']);
  if ('error' in session) return session.error;
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; } catch { return error('A valid JSON body is required.', 400); }
  const id = typeof body.id === 'string' ? body.id : '';
  const action = body.action === 'publish' ? 'publish' : body.action === 'submit' ? 'submit' : body.action === 'request_changes' ? 'request_changes' : '';
  if (!UUID.test(id) || !action) return error('A valid article ID and editorial action are required.', 400);
  const isEditor = await role(session.url, session.key, session.access, ['administrator','editor']);
  const nextStatus = action === 'publish' ? 'published' : action === 'submit' ? 'in_review' : 'needs_changes';
  if (action === 'publish' && !isEditor) return error('Only an administrator or editor can publish a story.', 403);
  const patch: Record<string, unknown> = { status: nextStatus, updated_at: new Date().toISOString() };
  if (action === 'publish') { patch.published_at = new Date().toISOString(); patch.reviewer_id = session.userId; }
  if (action === 'request_changes') { patch.editorial_notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 3000) : 'Please revise and resubmit.'; patch.reviewer_id = session.userId; }
  try {
    const rows = await supabase<Array<{ id: string; status: string }>>(session.url, session.key, session.access,
      'tv_articles?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(patch) });
    if (!rows.length) return error('Article not found or the current role cannot make this change.', 404);
    return NextResponse.json({ article: rows[0] }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('TV editorial transition failed:', e instanceof Error ? e.message : 'unknown error');
    return error('Editorial transition was rejected by the database policy.', 409);
  }
}
