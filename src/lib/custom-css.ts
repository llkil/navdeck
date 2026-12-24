/** 自定义 CSS 最大长度 */
export const CUSTOM_CSS_MAX = 20000;

/** 规范化自定义 CSS：非字符串/空白返回空字符串，并限制最大长度 */
export function normalizeCustomCss(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed.slice(0, CUSTOM_CSS_MAX);
}

/**
 * 防止自定义 CSS 提前闭合 <style> 标签
 *
 * 即使只有管理员能编辑，也避免误粘贴 </style> 破坏页面结构。
 */
export function escapeCustomCssForStyleTag(css: string): string {
  return css.replace(/<\/style/gi, '<\\/style');
}
