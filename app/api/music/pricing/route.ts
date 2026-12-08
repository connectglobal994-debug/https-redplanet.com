import { NextResponse } from 'next/server';
import { hasSupabasePublicConfig, supabasePublic } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Product = {
  product_key: string;
  name: string;
  description: string;
  currency: string;
  price_minor: number | null;
  active: boolean;
};

export async function GET() {
  if (!hasSupabasePublicConfig()) return NextResponse.json({ products: [], status: 'not_configured' }, { status: 503 });
  try {
    const products = await supabasePublic<Product[]>(
      'rp_music_submission_products?select=product_key,name,description,currency,price_minor,active&active=eq.true&order=name.asc'
    );
    return NextResponse.json({
      products,
      status: products.length ? 'available' : 'awaiting_price_approval',
      checkout_enabled: false,
      message: products.length
        ? 'Published Music submission products are listed. Checkout remains disabled until payment verification is configured.'
        : 'Music submission products are registered separately from AI subscriptions. Final KES prices and payment terms still need management approval.',
    }, { headers: { 'Cache-Control': 'public, max-age=60' } });
  } catch {
    return NextResponse.json({ products: [], status: 'unavailable' }, { status: 503 });
  }
}
