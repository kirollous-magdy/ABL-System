import { describe, expect, it } from 'vitest';
import { escapeHtml, linkifyHtml, sanitizeHttpUrl } from '../src/utils/safeContent';

describe('safeContent', () => {
  it('escapes HTML metacharacters', () => {
    expect(escapeHtml(`<script>alert('x')</script>`)).toBe('&lt;script&gt;alert(&#039;x&#039;)&lt;/script&gt;');
  });

  it('allows HTTPS and upgrades non-loopback HTTP URLs', () => {
    expect(sanitizeHttpUrl('https://example.com/path')).toBe('https://example.com/path');
    expect(sanitizeHttpUrl('http://example.com/path')).toBe('https://example.com/path');
    expect(sanitizeHttpUrl('http://localhost:5000/health')).toBe('http://localhost:5000/health');
  });

  it('rejects unsafe protocols and linkifies safe URLs as escaped HTML', () => {
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(linkifyHtml('See https://example.com/?q=value')).toContain('rel="noopener noreferrer"');
    expect(linkifyHtml('<b>text</b>')).toBe('&lt;b&gt;text&lt;/b&gt;');
  });
});
