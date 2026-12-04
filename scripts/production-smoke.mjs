const BASE_URL = (process.env.RED_PLANET_BASE_URL || 'https://redplanet-preview.vercel.app').replace(/\/+$/, '');
const CUSTOM_DOMAIN = (process.env.RED_PLANET_CUSTOM_DOMAIN || 'https://redplanet.com').replace(/\/+$/, '');
const TIMEOUT_MS = 15000;
const failures = [];

async function requestAt(base, path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(base + path, {
      redirect: 'follow',
      headers: { 'user-agent': 'red-planet-production-smoke/1.1', accept: 'application/json,text/html' },
      signal: controller.signal,
      cache: 'no-store',
    });
    const text = await response.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { response, text, json };
  } finally { clearTimeout(timer); }
}

function assert(condition, label, details = '') {
  if (condition) console.log('PASS  ' + label + (details ? ' — ' + details : ''));
  else {
    const message = 'FAIL  ' + label + (details ? ' — ' + details : '');
    failures.push(message);
    console.error(message);
  }
}

async function testJson(path, expectedStatus, label, check) {
  try {
    const { response, json } = await requestAt(BASE_URL, path);
    assert(response.status === expectedStatus, label + ' HTTP', 'expected ' + expectedStatus + ', received ' + response.status);
    if (check) assert(check(json), label + ' payload', JSON.stringify(json).slice(0, 180));
  } catch (error) { assert(false, label, error instanceof Error ? error.message : String(error)); }
}

async function testPage(path, label) {
  try {
    const { response, text } = await requestAt(BASE_URL, path);
    assert(response.status === 200, label, 'HTTP ' + response.status + ', content-type ' + (response.headers.get('content-type') || 'unknown'));
    assert((response.headers.get('content-type') || '').includes('text/html') && text.includes('<html'), label + ' HTML document');
  } catch (error) { assert(false, label, error instanceof Error ? error.message : String(error)); }
}

async function testCustomDomain() {
  try {
    const { response, json, text } = await requestAt(CUSTOM_DOMAIN, '/api/account/session');
    assert(response.status === 200, 'Canonical custom domain route', 'GET ' + CUSTOM_DOMAIN + '/api/account/session returned HTTP ' + response.status);
    assert(json?.authenticated === false, 'Canonical custom domain serves RED PLANET app', text.slice(0, 160));
  } catch (error) { assert(false, 'Canonical custom domain', error instanceof Error ? error.message : String(error)); }
}

console.log('RED PLANET production smoke tests: ' + BASE_URL);
console.log('Canonical domain check: ' + CUSTOM_DOMAIN);
console.log('Read-only checks only. No account creation, database writes, payments or publishing are performed.');

await testJson('/api/news', 200, 'News public feed', (v) => v?.status === 'ok' && Array.isArray(v.articles));
await testJson('/api/social/platforms', 200, 'Social platform catalogue', (v) => v?.status === 'ok' && Array.isArray(v.platforms) && v.platforms.length > 0);
await testJson('/api/jobs', 200, 'Jobs public feed', (v) => v?.status === 'ok' && Array.isArray(v.jobs));
await testJson('/api/tracks', 200, 'Music track catalogue', (v) => ['success', 'seed_catalog_only'].includes(v?.status) && Array.isArray(v.tracks));
await testJson('/api/tv', 200, 'Published TV catalogue', (v) => v?.status === 'ok' && Array.isArray(v.channels) && Array.isArray(v.programs) && Array.isArray(v.articles));
await testJson('/api/account/session', 200, 'Anonymous account session', (v) => v?.authenticated === false);

for (const [path, label] of [
  ['/api/research', 'Research workspace'],
  ['/api/social/connections', 'Social connections'],
  ['/api/social/queue', 'Social publishing queue'],
  ['/api/candidate/applications', 'Candidate applications'],
  ['/api/candidate/resume', 'Candidate CV'],
  ['/api/trading/workspace', 'Trading workspace'],
]) await testJson(path, 401, label + ' authentication guard', (v) => typeof v?.error === 'string');
await testJson('/api/ai/knowledge', 403, 'AI knowledge administrator guard', (v) => typeof v?.error === 'string');

for (const [path, label] of [
  ['/', 'Homepage'],
  ['/tv', 'RED PLANET TV'],
  ['/music', 'Music'],
  ['/academy', 'Academy'],
  ['/account', 'Account'],
]) await testPage(path, label + ' page');

await testCustomDomain();

console.log('');
console.log('Smoke test result: ' + (failures.length ? failures.length + ' failure(s)' : 'ALL CHECKS PASSED'));
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }