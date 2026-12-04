import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type PersonaRow = {
  id: string;
  owner_user_id: string | null;
  name: string;
  presentation: 'woman' | 'man';
  tagline: string;
  description: string;
  personality_traits: string[];
  interests: string[];
  avatar_path: string | null;
  visibility: 'private' | 'public';
  status: string;
  is_official: boolean;
};

const clean = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

function cleanList(value: unknown, maxItems: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().replace(/[<>]/g, '').slice(0, 32))
    .filter(Boolean)
    .slice(0, maxItems);
}

function publicPersona(row: PersonaRow) {
  return {
    id: row.id,
    name: row.name,
    presentation: row.presentation,
    tagline: row.tagline,
    description: row.description,
    personalityTraits: row.personality_traits || [],
    interests: row.interests || [],
    avatarPath: row.avatar_path,
    visibility: row.visibility,
    status: row.status,
    isOfficial: row.is_official,
  };
}

export async function GET(request: NextRequest) {
  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ personas: [], status: 'not_configured' }, { status: 503 });
  }
  const userId = await getAuthenticatedUserId(request);
  const filter = userId
    ? 'or=(and(visibility.eq.public,status.eq.approved,age_rating.eq.general),owner_user_id.eq.' + userId + ')'
    : 'visibility=eq.public&status=eq.approved&age_rating=eq.general';

  try {
    const rows = await supabaseAdmin<PersonaRow[]>(
      'studio_personas?select=id,owner_user_id,name,presentation,tagline,description,personality_traits,interests,avatar_path,visibility,status,is_official&' +
      filter +
      '&order=is_official.desc,created_at.desc&limit=40'
    );
    return NextResponse.json({
      personas: rows.map(publicPersona),
      status: 'ok',
      authenticated: Boolean(userId),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Studio persona catalogue failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ personas: [], status: 'unavailable' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to create a character.' }, { status: 401 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'Studio backend is not configured.' }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const name = clean(body.name, 48);
  const presentation = body.presentation === 'woman' || body.presentation === 'man' ? body.presentation : '';
  const tagline = clean(body.tagline, 120);
  const description = clean(body.description, 1200);
  const personalityTraits = cleanList(body.personalityTraits, 6);
  const interests = cleanList(body.interests, 8);

  if (name.length < 2 || !presentation) {
    return NextResponse.json({ error: 'Enter a character name and choose a woman or man presentation.' }, { status: 400 });
  }
  if (personalityTraits.length < 1) {
    return NextResponse.json({ error: 'Add at least one personality trait.' }, { status: 400 });
  }

  try {
    const rows = await supabaseAdmin<PersonaRow[]>('studio_personas', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        owner_user_id: userId,
        name,
        presentation,
        tagline,
        description,
        personality_traits: personalityTraits,
        interests,
        visibility: 'private',
        status: 'draft',
        age_rating: 'general',
        is_official: false,
      }),
    });
    const created = rows[0];
    if (!created) return NextResponse.json({ error: 'Character save returned no record.' }, { status: 502 });
    return NextResponse.json({ persona: publicPersona(created), status: 'created' }, { status: 201 });
  } catch (error) {
    console.error('Studio persona creation failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Character could not be saved. Confirm the Studio database migration is applied.' }, { status: 503 });
  }
}
