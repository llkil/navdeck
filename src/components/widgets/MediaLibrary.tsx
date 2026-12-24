'use client';

import { Card } from '@astryxdesign/core/Card';
import { Dialog } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useSWR from 'swr';
import { WIDGET_CONFIG_OPEN_EVENT } from '@/components/widgets/widget-events';
import { DIALOG_WIDTH } from '@/lib/design-tokens';
import {
  MEDIA_SLIDE_INTERVAL_DEFAULT_SEC,
  MEDIA_SLIDE_INTERVAL_OPTIONS,
  MEDIA_SERVER_LABELS,
  type MediaHighlightItem,
  type MediaLibraryHighlights,
  type MediaLibraryStats,
  type MediaServerProvider,
  mediaServerDisplayName,
  normalizeMediaServerProvider,
  normalizeMediaSlideIntervalSec,
} from '@/lib/media-library';
import { request } from '@/lib/request/request';
import type { WidgetSize } from '@/types';

interface MediaLibraryResponse {
  configured: boolean;
  config: {
    url: string;
    provider: string;
    name?: string;
    hasApiKey: boolean;
    slideIntervalSec?: number;
  };
  media: MediaLibraryStats | null;
  highlights?: MediaLibraryHighlights | null;
  error: string | null;
}

interface MediaLibraryProps {
  instanceId: string;
  size?: WidgetSize;
  inEditMode?: boolean;
}

const INPUT_CLASS =
  'w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';

const PROVIDER_OPTIONS: { value: MediaServerProvider; label: string }[] = [
  { value: 'jellyfin', label: 'Jellyfin' },
  { value: 'emby', label: 'Emby' },
  { value: 'movieclaw', label: 'MovieClaw' },
  { value: 'custom', label: '其他（Jellyfin 兼容服务）' },
];

