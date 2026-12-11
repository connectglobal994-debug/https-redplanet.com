/**
 * Accept only same-origin relative paths for post-authentication navigation.
 * This deliberately rejects protocol-relative URLs and backslash-based URL tricks.
 */
export function safeInternalRedirect(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const candidate = value.trim();
  if (!candidate || candidate.length > 2048 || !candidate.startsWith('/')
    || candidate.startsWith('//') || candidate.includes('\\')
    || /[\u0000-\u001f\u007f]/.test(candidate)) return null;

  try {
    const base = 'https://redplanet.invalid';
    const parsed = new URL(candidate, base);
    if (parsed.origin !== base) return null;
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return null;
  }
}
