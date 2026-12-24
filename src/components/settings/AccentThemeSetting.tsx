'use client';

import { useId, useState } from 'react';
import { ApiError } from '@/lib/request/ApiError';
import { preferencesApi } from '@/services';
import {
  ACCENT_THEME_OPTIONS,
  type AccentThemePreference,
} from '@/types';

interface AccentThemeSettingProps {
  initialValue: AccentThemePreference;
}

/** 主题强调色预设（借鉴 NOWEN 多主题配色） */
export function AccentThemeSetting({ initialValue }: AccentThemeSettingProps) {
  const groupName = useId();
  const [value, setValue] = useState<AccentThemePreference>(initialValue);
  const [msg, setMsg] = useState<string | null>(null);

  const handleChange = async (next: AccentThemePreference) => {
    if (next === value) return;
    const prev = value;
    setValue(next);
    setMsg(null);
    document.documentElement.dataset.accent = next;
    try {
      await preferencesApi.update('accentTheme', next);
    } catch (error) {
      setValue(prev);
      document.documentElement.dataset.accent = prev;
      setMsg(
        error instanceof ApiError && error.isNetworkError
          ? '网络错误，主题配色未保存'
          : '主题配色未保存',
      );
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-primary">主题配色</span>
      <span className="text-sm text-secondary">
        强调色预设，影响按钮、选中态、焦点环与高亮文字
      </span>
      <div
        className="grid grid-cols-4 gap-2 sm:grid-cols-7"
        role="radiogroup"
        aria-label="主题配色"
      >
        {ACCENT_THEME_OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <label
              key={option.value}
              className={`flex cursor-pointer flex-col items-center gap-1 rounded-control border-2 px-1.5 py-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
                selected
                  ? 'border-accent bg-accent/5'
                  : 'border-border hover:border-accent/50'
              }`}
            >
              <span
                className="h-5 w-5 rounded-full ring-2 ring-white/70 shadow-sm"
                style={{ backgroundColor: option.color }}
              />
              <span
                className={`text-[10px] ${
                  selected ? 'font-medium text-accent' : 'text-secondary'
                }`}
              >
                {option.label}
              </span>
              <input
                type="radio"
                name={groupName}
                value={option.value}
                checked={selected}
                onChange={() => void handleChange(option.value)}
                className="sr-only"
              />
            </label>
          );
        })}
      </div>
      {msg && <span className="text-xs text-error">{msg}</span>}
    </div>
  );
}