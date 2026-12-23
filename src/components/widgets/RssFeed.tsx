'use client';

import { Card } from '@astryxdesign/core/Card';
import { Dialog } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ExternalLink, RefreshCw, Rss } from 'lucide-react';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { WIDGET_CONFIG_OPEN_EVENT } from '@/components/widgets/widget-events';
import { DIALOG_WIDTH } from '@/lib/design-tokens';
import { request } from '@/lib/request/request';
import type { RssFeedItem } from '@/lib/rss';
import type { WidgetSize } from '@/types';

interface RssResponse {
  configured: boolean;
  config: { url: string; title?: string; limit?: number };
  feed: { title: string; items: RssFeedItem[] } | null;
  error: string | null;
}

interface RssFeedProps {
  instanceId: string;
  size?: WidgetSize;
  inEditMode?: boolean;
}

function formatItemDate(value?: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
  });
}

/** RSS / Atom 信息流 widget（点击卡片配置订阅地址） */
export function RssFeed({
  instanceId,
  size = 'M',
  inEditMode = false,
}: RssFeedProps) {
  const [configOpen, setConfigOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [limitInput, setLimitInput] = useState(5);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const key = `/api/widgets/rss?instanceId=${encodeURIComponent(instanceId)}`;
  const { data, error, isLoading, mutate } = useSWR<RssResponse>(
    key,
    (url) => request<RssResponse>(url),
    { refreshInterval: 5 * 60 * 1000, revalidateOnFocus: true },
  );

  const openConfig = () => {
    if (inEditMode) return;
    setUrlInput(data?.config?.url ?? '');
    setTitleInput(data?.config?.title ?? '');
    setLimitInput(data?.config?.limit ?? 5);
    setFormError(null);
    setConfigOpen(true);
  };

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ instanceId?: string }>).detail;
      if (detail?.instanceId === instanceId) {
        setUrlInput(data?.config?.url ?? '');
        setTitleInput(data?.config?.title ?? '');
        setLimitInput(data?.config?.limit ?? 5);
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
      setFormError('请填写 RSS 地址');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await request('/api/widgets/rss', {
        method: 'PUT',
        body: {
          instanceId,
          url,
          title: titleInput.trim() || undefined,
          limit: limitInput,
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

  const items = data?.feed?.items ?? [];
  const visibleCount = size === 'S' ? 1 : size === 'L' ? 5 : 3;
  const visible = items.slice(0, visibleCount);
  const errorText = error?.message || data?.error;
  const feedTitle = data?.feed?.title ?? data?.config?.title ?? 'RSS 订阅';

  return (
    <Card
      className="widget-surface relative h-full cursor-pointer select-none transition-colors hover:border-accent/40 active:opacity-95"
      elevation="none"
      padding={size === 'S' ? 3 : 4}
      onClick={openConfig}
    >
      <Dialog
        isOpen={configOpen}
        onOpenChange={setConfigOpen}
        width={DIALOG_WIDTH.sm}
        purpose="form"
        aria-label="设置 RSS 订阅"
      >
        <VStack gap={3}>
          <VStack gap={0.5}>
            <Text as="h2">设置 RSS 订阅</Text>
            <Text size="sm" color="secondary">
              支持 RSS 2.0 与 Atom，保存时会先验证订阅是否可读取。
            </Text>
          </VStack>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">订阅地址</span>
            <input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/feed.xml"
              maxLength={500}
              className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">
              显示标题（可选）
            </span>
            <input
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="留空则使用订阅源自带标题"
              maxLength={60}
              className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-secondary">
              最大条数
            </span>
            <select
              value={limitInput}
              onChange={(e) => setLimitInput(Number(e.target.value))}
              className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            >
              <option value={3}>3 条</option>
              <option value={5}>5 条</option>
              <option value={8}>8 条</option>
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

      <div className="flex h-full min-w-0 flex-col gap-2">
        <HStack justify="between" align="center" className="min-w-0 gap-2">
          <HStack gap={1.5} align="center" className="min-w-0">
            <Rss size={14} className="flex-none text-accent" />
            <span className="truncate text-xs font-semibold text-secondary">
              {data?.configured ? feedTitle : 'RSS 信息流'}
            </span>
          </HStack>
          <button
            type="button"
            aria-label="刷新订阅"
            title="刷新订阅"
            className="flex-none rounded-control p-1 text-tertiary transition-colors hover:bg-overlay-hover hover:text-primary"
            onClick={(e) => {
              e.stopPropagation();
              void mutate();
            }}
          >
            <RefreshCw size={12} />
          </button>
        </HStack>

        {isLoading ? (
          <span className="text-sm text-tertiary">加载中…</span>
        ) : !data?.configured ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
            <Rss size={20} className="text-tertiary" />
            <span className="text-sm font-medium text-secondary">
              点击配置 RSS 订阅
            </span>
            {size !== 'S' && (
              <span className="text-xs text-tertiary">
                支持 RSS 2.0 / Atom 信息流
              </span>
            )}
          </div>
        ) : errorText ? (
          <span className="line-clamp-3 text-xs text-error">{errorText}</span>
        ) : items.length === 0 ? (
          <span className="text-xs text-tertiary">订阅里暂时没有内容</span>
        ) : (
          <ul className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
            {visible.map((item) => (
              <li key={item.link} className="min-w-0">
                <a
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="group flex items-start gap-1.5 rounded-control px-1 py-0.5 text-left transition-colors hover:bg-overlay-hover"
                >
                  <span className="line-clamp-1 min-w-0 flex-1 text-xs font-medium text-primary group-hover:text-accent">
                    {item.title}
                  </span>
                  {size !== 'S' && item.publishedAt && (
                    <span className="flex-none text-[10px] text-tertiary">
                      {formatItemDate(item.publishedAt)}
                    </span>
                  )}
                  <ExternalLink
                    size={10}
                    className="mt-0.5 flex-none text-tertiary opacity-0 transition-opacity group-hover:opacity-100"
                  />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}