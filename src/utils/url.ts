const SAFE_HTTP_PROTOCOLS = new Set(['http:', 'https:']);
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const SAFE_RELATIVE_IMAGE_RE = /^\/images\/[A-Za-z0-9/_-]+\.(?:jpe?g|png|webp)$/i;
const SAFE_EMAIL_RE = /^[^\s@<>'"()]+@[^\s@<>'"()]+\.[^\s@<>'"()]+$/;

/**
 * Allows only explicit http(s) URLs; rejects javascript:, data:, vbscript:, and malformed links.
 */
export function sanitizeHttpUrl(raw: string | undefined | null): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (!SAFE_HTTP_PROTOCOLS.has(parsed.protocol)) {
      return '';
    }
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * Allows local /images/* paths, validated http(s) URLs, or JPEG/PNG/WebP base64 previews.
 */
export function sanitizeImageSrc(raw: string | undefined | null): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('/')) {
    if (trimmed.includes('..') || trimmed.includes('\\')) return '';
    return SAFE_RELATIVE_IMAGE_RE.test(trimmed) ? trimmed : '';
  }

  if (trimmed.startsWith('data:')) {
    return SAFE_DATA_IMAGE_RE.test(trimmed) ? trimmed : '';
  }

  return sanitizeHttpUrl(trimmed);
}

export function sanitizeEmail(raw: string | undefined | null): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return SAFE_EMAIL_RE.test(trimmed) ? trimmed : '';
}

export function sanitizeWhatsappDigits(raw: string | undefined | null): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^0-9]/g, '').slice(0, 20);
}
