import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const baseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const publicKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLIC_KEY || process.env.SUPABASE_ANON_KEY;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CATEGORIES = new Set(['MARS','GLOBAL','SYNDICATE','MARKETS','TECH']);

function tokenOf(request: NextRequest) {
  return request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
    ?? request.cookies.get('rp_access_token')?.value
    ?? null;
}
function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}
function canEdit(roles: string[]) {
  return roles.some((role) => role === 'administrator' || role === 'platform_owner' || role === 'editor');
}
async function editorContext(request: NextRequest) {
  const identity = await getVerifiedRedPlanetRoles(request);
  if (!identity) return { error: jsonError('Sign in to access the Newsroom.', 401) };
  if (!canEdit(identity.roles)) return { error: jsonError('Administrator or editor access is required.', 403) };
  const url = baseUrl(), key = publicKey(), token = tokenOf(request);
  if (!url || !key || !token) return { error: jsonError('Newsroom database access is not configured.', 503) };
  return { userId: identity.userId, roles: identity.roles, url, key, token };
}
async function rest<T>(url: string, key: string, token: string, path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('apikey', key);
  headers.set('Authorization', 'Bearer ' + token);
  headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(url + '/rest/v1/' + path, {
    ...init, headers, cache: 'no-store', signal: AbortSignal.timeout(10000),
  });
  const body = await response.text();
  if (!response.ok) throw new Error('News database request failed (' + response.status + '): ' + body.slice(0, 300));
  return (body ? JSON.parse(body) : undefined) as T;
}
function clean(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function validArticle(body: Record<string, unknown>) {
  const title = clean(body.title, 220);
  const summary = clean(body.summary, 1200);
  const url = clean(body.url, 2048);
  const source = clean(body.source, 160);
  const category = clean(body.category, 32).toUpperCase();
  if (title.length < 5 || summary.length < 20 || !url || !source) {
    return { error: 'Enter a title, a summary of at least 20 characters, a source name and a source URL.' };
  }
  if (!CATEGORIES.has(category)) return { error: 'Choose a valid news category.' };
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return { error: 'Source URL must use HTTPS.' };
  } catch {
    return { error: 'Enter a valid HTTPS source URL.' };
  }
  return { value: { title, summary, url, source, category } };
}

export async function GET(request: NextRequest) {
  const ctx = await editorContext(request);
  if ('error' in ctx) return ctx.error;
  try {
    const articles = await rest<Array<Record<string, unknown>>>(
      ctx.url, ctx.key, ctx.token,
      'news_articles?select=id,title,summary,url,source,category,published,published_at,editorial_rights_confirmed,editorial_rights_note,created_at,updated_at&order=updated_at.desc&limit=100',
    );
    return NextResponse.json({ articles }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Newsroom read failed:', error instanceof Error ? error.message : 'unknown error');
    return jsonError('Could not load the newsroom queue.', 503);
  }
}

export async function POST(request: NextRequest) {
  const ctx = await editorContext(request);
  if ('error' in ctx) return ctx.error;
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return jsonError('A valid JSON body is required.', 400); }
  const parsed = validArticle(body);
  if (parsed.error || !parsed.value) return jsonError(parsed.error || 'Article details are incomplete.', 400);
  const rightsNote = clean(body.editorialRightsNote, 800);
  if (body.editorialRightsConfirmed !== true || rightsNote.length < 10) {
    return jsonError('Confirm your rights to use the summary and source, and record the basis for that permission.', 400);
  }
  const publish = body.publish === true;
  const now = new Date().toISOString();
  try {
    const rows = await rest<Array<Record<string, unknown>>>(ctx.url, ctx.key, ctx.token, 'news_articles', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        ...parsed.value,
        editorial_rights_confirmed: true,
        editorial_rights_note: rightsNote,
        published: publish,
        published_at: publish ? now : null,
        updated_at: now,
      }),
    });
    return NextResponse.json({ ok: true, article: rows[0] }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Newsroom create failed:', error instanceof Error ? error.message : 'unknown error');
    return jsonError('Could not save this article. Check the editor role and database policy.', 503);
  }
}

export async function PATCH(request: NextRequest) {
  const ctx = await editorContext(request);
  if ('error' in ctx) return ctx.error;
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return jsonError('A valid JSON body is required.', 400); }
  const id = clean(body.id, 64);
  if (!UUID.test(id)) return jsonError('A valid article ID is required.', 400);
  const parsed = validArticle(body);
  if (parsed.error || !parsed.value) return jsonError(parsed.error || 'Article details are incomplete.', 400);
  const rightsNote = clean(body.editorialRightsNote, 800);
  if (body.editorialRightsConfirmed !== true || rightsNote.length < 10) {
    return jsonError('Confirm your rights to use the summary and source, and record the basis for that permission.', 400);
  }
  const publish = body.publish === true;
  const now = new Date().toISOString();
  try {
    const rows = await rest<Array<Record<string, unknown>>>(
      ctx.url, ctx.key, ctx.token,
      'news_articles?id=eq.' + id,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          ...parsed.value,
          editorial_rights_confirmed: true,
          editorial_rights_note: rightsNote,
          published: publish,
          published_at: publish ? now : null,
          updated_at: now,
        }),
      },
    );
    if (!rows[0]) return jsonError('Article not found or no longer editable.', 404);
    return NextResponse.json({ ok: true, article: rows[0] }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Newsroom update failed:', error instanceof Error ? error.message : 'unknown error');
    return jsonError('Could not update this article.', 503);
  }
}

export async function DELETE(request: NextRequest) {
  const ctx = await editorContext(request);
  if ('error' in ctx) return ctx.error;
  let body: { id?: unknown };
  try { body = await request.json() as { id?: unknown }; }
  catch { return jsonError('A valid JSON body is required.', 400); }
  const id = clean(body.id, 64);
  if (!UUID.test(id)) return jsonError('A valid article ID is required.', 400);
  try {
    await rest(ctx.url, ctx.key, ctx.token, 'news_articles?id=eq.' + id, {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' },
    });
    return NextResponse.json({ ok: true, id }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Newsroom delete failed:', error instanceof Error ? error.message : 'unknown error');
    return jsonError('Could not delete this article. Check the editor role and database policy.', 503);
  }
}
