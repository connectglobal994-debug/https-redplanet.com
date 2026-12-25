const BASE_URL = (process.env.RED_PLANET_BASE_URL || 'https://www.xxxredplanet.com').replace(/\/+$/, '');
const BASE_ORIGIN = new URL(BASE_URL).origin;
if (!BASE_ORIGIN.startsWith('https://')) throw new Error('Smoke target must use HTTPS.');
const TIMEOUT_MS = 15000;
const failures = [];

async function request(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(BASE_URL + path, {
      redirect: 'follow',
      headers: { 'user-agent': 'red-planet-production-smoke/1.0', accept: 'application/json,text/html' },
      signal: controller.signal,
      cache: 'no-store',
    });
    if (new URL(response.url).origin !== BASE_ORIGIN) throw new Error('Unexpected redirect origin.');
    const text = await response.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { response, text, json };
  } finally {
    clearTimeout(timer);
  }
}

function assert(condition, label, details = '') {
  if (condition) {
    console.log('PASS  ' + label + (details ? ' — ' + details : ''));
  } else {
    const message = 'FAIL  ' + label + (details ? ' — ' + details : '');
    failures.push(message);
    console.error(message);
  }
}

async function testJson(path, expectedStatus, label, check) {
  try {
    const { response, json } = await request(path);
    assert(response.status === expectedStatus, label + ' HTTP', 'expected ' + expectedStatus + ', received ' + response.status);
    if (check) assert(check(json), label + ' payload', 'payload shape only; no private data or keys logged');
  } catch (error) {
    assert(false, label, error instanceof Error ? error.message : String(error));
  }
}

async function testPage(path, label) {
  try {
    const { response, text } = await request(path);
    assert(response.status === 200, label, 'HTTP ' + response.status + ', content-type ' + (response.headers.get('content-type') || 'unknown'));
    assert((response.headers.get('content-type') || '').includes('text/html') && text.includes('<html'), label + ' HTML document');
  } catch (error) {
    assert(false, label, error instanceof Error ? error.message : String(error));
  }
}

async function checkCanonicalRedirect(start, label) {
  try {
    let current = new URL(start);
    const permittedHosts = new Set(['xxxredplanet.com','www.xxxredplanet.com']);
    for (let i = 0; i < 5; i++) {
      const response = await fetch(current, {redirect:'manual', signal:AbortSignal.timeout(TIMEOUT_MS)});
      if (![301,302,303,307,308].includes(response.status)) {
        assert(response.ok && current.origin === 'https://www.xxxredplanet.com', label, 'HTTPS canonical response');
        return;
      }
      const location = response.headers.get('location');
      if (!location) throw new Error('Missing redirect location');
      current = new URL(location,current);
      if (!permittedHosts.has(current.hostname) || !['https:','http:'].includes(current.protocol) || current.username || current.password || current.port) throw new Error('Unexpected redirect target');
    }
    throw new Error('Too many redirects');
  } catch(error) { assert(false,label,error instanceof Error ? error.message : 'Connection failed'); }
}
console.log('RED PLANET production smoke tests: ' + BASE_URL);
console.log('Read-only checks only. No account creation, writes, payments or publishing are performed.');

if (BASE_ORIGIN === 'https://www.xxxredplanet.com') {
  await checkCanonicalRedirect('https://xxxredplanet.com','Apex HTTPS and canonical redirect');
  await checkCanonicalRedirect('http://www.xxxredplanet.com','HTTP upgrades to canonical HTTPS');
}
await testJson('/api/news', 200, 'News public feed', (v) => v?.status === 'ok' && Array.isArray(v.articles));
await testJson('/api/social/platforms', 200, 'Social platform catalogue', (v) => v?.status === 'ok' && Array.isArray(v.platforms) && v.platforms.length > 0);
await testJson('/api/jobs', 200, 'Jobs public feed', (v) => v?.status === 'ok' && Array.isArray(v.jobs));
await testJson('/api/tracks', 200, 'Music track catalogue', (v) => ['success', 'seed_catalog_only'].includes(v?.status) && Array.isArray(v.tracks));
await testJson('/api/account/session', 200, 'Anonymous account session', (v) => v?.authenticated === false);
await testJson('/api/runtime-config', 200, 'Browser-safe account configuration', (v) => typeof v?.url === 'string' && v.url.startsWith('https://') && typeof v?.anonKey === 'string' && !v.anonKey.startsWith('sb_secret_'));

for (const [path, label] of [
  ['/api/research', 'Research workspace'],
  ['/api/social/connections', 'Social connections'],
  ['/api/social/queue', 'Social publishing queue'],
  ['/api/candidate/applications', 'Candidate applications'],
  ['/api/candidate/resume', 'Candidate CV'],
  ['/api/trading/workspace', 'Trading workspace'],
  ['/api/automations', 'Automation catalogue'],
  ['/api/admin/payments/status', 'Payment configuration'],
]) {
  await testJson(path, 401, label + ' authentication guard', (v) => typeof v?.error === 'string');
}
await testJson('/api/ai/knowledge', 403, 'AI knowledge administrator guard', (v) => typeof v?.error === 'string');

for (const [path, label] of [
  ['/', 'Homepage'],
  ['/tv', 'RED PLANET TV'],
  ['/music', 'Music'],
  ['/academy', 'Academy'],
  ['/account','Account'],
  ['/jobs','Careers'],
  ['/career/profile','Candidate profile'],
  ['/career/applications','Applications'],
  ['/music/submit','Music submission'],
  ['/ai','AI workspace'],
  ['/trading','Trading Center'],
  ['/automations','Automations'],
  ['/membership','Membership'],
]) {
  await testPage(path, label + ' page');
}

console.log('');
console.log('Smoke test result: ' + (failures.length ? failures.length + ' failure(s)' : 'ALL CHECKS PASSED'));
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}
