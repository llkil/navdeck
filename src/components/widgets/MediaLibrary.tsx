'use client';

import { Card } from '@astryxdesign/core/Card';
import { Dialog } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { Film, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { WIDGET_CONFIG_OPEN_EVENT } from '@/components/widgets/widget-events';
import { DIALOG_WIDTH } from '@/lib/design-tokens';
import {
  MEDIA_SERVER_LABELS,
  mediaServerDisplayName,
  normalizeMediaServerProvider,
  type MediaLibraryStats,
  type MediaServerProvider,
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
  };
  media: MediaLibraryStats | null;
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

/** 媒体库数量 widget：支持 Jellyfin / Emby / MovieClaw 等 Jellyfin 兼容服务与自定义名称 */
export function MediaLibrary({
  instanceId,
  size = 'M',
  inEditMode = false,
}: MediaLibraryProps) {
  const [configOpen, setConfigOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [providerInput, setProviderInput] =
    useState<MediaServerProvider>('jellyfin');
  const [nameInput, setNameInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const key = `/api/widgets/media-library?instanceId=${encodeURIComponent(instanceId)}`;
  const { data, error, isLoading, mutate } = useSWR<MediaLibraryResponse>(
    key,
    (url) => request<MediaLibraryResponse>(url),
    { refreshInterval: 5 * 60 * 1000, revalidateOnFocus: true },
  );

  const fillForm = () => {
    setUrlInput(data?.config?.url ?? '');
    setProviderInput(normalizeMediaServerProvider(data?.config?.provider));
    setNameInput(data?.config?.name ?? '');
    setApiKeyInput('');
    setFormError(null);
  };

  const openConfig = () => {
    if (inEditMode) return;
    fillForm();
    setConfigOpen(true);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instanceId, data?.config]);

  const handleSave = async () => {
    const url = urlInput.trim();
    if (!url) {
      setFormError('请填写媒体服务器地址');
      return;
    }
    if (!apiKeyInput.trim() && !data?.config?.hasApiKey) {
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
          ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
        },
      });
      await mutate();
      setConfigOpen(false);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const media = data?.media;
  const compact = size === 'S';
  const errorText = error?.message || data?.error;
  const displayName = data?.configured
    ? mediaServerDisplayName(
        normalizeMediaServerProvider(data.config?.provider),
        data.config?.name,
      )
    : '媒体库';

  return (
    <Card
      className="widget-surface relative h-full cursor-pointer select-none transition-colors hover:border-accent/40 active:opacity-95"
      elevation="none"
      padding={compact ? 3 : 4}
      onClick={openConfig}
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
              支持 Jellyfin / Emby / MovieClaw 等 Jellyfin 兼容服务；在服务后台创建 API
              Key，保存时会先验证连接。
            </Text>
          </VStack>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">服务器地址</span>
            <input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="http://192.168.50.129:8096"
              className={INPUT_CLASS}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">API Key</span>
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={
                data?.config?.hasApiKey ? '已保存（留空不修改）' : '输入 API Key'
              }
              className={INPUT_CLASS}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">服务类型</span>
            <select
              value={providerInput}
              onChange={(e) =>
                setProviderInput(
                  normalizeMediaServerProvider(e.target.value),
                )
              }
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
          </div>
          <button
            type="button"
            aria-label="刷新媒体库"
            title="刷新媒体库"
            className="rounded-control p-1 text-tertiary transition-colors hover:bg-overlay-hover hover:text-primary"
            onClick={(e) => {
              e.stopPropagation();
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
          </span>
        ) : media ? (
          <div className="flex min-h-0 flex-1 flex-col justify-between gap-1">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="flex items-baseline gap-1">
                <span
                  className="nas-widget-value"
                  style={{ fontSize: compact ? '1.6rem' : '2rem' }}
                >
                  {media.movies}
                </span>
                <span className="nas-widget-legend">部影片</span>
              </span>
              {!compact && (
                <span className="flex items-baseline gap-1">
                  <span
                    className="nas-widget-value"
                    style={{ fontSize: '1.6rem' }}
                  >
                    {media.series}
                  </span>
                  <span className="nas-widget-legend">部剧集</span>
                </span>
              )}
            </div>
            {!compact && (
              <span className="nas-widget-legend">共 {media.episodes} 集</span>
            )}
          </div>
        ) : (
          <span className="line-clamp-2 text-xs text-error">
            {errorText ?? '媒体库暂不可用'}
          </span>
        )}
      </div>
    </Card>
  );
}