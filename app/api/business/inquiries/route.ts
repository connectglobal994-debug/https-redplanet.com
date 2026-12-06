import { NextRequest, NextResponse } from 'next/server';
import { hasAnyRedPlanetRole, getVerifiedRedPlanetRoles } from '@/lib/roleAuthorization';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STAFF = ['administrator', 'platform_owner', 'department_manager', 'support_agent'] as const;
const STATUSES = new Set(['new', 'reviewing', 'awaiting_reply', 'in_discussion', 'accepted', 'declined', 'closed']);
const clean = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';

export async function POST(request: NextRequest) {
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: 'Please submit a valid form.' }, { status: 400 }); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Invalid form data.' }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  // Honeypot: accept silently without saving automated submissions.
  if (clean(input.website, 200)) return NextResponse.json({ ok: true, message: 'Your enquiry has been received.' });

  const fullName = clean(input.fullName, 120);
  const email = clean(input.email, 254).toLowerCase();
  const organization = clean(input.organization, 180);
  const phone = clean(input.phone, 40);
  const country = clean(input.country, 80);
  const message = clean(input.message, 5000);
  const budgetRange = clean(input.budgetRange, 100);
  const desiredStart = clean(input.desiredStart, 100);
  const serviceId = clean(input.serviceId, 36);

  if (fullName.length < 2 || !EMAIL.test(email) || message.length < 20) {
    return NextResponse.json({ error: 'Enter your name, a valid email address and a message of at least 20 characters.' }, { status: 400 });
  }
  if (input.consent !== true) return NextResponse.json({ error: 'Please agree to the privacy notice before sending.' }, { status: 400 });
  if (serviceId && !UUID.test(serviceId)) return NextResponse.json({ error: 'Please choose a valid service.' }, { status: 400 });
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'The enquiry service is temporarily unavailable. Your information has not been submitted.' }, { status: 503 });

  try {
    if (serviceId) {
      const services = await supabaseAdmin<Array<{ id: string }>>(
        'rp_business_services?id=eq.' + encodeURIComponent(serviceId) + '&status=eq.published&select=id&limit=1',
      );
      if (!services.length) return NextResponse.json({ error: 'That service is no longer available. Refresh and choose another.' }, { status: 400 });
    }

    const rows = await supabaseAdmin<Array<{ id: string; created_at: string }>>('rp_business_service_inquiries', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        service_id: serviceId || null,
        full_name: fullName,
        email,
        organization: organization || null,
        phone: phone || null,
        country: country || null,
        message,
        budget_range: budgetRange || null,
        desired_start: desiredStart || null,
        consented_at: new Date().toISOString(),
        source: 'website',
        status: 'new',
      }),
    });
    if (!rows[0]?.id) throw new Error('The enquiry record was not returned.');
    return NextResponse.json({ ok: true, reference: rows[0].id, message: 'Thank you. Your enquiry has been received by the Red Planet team.' }, { status: 201 });
  } catch (error) {
    console.error('Business enquiry save failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'We could not save your enquiry. Please try again later.' }, { status: 503 });
  }
}

export async function GET(request: NextRequest) {
  if (!(await hasAnyRedPlanetRole(request, STAFF))) {
    return NextResponse.json({ error: 'Staff access is required.' }, { status: 403 });
  }
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'The enquiry workspace is not configured.' }, { status: 503 });
  const params = new URLSearchParams({
    select: 'id,service_id,full_name,email,organization,phone,country,message,budget_range,desired_start,status,assigned_to,admin_notes,created_at,updated_at',
    order: 'created_at.desc',
    limit: '100',
  });
  const status = clean(request.nextUrl.searchParams.get('status'), 30);
  if (status && STATUSES.has(status)) params.set('status', 'eq.' + status);
  try {
    const inquiries = await supabaseAdmin<unknown[]>('rp_business_service_inquiries?' + params.toString());
    return NextResponse.json({ inquiries }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Business enquiry queue failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'The enquiry queue could not be loaded.' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  const identity = await getVerifiedRedPlanetRoles(request);
  if (!identity || !identity.roles.some((role) => STAFF.includes(role as typeof STAFF[number]))) {
    return NextResponse.json({ error: 'Staff access is required.' }, { status: 403 });
  }
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: 'The enquiry workspace is not configured.' }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: 'Invalid update.' }, { status: 400 }); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ error: 'Invalid update.' }, { status: 400 });
  const input = body as Record<string, unknown>;
  const id = clean(input.id, 36);
  const status = clean(input.status, 30);
  const adminNotes = typeof input.adminNotes === 'string' ? input.adminNotes.trim() : undefined;
  const assignedTo = input.assignedTo === null || input.assignedTo === '' ? null : clean(input.assignedTo, 36);

  if (!UUID.test(id)) return NextResponse.json({ error: 'A valid enquiry ID is required.' }, { status: 400 });
  if (status && !STATUSES.has(status)) return NextResponse.json({ error: 'Choose a valid enquiry status.' }, { status: 400 });
  if (assignedTo && !UUID.test(assignedTo)) return NextResponse.json({ error: 'The assignee ID is invalid.' }, { status: 400 });
  if (assignedTo) {
    try {
      const eligible = await supabaseAdmin<Array<{ user_id: string }>>(
        'user_roles?user_id=eq.' + encodeURIComponent(assignedTo) + '&role=in.(administrator,platform_owner,department_manager,support_agent)&select=user_id&limit=1',
      );
      if (!eligible.length) return NextResponse.json({ error: 'Choose an active staff member with an enquiry-management role.' }, { status: 400 });
    } catch {
      return NextResponse.json({ error: 'Staff assignment could not be verified.' }, { status: 503 });
    }
  }
  if (adminNotes !== undefined && adminNotes.length > 5000) return NextResponse.json({ error: 'Internal notes must be 5,000 characters or fewer.' }, { status: 400 });
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (status) update.status = status;
  if (adminNotes !== undefined) update.admin_notes = adminNotes || null;
  if (input.assignedTo !== undefined) update.assigned_to = assignedTo;

  try {
    const rows = await supabaseAdmin<unknown[]>('rp_business_service_inquiries?id=eq.' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(update),
    });
    if (!rows.length) return NextResponse.json({ error: 'Enquiry not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, inquiry: rows[0] });
  } catch (error) {
    console.error('Business enquiry update failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'The enquiry could not be updated.' }, { status: 503 });
  }
}
