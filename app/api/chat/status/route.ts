import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to view AI provider status.' }, { status: 401 });

  const providers = [
    { id: 'openai', name: 'OpenAI · GPT', configured: Boolean(process.env.OPENAI_API_KEY), model: process.env.OPENAI_MODEL || 'gpt-6.2-sol' },
    { id: 'anthropic', name: 'Anthropic · Claude', configured: Boolean(process.env.ANTHROPIC_API_KEY), model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5' },
    { id: 'gemini', name: 'Google · Gemini', configured: Boolean(process.env.GEMINI_API_KEY), model: process.env.GEMINI_MODEL || 'gemini-3.8-flash' },
    { id: 'qwen', name: 'Alibaba Cloud · Qwen', configured: Boolean(process.env.DASHSCOPE_API_KEY && process.env.DASHSCOPE_BASE_URL), model: process.env.DASHSCOPE_MODEL || 'qwen4-max' },
    { id: 'deepseek', name: 'DeepSeek', configured: Boolean(process.env.DEEPSEEK_API_KEY), model: process.env.DEEPSEEK_MODEL || 'deepseek-flash' },
  ];
  return NextResponse.json({
    providers,
    modelModeAvailable: providers.some((provider) => provider.configured),
    defaultMode: 'reference',
    defaultProvider: 'auto',
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
