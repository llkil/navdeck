import { AppShell } from '@astryxdesign/core/AppShell';
import { VStack } from '@astryxdesign/core/VStack';
import { headers } from 'next/headers';
import type { AppearancePanelData } from '@/components/layout/AppearanceQuickPanel';
import { BackgroundLayer } from '@/components/layout/BackgroundLayer';
import { DefaultPasswordBanner } from '@/components/layout/DefaultPasswordBanner';
import { EditModeBanner } from '@/components/layout/EditModeBanner';
import { FloatingLogo } from '@/components/layout/FloatingLogo';
import { FloatingToolbar } from '@/components/layout/FloatingToolbar';
import { HomeClock } from '@/components/layout/HomeClock';
import { HomeContent } from '@/components/layout/HomeContent';
import { HomeQuickAccess } from '@/components/layout/HomeQuickAccess';
import { WidgetBar } from '@/components/layout/WidgetBar';
import { SearchBox } from '@/components/search/SearchBox';
import { HotSearchPanel } from '@/components/search/HotSearchPanel';
import { normalizeAccentTheme } from '@/lib/accent-theme';
import { normalizeAmbientBackground } from '@/lib/ambient-background';
import { getBrandConfig } from '@/lib/brand';
import { normalizeCardStyle } from '@/lib/card-style';
import { normalizeCategoryFilterMode } from '@/lib/category-filter';
import { prisma } from '@/lib/db';
import { normalizeFontFamily } from '@/lib/font-family';
import { normalizeFontSize } from '@/lib/font-size';
import { normalizeCardIconSize } from '@/lib/card-icon-size';
import { normalizeCardLabelTone } from '@/lib/card-label-tone';
import { normalizeIconStyle } from '@/lib/icon-style';
import { normalizeNumericFont } from '@/lib/numeric-font';
import { resolveAutoNetworkMode } from '@/lib/network-mode';
import { getUserPreference } from '@/lib/preferences';
import { listSearchEngines } from '@/lib/search-engines';
import { isUsingDefaultPassword } from '@/lib/security';
import { getWallpaperPreferences, getWallpapers } from '@/lib/wallpaper';
import { normalizeWorkspaces } from '@/lib/workspaces';
import {
  CARD_ICON_SIZE_DEFAULT,
  CARD_LABEL_TONE_DEFAULT,
  type Card,
  type CardLuckyState,
  type Category,
  FONT_SIZE_DEFAULT,
  type NetworkMode,
  type SearchEngine,
  WALLPAPER_SCRIM_DEFAULT,
  type WidgetKey,
} from '@/types';

/**
 * 主页（服务端取数）
 *
 * 结构：
 * - 左上：FloatingLogo（fixed）
 * - 右上：FloatingToolbar（fixed floating pill）
 * - 主体容器：max-w-1360px 居中
 *   - 首屏三段：居中时钟/搜索、widget 横条、图标分类区
 *   - 搜索保持独立焦点，widget 以等宽横条承载状态信息
 */
