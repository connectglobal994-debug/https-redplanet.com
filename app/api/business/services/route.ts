import { NextResponse } from 'next/server';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ServiceRow = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  features: string[];
  pricing_model: string;
  price_minor: number | null;
  currency: string;
  price_note: string;
  delivery_window: string | null;
  public_disclaimer: string | null;
};

export async function GET() {
  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ services: [], status: 'not_configured' }, { status: 503 });
  }
  try {
    const [services, providers] = await Promise.all([
      supabaseAdmin<ServiceRow[]>(
        'rp_business_services?select=id,slug,name,tagline,description,category,features,pricing_model,price_minor,currency,price_note,delivery_window,public_disclaimer&status=eq.published&order=sort_order.asc'
      ),
      supabaseAdmin<Record<string, unknown>[]>(
        'rp_accounting_provider_catalog?select=provider,display_name,description,official_docs_url,status,connection_method,supports_invoices,supports_contacts,supports_expenses,supports_reports,notes&status=neq.paused&order=sort_order.asc'
      ),
    ]);
    return NextResponse.json(
      { services, accountingProviders: providers, status: 'ok' },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
    );
  } catch (error) {
    console.error('Business catalogue retrieval failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ services: [], accountingProviders: [], status: 'unavailable' }, { status: 503 });
  }
}
