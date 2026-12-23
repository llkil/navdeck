import type { IconStylePreference } from '@/types';
import { ICON_STYLE_DEFAULT } from '@/types';

/** 规范化图标风格偏好值 */
export function normalizeIconStyle(raw: unknown): IconStylePreference {
  return raw === 'mono' ? 'mono' : ICON_STYLE_DEFAULT;
}