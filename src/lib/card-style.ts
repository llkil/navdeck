import { CARD_STYLE_DEFAULT, type CardStyle } from '@/types';

/** 从用户偏好值安全归一化卡片风格 */
export function normalizeCardStyle(value: unknown): CardStyle {
  return value === 'glass' || value === 'flat' || value === 'elevated'
    ? value
    : CARD_STYLE_DEFAULT;
}
