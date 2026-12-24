'use client';

import { ChevronDown, ChevronUp, Flame } from 'lucide-react';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { request } from '@/lib/request/request';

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

const EXPANDED_STORAGE_KEY = 'navdeck:hot-search-expanded';
/** 折叠态一行最多展示的热搜条数（随宽度隐藏多余项） */
const COLLAPSED_VISIBLE = 4;
/** 展开态网格展示的最大条数 */
const EXPANDED_COUNT = 18;

/**
 * 搜索栏下方的「百度热搜」每日热点。
 *
 * 折叠时只占一行（前几条热点 + 展开按钮），展开后按宽度自适应 1/2/3 列网格铺开，
 * 点击词条新标签页打开百度搜索结果；展开状态存 localStorage。
 */
export function HotSearchPanel() {
  const [expanded, setExpanded] = useState(false);
  const { data } = useSWR<HotSearchResponse>(
    '/api/hot-search',
    (url: string) => request<HotSearchResponse>(url),
    {
      // 热点新闻每小时更新一次；服务端缓存同为 1 小时
      refreshInterval: 60 * 60 * 1000,
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    },
  );

  useEffect(() => {
    try {
      setExpanded(localStorage.getItem(EXPANDED_STORAGE_KEY) === '1');
    } catch {
      // 本地存储不可用时保持默认折叠
    }
  }, []);

  const toggleExpanded = () => {
    setExpanded((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(EXPANDED_STORAGE_KEY, next ? '1' : '0');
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
          <Flame size={17} className="text-orange-500" aria-hidden />
          百度热搜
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
          aria-label={expanded ? '收起百度热搜' : '展开百度热搜'}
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
