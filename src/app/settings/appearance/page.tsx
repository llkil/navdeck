import { VStack } from '@astryxdesign/core/VStack';
import { CardStatusBadgeSetting } from '@/components/settings/CardStatusBadgeSetting';
import { CategoryFilterSetting } from '@/components/settings/CategoryFilterSetting';
import { ThemeForm } from '@/components/settings/ThemeForm';
import { WallpaperManager } from '@/components/settings/WallpaperManager';
import { normalizeCardStyle } from '@/lib/card-style';
import { normalizeCategoryFilterMode } from '@/lib/category-filter';
import { normalizeFontSize } from '@/lib/font-size';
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
    cardStatusBadge,
    cardStyle,
    categoryFilterMode,
    wallpaperScrim,
  ] = await Promise.all([
    getWallpapers(),
    getWallpaperPreferences(),
    getUserPreference<unknown>('fontSize', FONT_SIZE_DEFAULT),
    getUserPreference<boolean>('cardStatusBadge', true),
    getUserPreference<unknown>('cardStyle', 'elevated'),
    getUserPreference<unknown>('categoryFilterMode', 'auto'),
    getUserPreference<unknown>('wallpaperScrim', WALLPAPER_SCRIM_DEFAULT),
  ]);

  return (
    <VStack gap={6}>
      <ThemeForm
        initialFontSize={normalizeFontSize(rawFontSize)}
        initialCardStyle={normalizeCardStyle(cardStyle)}
      >
        <CategoryFilterSetting
          initialMode={normalizeCategoryFilterMode(categoryFilterMode)}
        />
        <CardStatusBadgeSetting initialEnabled={cardStatusBadge} />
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
