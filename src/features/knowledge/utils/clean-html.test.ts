import { describe, expect, it } from 'vitest';
import { cleanArticleHtml } from './clean-html';

describe('cleanArticleHtml', () => {
  it('keeps what the editor makes and drops anything that could run', () => {
    const { html, text } = cleanArticleHtml(
      '<h2 onclick="x()">Setup</h2><p>Open <b>Self Service</b> <a href="javascript:alert(1)">bad</a> ' +
        '<a href="https://example.com">good</a></p><script>alert(1)</script>' +
        '<img src="https://evil.example/x.png"><img src="/api/v1/knowledge/images/123e4567-e89b-42d3-a456-426614174000" onerror="x()">' +
        '<div>Line two</div><iframe src="https://x"></iframe>',
    );
    expect(html).toBe(
      '<h2>Setup</h2><p>Open <b>Self Service</b> <a target="_blank" rel="noopener noreferrer">bad</a> ' +
        '<a href="https://example.com" target="_blank" rel="noopener noreferrer">good</a></p>' +
        '<img src="/api/v1/knowledge/images/123e4567-e89b-42d3-a456-426614174000" /><p>Line two</p>',
    );
    expect(text).toBe('Setup Open Self Service bad good Line two');
  });

  it('turns entities back into text', () => {
    expect(cleanArticleHtml('<p>Tom &amp; Jerry&nbsp;&lt;3</p>').text).toBe('Tom & Jerry <3');
  });
});