/** 海报缩略图：走 NavDeck 代理路由，加载失败时退化为图标占位 */
function Poster({ src, className }: { src: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      className={`relative flex flex-none items-center justify-center overflow-hidden rounded-md bg-muted/60 ${className ?? ''}`}
      aria-hidden
    >
      {failed ? (
        <Film size={14} className="text-tertiary" />
      ) : (
        <img
          src={src}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}

function highlightMeta(item: MediaHighlightItem): string {
  return [
    item.year ? String(item.year) : null,
    item.kind === 'series' ? '剧集' : '电影',
    item.rating ? `${item.rating} 分` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * 按容器实测高度计算「随机推荐」能放下几行：
 * 行高固定为 rowHeight、行距 gap，卡片拉高就多显示，压矮就少显示，底部不留空白。
 */
function useFitCount(rowHeight: number, gap: number, max: number) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [count, setCount] = useState(max);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const h = el.clientHeight;
      if (h <= 0) return;
      const next = Math.floor((h + gap) / (rowHeight + gap));
      setCount(Math.min(max, Math.max(1, next)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [rowHeight, gap, max]);
  return [ref, count] as const;
}

/** 媒体库数量 widget：支持 Jellyfin / Emby / MovieClaw 等 Jellyfin 兼容服务与自定义名称 */
export function MediaLibrary({
  instanceId,
  size = 'M',
  inEditMode = false,
}: MediaLibraryProps) {
  const [configOpen, setConfigOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [authMode, setAuthMode] = useState<'key' | 'login'>('key');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [providerInput, setProviderInput] =
    useState<MediaServerProvider>('jellyfin');
  const [nameInput, setNameInput] = useState('');
  const [intervalInput, setIntervalInput] = useState<number>(
    MEDIA_SLIDE_INTERVAL_DEFAULT_SEC,
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const key = `/api/widgets/media-library?instanceId=${encodeURIComponent(instanceId)}`;
  const { data, error, isLoading, mutate } = useSWR<MediaLibraryResponse>(
    key,
    (url) => request<MediaLibraryResponse>(url),
    { refreshInterval: 5 * 60 * 1000, revalidateOnFocus: true },
  );

  const fillForm = useCallback(() => {
    const provider = normalizeMediaServerProvider(data?.config?.provider);
    setUrlInput(data?.config?.url ?? '');
    setProviderInput(provider);
    setNameInput(data?.config?.name ?? '');
    setIntervalInput(
      normalizeMediaSlideIntervalSec(data?.config?.slideIntervalSec),
    );
    setApiKeyInput('');
    // MovieClaw 没有 API Key 页面，默认切到「账号密码登录」
    setAuthMode(provider === 'movieclaw' ? 'login' : 'key');
    setUsernameInput('');
    setPasswordInput('');
    setFormError(null);
  }, [data?.config]);

  const openConfig = () => {
    if (inEditMode) return;
    fillForm();
    setConfigOpen(true);
  };

  // 已配置时点击卡片直接打开媒体服务器网页（Jellyfin / Emby / MovieClaw）；
  // 未配置时点击仍进入连接配置弹窗；重新配置走右键菜单「设置」
  const webUrl = data?.configured ? (data.config?.url?.trim() ?? '') : '';
  // 配置弹窗渲染在 Card 的 React 子树里，点击弹窗内部会冒泡到卡片；这里忽略来自弹窗的事件
  const handleCardClick = (event?: React.MouseEvent) => {
    if (inEditMode) return;
    const target = event?.target as HTMLElement | null | undefined;
    if (target?.closest?.('dialog')) return;
    if (webUrl) {
      window.open(webUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    openConfig();
  };

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ instanceId?: string }>).detail;
      if (detail?.instanceId === instanceId) {
        fillForm();
        setConfigOpen(true);
      }
    };
    window.addEventListener(WIDGET_CONFIG_OPEN_EVENT, handler);
    return () => window.removeEventListener(WIDGET_CONFIG_OPEN_EVENT, handler);
  }, [instanceId, fillForm]);

  const handleSave = async () => {
    const url = urlInput.trim();
    if (!url) {
      setFormError('请填写媒体服务器地址');
      return;
    }
    if (authMode === 'login') {
      if (!usernameInput.trim() || !passwordInput) {
        setFormError('请填写登录用户名与密码');
        return;
      }
    } else if (!apiKeyInput.trim() && !data?.config?.hasApiKey) {
      setFormError('请填写 API Key');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await request('/api/widgets/media-library', {
        method: 'PUT',
        body: {
          instanceId,
          url,
          provider: providerInput,
          name: nameInput.trim(),
          slideIntervalSec: intervalInput,
          ...(authMode === 'login'
            ? {
                username: usernameInput.trim(),
                password: passwordInput,
              }
            : apiKeyInput.trim()
              ? { apiKey: apiKeyInput.trim() }
              : {}),
        },
      });
      // 先乐观写入 SWR 缓存让轮播间隔即时生效，再后台重新校验
      await mutate(
        (current) =>
          current
            ? {
                ...current,
                config: { ...current.config, slideIntervalSec: intervalInput },
              }
            : current,
        { revalidate: true },
      );
      setConfigOpen(false);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const media = data?.media;
  const compact = size === 'S';
  const detailed = size === 'L';
  const errorText = error?.message || data?.error;
  const displayName = data?.configured
    ? mediaServerDisplayName(
        normalizeMediaServerProvider(data.config?.provider),
        data.config?.name,
      )
    : '媒体库';
  const highlights = data?.highlights ?? null;
  const spotlight = highlights?.spotlight ?? null;
  const recommendations = highlights?.recommendations ?? [];
  // 随机推荐按卡片剩余高度自适应显示行数：拉高多显示、压矮少显示，底部不留空白
  const recRowHeight = compact ? 20 : detailed ? 40 : 24;
  const recGap = compact ? 2 : 4;
  const [recListRef, recVisible] = useFitCount(
    recRowHeight,
    recGap,
    Math.max(1, recommendations.length),
  );
  // 轮播队列：主推影片 + 随机推荐去重合并，每 10 秒翻到下一部
  const slides = useMemo<MediaHighlightItem[]>(() => {
    const seen = new Set<string>();
    const list: MediaHighlightItem[] = [];
    for (const item of [spotlight, ...recommendations]) {
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      list.push(item);
    }
    return list;
  }, [spotlight, recommendations]);
  const [slideIndex, setSlideIndex] = useState(0);
  useEffect(() => {
    if (slideIndex >= slides.length) setSlideIndex(0);
  }, [slideIndex, slides.length]);
  // 轮播间隔的唯一事实来源是 SWR 缓存的实例配置（右键菜单「轮播时间」与弹窗写入同一 key）
  const slideIntervalSec = normalizeMediaSlideIntervalSec(
    data?.config?.slideIntervalSec,
  );
  const slideIntervalMs = slideIntervalSec * 1000;
  useEffect(() => {
    // 关闭自动轮播（0 秒）或只有一部时不启动计时器
    if (slides.length <= 1 || slideIntervalMs <= 0) return;
    const timer = setInterval(() => {
      // 页面在后台时不翻页，回到前台后从当前影片继续
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden'
      ) {
        return;
      }
      setSlideIndex((index) => (index + 1) % slides.length);
    }, slideIntervalMs);
    return () => clearInterval(timer);
    // slideIndex 变化（手动左右翻页/点圆点）时重置计时，翻页后重新计时一整轮
  }, [slides.length, slideIntervalMs, slideIndex]);
  const goToSlide = (delta: number) => {
    if (slides.length === 0) return;
    setSlideIndex((index) => (index + delta + slides.length) % slides.length);
  };
  const current =
    slides.length > 0
      ? slides[Math.min(slideIndex, slides.length - 1)]
      : spotlight;
  const posterSrc = (id: string) =>
    `/api/widgets/media-library/poster?instanceId=${encodeURIComponent(instanceId)}&itemId=${encodeURIComponent(id)}`;

  return (
    <Card
      className="widget-surface relative h-full cursor-pointer select-none transition-colors hover:border-accent/40 active:opacity-95"
      elevation="none"
      padding={compact ? 3 : 4}
      onClick={handleCardClick}
      aria-label={webUrl ? `打开 ${displayName} 网页 ${webUrl}` : undefined}
    >
      <Dialog
        isOpen={configOpen}
        onOpenChange={setConfigOpen}
        width={DIALOG_WIDTH.sm}
        purpose="form"
        aria-label="设置媒体库"
      >
        <VStack gap={3}>
          <VStack gap={0.5}>
            <Text as="h2">连接媒体服务器</Text>
            <Text size="sm" color="secondary">
              支持 Jellyfin / Emby / MovieClaw 等 Jellyfin 兼容服务：有 API Key
              的直接填，没有的（如
              MovieClaw）用控制台登录账号密码；保存时会先验证连接。
            </Text>
          </VStack>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">
              服务器地址
            </span>
            <input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="http://192.168.50.129:8096"
              className={INPUT_CLASS}
            />
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">认证方式</span>
            <div className="flex gap-1 rounded-control bg-muted/50 p-1">
              <button
                type="button"
                aria-pressed={authMode === 'key'}
                onClick={() => {
                  setAuthMode('key');
                  setFormError(null);
                }}
                className={`flex-1 rounded-control px-2 py-1.5 text-xs transition-colors ${
                  authMode === 'key'
                    ? 'bg-surface font-semibold text-primary shadow-sm'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                API Key
              </button>
              <button
                type="button"
                aria-pressed={authMode === 'login'}
                onClick={() => {
                  setAuthMode('login');
                  setFormError(null);
                }}
                className={`flex-1 rounded-control px-2 py-1.5 text-xs transition-colors ${
                  authMode === 'login'
                    ? 'bg-surface font-semibold text-primary shadow-sm'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                账号密码登录
              </button>
            </div>
          </div>
          {authMode === 'key' ? (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-secondary">
                API Key
              </span>
              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={
                  data?.config?.hasApiKey
                    ? '已保存（留空不修改）'
                    : '输入 API Key'
                }
                className={INPUT_CLASS}
              />
            </label>
          ) : (
            <>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-secondary">
                  用户名
                </span>
                <input
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  autoComplete="off"
                  placeholder="MovieClaw 控制台的登录账号"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-secondary">密码</span>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  autoComplete="new-password"
                  placeholder="MovieClaw 控制台的登录密码"
                  className={INPUT_CLASS}
                />
                <span className="text-[11px] text-tertiary">
                  MovieClaw 没有 API Key 页面：保存时用具名设备登录
                  /Users/AuthenticateByName
                  换取访问令牌并验证连接，密码不会保存，只保留令牌。
                </span>
              </label>
            </>
          )}
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">服务类型</span>
            <select
              value={providerInput}
              onChange={(e) => {
                const next = normalizeMediaServerProvider(e.target.value);
                setProviderInput(next);
                if (next === 'movieclaw') setAuthMode('login');
              }}
              className={INPUT_CLASS}
            >
              {PROVIDER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">
              显示名称（可选）
            </span>
            <input
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              maxLength={24}
              placeholder={`默认显示：${MEDIA_SERVER_LABELS[providerInput]}`}
              className={INPUT_CLASS}
            />
            <span className="text-[11px] text-tertiary">
              留空则使用服务默认名称，填写后可显示为任意名称（如 MovieClaw）。
            </span>
          </label>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-secondary">
                轮播时间
              </span>
              <span className="text-xs font-semibold tabular-nums text-primary">
                {intervalInput === 0 ? '关闭' : `${intervalInput} 秒`}
              </span>
            </div>
            <div
              className="flex gap-1 rounded-control bg-muted/50 p-1"
              role="group"
              aria-label="轮播时间"
            >
              {MEDIA_SLIDE_INTERVAL_OPTIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  role="menuitemradio"
                  aria-checked={intervalInput === sec}
                  onClick={() => setIntervalInput(sec)}
                  className={`flex-1 rounded-control px-1 py-1.5 text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    intervalInput === sec
                      ? 'bg-surface font-semibold text-primary shadow-sm'
                      : 'text-secondary hover:text-primary'
                  }`}
                >
                  {sec === 0 ? '关闭' : `${sec}秒`}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-tertiary">
              摘要与海报自动翻到下一部的时间间隔；选「关闭」后只能用左右箭头或圆点手动翻页。
            </span>
          </div>
          {formError && (
            <Text size="sm" className="text-error">
              {formError}
            </Text>
          )}
          <HStack gap={2} justify="end">
            <button
              type="button"
              onClick={() => setConfigOpen(false)}
              className="rounded-control border border-border px-3 py-1.5 text-sm text-secondary transition-colors hover:bg-muted/40"
            >
              取消
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="rounded-control bg-accent px-3 py-1.5 text-sm font-medium text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving ? '验证中…' : '保存'}
            </button>
          </HStack>
        </VStack>
      </Dialog>

      <div className="flex h-full min-w-0 flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <Film size={14} className="flex-none text-purple-500" />
            <span className="truncate text-xs font-semibold text-secondary">
              {displayName}
            </span>
            {webUrl && (
              <ExternalLink
                size={11}
                className="flex-none text-tertiary"
                aria-hidden
              />
            )}
          </div>
          <button
            type="button"
            aria-label="刷新媒体库"
            title="刷新并换一批随机推荐"
            className="rounded-control p-1 text-tertiary transition-colors hover:bg-overlay-hover hover:text-primary"
            onClick={(e) => {
              e.stopPropagation();
              setSlideIndex(0);
              void mutate();
            }}
          >
            <RefreshCw size={12} />
          </button>
        </div>

        {isLoading && !data ? (
          <span className="text-sm text-tertiary">加载中…</span>
        ) : !data?.configured ? (
          <span className="text-xs text-tertiary">
            点击卡片配置媒体服务器（Jellyfin / Emby / MovieClaw）地址与 API Key
            或登录账号
          </span>
        ) : media ? (
          compact ? (
            <div className="flex min-h-0 flex-1 flex-col gap-1">
              <div className="flex flex-none flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <span className="flex items-baseline gap-1">
                  <span
                    className="nas-widget-value"
                    style={{
                      fontSize: 'calc(1.6rem * var(--widget-fit-scale, 1))',
                    }}
                  >
                    {media.movies}
                  </span>
                  <span className="nas-widget-legend">部影片</span>
                </span>
                <span className="nas-widget-legend">
                  共 {media.episodes} 集
                </span>
              </div>
              {current && (
                <span className="flex min-w-0 flex-none items-center gap-1">
                  <span className="flex-none rounded-[4px] bg-accent/10 px-1 py-px text-[10px] font-medium text-accent">
                    随机
                  </span>
                  <span
                    key={current.id}
                    className="media-flip inline-block min-w-0 truncate align-bottom text-[11px] font-semibold text-primary"
                    title={current.title}
                  >
                    {current.title}
                  </span>
                </span>
              )}
              {recommendations.length > 0 && (
                <div
                  ref={recListRef}
                  className="flex min-h-0 flex-1 flex-col justify-between gap-0.5 overflow-hidden pr-0.5"
                >
                  {recommendations.slice(0, recVisible).map((item) => (
                    <span
                      key={item.id}
                      style={{ height: recRowHeight }}
                      className="flex min-w-0 flex-none items-center gap-1"
                    >
                      <span
                        className="truncate text-secondary"
                        style={{
                          fontSize:
                            'calc(0.62rem * var(--widget-fit-scale, 1))',
                        }}
                        title={item.title}
                      >
                        {item.title}
                      </span>
                      {item.year && (
                        <span
                          className="ml-auto flex-none text-tertiary"
                          style={{
                            fontSize:
                              'calc(0.58rem * var(--widget-fit-scale, 1))',
                          }}
                        >
                          {item.year}
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-2">
              <div className="flex flex-none flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <span className="flex items-baseline gap-1">
                  <span
                    className="nas-widget-value"
                    style={{
                      fontSize: 'calc(1.5rem * var(--widget-fit-scale, 1))',
                    }}
                  >
                    {media.movies}
                  </span>
                  <span className="nas-widget-legend">部影片</span>
                </span>
                <span className="flex items-baseline gap-1">
                  <span
                    className="nas-widget-value"
                    style={{
                      fontSize: 'calc(1.35rem * var(--widget-fit-scale, 1))',
                    }}
                  >
                    {media.series}
                  </span>
                  <span className="nas-widget-legend">部剧集</span>
                </span>
                <span className="nas-widget-legend">
                  共 {media.episodes} 集
                </span>
              </div>

              {/* 主体：L 档左右分栏（左：随机影片摘要，右：随机推荐列表）；
                  M 档上下堆叠，充分利用两列宽卡片的横向空间 */}
              <div
                className={`flex min-h-0 flex-1 ${
                  detailed ? 'gap-3' : 'flex-col gap-2'
                }`}
              >
                {current && (
                  <div
                    className={`flex min-h-0 min-w-0 items-center gap-1.5 ${
                      detailed ? 'flex-1' : 'flex-none'
                    }`}
                  >
                    {slides.length > 1 && (
                      <button
                        type="button"
                        aria-label="上一部影片"
                        title="上一部"
                        onClick={(e) => {
                          e.stopPropagation();
                          goToSlide(-1);
                        }}
                        className="flex size-6 flex-none items-center justify-center rounded-full bg-neutral-500/75 text-white shadow-sm transition-colors hover:bg-neutral-600/90 active:scale-95"
                      >
                        <ChevronLeft size={14} />
                      </button>
                    )}
                    <div
                      key={current.id}
                      className="media-flip flex min-h-0 min-w-0 flex-1 gap-2"
                    >
                      {current.hasPoster && (
                        <Poster
                          src={posterSrc(current.id)}
                          className={detailed ? 'h-24 w-16' : 'h-14 w-10'}
                        />
                      )}
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span
                          className="truncate font-semibold leading-snug text-primary"
                          style={{
                            fontSize:
                              'calc(0.82rem * var(--widget-fit-scale, 1))',
                          }}
                          title={current.title}
                        >
                          {current.title}
                        </span>
                        <span
                          className="truncate text-tertiary"
                          style={{
                            fontSize:
                              'calc(0.68rem * var(--widget-fit-scale, 1))',
                          }}
                        >
                          {highlightMeta(current)}
                        </span>
                        {current.overview ? (
                          <span
                            className={`leading-snug text-secondary ${
                              detailed ? 'line-clamp-4' : 'line-clamp-2'
                            }`}
                            style={{
                              fontSize:
                                'calc(0.68rem * var(--widget-fit-scale, 1))',
                            }}
                          >
                            {current.overview}
                          </span>
                        ) : current.genres.length > 0 ? (
                          <span
                            className="truncate text-tertiary"
                            style={{
                              fontSize:
                                'calc(0.68rem * var(--widget-fit-scale, 1))',
                            }}
                          >
                            {current.genres.join(' / ')}
                          </span>
                        ) : null}
                        {slides.length > 1 && (
                          <span className="mt-auto flex flex-none items-center gap-1 pt-0.5">
                            {slides.map((item, index) => (
                              <button
                                key={item.id}
                                type="button"
                                aria-label={`显示第 ${index + 1} 部：${item.title}`}
                                aria-pressed={index === slideIndex}
                                title={`${index + 1}/${slides.length} · ${item.title}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSlideIndex(index);
                                }}
                                className={`h-1.5 rounded-full transition-all duration-300 ${
                                  index === slideIndex
                                    ? 'w-3.5 bg-accent'
                                    : 'w-1.5 bg-border hover:bg-secondary'
                                }`}
                              />
                            ))}
                          </span>
                        )}
                      </div>
                    </div>
                    {slides.length > 1 && (
                      <button
                        type="button"
                        aria-label="下一部影片"
                        title="下一部"
                        onClick={(e) => {
                          e.stopPropagation();
                          goToSlide(1);
                        }}
                        className="flex size-6 flex-none items-center justify-center rounded-full bg-neutral-500/75 text-white shadow-sm transition-colors hover:bg-neutral-600/90 active:scale-95"
                      >
                        <ChevronRight size={14} />
                      </button>
                    )}
                  </div>
                )}

                {recommendations.length > 0 && (
                  <div
                    className={`flex min-h-0 flex-col gap-1 ${
                      detailed
                        ? 'w-[44%] flex-none border-l border-border/50 pl-3'
                        : 'flex-1 border-t border-border/50 pt-1.5'
                    }`}
                  >
                    <span className="nas-widget-legend flex-none">
                      随机推荐
                    </span>
                    <div
                      ref={recListRef}
                      className="flex min-h-0 flex-1 flex-col justify-between gap-1 overflow-hidden pr-0.5"
                    >
                      {recommendations.slice(0, recVisible).map((item) => (
                        <span
                          key={item.id}
                          style={{ height: recRowHeight }}
                          className="flex min-w-0 flex-none items-center gap-1.5"
                        >
                          {detailed && item.hasPoster && (
                            <Poster
                              src={posterSrc(item.id)}
                              className="h-9 w-6"
                            />
                          )}
                          <span
                            className="truncate text-primary"
                            style={{
                              fontSize:
                                'calc(0.7rem * var(--widget-fit-scale, 1))',
                            }}
                            title={item.title}
                          >
                            {item.title}
                          </span>
                          <span
                            className="ml-auto flex-none text-tertiary"
                            style={{
                              fontSize:
                                'calc(0.62rem * var(--widget-fit-scale, 1))',
                            }}
                          >
                            {[
                              item.year,
                              item.rating ? `${item.rating}分` : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )
        ) : (
          <span className="line-clamp-2 text-xs text-error">
            {errorText ?? '媒体库暂不可用'}
          </span>
        )}
      </div>
    </Card>
  );
}
