// ============================================================
// XSS-escape helper unit tests (frontend mirror of backend)
// ============================================================
import { describe, it, expect } from 'vitest';
import { escapeHtml } from '../sanitize';

describe('escapeHtml', () => {
  it('escapes all HTML-significant characters', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
  });

  it('escapes ampersands and quotes', () => {
    expect(escapeHtml('A & B')).toBe('A &amp; B');
    expect(escapeHtml("it's")).toBe('it&#39;s');
  });

  it('leaves plain text unchanged', () => {
    expect(escapeHtml('Wheat price is PKR 5,200 per 40 kg.')).toBe(
      'Wheat price is PKR 5,200 per 40 kg.'
    );
  });
});
