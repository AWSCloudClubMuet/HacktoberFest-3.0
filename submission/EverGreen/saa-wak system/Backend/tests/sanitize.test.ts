// ============================================================
// XSS sanitization unit tests — script stripping, event-handler
// and javascript: URL removal, benign text preservation
// ============================================================
import { describe, it, expect } from 'vitest';
import { sanitizeText, escapeHtml } from '../src/lib/sanitize';

describe('sanitizeText (XSS defence)', () => {
  it('strips script tags together with their payload', () => {
    const output = sanitizeText('Hello <script>alert("xss")</script> world');
    expect(output).not.toContain('<script');
    expect(output).not.toContain('alert("xss")');
  });

  it('strips iframe/object/embed tags', () => {
    expect(sanitizeText('<iframe src="https://evil.example"></iframe>')).toBe('');
    expect(sanitizeText('<object data="x"></object>')).toBe('');
  });

  it('strips inline event-handler attributes', () => {
    expect(sanitizeText('<div onmouseover=alert(1)>safe</div>')).not.toContain(
      'onmouseover'
    );
  });

  it('strips javascript: URLs', () => {
    expect(
      sanitizeText('<a href="javascript:alert(1)">click</a>')
    ).not.toContain('javascript:');
  });

  it('keeps benign text including math comparison operators', () => {
    expect(sanitizeText('Price: 10 < 20 > 5, notes ok')).toBe(
      'Price: 10 < 20 > 5, notes ok'
    );
  });

  it('trims surrounding whitespace', () => {
    expect(sanitizeText('  padded  ')).toBe('padded');
  });

  it('returns empty input as-is', () => {
    expect(sanitizeText('')).toBe('');
  });
});

describe('escapeHtml', () => {
  it('escapes HTML entities for safe echoing', () => {
    expect(escapeHtml('<a href="x">')).toBe('&lt;a href=&quot;x&quot;&gt;');
  });
});
