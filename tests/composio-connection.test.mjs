import test, {beforeEach, afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPOSIO_TOOLKITS, isComposioToolkit, createComposioLink, getComposioStatus,
  verifyComposioNotionPage, syncNotionSnapshot, verifyComposioWhatsAppNumber,
} from '../lib/composioConnection.ts';

const user = 'rp-fixture';
const key = 'synthetic-only';
const pageId = '11111111-1111-4111-8111-111111111111';
const blockId = '22222222-2222-4222-8222-222222222222';
const pagePath = pageId.replaceAll('-', '');
const blockPath = blockId.replaceAll('-', '');
const heading = 'Red Planet workflow status';
const sentinel = heading + ' — Awaiting the first verified website sync.';
const text = heading + '\nEnabled 0 of 9';
const api = 'https://backend.composio.dev/api/v3.1';
const notion = 'https://api.notion.com/v1/';
const auth = toolkit => ({id: 'ac_' + toolkit, toolkit: {slug: toolkit}, status: 'ENABLED', auth_scheme: 'OAUTH2'});
const account = toolkit => ({
  id: 'ca_' + toolkit, user_id: user, auth_config: auth(toolkit), toolkit: {slug: toolkit}, is_disabled: false,
  status: 'ACTIVE', experimental: {account_type: 'PRIVATE'}, state: {val: {access_token: 'must-never-leak'}},
});
const page = {object: 'page', id: pageId, in_trash: false};
function paragraph(content = sentinel) {
  return {
    object: 'block', type: 'paragraph', id: blockId, parent: {type: 'page_id', page_id: pageId},
    in_trash: false, paragraph: {rich_text: [{type: 'text', plain_text: content, href: null}]},
  };
}
const list = (...results) => ({object: 'list', has_more: false, next_cursor: null, results});
const proxied = (data, status = 200) => ({status, data});
const active = {items: [account('notion')]};
const originalFetch = globalThis.fetch;
const originalEnv = {...process.env};
const keys = [
  'COMPOSIO_API_KEY', 'COMPOSIO_WORKSPACE_USER_ID', 'NOTION_PAGE_ID', 'NOTION_STATUS_BLOCK_ID', 'WHATSAPP_PHONE_NUMBER_ID',
  ...COMPOSIO_TOOLKITS.flatMap(t => ['AUTH_CONFIG_ID', 'CONNECTED_ACCOUNT_ID'].map(k => 'COMPOSIO_' + t.toUpperCase() + '_' + k)),
];
let replies, requests;
beforeEach(() => {
  for (const name of keys) delete process.env[name];
  process.env.COMPOSIO_API_KEY = key;
  process.env.COMPOSIO_WORKSPACE_USER_ID = user;
  process.env.NOTION_PAGE_ID = pageId;
  for (const t of COMPOSIO_TOOLKITS) process.env['COMPOSIO_' + t.toUpperCase() + '_AUTH_CONFIG_ID'] = 'ac_' + t;
  replies = [];
  requests = [];
  globalThis.fetch = async (url, init) => {
    requests.push({url: new URL(url), init, body: init.body ? JSON.parse(init.body) : null});
    const response = replies.shift();
    if (response instanceof Error) throw response;
    if (response instanceof Response) return response;
    return Response.json(response);
  };
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const name of keys) {
    if (originalEnv[name] === undefined) delete process.env[name];
    else process.env[name] = originalEnv[name];
  }
  assert.equal(replies.length, 0, 'unexpected number of calls');
  for (const {url, init} of requests) {
    assert.equal(url.origin, 'https://backend.composio.dev');
    assert.ok(url.pathname.startsWith('/api/v3.1/'));
    assert.equal(init.headers['x-api-key'], key);
    assert.equal(init.cache, 'no-store');
    assert.equal(init.redirect, 'error');
    assert.ok(init.signal instanceof AbortSignal);
  }
});

test('configuration failures make no requests and expose only missing variable names', async () => {
  delete process.env.COMPOSIO_API_KEY;
  process.env.COMPOSIO_NOTION_AUTH_CONFIG_ID = '../bad';
  assert.deepEqual(await getComposioStatus('notion'), {
    toolkit: 'notion', configured: false, connected: false, status: 'needs_setup',
    missing: ['COMPOSIO_API_KEY', 'COMPOSIO_NOTION_AUTH_CONFIG_ID'],
  });
  for (const value of ['other', 'constructor', {}, null]) {
    assert.equal(isComposioToolkit(value), false);
    await assert.rejects(createComposioLink(value), /Unsupported/);
  }
  await assert.rejects(createComposioLink('notion'), /Configure/);
  assert.equal(requests.length, 0);
});

