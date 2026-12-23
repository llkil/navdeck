import { describe, expect, it } from 'vitest';
import {
  normalizeCategoryFilterMode,
  shouldShowCategoryFilter,
} from './category-filter';

describe('normalizeCategoryFilterMode', () => {
  it('保留合法模式', () => {
    expect(normalizeCategoryFilterMode('auto')).toBe('auto');
    expect(normalizeCategoryFilterMode('always')).toBe('always');
    expect(normalizeCategoryFilterMode('off')).toBe('off');
  });

  it('非法值回退到 auto', () => {
    expect(normalizeCategoryFilterMode('bad')).toBe('auto');
    expect(normalizeCategoryFilterMode(null)).toBe('auto');
  });
});

describe('shouldShowCategoryFilter', () => {
  it('auto 仅多分类显示', () => {
    expect(shouldShowCategoryFilter('auto', 1)).toBe(false);
    expect(shouldShowCategoryFilter('auto', 2)).toBe(true);
  });

  it('always 始终显示，off 始终关闭', () => {
    expect(shouldShowCategoryFilter('always', 1)).toBe(true);
    expect(shouldShowCategoryFilter('off', 3)).toBe(false);
  });
});
