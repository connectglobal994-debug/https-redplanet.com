import { NextResponse } from 'next/server';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RoomRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  room_type: string;
  access_level: string;
  sort_order: number;
};

export async function GET() {
  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ rooms: [], status: 'not_configured' }, { status: 503 });
  }
  try {
    const rows = await supabaseAdmin<RoomRow[]>(
      'studio_rooms?select=id,slug,name,description,room_type,access_level,sort_order&status=eq.active&age_rating=eq.general&order=sort_order.asc'
    );
    return NextResponse.json({ rooms: rows, status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Studio rooms load failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ rooms: [], status: 'unavailable' }, { status: 503 });
  }
}
