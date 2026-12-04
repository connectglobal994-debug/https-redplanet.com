import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type PersonaAccess = {
  id: string;
  owner_user_id: string | null;
  visibility: string;
  status: string;
  age_rating: string;
};

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to view your Studio sessions.' }, { status: 401 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ sessions: [], status: 'not_configured' }, { status: 503 });

  try {
    const rows = await supabaseAdmin<Record<string, unknown>[]>(
      'studio_ai_sessions?select=id,persona_id,room_id,session_status,memory_enabled,created_at,updated_at&owner_user_id=eq.' +
      userId + '&order=updated_at.desc&limit=30'
    );
    return NextResponse.json({ sessions: rows, status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Studio sessions load failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ sessions: [], status: 'unavailable' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to enter a Studio experience.' }, { status: 401 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Studio backend is not configured.' }, { status: 503 });

  let body: { personaId?: unknown; roomSlug?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const personaId = typeof body.personaId === 'string' ? body.personaId : '';
  const roomSlug = typeof body.roomSlug === 'string' ? body.roomSlug.trim().slice(0, 64) : '';
  if (!/^[0-9a-f-]{36}$/i.test(personaId)) {
    return NextResponse.json({ error: 'Choose a valid character.' }, { status: 400 });
  }

  try {
    const personas = await supabaseAdmin<PersonaAccess[]>(
      'studio_personas?id=eq.' + personaId + '&select=id,owner_user_id,visibility,status,age_rating&limit=1'
    );
    const persona = personas[0];
    if (!persona) return NextResponse.json({ error: 'This character is not available to your account.' }, { status: 404 });
    const canEnterPersona = persona.age_rating === 'general' && (
      persona.owner_user_id === userId ||
      (persona.visibility === 'public' && persona.status === 'approved')
    );
    if (!canEnterPersona) return NextResponse.json({ error: 'This character is not available to your account.' }, { status: 404 });

    let roomId: string | null = null;
    if (roomSlug) {
      const rooms = await supabaseAdmin<{ id: string }[]>(
        'studio_rooms?slug=eq.' + encodeURIComponent(roomSlug) + '&status=eq.active&age_rating=eq.general&select=id&limit=1'
      );
      if (!rooms[0]) return NextResponse.json({ error: 'This room is not available.' }, { status: 404 });
      roomId = rooms[0].id;
    }

    const rows = await supabaseAdmin<Record<string, unknown>[]>('studio_ai_sessions', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        owner_user_id: userId,
        persona_id: personaId,
        room_id: roomId,
        session_status: 'active',
        memory_enabled: false,
      }),
    });
    return NextResponse.json({
      session: rows[0],
      status: 'created',
      conversation: {
        status: 'provider_not_configured',
        message: 'Your private session has been created. Character conversations will become available after the model and moderation providers pass configuration and safety tests.',
      },
    }, { status: 201 });
  } catch (error) {
    console.error('Studio session creation failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not open the Studio session. Confirm the Studio database migration is applied.' }, { status: 503 });
  }
}
