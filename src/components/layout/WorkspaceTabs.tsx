'use client';

import { Layers, LayoutGrid } from 'lucide-react';

export interface WorkspaceTabItem {
  id: string;
  name: string;
  count: number;
}

interface WorkspaceTabsProps {
  items: WorkspaceTabItem[];
  activeId: string;
  onChange: (id: string) => void;
}

/**
 * 多页面工作区标签（借鉴 Homarr / Dashy 多页面布局）
 *
 * 只有在「设置 → 页面」创建过页面后才渲染；始终带「全部」入口。
 */
export function WorkspaceTabs({
  items,
  activeId,
  onChange,
}: WorkspaceTabsProps) {
  if (items.length === 0) return null;
  const tabs = [
    {
      id: 'all',
      name: '全部',
      count: items.reduce((sum, item) => sum + item.count, 0),
    },
    ...items,
  ];

  return (
    <nav
      aria-label="切换页面"
      className="mb-2 flex items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((item) => {
        const active = activeId === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.id)}
            className={`shrink-0 inline-flex h-9 items-center gap-2 rounded-control border px-3.5 text-sm font-medium transition-all cursor-pointer focus-ring ${
              active
                ? 'border-accent/70 bg-accent/15 text-accent shadow-sm'
                : 'border-border bg-surface/60 text-secondary backdrop-blur-md hover:border-accent/40 hover:text-primary hover:bg-surface/85'
            }`}
          >
            {item.id === 'all' ? (
              <LayoutGrid size={14} strokeWidth={2} aria-hidden />
            ) : (
              <Layers size={14} strokeWidth={2} aria-hidden />
            )}
            <span>{item.name}</span>
            <span
              className={`rounded-full px-1.5 py-px text-[10px] leading-4 tabular-nums ${
                active
                  ? 'bg-accent/20 text-accent'
                  : 'bg-secondary/60 text-tertiary'
              }`}
            >
              {item.count}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
