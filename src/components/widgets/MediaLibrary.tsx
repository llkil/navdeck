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
import { request } from '@/lib/request/request';
import type { MediaLibraryStats } from '@/lib/media-library';
import type { WidgetSize } from '@/types';

interface MediaLibraryResponse {
  configured: boolean;
  config: { url: string; provider: string; hasApiKey: boolean };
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

/** Jellyfin / Emby 媒体库数量 widget */
export function MediaLibrary({
  instanceId,
  size = 'M',
  inEditMode = false,
}: MediaLibraryProps) {
  const [configOpen, setConfigOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [providerInput, setProviderInput] = useState<'jellyfin' | 'emby'>('jellyfin');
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
    setProviderInput(
      data?.config?.provider === 'emby' ? 'emby' : 'jellyfin',
    );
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
        setUrlInput(data?.config?.url ?? '');
        setProviderInput(
          data?.config?.provider === 'emby' ? 'emby' : 'jellyfin',
        );
        setApiKeyInput('');
        setFormError(null);
        setConfigOpen(true);
      }
    };
    window.addEventListener(WIDGET_CONFIG_OPEN_EVENT, handler);
    return () => window.removeEventListener(WIDGET_CONFIG_OPEN_EVENT, handler);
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
            <Text as="h2">连接 Jellyfin / Emby</Text>
            <Text size="sm" color="secondary">
              在媒体服务器后台创建一个 API Key，保存时会先验证连接。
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
                setProviderInput(e.target.value === 'emby' ? 'emby' : 'jellyfin')
              }
              className={INPUT_CLASS}
            >
              <option value="jellyfin">Jellyfin</option>
              <option value="emby">Emby</option>
            </select>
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
              媒体库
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
            点击卡片配置 Jellyfin / Emby 地址与 API Key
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
                  <span className="nas-widget-value" style={{ fontSize: '1.6rem' }}>
                    {media.series}
                  </span>
                  <span className="nas-widget-legend">部剧集</span>
                </span>
              )}
            </div>
            {!compact && (
              <span className="nas-widget-legend">
                {size === 'L'
                  ? `共 ${media.episodes} 集 · ${media.provider === 'emby' ? 'Emby' : 'Jellyfin'}`
                  : `${data.config?.provider === 'emby' ? 'Emby' : 'Jellyfin'}`}
              </span>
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