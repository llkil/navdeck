import {
  AMBIENT_BACKGROUND_DEFAULT,
  type AmbientBackground,
} from '@/types';

/** 从用户偏好值安全归一化动态背景 */
export function normalizeAmbientBackground(value: unknown): AmbientBackground {
  return value === 'aurora' || value === 'dusk'
    ? value
    : AMBIENT_BACKGROUND_DEFAULT;
}