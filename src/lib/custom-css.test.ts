import { describe, expect, it } from 'vitest';
import {
  CUSTOM_CSS_MAX,
  escapeCustomCssForStyleTag,
  normalizeCustomCss,
} from './custom-css';

describe('custom css helpers', () => {
  it('trims and limits input', () => {
    expect(normalizeCustomCss('  .a { color: red; }  ')).toBe(
      '.a { color: red; }',
    );
    expect(normalizeCustomCss('x'.repeat(CUSTOM_CSS_MAX + 100))).toHaveLength(
      CUSTOM_CSS_MAX,
    );
    expect(normalizeCustomCss(123)).toBe('');
  });

  it('prevents closing style tag', () => {
    expect(escapeCustomCssForStyleTag('a{}</STYLE><script>')).toBe(
      'a{}<\\/style><script>',
    );
  });
});
