import { describe, expect, it } from 'vitest';
import { normalizeCardStyle } from './card-style';

describe('normalizeCardStyle', () => {
  it('保留合法的三种卡片风格', () => {
    expect(normalizeCardStyle('glass')).toBe('glass');
    expect(normalizeCardStyle('elevated')).toBe('elevated');
    expect(normalizeCardStyle('flat')).toBe('flat');
  });

  it('非法值回退到默认立体风格', () => {
    expect(normalizeCardStyle('unknown')).toBe('elevated');
    expect(normalizeCardStyle(null)).toBe('elevated');
    expect(normalizeCardStyle(undefined)).toBe('elevated');
  });
});