test('every supported toolkit binds lookup and consent to the configured workspace and OAuth config', async () => {
  for (const toolkit of COMPOSIO_TOOLKITS) {
    const redirectUrl = 'https://connect.composio.dev/link/ln_' + toolkit;
    replies.push(auth(toolkit), {items: []}, {redirect_url: redirectUrl, link_token: 'hidden'}, {items: [account(toolkit)]});
    assert.deepEqual(await createComposioLink(toolkit), {redirectUrl});
    assert.deepEqual(await getComposioStatus(toolkit), {toolkit, status: 'connected', connected: true, configured: true, missing: []});
    const [authRequest, lookup, link] = requests.slice(-4);
    assert.equal(authRequest.url.href, api + '/auth_configs/ac_' + toolkit);
    assert.equal(lookup.url.searchParams.get('user_ids'), user);
    assert.equal(lookup.url.searchParams.get('statuses'), 'ACTIVE');
    assert.equal(lookup.url.searchParams.get('toolkit_slugs'), toolkit);
    assert.equal(lookup.url.searchParams.get('auth_config_ids'), 'ac_' + toolkit);
    assert.equal(link.url.href, api + '/connected_accounts/link');
    assert.deepEqual(link.body, {auth_config_id: 'ac_' + toolkit, user_id: user});
  }
});

test('rejects redirected consent, mismatched config, duplicate links and provider error echoes', async () => {
  for (const redirect_url of ['http://connect.composio.dev/link/ln_x','https://connect.composio.dev.example/link/ln_x','https://connect.composio.dev/link/ln_x?token=hidden','https://user@connect.composio.dev/link/ln_x']) {
    replies.push(auth('notion'), {items: []}, {redirect_url});
    await assert.rejects(createComposioLink('notion'), /valid hosted/);
  }
  replies.push(auth('gmail'), {items: []});
  await assert.rejects(createComposioLink('notion'), /enabled OAuth2/);
  replies.push(auth('notion'), active);
  await assert.rejects(createComposioLink('notion'), /existing/);
  replies.push(new Response('secret', {status: 403}), {items: []});
  await assert.rejects(createComposioLink('notion'), /^Error: Could not verify Composio/);
  replies.push(new Error('credential'));
  assert.equal((await getComposioStatus('notion')).status, 'unavailable');
});

test('no account selection on mismatches, shared, stale, disabled or ambiguous accounts', async () => {
  const item = account('notion');
  for (const patch of [{user_id: 'someone-else'}, {toolkit: {slug: 'gmail'}}, {auth_config: auth('gmail')},
    {auth_config: {...item.auth_config, is_disabled: true}}, {experimental: {account_type: 'SHARED'}},
    {status: 'INITIATED'}, {is_disabled: true}, {id: 'instant_account'}]) {
    replies.push({items: [{...item, ...patch}]});
    assert.equal((await getComposioStatus('notion')).connected, false);
  }
  for (const result of [{items: [item, item]}, {items: [item], next_cursor: 'more'}, {items: [item], total_items: 2}]) {
    replies.push(result);
    assert.equal((await getComposioStatus('notion')).status, 'ambiguous');
  }
  process.env.COMPOSIO_NOTION_CONNECTED_ACCOUNT_ID = 'ca_other';
  replies.push(active);
  assert.equal((await getComposioStatus('notion')).connected, false);
  assert.equal(requests.at(-1).url.searchParams.get('connected_account_ids'), 'ca_other');
  await assert.rejects(createComposioLink('notion'), /pinned/);
});

