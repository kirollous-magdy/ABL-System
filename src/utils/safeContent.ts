export const escapeHtml = (value: unknown): string => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export const sanitizeHttpUrl = (value: unknown): string | null => {
  if (typeof value !== 'string' || !value.trim()) return null;

  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (url.protocol === 'http:' && !LOOPBACK_HOSTS.has(url.hostname)) {
      url.protocol = 'https:';
    }
    return url.href;
  } catch {
    return null;
  }
};

export const linkifyHtml = (value: unknown): string => {
  const text = String(value ?? '');
  const urlRegex = /https?:\/\/[^\s<]+/gi;
  let result = '';
  let lastIndex = 0;

  for (const match of text.matchAll(urlRegex)) {
    const index = match.index ?? 0;
    const rawUrl = match[0];
    const safeUrl = sanitizeHttpUrl(rawUrl);
    result += escapeHtml(text.slice(lastIndex, index));
    result += safeUrl
      ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(rawUrl)}</a>`
      : escapeHtml(rawUrl);
    lastIndex = index + rawUrl.length;
  }

  return result + escapeHtml(text.slice(lastIndex));
};
