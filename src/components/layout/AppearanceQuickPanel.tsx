'use client';

import { Dialog } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { X } from 'lucide-react';
import { AmbientBackgroundSetting } from '@/components/settings/AmbientBackgroundSetting';
import { CardLatencySetting } from '@/components/settings/CardLatencySetting';
import { CardStatusBadgeSetting } from '@/components/settings/CardStatusBadgeSetting';
import { CategoryCollapseSetting } from '@/components/settings/CategoryCollapseSetting';
import { CategoryFilterSetting } from '@/components/settings/CategoryFilterSetting';
import { IconStyleSetting } from '@/components/settings/IconStyleSetting';
import { QuickAccessSetting } from '@/components/settings/QuickAccessSetting';
import { SettingsSection } from '@/components/settings/SettingsSection';
import { ThemeForm } from '@/components/settings/ThemeForm';
import { ViewDisplaySetting } from '@/components/settings/ViewDisplaySetting';
import { WallpaperManager } from '@/components/settings/WallpaperManager';
import { DIALOG_WIDTH } from '@/lib/design-tokens';
import type {
  AccentThemePreference,
  AmbientBackground,
  CardIconSizePreference,
  CardLabelTonePreference,
  CardStyle,
  CategoryFilterMode,
  FontFamilyPreference,
  FontSizePreference,
  IconStylePreference,
  NumericFontPreference,
  Wallpaper,
  WallpaperPreferences,
} from '@/types';

/** 外观快捷面板数据包（首页 SSR 取好后经工具栏透传） */
export interface AppearancePanelData {
  wallpapers: Wallpaper[];
  wallpaperPreferences: WallpaperPreferences;
  wallpaperScrim: number;
  fontSize: FontSizePreference;
  cardIconSize: CardIconSizePreference;
  cardLabelTone: CardLabelTonePreference;
  fontFamily: FontFamilyPreference;
  numericFont: NumericFontPreference;
  accentTheme: AccentThemePreference;
  cardStatusBadge: boolean;
  cardLatency: boolean;
  cardStyle: CardStyle;
  categoryFilterMode: CategoryFilterMode;
  categoryCollapsible: boolean;
  quickAccessEnabled: boolean;
  ambientBackground: AmbientBackground;
  iconStyle: IconStylePreference;
}

interface AppearanceQuickPanelProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  data: AppearancePanelData;
  /** 卡片简洁模式（工具栏 SSR 初始值，传入「显示」分区） */
  cardSimpleMode: boolean;
}

/**
 * 外观快捷面板（头像菜单入口）
 *
 * 贴视口右侧的纵向面板，直接复用外观设置页同一套组件
 * （ThemeForm / CardStatusBadgeSetting / WallpaperManager），零复制：
 * 主题与字号即时保存，壁纸上传删除走 router.refresh()，行为与设置页一致。
 */
export function AppearanceQuickPanel({
  isOpen,
  onOpenChange,
  data,
  cardSimpleMode,
}: AppearanceQuickPanelProps) {
  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      aria-label="外观快捷设置"
      purpose="info"
      width={DIALOG_WIDTH.md}
      padding={4}
      maxHeight="calc(100dvh - 32px)"
      position={{ end: 16, top: 16, bottom: 16 }}
    >
      {/* settings-scope：与设置页共用同一套放大字号（按钮/标题/说明文字统一） */}
      <VStack gap={4} className="settings-scope">
        <HStack justify="between" align="center">
          <Text size="base" weight="semibold" className="text-primary">
            外观
          </Text>
          <IconButton
            label="关闭"
            icon={<X size={16} />}
            variant="ghost"
            onClick={() => onOpenChange(false)}
          />
        </HStack>
        {/* 高度 = 对话框 maxHeight 偏移(32px) + 内边距/标题行/间距(约 5.5rem，随字号缩放) */}
        <div className="max-h-[calc(100dvh-32px-5.5rem)] overflow-y-auto">
          <VStack gap={4}>
            <ThemeForm
              title="主题与字体"
              initialFontSize={data.fontSize}
              initialCardIconSize={data.cardIconSize}
              initialCardLabelTone={data.cardLabelTone}
              initialFontFamily={data.fontFamily}
              initialNumericFont={data.numericFont}
              initialAccentTheme={data.accentTheme}
              initialCardStyle={data.cardStyle}
            >
              <CategoryFilterSetting initialMode={data.categoryFilterMode} />
              <CategoryCollapseSetting
                initialEnabled={data.categoryCollapsible}
              />
              <QuickAccessSetting initialEnabled={data.quickAccessEnabled} />
              <CardStatusBadgeSetting initialEnabled={data.cardStatusBadge} />
              <CardLatencySetting initialEnabled={data.cardLatency} />
              <AmbientBackgroundSetting initialValue={data.ambientBackground} />
              <IconStyleSetting initialStyle={data.iconStyle} />
            </ThemeForm>
            <SettingsSection
              title="显示"
              description="卡片与 Widget 横条的显示开关（与工具栏同步）"
            >
              <ViewDisplaySetting initialCardSimpleMode={cardSimpleMode} />
            </SettingsSection>
            <WallpaperManager
              wallpapers={data.wallpapers}
              preferences={data.wallpaperPreferences}
              initialScrim={data.wallpaperScrim}
            />
          </VStack>
        </div>
      </VStack>
    </Dialog>
  );
}
