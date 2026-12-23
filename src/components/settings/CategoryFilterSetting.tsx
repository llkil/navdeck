'use client';

import { useId, useState } from 'react';
import { CATEGORY_FILTER_MODE_EVENT } from '@/components/layout/card-view-events';
import { ApiError } from '@/lib/request/ApiError';
import { preferencesApi } from '@/services';
import { CATEGORY_FILTER_MODE_OPTIONS, type CategoryFilterMode } from '@/types';

interface CategoryFilterSettingProps {
  initialMode: CategoryFilterMode;
}

/**
 * 首页分类筛选条显示设置（设置 → 外观 / 外观快捷面板共用）
 *
 * 三档：仅多分类时显示 / 始终显示 / 关闭。
 * 切换后立即派发事件让主页生效，并乐观保存到用户偏好。
 */
export function CategoryFilterSetting({
  initialMode,
}: CategoryFilterSettingProps) {
  const groupName = useId();
  const [mode, setMode] = useState<CategoryFilterMode>(initialMode);
  const [msg, setMsg] = useState<string | null>(null);

  const handleChange = async (next: CategoryFilterMode) => {
    if (next === mode) return;
    const prev = mode;
    setMode(next);
    setMsg(null);
    window.dispatchEvent(
      new CustomEvent(CATEGORY_FILTER_MODE_EVENT, { detail: next }),
    );
    try {
      await preferencesApi.update('categoryFilterMode', next);
    } catch (error) {
      setMode(prev);
      window.dispatchEvent(
        new CustomEvent(CATEGORY_FILTER_MODE_EVENT, { detail: prev }),
      );
      setMsg(
        error instanceof ApiError && error.isNetworkError
          ? '网络错误，分类筛选设置未保存'
          : '分类筛选设置未保存',
      );
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-primary">首页分类筛选条</span>
      <span className="text-sm text-secondary">
        控制搜索框下方的分类快捷筛选胶囊
      </span>
      <div
        className="grid grid-cols-3 gap-2"
        role="radiogroup"
        aria-label="首页分类筛选条"
      >
        {CATEGORY_FILTER_MODE_OPTIONS.map((option) => {
          const selected = mode === option.value;
          return (
            <label
              key={option.value}
              title={option.description}
              className={`flex cursor-pointer flex-col gap-1 rounded-control border-2 px-2.5 py-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
                selected
                  ? 'border-accent bg-accent/5 ring-2 ring-accent/25'
                  : 'border-border hover:border-accent/50'
              }`}
            >
              <span
                className={`text-xs font-medium ${
                  selected ? 'text-accent' : 'text-primary'
                }`}
              >
                {option.label}
              </span>
              <span className="text-[10px] leading-4 text-tertiary">
                {option.description}
              </span>
              <input
                type="radio"
                name={groupName}
                value={option.value}
                checked={selected}
                onChange={() => void handleChange(option.value)}
                className="sr-only"
                aria-label={`${option.label}：${option.description}`}
              />
            </label>
          );
        })}
      </div>
      {msg && <span className="text-xs text-error">{msg}</span>}
    </div>
  );
}
