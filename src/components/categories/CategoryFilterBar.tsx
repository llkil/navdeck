'use client';

import { LayoutGrid } from 'lucide-react';

export interface CategoryFilterItem {
  id: string;
  name: string;
  color?: string | null;
  count: number;
}

interface CategoryFilterBarProps {
  items: CategoryFilterItem[];
  total: number;
  activeId: string;
  onChange: (id: string) => void;
}

/**
 * 首页分类快速筛选条（借鉴 Homepage / Dashy 的分组导航）
 *
 * - 固定在卡片区上方，横向滚动不挤压布局
 * - 显示分类颜色圆点与卡片数量，点击即时过滤下方卡片
 * - 只有 1 个分类时不渲染，避免占用首屏空间
 */
export function CategoryFilterBar({
  items,
  total,
  activeId,
  onChange,
}: CategoryFilterBarProps) {
  if (items.length <= 1) return null;
  const chips = [
    { id: 'all', name: '全部', color: null, count: total },
    ...items,
  ];
  return (
    <nav
      aria-label="按分类筛选卡片"
      className="mb-2 flex items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {chips.map((item) => {
        const active = activeId === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.id)}
            className={`shrink-0 inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-all cursor-pointer focus-ring ${
              active
                ? 'border-accent/60 bg-accent text-on-accent shadow-md'
                : 'border-border bg-surface/65 text-secondary backdrop-blur-md hover:border-accent/40 hover:text-primary hover:bg-surface/85'
            }`}
          >
            {item.id === 'all' ? (
              <LayoutGrid size={13} strokeWidth={2} aria-hidden />
            ) : (
              <span
                aria-hidden
                className="h-2 w-2 rounded-full"
                style={{
                  backgroundColor: item.color || 'var(--color-accent)',
                  opacity: active ? 0.9 : 0.75,
                }}
              />
            )}
            <span>{item.name}</span>
            <span
              className={`ml-0.5 rounded-full px-1.5 py-px text-[10px] leading-4 tabular-nums ${
                active
                  ? 'bg-white/20 text-on-accent'
                  : 'bg-secondary/70 text-tertiary'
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
