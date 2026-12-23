import { describe, expect, it } from 'vitest';
import { normalizeIconStyle } from './icon-style';

describe('图标风格规范化', () => {
  it('合法值原样返回', () => {
    expect(normalizeIconStyle('mono')).toBe('mono');
    expect(normalizeIconStyle('color')).toBe('color');
  });

  it('未知值回退为原色', () => {
    expect(normalizeIconStyle('unknown')).toBe('color');
    expect(normalizeIconStyle(null)).toBe('color');
  });
});