import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const aiPage = readFileSync(new URL('../app/ai/page.tsx', import.meta.url), 'utf8');
const playerContext = readFileSync(new URL('../context/PlayerContext.tsx', import.meta.url), 'utf8');
const rootLayout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
const musicStudio = readFileSync(new URL('../app/music/studio/page.tsx', import.meta.url), 'utf8');
const aiMusicStudio = readFileSync(new URL('../app/music/ai-studio/page.tsx', import.meta.url), 'utf8');
const browserAuth = readFileSync(new URL('../public/account-auth.js', import.meta.url), 'utf8');
const sessionRoute = readFileSync(new URL('../app/api/account/session/route.ts', import.meta.url), 'utf8');
const accountPage = readFileSync(new URL('../app/account/page.tsx', import.meta.url), 'utf8');

test('AI assistant answers use an open text layout and scroll inside the conversation feed', () => {
  assert.match(aiPage, /ref=\{feedRef\}[^>]*overflow-y-auto/);
  assert.match(aiPage, /<article className="w-full max-w-4xl py-1/);
  assert.match(aiPage, /whitespace-pre-wrap break-words/);
  assert.match(aiPage, /feed\.scrollTo\(\{ top: feed\.scrollHeight/);
  assert.doesNotMatch(aiPage, /bottomRef\.current\?\.scrollIntoView/);
});

test('AI reply reveal is paced and does not claim provider token streaming', () => {
  assert.match(aiPage, /typedCharacters/);
  assert.match(aiPage, /The API currently returns a completed JSON response/);
  assert.match(aiPage, /setTypingMessageId\(assistantMessage\.id\)/);
});

test('global music player is rooted at the app layout for route-to-route playback continuity', () => {
  assert.match(rootLayout, /PlayerProvider/);
  assert.match(rootLayout, /MusicPlayer/);
  assert.match(playerContext, /const audio = new Audio\(\)/);
});

test('player remembers volume and registers Media Session controls when supported', () => {
  assert.match(playerContext, /redplanet\.music\.volume/);
  assert.match(playerContext, /navigator\.mediaSession/);
  assert.match(playerContext, /setHandler\('previoustrack'/);
  assert.match(playerContext, /setHandler\('nexttrack'/);
  assert.match(playerContext, /setPositionState/);
});

test('account sign-in is configured for persistent browser sessions and server refresh cookies', () => {
  assert.match(browserAuth, /persistSession:\s*true/);
  assert.match(browserAuth, /autoRefreshToken:\s*true/);
  assert.match(browserAuth, /restoreServerSession/);
  assert.match(browserAuth, /credentials:\s*"same-origin"/);
  assert.match(sessionRoute, /httpOnly:\s*true/);
  assert.match(sessionRoute, /maxAge: 60 \* 60 \* 24 \* 365/);
  assert.match(sessionRoute, /grant_type=refresh_token/);
  assert.match(accountPage, /Other website addresses[\s\S]*keep separate browser sessions/);
});

test('artist workspace supports Music IDs, personal catalogues and private release uploads', () => {
  assert.match(musicStudio, /Create your Music ID/);
  assert.match(musicStudio, /Create a Single, EP or Album/);
  assert.match(musicStudio, /upload-url/);
  assert.match(musicStudio, /Track uploaded privately/);
  assert.match(musicStudio, /Submit for review/);
});

test('AI Music reference library stays honest about provider-based generation readiness', () => {
  assert.match(aiMusicStudio, /provider connections are not configured yet/);
  assert.match(aiMusicStudio, /Private reference/);
  assert.match(aiMusicStudio, /trainingConsent/);
});


test('AI model replies stream incrementally from all configured providers', () => {
  const chatRoute = readFileSync(new URL('../app/api/chat/route.ts', import.meta.url), 'utf8');
  assert.match(chatRoute, /stream:\s*true/);
  assert.match(chatRoute, /generativelanguage\.googleapis\.com\/v1beta\/interactions/);
  assert.match(chatRoute, /response\.output_text\.delta/);
  assert.match(chatRoute, /content_block_delta/);
  assert.match(chatRoute, /event_type === 'step\.delta'/);
  assert.match(chatRoute, /choices\[0\]\?\.delta\?\.content/);
  assert.match(chatRoute, /part\.type === 'text'/);
  assert.match(chatRoute, /system_instruction: systemPrompt/);
  assert.match(chatRoute, /createProviderSseResponse/);
  assert.match(chatRoute, /text\/event-stream/);
});

test('AI chat client consumes streamed deltas and keeps the completed JSON reference fallback', () => {
  assert.match(aiPage, /contentType\.includes\('text\/event-stream'\)/);
  assert.match(aiPage, /event\.type === 'delta'/);
  assert.match(aiPage, /event\.type === 'done'/);
  assert.match(aiPage, /const data = await res\.json\(\)/);
  assert.match(aiPage, /event\.type === 'error'/);
});

test('streaming remains behind the existing server-side AI entitlement and quota gates', () => {
  const chatRoute = readFileSync(new URL('../app/api/chat/route.ts', import.meta.url), 'utf8');
  const entitlement = chatRoute.indexOf("AI_CHAT_SUBSCRIPTION_REQUIRED");
  const quota = chatRoute.indexOf("rp_ai_consume_quota");
  const providerStream = chatRoute.indexOf("createProviderSseResponse(openAIResponse");
  assert.ok(entitlement > 0 && quota > entitlement && providerStream > quota);
  assert.match(chatRoute, /getAuthenticatedUserId\(req\)/);
});


test('Red Planet AI system prompt prioritizes verified facts and labels operational status accurately', () => {
  const knowledge = readFileSync(new URL('../lib/redPlanetKnowledge.ts', import.meta.url), 'utf8');
  const chatRoute = readFileSync(new URL('../app/api/chat/route.ts', import.meta.url), 'utf8');
  const statusRoute = readFileSync(new URL('../app/api/chat/status/route.ts', import.meta.url), 'utf8');
  assert.match(knowledge, /Truth is more important than sounding certain/);
  assert.match(knowledge, /distinguish live Production functionality from Preview/);
  assert.match(knowledge, /Never invent facts, numbers, dates/);
  assert.match(chatRoute, /Prefer a correct, qualified answer over a confident guess/);
  assert.match(statusRoute, /GEMINI_MODEL \|\| 'gemini-3\.8-flash'/);
  assert.match(statusRoute, /ANTHROPIC_MODEL \|\| 'claude-sonnet-5-5'/);
  assert.match(chatRoute, /ANTHROPIC_MODEL \|\| 'claude-sonnet-5-5'/);
});


test('Qwen and DeepSeek are available through the existing authenticated, metered AI router', () => {
  const chatRoute = readFileSync(new URL('../app/api/chat/route.ts', import.meta.url), 'utf8');
  const statusRoute = readFileSync(new URL('../app/api/chat/status/route.ts', import.meta.url), 'utf8');
  const aiPage = readFileSync(new URL('../app/ai/page.tsx', import.meta.url), 'utf8');
  assert.match(chatRoute, /DASHSCOPE_API_KEY/);
  assert.match(chatRoute, /DASHSCOPE_BASE_URL/);
  assert.match(chatRoute, /DEEPSEEK_API_KEY/);
  assert.match(chatRoute, /api\.deepseek\.com\/chat\/completions/);
  assert.match(chatRoute, /createProviderSseResponse\(response/);
  assert.match(statusRoute, /id: 'qwen'/);
  assert.match(statusRoute, /id: 'deepseek'/);
  assert.match(aiPage, /'qwen' \| 'deepseek'/);
});
