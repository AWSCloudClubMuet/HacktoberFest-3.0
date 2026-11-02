// ============================================================
// XSS-safe text helpers (frontend mirror of Backend sanitize.ts)
// ============================================================

/** Escapes HTML entities — safe for rendering untrusted text (e.g. AI responses). */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
