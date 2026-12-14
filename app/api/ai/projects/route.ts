import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const baseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const publicKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
const tokenOf = (request: NextRequest) =>
  request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  ?? request.cookies.get('rp_access_token')?.value
  ?? null;

async function rest<T>(request: NextRequest, path: string, init: RequestInit = {}): Promise<T> {
  const url = baseUrl(), key = publicKey(), token = tokenOf(request);
  if (!url || !key || !token) throw new Error('Your signed-in AI session is unavailable.');
  const headers = new Headers(init.headers);
  headers.set('apikey', key); headers.set('Authorization', 'Bearer ' + token); headers.set('Accept', 'application/json');
  if (init.body) headers.set('Content-Type', 'application/json');
  const response = await fetch(url + '/rest/v1/' + path, { ...init, headers, cache: 'no-store', signal: AbortSignal.timeout(8000) });
  const body = await response.text();
  if (!response.ok) throw new Error('AI project storage returned ' + response.status + '.');
  return (body ? JSON.parse(body) : undefined) as T;
}
const clean = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const projectFilter = "artifact_type=eq.document&payload->>kind=eq.project";

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !tokenOf(request)) return NextResponse.json({ error: 'Sign in to view your projects.' }, { status: 401 });
  try {
    const requestedId = request.nextUrl.searchParams.get('id');
    if (requestedId) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedId)) {
        return NextResponse.json({ error: 'Invalid project identifier.' }, { status: 400 });
      }
      const project = await rest<Array<{id:string;title:string;payload:Record<string,unknown>;created_at:string;updated_at:string}>>(
        request,
        'rp_ai_artifacts?id=eq.' + requestedId + '&owner_user_id=eq.' + userId + '&' + projectFilter + '&select=id,title,payload,created_at,updated_at&limit=1',
      );
      if (!project[0]) return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
      return NextResponse.json({ project: project[0] }, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    const rows = await rest<Array<{id:string;title:string;payload:Record<string,unknown>;created_at:string;updated_at:string}>>(
      request,
      'rp_ai_artifacts?owner_user_id=eq.' + userId + '&' + projectFilter + '&select=id,title,payload,created_at,updated_at&order=updated_at.desc&limit=100',
    );
    return NextResponse.json({ projects: rows }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'Could not load your projects.' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !tokenOf(request)) return NextResponse.json({ error: 'Sign in to create a project.' }, { status: 401 });
  let body: { title?: unknown; description?: unknown; instructions?: unknown };
  try { body = await request.json() as typeof body; } catch { return NextResponse.json({ error: 'A valid JSON request is required.' }, { status: 400 }); }
  const title = clean(body.title, 180), description = clean(body.description, 2000), instructions = clean(body.instructions, 4000);
  if (title.length < 2) return NextResponse.json({ error: 'Project title must contain at least 2 characters.' }, { status: 400 });
  try {
    const rows = await rest<Array<{id:string;title:string;payload:Record<string,unknown>;created_at:string}>>(request, 'rp_ai_artifacts', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        owner_user_id: userId, artifact_type: 'document', title,
        payload: { kind: 'project', version: 1, description, instructions, conversation_ids: [], created_via: 'red_planet_ai' },
      }),
    });
    return NextResponse.json({ project: rows[0] }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'Project storage is unavailable. No project was created.' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !tokenOf(request)) return NextResponse.json({ error: 'Sign in to update a project.' }, { status: 401 });
  let body: { id?: unknown; title?: unknown; description?: unknown; instructions?: unknown };
  try { body = await request.json() as typeof body; } catch { return NextResponse.json({ error: 'A valid JSON request is required.' }, { status: 400 }); }
  const id = clean(body.id, 36), title = clean(body.title, 180);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) || title.length < 2) {
    return NextResponse.json({ error: 'A valid project and title are required.' }, { status: 400 });
  }
  try {
    const existing = await rest<Array<{payload:Record<string,unknown>}>>(request,
      'rp_ai_artifacts?id=eq.' + id + '&owner_user_id=eq.' + userId + '&' + projectFilter + '&select=payload&limit=1');
    if (!existing[0]) return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    const old = existing[0].payload || {};
    const payload = { ...old, description: clean(body.description, 2000), instructions: clean(body.instructions, 4000) };
    const rows = await rest<Array<{id:string;title:string;payload:Record<string,unknown>}>>(request,
      'rp_ai_artifacts?id=eq.' + id + '&owner_user_id=eq.' + userId + '&' + projectFilter,
      { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ title, payload, updated_at: new Date().toISOString() }) });
    if (!rows[0]) return NextResponse.json({ error: 'Project update did not return a saved record.' }, { status: 409 });
    return NextResponse.json({ project: rows[0] }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'Could not update this project.' }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !tokenOf(request)) return NextResponse.json({ error: 'Sign in to delete a project.' }, { status: 401 });
  const id = request.nextUrl.searchParams.get('id') || '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return NextResponse.json({ error: 'Invalid project identifier.' }, { status: 400 });
  try {
    const rows = await rest<Array<{id:string}>>(request,
      'rp_ai_artifacts?id=eq.' + id + '&owner_user_id=eq.' + userId + '&' + projectFilter + '&select=id',
      { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    if (!rows.length) return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    return NextResponse.json({ deleted: true }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'Could not delete this project.' }, { status: 503 });
  }
}
