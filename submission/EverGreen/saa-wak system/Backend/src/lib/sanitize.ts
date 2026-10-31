// ============================================================
// XSS sanitization helpers — strip dangerous HTML/script content
// from user-supplied strings before persisting or echoing them
// ============================================================

const SCRIPT_PATTERN = /<\s*(script|iframe|object|embed|form|style|link|meta|svg|math)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>|<\s*(script|iframe|object|embed|style|svg|math|img)[^>]*\/?>/gi;
const EVENT_HANDLER_PATTERN = /\son\w+\s*=\s*("|'|`)[^"']*\1|\son\w+\s*=[^\s>]+/gi;
const JAVASCRIPT_URL_PATTERN = /\s(href|src)\s*=\s*("|'|`)?\s*javascript:[^"'\s>]*(\2)?/gi;

/**
 * Removes script tags, event-handler attributes and javascript: URLs.
 * Keeps benign text (e.g., "10 < 20" is left untouched).
 */
export function sanitizeText(input: string): string {
  if (!input) return input;
  return input
    .replace(SCRIPT_PATTERN, '')
    .replace(EVENT_HANDLER_PATTERN, '')
    .replace(JAVASCRIPT_URL_PATTERN, '')
    .trim();
}

/** Escapes HTML entities — safe for echoing user content into HTML responses. */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
