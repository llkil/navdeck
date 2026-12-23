import {
  FONT_FAMILY_DEFAULT,
  type FontFamilyPreference,
} from '@/types';

/** 从用户偏好值安全归一化字体风格 */
export function normalizeFontFamily(value: unknown): FontFamilyPreference {
  return value === 'rounded' || value === 'serif' || value === 'mono'
    ? value
    : FONT_FAMILY_DEFAULT;
}