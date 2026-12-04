import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_MESSAGE_LENGTH = 3000;
const STAFF_ROLES = ['administrator', 'platform_owner', 'finance_operator'];
const REVIEW_STATUSES = ['new', 'reviewing', 'qualified', 'awaiting_response', 'converted', 'closed', 'unqualified'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DEFAULT_NOTIFY_EMAIL = 'redplanetcodes@gmail.com';

function redactSensitiveText(value: string): string {
  return value
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]')
    .replace(/\b(?:\+?\d[\d .()/-]{7,}\d)\b/g, '[REDACTED_PHONE]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/\b(?:api[_-]?key|secret|password|token)\s*[:=]\s*[^\s,;]+/gi, '[REDACTED_SECRET]');
}

type ManagerResult = { ok: true; userId: string } | { ok: false; message: string; status: number };

async function getInvestorManager(request: NextRequest): Promise<ManagerResult> {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return { ok: false, message: 'Sign in to access investor enquiries.', status: 401 };
  if (!hasSupabaseAdminConfig()) return { ok: false, message: 'Investor CRM is not configured.', status: 503 };
  try {
    const roles = await supabaseAdmin<Array<{ role: string }>>(
      `user_roles?user_id=eq.${encodeURIComponent(userId)}&select=role`,
    );
    if (!roles.some((row) => STAFF_ROLES.includes(row.role))) {
      return { ok: false, message: 'Investor manager access is required.', status: 403 };
    }
    return { ok: true, userId };
  } catch (error) {
    console.error('Investor CRM role check failed:', error instanceof Error ? error.message : 'unknown error');
    return { ok: false, message: 'Investor CRM access could not be verified.', status: 503 };
  }
}

export async function POST(request: NextRequest) {
  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: 'Investor enquiry storage is temporarily unavailable.' }, { status: 503 });
  }
  let parsedBody: unknown;
  try { parsedBody = await request.json(); }
  catch { return NextResponse.json({ error: 'Invalid submission payload.' }, { status: 400 }); }
  if (typeof parsedBody !== 'object' || parsedBody === null || Array.isArray(parsedBody)) {
    return NextResponse.json({ error: 'Submission body must be a JSON object.' }, { status: 400 });
  }

  const body = parsedBody as {
    name?: unknown; email?: unknown; type?: unknown; investmentTier?: unknown;
    message?: unknown; consentToExternalProcessing?: unknown;
  };
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const type = typeof body.type === 'string' ? body.type.trim() : 'investor';
  const investmentTier = typeof body.investmentTier === 'string' ? body.investmentTier.trim().slice(0, 100) : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (body.consentToExternalProcessing !== true) {
    return NextResponse.json({ error: 'Please consent to Red Planet processing this enquiry.' }, { status: 400 });
  }
  if (!name || name.length > 160 || !email || !message) {
    return NextResponse.json({ error: 'Name, email and message are required.' }, { status: 400 });
  }
  if (!EMAIL_REGEX.test(email) || email.length > 254) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }
  if (!['investor', 'collaborator', 'press', 'strategic'].includes(type)) {
    return NextResponse.json({ error: 'Choose a valid enquiry category.' }, { status: 400 });
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json({ error: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.` }, { status: 400 });
  }

  const receivedAt = new Date().toISOString();
  try {
    const saved = await supabaseAdmin<Array<{ id: string }>>('investor_enquiries', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        name, email, enquiry_type: type, investment_tier: investmentTier,
        message, consent_at: receivedAt, source: 'website',
      }),
    });
    const enquiryId = saved[0]?.id;
    if (!enquiryId) throw new Error('CRM insert returned no enquiry id');

    let notificationStatus: 'sent' | 'not_configured' | 'failed' = 'not_configured';
    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM_EMAIL;
    if (apiKey && fromEmail) {
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: fromEmail, to: [DEFAULT_NOTIFY_EMAIL], reply_to: email,
            subject: `Red Planet enquiry — ${name}`,
            text: [
              'RED PLANET BUSINESS ENQUIRY', `CRM reference: ${enquiryId}`,
              `Name: ${name}`, `Email: ${email}`, `Enquiry type: ${type}`,
              `Plan / tier: ${investmentTier || 'Not specified'}`, `Received: ${receivedAt}`, '',
              redactSensitiveText(message),
            ].join('\n'),
          }),
        });
        notificationStatus = response.ok ? 'sent' : 'failed';
        if (!response.ok) console.error('Investor notification provider returned status:', response.status);
      } catch (error) {
        notificationStatus = 'failed';
        console.error('Investor notification request failed:', error instanceof Error ? error.message : 'unknown error');
      }
    }

    return NextResponse.json({
      success: true, status: 'SAVED', enquiryId, notificationStatus,
      message: 'Your enquiry has been saved securely to Red Planet. The team will review it and follow up.',
      timestamp: receivedAt,
    }, { status: 201 });
  } catch (error) {
    console.error('Investor CRM save failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ success: false, status: 'SAVE_FAILED', error: 'The platform could not save your enquiry. Please try again later.' }, { status: 503 });
  }
}

export async function GET(request: NextRequest) {
  const manager = await getInvestorManager(request);
  if (!manager.ok) return NextResponse.json({ error: manager.message }, { status: manager.status });

  const status = request.nextUrl.searchParams.get('status');
  const parsedLimit = Number.parseInt(request.nextUrl.searchParams.get('limit') ?? '50', 10);
  const parsedOffset = Number.parseInt(request.nextUrl.searchParams.get('offset') ?? '0', 10);
  const limit = Math.min(Number.isFinite(parsedLimit) ? Math.max(parsedLimit, 1) : 50, 100);
  const offset = Math.max(Number.isFinite(parsedOffset) ? parsedOffset : 0, 0);
  if (status && !REVIEW_STATUSES.includes(status)) {
    return NextResponse.json({ error: 'Invalid CRM status filter.' }, { status: 400 });
  }

  try {
    const filter = status ? `&status=eq.${status}` : '';
    const rows = await supabaseAdmin<Record<string, unknown>[]>(
      `investor_enquiries?select=id,name,email,enquiry_type,investment_tier,message,status,assigned_to,staff_notes,source,created_at,updated_at&order=created_at.desc&limit=${limit}&offset=${offset}${filter}`,
    );
    return NextResponse.json({ enquiries: rows, limit, offset, returned: rows.length }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Investor CRM queue load failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Investor enquiries could not be loaded.' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  const manager = await getInvestorManager(request);
  if (!manager.ok) return NextResponse.json({ error: manager.message }, { status: manager.status });

  let body: { id?: unknown; status?: unknown; staffNotes?: unknown; assignedTo?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const id = typeof body.id === 'string' ? body.id : '';
  if (!UUID.test(id)) return NextResponse.json({ error: 'A valid enquiry id is required.' }, { status: 400 });
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !REVIEW_STATUSES.includes(body.status)) {
      return NextResponse.json({ error: 'Choose a valid CRM status.' }, { status: 400 });
    }
    patch.status = body.status;
  }
  if (body.staffNotes !== undefined) {
    if (typeof body.staffNotes !== 'string' || body.staffNotes.length > 5000) {
      return NextResponse.json({ error: 'Staff notes must be 5,000 characters or fewer.' }, { status: 400 });
    }
    patch.staff_notes = body.staffNotes.trim();
  }
  if (body.assignedTo !== undefined) {
    if (body.assignedTo !== null && (typeof body.assignedTo !== 'string' || !UUID.test(body.assignedTo))) {
      return NextResponse.json({ error: 'Assigned staff user is invalid.' }, { status: 400 });
    }
    patch.assigned_to = body.assignedTo;
  }
  if (Object.keys(patch).length === 1) {
    return NextResponse.json({ error: 'No CRM changes were supplied.' }, { status: 400 });
  }

  try {
    const rows = await supabaseAdmin<Record<string, unknown>[]>(
      `investor_enquiries?id=eq.${id}`,
      { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(patch) },
    );
    if (!rows.length) return NextResponse.json({ error: 'Enquiry not found.' }, { status: 404 });
    return NextResponse.json({ success: true, enquiry: rows[0] }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Investor CRM update failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not update this enquiry.' }, { status: 503 });
  }
}