// 主页读库（分类/卡片/偏好），必须每请求动态渲染；
// 否则生产构建会预渲染空库快照并永久缓存，同步/新建的卡片永远不出现
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  // 并行获取所有独立数据（无依赖关系，Promise.all 减少总等待时间）
  const [
    categories,
    unclassifiedCards,
    networkMode,
    searchEngine,
    widgetInstances,
    wallpapers,
    wallpaperPreferences,
    brand,
    engines,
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
    rawWorkspaces,
    usingDefaultPassword,
    wallpaperScrim,
    rawFontSize,
    rawCardIconSize,
    rawCardLabelTone,
    requestHeaders,
  ] = await Promise.all([
    // 取所有分类（含卡片），按 order 排序
    prisma.category.findMany({
      orderBy: { order: 'asc' },
      include: { cards: { orderBy: { order: 'asc' } } },
    }),
    // 取未分类卡片
    prisma.card.findMany({
      where: { categoryId: null },
      orderBy: { order: 'asc' },
    }),
    // 网络模式（供 NetworkToggle 初始值，避免客户端闪烁）
    getUserPreference<NetworkMode>('networkMode', 'auto'),
    // 搜索引擎（供 SearchBox 初始值，避免客户端闪烁）
    getUserPreference<SearchEngine>('searchEngine', 'google'),
    // widget 实例（SSR 初始值，避免客户端闪烁）
    prisma.widgetInstance.findMany({ orderBy: { order: 'asc' } }),
    // 壁纸列表 + 偏好（SSR 初始值，客户端根据当前主题选择显示）
    getWallpapers(),
    getWallpaperPreferences(),
    getBrandConfig(),
    // 合并引擎列表（内置 + 自定义，SSR 传入避免客户端闪烁）
    listSearchEngines(),
    // 卡片简洁模式（SSR 初始值，避免客户端闪烁）
    getUserPreference<boolean>('cardSimpleMode', false),
    // 卡片状态徽章显隐（SSR 初始值，避免客户端闪烁）
    getUserPreference<boolean>('cardStatusBadge', true),
    // 卡片延迟徽章显隐（SSR 初始值）
    getUserPreference<boolean>('cardLatency', true),
    // 界面字体风格（SSR 初始值）
    getUserPreference<unknown>('fontFamily', 'default'),
    // 挂件数字字体（SSR 初始值）
    getUserPreference<unknown>('numericFont', 'default'),
    // 主题强调色预设（SSR 初始值）
    getUserPreference<unknown>('accentTheme', 'default'),
    // 动态背景（SSR 初始值）
    getUserPreference<unknown>('ambientBackground', 'none'),
    // 图标风格（SSR 初始值）
    getUserPreference<unknown>('iconStyle', 'color'),
    // 卡片外观风格（SSR 初始值，避免客户端闪烁）
    getUserPreference<unknown>('cardStyle', 'elevated'),
    // 分类筛选条显示模式（SSR 初始值）
    getUserPreference<unknown>('categoryFilterMode', 'auto'),
    // 分类折叠按钮开关
    getUserPreference<boolean>('categoryCollapsible', true),
    // 快捷访问条开关
    getUserPreference<boolean>('quickAccessEnabled', true),
    // 多页面工作区
    getUserPreference<unknown>('workspaces', []),
    // 默认密码检测（安全提示横幅）
    isUsingDefaultPassword(),
    // 壁纸遮罩强度（外观设置可调）
    getUserPreference<unknown>('wallpaperScrim', WALLPAPER_SCRIM_DEFAULT),
    // 字体大小（外观快捷面板初始值）
    getUserPreference<unknown>('fontSize', FONT_SIZE_DEFAULT),
    // 快捷方式图标大小（外观快捷面板初始值）
    getUserPreference<unknown>('cardIconSize', CARD_ICON_SIZE_DEFAULT),
    // 快捷方式名称颜色（外观快捷面板初始值）
    getUserPreference<unknown>('cardLabelTone', CARD_LABEL_TONE_DEFAULT),
    // 读取当前请求的 Host，用于自动网络模式判断内外网
    headers(),
  ]);

  // 遮罩强度兜底：BackgroundLayer 与外观快捷面板共用同一解析值
  const wallpaperScrimValue =
    typeof wallpaperScrim === 'number'
      ? wallpaperScrim
      : WALLPAPER_SCRIM_DEFAULT;

  const initialInstances = widgetInstances.map((i) => ({
    id: i.id,
    widgetKey: i.widgetKey as WidgetKey,
    order: i.order,
    size: i.size as 'S' | 'M' | 'L',
    x: i.x,
    y: i.y,
    w: i.w,
    h: i.h,
    fontScale: i.fontScale,
  }));

  // 序列化日期为字符串（Prisma Date → JSON 友好，Category 无 createdAt/updatedAt）
  // lucky 字段：Prisma 返回 JsonValue，断言为 CardLuckyState（结构由 service 层保证）
  const serializedCategories: Category[] = categories.map((c) => ({
    id: c.id,
    name: c.name,
    icon: c.icon,
    color: c.color,
    order: c.order,
    cards: c.cards.map((card) => ({
      ...card,
      // Prisma Boolean → 显式携带，保证序列化结构稳定
      openInDialog: card.openInDialog,
      createdAt: card.createdAt.toISOString(),
      updatedAt: card.updatedAt.toISOString(),
      lucky: card.lucky as CardLuckyState | null,
    })),
  }));

  const serializedUnclassified: Card[] = unclassifiedCards.map((c) => ({
    ...c,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    lucky: c.lucky as CardLuckyState | null,
  }));

  // 快捷访问条（搜索栏下方）用到的全部卡片
  const allCards: Card[] = [
    ...serializedCategories.flatMap((category) => category.cards ?? []),
    ...serializedUnclassified,
  ];

  const normalizedCardStyle = normalizeCardStyle(cardStyle);
  const normalizedCategoryFilterMode =
    normalizeCategoryFilterMode(categoryFilterMode);
  const normalizedFontFamily = normalizeFontFamily(rawFontFamily);
  const normalizedNumericFont = normalizeNumericFont(rawNumericFont);
  const normalizedAccentTheme = normalizeAccentTheme(rawAccentTheme);
  const normalizedAmbientBackground =
    normalizeAmbientBackground(rawAmbientBackground);
  const normalizedIconStyle = normalizeIconStyle(rawIconStyle);

  // 自动模式：按访问面板时的 Host 决定卡片默认走内网还是外网。
  // 反代通常通过 x-forwarded-host 透传原始域名，优先使用它。
  const forwardedHost = requestHeaders.get('x-forwarded-host');
  const rawHost = forwardedHost ?? requestHeaders.get('host') ?? '';
  const hostname = rawHost.split(',')[0].trim().replace(/:\d+$/, '');
  const autoNetworkMode = resolveAutoNetworkMode(hostname);

  return (
    <>
      <BackgroundLayer
        wallpapers={wallpapers}
        preferences={wallpaperPreferences}
        scrim={wallpaperScrimValue}
        ambientBackground={normalizedAmbientBackground}
      />
      <AppShell
        contentPadding={4}
        height="auto"
        // 背景透明：StyleX 的 x1eiddq6 类设置了不透明 background-body 色，
        // 用 inline style 覆盖让 BackgroundLayer 透出来
        style={{ backgroundColor: 'transparent' }}
      >
        <FloatingLogo brand={brand} />
        <FloatingToolbar
          networkMode={networkMode}
          cardSimpleMode={cardSimpleMode}
          appearance={
            {
              wallpapers,
              wallpaperPreferences,
              wallpaperScrim: wallpaperScrimValue,
              fontSize: normalizeFontSize(rawFontSize),
              cardIconSize: normalizeCardIconSize(rawCardIconSize),
              cardLabelTone: normalizeCardLabelTone(rawCardLabelTone),
              fontFamily: normalizedFontFamily,
              numericFont: normalizedNumericFont,
              accentTheme: normalizedAccentTheme,
              cardStatusBadge,
              cardLatency,
              cardStyle: normalizedCardStyle,
              categoryFilterMode: normalizedCategoryFilterMode,
              categoryCollapsible,
              quickAccessEnabled,
              ambientBackground: normalizedAmbientBackground,
              iconStyle: normalizedIconStyle,
            } satisfies AppearancePanelData
          }
        />
        <EditModeBanner />

        {/* 首屏整体上提：顶部留白收紧到刚好避开悬浮工具栏、三段间距压缩，
            时钟/搜索更靠上；搜索栏下依次是百度热搜与「最近打开 / 最常使用」快捷条。 */}
        <VStack gap={5} className="mx-auto w-full max-w-[1360px] pt-20">
          {usingDefaultPassword && <DefaultPasswordBanner />}
          <VStack gap={3} className="mx-auto w-full max-w-[960px]">
            <HomeClock />
            <SearchBox initialEngine={searchEngine} engines={engines} />
            <HotSearchPanel source="baidu" />
            <HotSearchPanel source="weibo" />
            {quickAccessEnabled && allCards.length > 0 && (
              <HomeQuickAccess
                cards={allCards}
                networkMode={networkMode}
                initialEnabled={quickAccessEnabled}
              />
            )}
          </VStack>

          <WidgetBar initialInstances={initialInstances} />

          <HomeContent
            categories={serializedCategories}
            unclassifiedCards={serializedUnclassified}
            networkMode={networkMode}
            autoNetworkMode={autoNetworkMode}
            cardSimpleMode={cardSimpleMode}
            cardStatusBadge={cardStatusBadge}
            cardLatency={cardLatency}
            cardStyle={normalizedCardStyle}
            categoryFilterMode={normalizedCategoryFilterMode}
            categoryCollapsible={categoryCollapsible}
            workspaces={normalizeWorkspaces(rawWorkspaces)}
          />
        </VStack>
      </AppShell>
    </>
  );
}
