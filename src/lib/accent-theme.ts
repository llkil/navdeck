import type { AccentThemePreference } from '@/types';
import { ACCENT_THEME_OPTIONS } from '@/types';

export function normalizeAccentTheme(raw: unknown): AccentThemePreference {
  return typeof raw === 'string' &&
    ACCENT_THEME_OPTIONS.some((o) => o.value === raw)
    ? (raw as AccentThemePreference)
    : 'default';
}