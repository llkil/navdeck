import type { NumericFontPreference } from '@/types';
import { NUMERIC_FONT_OPTIONS } from '@/types';

export function normalizeNumericFont(raw: unknown): NumericFontPreference {
  return typeof raw === 'string' &&
    NUMERIC_FONT_OPTIONS.some((o) => o.value === raw)
    ? (raw as NumericFontPreference)
    : 'default';
}