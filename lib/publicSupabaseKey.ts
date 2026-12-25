// A runtime configuration route must never expose a privileged Supabase key.
// JWT decoding here is classification only, not signature verification or authorization.
export function isPublicSupabaseKey(key: string): boolean {
  if (key.startsWith('sb_publishable_')) return /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
  const pieces = key.split('.');
  if (pieces.length !== 3 || pieces.some(piece => !piece || !/^[A-Za-z0-9_-]+$/.test(piece))) return false;
  try {
    const payload: unknown = JSON.parse(Buffer.from(pieces[1]!, 'base64url').toString('utf8'));
    return !!payload && typeof payload === 'object' && 'role' in payload && payload.role === 'anon';
  } catch { return false; }
}
