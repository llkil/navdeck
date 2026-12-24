import { VStack } from '@astryxdesign/core/VStack';
import { AmbientBackgroundSetting } from '@/components/settings/AmbientBackgroundSetting';
import { CardLatencySetting } from '@/components/settings/CardLatencySetting';
import { CardStatusBadgeSetting } from '@/components/settings/CardStatusBadgeSetting';
import { CategoryCollapseSetting } from '@/components/settings/CategoryCollapseSetting';
import { CategoryFilterSetting } from '@/components/settings/CategoryFilterSetting';
import { CustomCssSetting } from '@/components/settings/CustomCssSetting';
import { IconStyleSetting } from '@/components/settings/IconStyleSetting';
import { QuickAccessSetting } from '@/components/settings/QuickAccessSetting';
import { ThemeForm } from '@/components/settings/ThemeForm';
import { WallpaperManager } from '@/components/settings/WallpaperManager';
import { normalizeAccentTheme } from '@/lib/accent-theme';
import { normalizeAmbientBackground } from '@/lib/ambient-background';
import { normalizeCardStyle } from '@/lib/card-style';
import { normalizeCardIconSize } from '@/lib/card-icon-size';
import { normalizeCardLabelTone } from '@/lib/card-label-tone';
import { normalizeCategoryFilterMode } from '@/lib/category-filter';
import { normalizeCustomCss } from '@/lib/custom-css';
import { normalizeFontFamily } from '@/lib/font-family';
import { normalizeFontSize } from '@/lib/font-size';
import { normalizeIconStyle } from '@/lib/icon-style';
import { normalizeNumericFont } from '@/lib/numeric-font';
import { getUserPreference } from '@/lib/preferences';
import { getWallpaperPreferences, getWallpapers } from '@/lib/wallpaper';
import {
  CARD_ICON_SIZE_DEFAULT,
  CARD_LABEL_TONE_DEFAULT,
  FONT_SIZE_DEFAULT,
  WALLPAPER_SCRIM_DEFAULT,
} from '@/types';

export const dynamic = 'force-dynamic';

/**
 * 外观设置页
 *
 * Linear / Vercel 风格：Card 容器 + label-above-input
 * - 外观 Card：RadioList 即时保存主题与字体大小
 * - 壁纸 Card：默认展开，本地选中态，底部「撤销 + 应用」统一保存
 */
export default async function AppearanceSettingsPage() {
  const [
    wallpapers,
    preferences,
    rawFontSize,
    rawCardIconSize,
    rawFontFamily,
    rawNumericFont,
    rawAccentTheme,
    rawAmbientBackground,
    rawIconStyle,
    cardStatusBadge,
    cardLatency,
    cardStyle,
    categoryFilterMode,
    categoryCollapsible,
    quickAccessEnabled,
    rawCustomCss,
    wallpaperScrim,
    rawCardLabelTone,
  ] = await Promise.all([
    getWallpapers(),
    getWallpaperPreferences(),
    getUserPreference<unknown>('fontSize', FONT_SIZE_DEFAULT),
    getUserPreference<unknown>('cardIconSize', CARD_ICON_SIZE_DEFAULT),
    getUserPreference<unknown>('fontFamily', 'default'),
    getUserPreference<unknown>('numericFont', 'default'),
    getUserPreference<unknown>('accentTheme', 'default'),
    getUserPreference<unknown>('ambientBackground', 'none'),
    getUserPreference<unknown>('iconStyle', 'color'),
    getUserPreference<boolean>('cardStatusBadge', true),
    getUserPreference<boolean>('cardLatency', true),
    getUserPreference<unknown>('cardStyle', 'elevated'),
    getUserPreference<unknown>('categoryFilterMode', 'auto'),
    getUserPreference<boolean>('categoryCollapsible', true),
    getUserPreference<boolean>('quickAccessEnabled', true),
    getUserPreference<unknown>('customCss', ''),
    getUserPreference<unknown>('wallpaperScrim', WALLPAPER_SCRIM_DEFAULT),
    getUserPreference<unknown>('cardLabelTone', CARD_LABEL_TONE_DEFAULT),
  ]);

  return (
    <VStack gap={6}>
      <ThemeForm
        initialFontSize={normalizeFontSize(rawFontSize)}
        initialCardIconSize={normalizeCardIconSize(rawCardIconSize)}
        initialCardLabelTone={normalizeCardLabelTone(rawCardLabelTone)}
        initialFontFamily={normalizeFontFamily(rawFontFamily)}
        initialNumericFont={normalizeNumericFont(rawNumericFont)}
        initialAccentTheme={normalizeAccentTheme(rawAccentTheme)}
        initialCardStyle={normalizeCardStyle(cardStyle)}
      >
        <CategoryFilterSetting
          initialMode={normalizeCategoryFilterMode(categoryFilterMode)}
        />
        <CategoryCollapseSetting initialEnabled={categoryCollapsible} />
        <QuickAccessSetting initialEnabled={quickAccessEnabled} />
        <CardStatusBadgeSetting initialEnabled={cardStatusBadge} />
        <CardLatencySetting initialEnabled={cardLatency} />
        <AmbientBackgroundSetting
          initialValue={normalizeAmbientBackground(rawAmbientBackground)}
        />
        <IconStyleSetting initialStyle={normalizeIconStyle(rawIconStyle)} />
      </ThemeForm>
      <WallpaperManager
        wallpapers={wallpapers}
        preferences={preferences}
        initialScrim={
          typeof wallpaperScrim === 'number'
            ? wallpaperScrim
            : WALLPAPER_SCRIM_DEFAULT
        }
      />
      <CustomCssSetting initialCss={normalizeCustomCss(rawCustomCss)} />
    </VStack>
  );
}
