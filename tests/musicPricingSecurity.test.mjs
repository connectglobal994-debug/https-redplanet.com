import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pricingApi = readFileSync(new URL('../app/api/admin/music/pricing/route.ts', import.meta.url), 'utf8');
const publicPricing = readFileSync(new URL('../app/api/music/pricing/route.ts', import.meta.url), 'utf8');
const checkoutFunction = readFileSync(new URL('../supabase/functions/music-create-checkout/index.ts', import.meta.url), 'utf8');

test('only finance staff can manage the Music submission price list', () => {
  assert.match(pricingApi, /administrator', 'platform_owner', 'finance_operator'/);
  assert.match(pricingApi, /hasAnyRedPlanetRole/);
  assert.match(pricingApi, /PRODUCT_KEYS/);
});

test('a Music submission price cannot be activated without KES and an approval note', () => {
  assert.match(pricingApi, /currency !== 'KES'/);
  assert.match(pricingApi, /active && \(priceMinor === null \|\| approvalNote.length < 20\)/);
});

test('public price catalogue remains separate from AI membership and exposes no checkout switch', () => {
  assert.match(publicPricing, /rp_music_submission_products/);
  assert.match(publicPricing, /checkout_enabled:\s*false/);
});

test('Music checkout still requires an explicit server-side payment enable switch', () => {
  assert.match(checkoutFunction, /PAYMENTS_CHECKOUT_ENABLED/);
  assert.match(checkoutFunction, /MUSIC_CHECKOUT_DISABLED/);
});
