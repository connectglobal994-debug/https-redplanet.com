import { NextRequest, NextResponse } from 'next/server';
import { musicError, musicUserRest, requireMusicSession } from '@/lib/musicServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const result = await requireMusicSession(request);
  if ('response' in result) return result.response;
  let body: { projectId?: unknown; destination?: unknown };
  try { body = await request.json() as typeof body; } catch { return musicError('A valid JSON request is required.', 400); }
  const projectId = typeof body.projectId === 'string' ? body.projectId : '';
  const destination = ['spotify','apple_music','youtube_music','other_dsp'].includes(String(body.destination)) ? String(body.destination) : '';
  if (!UUID.test(projectId) || !destination) return musicError('Choose a release project and a supported distribution destination.', 400);
  try {
    const accounts = await musicUserRest<Array<{ id: string }>>(result.session,
      'rp_music_accounts?select=id&user_id=eq.' + encodeURIComponent(result.session.userId) + '&limit=1');
    if (!accounts[0]) return musicError('Music ID not found.', 404);
    const projects = await musicUserRest<Array<{ id: string; title: string; status: string; upc: string | null; label_name: string | null; copyright_line: string | null }>>(result.session,
      'rp_music_projects?select=id,title,status,upc,label_name,copyright_line&music_account_id=eq.' + encodeURIComponent(accounts[0].id)
      + '&id=eq.' + encodeURIComponent(projectId) + '&limit=1');
    const project = projects[0];
    if (!project) return musicError('Release project not found.', 404);
    if (!['approved','scheduled','published'].includes(project.status)) return musicError('Only an approved release can enter external distribution preflight.', 409);
    const tracks = await musicUserRest<Array<{ title: string; track_number: number; isrc: string | null; audio_object_path: string }>>(result.session,
      'rp_music_project_tracks?select=title,track_number,isrc,audio_object_path&project_id=eq.' + encodeURIComponent(projectId) + '&order=track_number.asc');
    const missing: string[] = [];
    if (!project.upc) missing.push('UPC/EAN release identifier');
    if (!project.label_name) missing.push('Label or self-releasing label name');
    if (!project.copyright_line) missing.push('Copyright line');
    if (!tracks.length) missing.push('At least one track');
    for (const track of tracks) if (!track.isrc) missing.push('ISRC for track ' + track.track_number + ' — ' + track.title);
    const existing = await musicUserRest<Array<Record<string, unknown>>>(result.session,
      'rp_music_distribution_jobs?select=id,status,metadata_package&project_id=eq.' + encodeURIComponent(projectId)
      + '&destination=eq.' + encodeURIComponent(destination) + '&limit=1');
    if (existing[0]) return NextResponse.json({
      job: existing[0], preflight: { ready: missing.length === 0, missing },
      external_delivery_enabled: false,
      message: 'An external delivery record already exists. No DSP has been contacted.',
    }, { headers: { 'Cache-Control': 'private, no-store' } });
    const metadata = {
      project_title: project.title,
      destination,
      track_count: tracks.length,
      release_identifier_present: Boolean(project.upc),
      missing_requirements: missing,
      format: 'DDEX ERN Release Delivery metadata package is a future export step',
    };
    const rows = await musicUserRest<Array<Record<string, unknown>>>(result.session, 'rp_music_distribution_jobs', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ project_id: projectId, destination, status: 'preflight', metadata_package: metadata }),
    });
    return NextResponse.json({
      job: rows[0],
      preflight: { ready: missing.length === 0, missing },
      external_delivery_enabled: false,
      message: missing.length
        ? 'Distribution preflight record created. Complete the missing release identifiers and metadata before delivery.'
        : 'Metadata preflight passed. An approved distribution partner and delivery credentials are still required; no DSP was contacted.',
    }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return musicError('Distribution preflight could not be created.', 503);
  }
}
