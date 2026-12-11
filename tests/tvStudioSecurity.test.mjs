import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const studioApi = readFileSync(new URL('../app/api/tv/studio/route.ts', import.meta.url), 'utf8');
const mediaRegister = readFileSync(new URL('../app/api/tv/media/register/route.ts', import.meta.url), 'utf8');
const uploadUrl = readFileSync(new URL('../app/api/tv/media/upload-url/route.ts', import.meta.url), 'utf8');
const studioUi = readFileSync(new URL('../app/admin/tv/page.tsx', import.meta.url), 'utf8');

test('TV Studio APIs require an authenticated TV producer or administrator role', () => {
  assert.match(studioApi, /getAuthenticatedUserId\(request\)/);
  assert.match(studioApi, /administrator', 'platform_owner', 'tv_producer'/);
  assert.match(mediaRegister, /getAuthenticatedUserId\(request\)/);
});

test('new TV channels and programmes begin as private drafts', () => {
  assert.match(studioApi, /status: 'draft', created_by: auth\.session\.userId/);
  assert.match(studioApi, /status: 'draft', scheduled_at: scheduledAt/);
});

test('programme publication requires a published channel and approved public media', () => {
  assert.match(studioApi, /channels\[0\]\.status !== 'published'/);
  assert.match(studioApi, /moderation_status=eq\.approved&visibility=eq\.public/);
  assert.match(studioApi, /program\.program_type === 'live_event'/);
});

test('TV media moderation only updates pending review assets', () => {
  assert.ok(studioApi.includes('department=eq.tv&moderation_status=eq.pending'));
  assert.match(studioApi, /TV media is not pending review/);
});

test('TV programme publication rechecks the poster is still approved and public', () => {
  assert.match(studioApi, /poster_asset_id,program_type,status,scheduled_at/);
  assert.match(studioApi, /posters\[0\]/);
  assert.ok(studioApi.includes('media_type=eq.image&moderation_status=eq.approved&visibility=eq.public'));
});

test('TV uploads are registered as private pending assets and storage metadata is checked', () => {
  assert.match(mediaRegister, /moderation_status: 'pending'/);
  assert.match(mediaRegister, /visibility: 'private'/);
  assert.match(mediaRegister, /actualSize !== declaredSize/);
  assert.match(mediaRegister, /objectPath\.startsWith\(userId \+ '\/'\)/);
});

test('TV image upload limits are smaller than video limits', () => {
  assert.match(uploadUrl, /contentType\.startsWith\('image\/'\) \? 10\*1024\*1024 : 50\*1024\*1024/);
});

test('TV Studio includes private upload, moderation, programme and channel workflows', () => {
  assert.match(studioUi, /\/api\/tv\/media\/upload-url/);
  assert.match(studioUi, /\/api\/tv\/media\/register/);
  assert.match(studioUi, /moderate_media/);
  assert.match(studioUi, /publish_channel/);
  assert.match(studioUi, /publish_program/);
  assert.match(studioUi, /Preview privately/);
});
