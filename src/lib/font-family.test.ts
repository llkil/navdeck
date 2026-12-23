import { describe, expect, it } from 'vitest';
import { normalizeFontFamily } from './font-family';

describe('normalizeFontFamily', () => {
  it('保留合法字体风格', () => {
    expect(normalizeFontFamily('rounded')).toBe('rounded');
    expect(normalizeFontFamily('serif')).toBe('serif');
    expect(normalizeFontFamily('mono')).toBe('mono');
    expect(normalizeFontFamily('default')).toBe('default');
  });

  it('非法值回退默认', () => {
    expect(normalizeFontFamily(undefined)).toBe('default');
    expect(normalizeFontFamily('comic')).toBe('default');
    expect(normalizeFontFamily(123)).toBe('default');
  });
});