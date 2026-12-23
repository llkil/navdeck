import { describe, expect, it } from 'vitest';
import { normalizeAmbientBackground } from './ambient-background';

describe('normalizeAmbientBackground', () => {
  it('保留合法背景效果', () => {
    expect(normalizeAmbientBackground('aurora')).toBe('aurora');
    expect(normalizeAmbientBackground('dusk')).toBe('dusk');
    expect(normalizeAmbientBackground('none')).toBe('none');
  });

  it('非法值回退关闭', () => {
    expect(normalizeAmbientBackground(undefined)).toBe('none');
    expect(normalizeAmbientBackground('video')).toBe('none');
  });
});