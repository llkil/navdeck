import {
  CARD_ICON_SIZE_DEFAULT,
  CARD_ICON_SIZE_MAX,
  CARD_ICON_SIZE_MIN,
  type CardIconSizePreference,
} from '@/types';

/** 把偏好值规范为合法图标尺寸（像素整数）；非法值回退默认 80px */
export function normalizeCardIconSize(value: unknown): CardIconSizePreference {
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (typeof numeric !== 'number' || !Number.isFinite(numeric)) {
    return CARD_ICON_SIZE_DEFAULT;
  }
  const rounded = Math.round(numeric);
  if (rounded < CARD_ICON_SIZE_MIN || rounded > CARD_ICON_SIZE_MAX) {
    return CARD_ICON_SIZE_DEFAULT;
  }
  return rounded;
}

/** 把图标尺寸换算成随卡片缩放的倍率（80px = 1），供标题字号等联动使用 */
export function cardIconScaleOf(size: number): number {
  return Math.round((normalizeCardIconSize(size) / CARD_ICON_SIZE_DEFAULT) * 1000) / 1000;
}