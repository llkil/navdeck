import { VStack } from '@astryxdesign/core/VStack';
import { AmbientBackgroundSetting } from '@/components/settings/AmbientBackgroundSetting';
import { CardLatencySetting } from '@/components/settings/CardLatencySetting';
import { CardStatusBadgeSetting } from '@/components/settings/CardStatusBadgeSetting';
import { CategoryFilterSetting } from '@/components/settings/CategoryFilterSetting';
import { IconStyleSetting } from '@/components/settings/IconStyleSetting';
import { ThemeForm } from '@/components/settings/ThemeForm';
import { WallpaperManager } from '@/components/settings/WallpaperManager';
import { normalizeAmbientBackground } from '@/lib/ambient-background';
import { normalizeCardStyle } from '@/lib/card-style';
import { normalizeCategoryFilterMode } from '@/lib/category-filter';
import { normalizeFontFamily } from '@/lib/font-family';
import { normalizeFontSize } from '@/lib/font-size';
import { normalizeIconStyle } from '@/lib/icon-style';
import { getUserPreference } from '@/lib/preferences';
import { getWallpaperPreferences, getWallpapers } from '@/lib/wallpaper';
import { FONT_SIZE_DEFAULT, WALLPAPER_SCRIM_DEFAULT } from '@/types';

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
    rawFontFamily,
    rawAmbientBackground,
    rawIconStyle,
    cardStatusBadge,
    cardLatency,
    cardStyle,
    categoryFilterMode,
    wallpaperScrim,
  ] = await Promise.all([
    getWallpapers(),
    getWallpaperPreferences(),
    getUserPreference<unknown>('fontSize', FONT_SIZE_DEFAULT),
    getUserPreference<unknown>('fontFamily', 'default'),
    getUserPreference<unknown>('ambientBackground', 'none'),
    getUserPreference<unknown>('iconStyle', 'color'),
    getUserPreference<boolean>('cardStatusBadge', true),
    getUserPreference<boolean>('cardLatency', true),
    getUserPreference<unknown>('cardStyle', 'elevated'),
    getUserPreference<unknown>('categoryFilterMode', 'auto'),
    getUserPreference<unknown>('wallpaperScrim', WALLPAPER_SCRIM_DEFAULT),
  ]);

  return (
    <VStack gap={6}>
      <ThemeForm
        initialFontSize={normalizeFontSize(rawFontSize)}
        initialFontFamily={normalizeFontFamily(rawFontFamily)}
        initialCardStyle={normalizeCardStyle(cardStyle)}
      >
        <CategoryFilterSetting
          initialMode={normalizeCategoryFilterMode(categoryFilterMode)}
        />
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
    </VStack>
  );
}
