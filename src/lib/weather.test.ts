import { describe, expect, it } from 'vitest';
import { describeWeatherCode } from './weather';

describe('describeWeatherCode', () => {
  it('常见天气码映射为中文描述', () => {
    expect(describeWeatherCode(0).label).toBe('晴');
    expect(describeWeatherCode(2).label).toBe('多云');
    expect(describeWeatherCode(63).label).toBe('雨');
    expect(describeWeatherCode(95).label).toBe('雷阵雨');
  });

  it('未知天气码有兜底描述', () => {
    expect(describeWeatherCode(999).label).toBe('未知');
  });
});