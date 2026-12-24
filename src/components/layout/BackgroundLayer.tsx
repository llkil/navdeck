'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { AMBIENT_BACKGROUND_EVENT } from '@/components/layout/card-view-events';
import { useTheme } from '@/hooks/useTheme';
import { setCardLabelBackground } from '@/lib/card-label-tone';
import { findWallpaper } from '@/lib/wallpaper-client';
import {
  type AmbientBackground,
  WALLPAPER_SCRIM_MAX,
  WALLPAPER_SCRIM_MIN,
  type Wallpaper,
  type WallpaperPreferences,
} from '@/types';

interface BackgroundLayerProps {
  wallpapers: Wallpaper[];
  preferences: WallpaperPreferences;
  /** 遮罩强度 0-80（百分比），由调用方归一化 */
  scrim: number;
  /** 动态氛围背景（SSR 初始值） */
  ambientBackground?: AmbientBackground;
}

/**
 * 客户端挂载标志
 *
 * 为什么需要这个？
 * - useTheme() 基于 useSyncExternalStore，SSR + 首次 hydration 用
 *   getServerSnapshot（mode='system', systemPrefersDark=false），
 *   解析出 resolved='light'。
 * - 挂载后切换到客户端快照（真实 mode + 真实 systemPrefersDark）。
 * - 如果 SSR 渲染 light 壁纸，客户端首次 hydration 也必须输出 light，
 *   否则 hydration mismatch，div 被 React 丢弃重建。
 *
 * 方案：SSR 和首次 hydration 都返回 null（不渲染壁纸），挂载后
 * 才渲染。这样无 mismatch，且客户端能正确响应系统主题变化。
 * - useTheme 的 useSyncExternalStore 订阅 matchMedia 'change' 事件，
 *   系统切换 light/dark 时会自动 re-render，壁纸跟着切换。
 * - 首屏无壁纸也能用，有 html 的 theme background-color 兜底。
 */
function useMounted(): boolean {
  // getServerSnapshot 恒 false（SSR 与首次 hydration 不渲染壁纸），
  // 客户端快照恒 true；挂载态不会再变，所以订阅是空函数
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/**
 * 主页背景层
 *
 * 渲染 fixed 定位层覆盖整个视口作为背景：
 * - 动态氛围背景（极光 / 暮色）在最底层，纯 CSS 动画，可单独使用
 * - 自定义壁纸叠在氛围层之上，遮罩保证前景内容可读性
 * - fixed + inset-0 + 负 z-index，AppShell main 已设为透明
 * - 无壁纸且关闭动态背景时返回 null，回退到主题默认背景色
 */
export function BackgroundLayer({
  wallpapers,
  preferences,
  scrim,
  ambientBackground = 'none',
}: BackgroundLayerProps) {
  const mounted = useMounted();
  const { resolved } = useTheme();
  const [ambient, setAmbient] = useState<AmbientBackground>(ambientBackground);

  useEffect(() => {
    setAmbient(ambientBackground);
  }, [ambientBackground]);

  useEffect(() => {
    const handler = (event: Event) => {
      setAmbient((event as CustomEvent<AmbientBackground>).detail);
    };
    window.addEventListener(AMBIENT_BACKGROUND_EVENT, handler);
    return () => window.removeEventListener(AMBIENT_BACKGROUND_EVENT, handler);
  }, []);

  // 一张图适配两种主题（light/dark 共用），只读单个 wallpaper 字段
  const wallpaper = findWallpaper(wallpapers, preferences.wallpaper);
  // 遮罩强度可由外观设置调节（0-80），默认 50 保持历史观感
  const strength = Math.min(
    WALLPAPER_SCRIM_MAX,
    Math.max(WALLPAPER_SCRIM_MIN, scrim),
  );

  // 把当前壁纸 + 遮罩交给快捷方式名称的「自适应文字色」采样器：
  // 名称所在位置的背景偏暗 → 白字，偏亮 → 深字
  useEffect(() => {
    setCardLabelBackground({
      imageUrl: mounted ? (wallpaper?.path ?? null) : null,
      scrimAlpha: strength / 100,
      theme: resolved === 'dark' ? 'dark' : 'light',
    });
  }, [mounted, wallpaper?.path, strength, resolved]);

  // SSR 或首次 hydration 前不渲染：
  // - 服务端不知道客户端系统主题，渲染的壁纸一定不对
  // - 挂载后 useTheme 切换到客户端快照，resolved 正确响应系统主题
  if (!mounted) {
    return null;
  }

  if (!wallpaper && ambient === 'none') {
    return null;
  }

  const overlay =
    resolved === 'dark'
      ? `linear-gradient(rgba(0,0,0,${strength / 100}), rgba(0,0,0,${strength / 100}))`
      : `linear-gradient(rgba(255,255,255,${strength / 100}), rgba(255,255,255,${strength / 100}))`;

  return (
    <>
      {ambient !== 'none' && (
        <div
          aria-hidden
          className={`ambient-bg ambient-bg-${ambient} fixed inset-0 -z-20 pointer-events-none overflow-hidden`}
        >
          <span className="ambient-blob ambient-blob-a" />
          <span className="ambient-blob ambient-blob-b" />
          <span className="ambient-blob ambient-blob-c" />
        </div>
      )}
      {wallpaper && (
        <div
          aria-hidden
          className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat pointer-events-none"
          style={{
            backgroundImage: `${overlay}, url(${wallpaper.path})`,
          }}
        />
      )}
    </>
  );
}
