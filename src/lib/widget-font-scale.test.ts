import { describe, expect, it } from 'vitest';
import {
  clampWidgetFontScale,
  resolveWidgetFontScale,
  WIDGET_FONT_SCALE_DEFAULT,
  WIDGET_FONT_SCALE_MAX,
  WIDGET_FONT_SCALE_MIN,
} from './widget-font-scale';

describe('widget-font-scale', () => {
  it('旧实例（null/undefined）回退到默认 120%', () => {
    expect(resolveWidgetFontScale(null)).toBe(WIDGET_FONT_SCALE_DEFAULT);
    expect(resolveWidgetFontScale(undefined)).toBe(WIDGET_FONT_SCALE_DEFAULT);
  });

  it('合法值原样返回并取整', () => {
    expect(resolveWidgetFontScale(135)).toBe(135);
    expect(clampWidgetFontScale(140.4)).toBe(140);
  });

  it('越界值与非法值收敛到 80–180', () => {
    expect(clampWidgetFontScale(20)).toBe(WIDGET_FONT_SCALE_MIN);
    expect(clampWidgetFontScale(999)).toBe(WIDGET_FONT_SCALE_MAX);
    expect(clampWidgetFontScale(Number.NaN)).toBe(WIDGET_FONT_SCALE_DEFAULT);
  });
});