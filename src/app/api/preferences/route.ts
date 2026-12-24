import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { normalizeAccentTheme } from '@/lib/accent-theme';
import { normalizeAmbientBackground } from '@/lib/ambient-background';
import { normalizeCardIconSize } from '@/lib/card-icon-size';
import { normalizeCardLabelTone } from '@/lib/card-label-tone';
import { validateBody, withAuth } from '@/lib/api';
import { DEFAULT_BRAND_CONFIG, getBrandConfig } from '@/lib/brand';
import { normalizeCustomCss } from '@/lib/custom-css';
import { normalizeFontFamily } from '@/lib/font-family';
import { normalizeFontSize } from '@/lib/font-size';
import { normalizeIconStyle } from '@/lib/icon-style';
import { normalizeNumericFont } from '@/lib/numeric-font';
import { getUserPreference, setUserPreference } from '@/lib/preferences';
import {
  preferencesUpdateSchema,
  validatePreferenceValue,
} from '@/lib/validation';
import { normalizeWorkspaces } from '@/lib/workspaces';
import type { CardStyle, CategoryFilterMode, NetworkMode } from '@/types';
import {
  CARD_ICON_SIZE_DEFAULT,
  CARD_LABEL_TONE_DEFAULT,
  CARD_STYLE_DEFAULT,
  CATEGORY_FILTER_MODE_DEFAULT,
  FONT_SIZE_DEFAULT,
  WALLPAPER_SCRIM_DEFAULT,
} from '@/types';

export const dynamic = 'force-dynamic';

/**
 * 用户首选项 API
 *
 * - GET: 读取所有首选项（networkMode / theme / fontSize / searchEngine / brand）
 * - PATCH: 更新单个首选项（body: { key, value })
 */
export const GET = withAuth(async () => {
  const [
    networkMode,
    theme,
    rawFontSize,
    rawCardIconSize,
    searchEngine,
    brand,
    cardSimpleMode,
    cardStatusBadge,
    cardLatency,
    rawFontFamily,
    rawNumericFont,
    rawAccentTheme,
    rawAmbientBackground,
    rawIconStyle,
    cardStyle,
    categoryFilterMode,
    categoryCollapsible,
    quickAccessEnabled,
    rawCustomCss,
    rawWorkspaces,
    wallpaperScrim,
    portAddressFormat,
    portCustomIp,
    rawCardLabelTone,
  ] = await Promise.all([
    getUserPreference<NetworkMode>('networkMode', 'auto'),
    getUserPreference<'light' | 'dark' | 'system'>('theme', 'system'),
    getUserPreference<unknown>('fontSize', FONT_SIZE_DEFAULT),
    getUserPreference<unknown>('cardIconSize', CARD_ICON_SIZE_DEFAULT),
    getUserPreference<string>('searchEngine', 'google'),
    getBrandConfig(),
    getUserPreference<boolean>('cardSimpleMode', false),
    getUserPreference<boolean>('cardStatusBadge', true),
    getUserPreference<boolean>('cardLatency', true),
    getUserPreference<unknown>('fontFamily', 'default'),
    getUserPreference<unknown>('numericFont', 'default'),
    getUserPreference<unknown>('accentTheme', 'default'),
    getUserPreference<unknown>('ambientBackground', 'none'),
    getUserPreference<unknown>('iconStyle', 'color'),
    getUserPreference<CardStyle>('cardStyle', CARD_STYLE_DEFAULT),
    getUserPreference<CategoryFilterMode>(
      'categoryFilterMode',
      CATEGORY_FILTER_MODE_DEFAULT,
    ),
    getUserPreference<boolean>('categoryCollapsible', true),
    getUserPreference<boolean>('quickAccessEnabled', true),
    getUserPreference<unknown>('customCss', ''),
    getUserPreference<unknown>('workspaces', []),
    getUserPreference<unknown>('wallpaperScrim', WALLPAPER_SCRIM_DEFAULT),
    getUserPreference<'port' | 'ip-port' | 'url'>(
      'portAddressFormat',
      'ip-port',
    ),
    getUserPreference<string>('portCustomIp', ''),
    getUserPreference<unknown>('cardLabelTone', CARD_LABEL_TONE_DEFAULT),
  ]);

  return NextResponse.json({
    networkMode,
    theme,
    fontSize: normalizeFontSize(rawFontSize),
    cardIconSize: normalizeCardIconSize(rawCardIconSize),
    searchEngine,
    brand: brand ?? DEFAULT_BRAND_CONFIG,
    cardSimpleMode,
    cardStatusBadge,
    cardLatency,
    fontFamily: normalizeFontFamily(rawFontFamily),
    numericFont: normalizeNumericFont(rawNumericFont),
    accentTheme: normalizeAccentTheme(rawAccentTheme),
    ambientBackground: normalizeAmbientBackground(rawAmbientBackground),
    iconStyle: normalizeIconStyle(rawIconStyle),
    cardStyle:
      cardStyle === 'glass' || cardStyle === 'flat'
        ? cardStyle
        : CARD_STYLE_DEFAULT,
    categoryFilterMode:
      categoryFilterMode === 'always' || categoryFilterMode === 'off'
        ? categoryFilterMode
        : CATEGORY_FILTER_MODE_DEFAULT,
    categoryCollapsible,
    quickAccessEnabled,
    customCss: normalizeCustomCss(rawCustomCss),
    workspaces: normalizeWorkspaces(rawWorkspaces),
    wallpaperScrim:
      typeof wallpaperScrim === 'number'
        ? wallpaperScrim
        : WALLPAPER_SCRIM_DEFAULT,
    portAddressFormat:
      portAddressFormat === 'url' || portAddressFormat === 'port'
        ? portAddressFormat
        : 'ip-port',
    portCustomIp: portCustomIp || '',
    cardLabelTone: normalizeCardLabelTone(rawCardLabelTone),
  });
});

export const PATCH = withAuth(async (_session, req) => {
  const body = await req.json();
  const parsed = validateBody(preferencesUpdateSchema, body);
  if (!parsed.ok) return parsed.response;
  const { key, value } = parsed.data;

  // 校验已注册首选项的值。
  if (!validatePreferenceValue(key, value)) {
    return NextResponse.json({ error: '偏好值不合法' }, { status: 400 });
  }

  await setUserPreference(key, value);
  if (key === 'brand') revalidatePath('/', 'layout');
  return NextResponse.json({ success: true });
});
