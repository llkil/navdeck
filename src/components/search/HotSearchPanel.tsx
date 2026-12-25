'use client';

import { ChevronDown, ChevronUp, Flame } from 'lucide-react';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { request } from '@/lib/request/request';

export type HotSearchSource = 'baidu' | 'weibo';

interface HotSearchItem {
  title: string;
  url: string;
  hot: string | null;
  badge: string | null;
}

interface HotSearchResponse {
  items: HotSearchItem[];
  updatedAt?: string;
  stale?: boolean;
  error?: string;
}

/** 折叠态一行最多展示的热搜条数（随宽度隐藏多余项） */
const COLLAPSED_VISIBLE = 4;
/** 展开态网格展示的最大条数 */
const EXPANDED_COUNT = 18;

interface SourceMeta {
  label: string;
  /** 图标色（百度橙 / 微博红） */
  iconClass: string;
  /** 展开状态存储键：百度沿用旧键保持兼容 */
  storageKey: string;
  apiUrl: string;
}

const SOURCE_META: Record<HotSearchSource, SourceMeta> = {
  baidu: {
    label: '百度热搜',
    iconClass: 'text-orange-500',
    storageKey: 'navdeck:hot-search-expanded',
    apiUrl: '/api/hot-search?source=baidu',
  },
  weibo: {
    label: '微博热搜',
    iconClass: 'text-[#e6162d]',
    storageKey: 'navdeck:weibo-hot-expanded',
    apiUrl: '/api/hot-search?source=weibo',
  },
};

/** 热点刷新间隔：每 30 分钟拉取一次（与服务端缓存一致） */
const REFRESH_INTERVAL_MS = 30 * 60 * 1000;

/**
 * 搜索栏下方的实时热搜条（百度 / 微博）。
 *
 * 折叠时只占一行（前几条热点 + 展开按钮），展开后按宽度自适应 1/2/3 列网格铺开，
 * 点击词条新标签页打开对应搜索结果；展开状态存 localStorage。
 */
export function HotSearchPanel({
  source = 'baidu',
}: {
  source?: HotSearchSource;
}) {
  const meta = SOURCE_META[source];
  const [expanded, setExpanded] = useState(false);
  const { data } = useSWR<HotSearchResponse>(
    meta.apiUrl,
    (url: string) => request<HotSearchResponse>(url),
    {
      refreshInterval: REFRESH_INTERVAL_MS,
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    },
  );

  useEffect(() => {
    try {
      setExpanded(localStorage.getItem(meta.storageKey) === '1');
    } catch {
      // 本地存储不可用时保持默认折叠
    }
  }, [meta.storageKey]);

  const toggleExpanded = () => {
    setExpanded((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(meta.storageKey, next ? '1' : '0');
      } catch {
        // 忽略存储失败
      }
      return next;
    });
  };

  const items = data?.items ?? [];
  if (items.length === 0) return null;

  const collapsedItems = items.slice(0, COLLAPSED_VISIBLE);
  const expandedItems = items.slice(0, EXPANDED_COUNT);

  return (
    <div className="flex w-full flex-col gap-3 rounded-panel border border-border/70 bg-surface/55 px-5 py-3 backdrop-blur-md">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex flex-none items-center gap-1.5 text-base font-semibold text-secondary">
          <Flame size={17} className={meta.iconClass} aria-hidden />
          {meta.label}
        </span>
        {!expanded && (
          <div className="flex min-w-0 flex-1 items-center gap-6 overflow-hidden whitespace-nowrap">
            {collapsedItems.map((item, index) => (
              <a
                key={`${item.title}-${index}`}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                title={item.title}
                className={`min-w-0 truncate text-base font-medium text-primary transition-colors hover:text-accent ${
                  index >= 3 ? 'hidden xl:inline' : ''
                }`}
              >
                {item.badge && (
                  <span className="mr-1.5 inline-flex items-center rounded-[5px] bg-orange-500/90 px-1.5 py-0.5 align-middle text-xs font-semibold leading-none text-white">
                    {item.badge}
                  </span>
                )}
                {item.title}
              </a>
            ))}
          </div>
        )}
        <button
          type="button"
          aria-label={expanded ? `收起${meta.label}` : `展开${meta.label}`}
          title={expanded ? '收起' : '展开更多热搜'}
          aria-expanded={expanded}
          onClick={toggleExpanded}
          className={`flex size-8 flex-none items-center justify-center rounded-full text-tertiary transition-colors hover:bg-overlay-hover hover:text-primary ${
            expanded ? '' : 'ml-auto'
          }`}
        >
          {expanded ? (
            <ChevronUp size={18} aria-hidden />
          ) : (
            <ChevronDown size={18} aria-hidden />
          )}
        </button>
      </div>

      {expanded && (
        <div className="grid grid-cols-1 gap-x-7 gap-y-2.5 sm:grid-cols-2 md:grid-cols-3">
          {expandedItems.map((item, index) => (
            <a
              key={`${item.title}-${index}`}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              title={item.title}
              className="min-w-0 truncate text-base font-medium leading-relaxed text-primary transition-colors hover:text-accent"
            >
              {item.title}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
