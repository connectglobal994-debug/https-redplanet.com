import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { careerMatch, careerSkills } from '../lib/careerMatch.ts';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');

async function browserAuth({ resendError } = {}) {
  const requests = [];
  const session = { access_token:'test-access', refresh_token:'test-refresh', expires_in:3600 };
  const auth = {
    resend: async input => { requests.push(['resend', input]); return { error:resendError || null }; },
    signUp: async input => { requests.push(['signup', input]); return { data:{session:null}, error:null }; },
    signInWithPassword: async input => { requests.push(['signin', input]); return { data:{session,user:{id:'test-user'}}, error:null }; },
    signOut: async () => { requests.push(['signout']); return { error:null }; },
    onAuthStateChange: () => {},
    getSession: async () => ({data:{session:null},error:null}),
  };
  let ready;
  const event = new Promise(resolve => { ready=resolve; });
  const window = { location:{origin:'https://www.xxxredplanet.com'}, dispatchEvent:ready };
  const fetch = async (url, init) => {
    requests.push(['fetch',url,init?.method]);
    if (url === '/api/runtime-config') return Response.json({url:'https://test.supabase.co',anonKey:'test-public'});
    if (url === '/api/account/session' && init?.method === 'DELETE') return Response.json({ok:true});
    if (url === '/api/account/session') return Response.json({authenticated:true});
    if (url === '/api/account/identity') return Response.json({authenticated:true,user:{id:'test-user'},roles:['member']});
    throw new Error('Unexpected request');
  };
  const source = read('public/account-auth.js').replace(/^import[^\n]+\n/, '');
  vm.runInNewContext(source, {window, fetch, URL, Event, console, queueMicrotask, createClient:() => ({auth})});
  await event;
  assert.ok(window.rpAccountAuth, window.rpAccountAuthError);
  return {api:window.rpAccountAuth, requests};
}

test('confirmation requests can be repeated without storing or requesting a password', async () => {
  const {api, requests} = await browserAuth();
  await api.resendConfirmation(' MEMBER@example.com ');
  await api.resendConfirmation('member@example.com');
  const resends = requests.filter(([name]) => name === 'resend');
  assert.equal(resends.length, 2);
  for (const [, input] of resends) {
    assert.equal(input.type, 'signup');
    assert.equal(input.email, 'member@example.com');
    assert.equal(input.options.emailRedirectTo, 'https://www.xxxredplanet.com/account');
    assert.ok(!('password' in input));
  }
  await assert.rejects(api.resendConfirmation('not-an-email'), /valid email/);
  assert.equal(requests.filter(([name]) => name === 'resend').length,2);
});

test('provider rate limit is surfaced rather than silently retried', async () => {
  const error = Object.assign(new Error('Too many email requests'),{status:429});
  const {api, requests} = await browserAuth({resendError:error});
  await assert.rejects(api.resendConfirmation('member@example.com'), /Too many/);
  assert.equal(requests.filter(([name]) => name === 'resend').length,1);
});

test('confirmed member signs in and out with no extra confirmation email', async () => {
  const {api, requests} = await browserAuth();
  assert.equal((await api.signUp('member@example.com','fake-password','Test Member')).confirmationRequired,true);
  assert.equal((await api.signIn('member@example.com','fake-password')).authenticated,true);
  assert.equal((await api.signOut()).ok,true);
  assert.equal(requests.filter(([name]) => name === 'resend').length,0);
  assert.ok(requests.some(entry => entry[0] === 'fetch' && entry[1] === '/api/account/session' && entry[2] === 'DELETE'));
});

test('primary home, platform and career destinations resolve to an existing route or legacy file', () => {
  const content = ['app/page.tsx','app/platforms/page.tsx','app/jobs/page.tsx','components/Navbar.tsx'].map(read).join('\n');
  const targets = [...content.matchAll(/(?:href\s*[:=]\s*|,\s*)['"](\/(?!\/)[^'"\s]+)['"]/g)].map(match => match[1]);
  assert.ok(targets.length > 30);
  for (const target of new Set(targets)) {
    const pathname = target.split(/[?#]/)[0];
    const exists = pathname === '/' || existsSync(new URL('app'+pathname+'/page.tsx',root)) || existsSync(new URL('public'+pathname,root));
    assert.ok(exists,'Missing destination: '+target);
  }
  const platforms = read('app/platforms/page.tsx');
  assert.match(platforms, /'Research Portal'[^\n]+\x27\/research\x27/);
  assert.match(platforms, /'Jobs Portal'[^\n]+\x27\/jobs\x27/);
  assert.match(read('public/listen.html'), /\/listen/);
});

test('skills comparison is deduplicated, bounded, and uses word boundaries', () => {
  const skills = careerSkills('Python, python, SQL, C++, Java, AI, ');
  assert.deepEqual(skills,['python','sql','c++','java','ai']);
  assert.deepEqual(careerMatch(skills,{title:'Python developer',description:'Experience with SQL and C++; train models in JavaScript.',category:'Engineering'}),['python','sql','c++']);
});

test('Stripe production safety remains untouched', () => {
  assert.match(read('lib/stripeSandboxRules.ts'), /env\.VERCEL_ENV!=='preview'/);
  assert.match(read('lib/stripeSandboxRules.ts'), /RP_STRIPE_TEST_ENABLED!=='true'/);
});
