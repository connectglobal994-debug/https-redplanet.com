import { NextRequest, NextResponse } from 'next/server';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const clean = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';

export async function POST(request: NextRequest) {
  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: 'Business enquiry service is not configured.' }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: 'A valid enquiry is required.' }, { status: 400 }); }

  // Honeypot field for basic automated-form abuse. Production launch should add
  // managed challenge/rate-limiting once the selected edge protection is configured.
  if (clean(body.website, 120)) {
    return NextResponse.json({ ok: true, message: 'Thank you. Your enquiry has been received.' }, { status: 201 });
  }

  const fullName = clean(body.fullName, 120);
  const email = clean(body.email, 254).toLowerCase();
  const organization = clean(body.organization, 180);
  const phone = clean(body.phone, 40);
  const country = clean(body.country, 80);
  const message = clean(body.message, 5000);
  const serviceId = clean(body.serviceId, 36);
  const budgetRange = clean(body.budgetRange, 100);
  const desiredStart = clean(body.desiredStart, 100);
  const consent = body.privacyConsent === true;

  if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 20 || !consent) {
    return NextResponse.json({
      error: 'Please provide your name, a valid email, a message of at least 20 characters and privacy consent.',
    }, { status: 400 });
  }
  if (serviceId && !UUID.test(serviceId)) {
    return NextResponse.json({ error: 'Please select a valid service.' }, { status: 400 });
  }

  try {
    const rows = await supabaseAdmin<Record<string, unknown>[]>('rp_business_service_inquiries', {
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
    if (!rows[0]) return NextResponse.json({ error: 'Enquiry could not be saved.' }, { status: 502 });
    return NextResponse.json({
      ok: true,
      message: 'Thank you. The Red Planet team has received your enquiry.',
      reference: rows[0].id,
    }, { status: 201 });
  } catch (error) {
    console.error('Business service enquiry save failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Your enquiry could not be saved. Please try again later.' }, { status: 503 });
  }
}
