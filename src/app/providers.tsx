'use client';

import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import { LinkProvider } from '@astryxdesign/core/Link';
import '@astryxdesign/core/reset.css';
import { ToastViewport } from '@astryxdesign/core/Toast';
import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import useSWR, { SWRConfig } from 'swr';
import { ServiceWorkerRegister } from '@/components/pwa/ServiceWorkerRegister';
import { useTheme } from '@/hooks/useTheme';
import { astryxZh } from '@/lib/astryx-locale-zh';
import { cardIconScaleOf } from '@/lib/card-icon-size';
import { normalizeCardLabelTone } from '@/lib/card-label-tone';
import { installContextMenuAnchorFallback } from '@/lib/context-menu-anchor-fallback';
import { installContextMenuTouchGuard } from '@/lib/context-menu-touch-guard';
import { errorMiddleware } from '@/lib/request/middleware';
import { swrFetcher } from '@/lib/request/request';
import { preferencesApi } from '@/services';
import type {
  AccentThemePreference,
  CardIconSizePreference,
  CardLabelTonePreference,
  FontFamilyPreference,
  FontSizePreference,
  IconStylePreference,
  NumericFontPreference,
  ThemeMode,
} from '@/types';

interface ProvidersProps {
  children: React.ReactNode;
  initialFontSize: FontSizePreference;
  initialCardIconSize: CardIconSizePreference;
  initialFontFamily: FontFamilyPreference;
  initialNumericFont: NumericFontPreference;
  initialAccentTheme: AccentThemePreference;
  initialIconStyle: IconStylePreference;
  initialTheme: ThemeMode;
  /** 快捷方式名称颜色偏好（SSR 初始值） */
  initialCardLabelTone?: CardLabelTonePreference;
}

export function Providers({
  children,
  initialFontSize,
  initialCardIconSize,
  initialFontFamily,
  initialNumericFont,
  initialAccentTheme,
  initialIconStyle,
  initialTheme,
  initialCardLabelTone = 'white',
}: ProvidersProps) {
  // SSR 已读取数据库偏好；hydration 首帧必须保持同一主题，避免二次切换
  const { mode, resolved, setMode } = useTheme(initialTheme);
  const pathname = usePathname();
  // 登录页使用 SSR 偏好，避免未登录时的 401 被登录后的 SWR 消费者复用。
  const { data: prefs } = useSWR(
    pathname === '/login' ? null : preferencesApi.getKey,
    preferencesApi.get,
  );

  // 主题以服务端 DB 为权威来源，localStorage 只是 hydration 前的缓存。
  // 两者漂移时（其他浏览器改过 / 上次保存失败）以 DB 为准回写本地，
  // 避免「设置里是跟随系统、实际渲染却是亮色」这类不一致。
  // 只在首次拿到 DB 值时对账一次：持续对账会和用户切换打架
  // （SWR 缓存还是旧值，会把刚切换的主题回滚，表现为「卡住」）。
  // ref 守卫保证对账只执行一次，后续 mode 变化重跑 effect 时直接跳过。
  const themeReconciled = useRef(false);
  useEffect(() => {
    if (themeReconciled.current || !prefs?.theme) return;
    themeReconciled.current = true;
    if (prefs.theme !== mode) setMode(prefs.theme);
  }, [mode, prefs?.theme, setMode]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${prefs?.fontSize ?? initialFontSize}%`;
  }, [initialFontSize, prefs?.fontSize]);

  // 快捷方式图标大小：以 DB 偏好为准同步 CSS 变量（卡片边长 + 联动倍率）
  useEffect(() => {
    const size = prefs?.cardIconSize ?? initialCardIconSize;
    document.documentElement.style.setProperty('--card-tile-size', `${size}px`);
    document.documentElement.style.setProperty(
      '--card-icon-scale',
      `${cardIconScaleOf(size)}`,
    );
  }, [initialCardIconSize, prefs?.cardIconSize]);

  // 字体风格以 DB 偏好为准同步到根节点，切换设备或恢复备份后也能自动生效
  useEffect(() => {
    document.documentElement.dataset.fontFamily =
      prefs?.fontFamily ?? initialFontFamily;
  }, [initialFontFamily, prefs?.fontFamily]);

  // 数字字体与主题强调色同样以 DB 偏好为准同步到根节点
  useEffect(() => {
    document.documentElement.dataset.numericFont =
      prefs?.numericFont ?? initialNumericFont;
  }, [initialNumericFont, prefs?.numericFont]);

  useEffect(() => {
    document.documentElement.dataset.accent =
      prefs?.accentTheme ?? initialAccentTheme;
  }, [initialAccentTheme, prefs?.accentTheme]);

  // 图标风格以 DB 偏好为准同步到根节点
  useEffect(() => {
    document.documentElement.dataset.iconStyle =
      prefs?.iconStyle ?? initialIconStyle;
  }, [initialIconStyle, prefs?.iconStyle]);

  // 快捷方式名称颜色：auto（随背景明暗自适应）/ white / dark，由 CSS 按根节点 data 属性切换
  const cardLabelTone = normalizeCardLabelTone(
    prefs?.cardLabelTone ?? initialCardLabelTone,
  );
  useEffect(() => {
    document.documentElement.dataset.cardLabelTone = cardLabelTone;
    // 通知卡片名称重新判定（切换到 auto 时需要立即采样背景亮度）
    window.dispatchEvent(new Event('navdeck-card-label-tone-change'));
  }, [cardLabelTone]);

  // 老内核浏览器（如 360 极速）不支持 CSS anchor positioning，
  // 右键菜单位置会退化；仅在不支持时安装 JS 定位降级
  useEffect(() => {
    const uninstallTouchGuard = installContextMenuTouchGuard();
    const uninstallAnchorFallback = installContextMenuAnchorFallback();
    return () => {
      uninstallTouchGuard();
      uninstallAnchorFallback?.();
    };
  }, []);

  // 用解析后的明暗值，避免 Astryx system 模式移除 html[data-theme]
  // 后与项目内依赖 data-theme 的暗色样式产生两种主题混用
  return (
    <Theme theme={neutralTheme} mode={resolved}>
      <InternationalizationProvider locale="zh" messages={{ zh: astryxZh }}>
        <LinkProvider component={Link}>
          <SWRConfig
            value={{
              fetcher: swrFetcher,
              revalidateOnFocus: true,
              revalidateOnReconnect: true,
              revalidateIfStale: true,
              errorRetryCount: 0,
              use: [errorMiddleware],
            }}
          >
            <ToastViewport position="topEnd">
              <ServiceWorkerRegister />
              {children}
            </ToastViewport>
          </SWRConfig>
        </LinkProvider>
      </InternationalizationProvider>
    </Theme>
  );
}
