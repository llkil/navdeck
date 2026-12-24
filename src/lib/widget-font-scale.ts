/**
 * 单个 widget 的文字缩放（百分比）。
 *
 * 默认 120%：原来的 8–11px 辅助文字在 1080p 显示器上可读性差，
 * 统一放大 20% 作为基准，并允许在右键菜单里 80%–180% 无级调节。
 * 只作用于字体大小（不缩放卡片布局），必要时可配合边/角手柄拉大卡片。
 */
export const WIDGET_FONT_SCALE_MIN = 80;
export const WIDGET_FONT_SCALE_MAX = 180;
export const WIDGET_FONT_SCALE_DEFAULT = 120;

export function clampWidgetFontScale(value: number): number {
  if (!Number.isFinite(value)) return WIDGET_FONT_SCALE_DEFAULT;
  return Math.min(
    WIDGET_FONT_SCALE_MAX,
    Math.max(WIDGET_FONT_SCALE_MIN, Math.round(value)),
  );
}

/** 数据库为 null（旧实例）时回退默认值，非法值也归一化到合法范围 */
export function resolveWidgetFontScale(value: number | null | undefined): number {
  if (value == null) return WIDGET_FONT_SCALE_DEFAULT;
  return clampWidgetFontScale(value);
}