test('page check verifies returned Notion resource identity through a fixed read-only request', async () => {
  replies.push(active, proxied(page));
  assert.deepEqual(await verifyComposioNotionPage(), {verified: true});
  assert.deepEqual(requests.at(-1).body, {
    method: 'GET', connected_account_id: 'ca_notion', user_id: user, endpoint: notion + 'pages/' + pagePath,
    parameters: [{name: 'Notion-Version', in: 'header', value: '2026-12-01'}],
  });
  for (const reply of [proxied(page, 403), proxied({...page, id: blockId}), proxied({...page, in_trash: true})]) {
    replies.push(active, reply);
    assert.deepEqual(await verifyComposioNotionPage(), {verified: false});
  }
  process.env.NOTION_PAGE_ID = '../../foreign';
  await assert.rejects(verifyComposioNotionPage(), /NOTION_PAGE_ID/);
});

test('sync checks the exact reserved paragraph before one PATCH and verifies saved text', async () => {
  replies.push(active, proxied(page), proxied(list(paragraph('Other'), paragraph())), proxied(paragraph(text)));
  assert.deepEqual(await syncNotionSnapshot(text), {synced: true});
  assert.equal(requests[2].body.endpoint, notion + 'blocks/' + pagePath + '/children?page_size=100');
  const patch = requests[3].body;
  assert.equal(patch.endpoint, notion + 'blocks/' + blockPath);
  assert.equal(patch.method, 'PATCH');
  assert.deepEqual(patch.body, {paragraph: {rich_text: [{type: 'text', text: {content: text}}]}});
  process.env.NOTION_STATUS_BLOCK_ID = blockId;
  replies.push(active, proxied(page), proxied(paragraph(text)));
  assert.deepEqual(await syncNotionSnapshot(text), {synced: true});
  assert.equal(requests.at(-1).body.method, 'GET');
  assert.equal(requests.at(-1).body.endpoint, notion + 'blocks/' + blockPath);
  replies.push(active, proxied(page), proxied(paragraph()), proxied(paragraph('unexpected')));
  assert.deepEqual(await syncNotionSnapshot(text), {synced: false});
});

test('never writes to invalid, ambiguous, incomplete, moved, or stale destinations', async () => {
  for (const value of ['Invalid', heading+'\n', text.repeat(100)]) await assert.rejects(syncNotionSnapshot(value));
  assert.equal(requests.length, 0);
  for (const value of [
    list(), list(paragraph(), paragraph()), {...list(paragraph()), has_more: true},
    list(paragraph(heading + ' — personal note')), list({...paragraph(), type: 'heading_1'}),
    list({...paragraph(), parent: {type: 'page_id', page_id: blockId}}), list({...paragraph(), in_trash: true}),
  ]) {
    replies.push(active, proxied(page), proxied(value));
    assert.deepEqual(await syncNotionSnapshot(text), {synced: false});
  }
  process.env.NOTION_STATUS_BLOCK_ID = blockId;
  replies.push(active, proxied(page), proxied({...paragraph(), id: pageId}));
  assert.deepEqual(await syncNotionSnapshot(text), {synced: false});
  assert.equal(requests.some(r => r.body?.method === 'PATCH'), false);
});

test('WhatsApp verifies the configured business phone ID using only a read-only, private Graph query', async () => {
  const id = '12345678901234567';
  const wa = {items: [account('whatsapp')]};
  process.env.WHATSAPP_PHONE_NUMBER_ID = '../invalid';
  await assert.rejects(verifyComposioWhatsAppNumber(), /WHATSAPP_PHONE_NUMBER_ID/);
  assert.equal(requests.length, 0);
  process.env.WHATSAPP_PHONE_NUMBER_ID = id;
  replies.push(wa, proxied({id, quality_rating: 'GREEN', display_phone_number: 'do-not-expose'}));
  assert.deepEqual(await verifyComposioWhatsAppNumber(), {verified: true});
  assert.deepEqual(requests.at(-1).body, {
    connected_account_id: 'ca_whatsapp', user_id: user, method: 'GET',
    endpoint: 'https://graph.facebook.com/v27.0/' + id,
    parameters: [{name: 'fields', in: 'query', value: 'id,quality_rating'}],
  });
  for (const reply of [proxied({id: '123', quality_rating: 'GREEN'}), proxied({id}), proxied({id, quality_rating: 'NA'}, 403)]) {
    replies.push(wa, reply);
    assert.deepEqual(await verifyComposioWhatsAppNumber(), {verified: false});
  }
  replies.push(active);
  await assert.rejects(verifyComposioWhatsAppNumber(), /not active/);
});
