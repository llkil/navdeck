'use client';

import { useState } from 'react';
import { ApiError } from '@/lib/request/ApiError';
import { preferencesApi } from '@/services';
import { ICON_STYLE_OPTIONS, type IconStylePreference } from '@/types';

interface IconStyleSettingProps {
  initialStyle: IconStylePreference;
}

/** 统一图标风格：原色 / 单色（外观设置与快捷面板共用） */
export function IconStyleSetting({ initialStyle }: IconStyleSettingProps) {
  const [style, setStyle] = useState<IconStylePreference>(initialStyle);
  const [msg, setMsg] = useState<string | null>(null);

  const handleChange = async (next: IconStylePreference) => {
    if (next === style) return;
    const prev = style;
    setStyle(next);
    setMsg(null);
    document.documentElement.dataset.iconStyle = next;
    try {
      await preferencesApi.update('iconStyle', next);
    } catch (error) {
      setStyle(prev);
      document.documentElement.dataset.iconStyle = prev;
      setMsg(
        error instanceof ApiError && error.isNetworkError
          ? '网络错误，图标风格未保存'
          : '图标风格未保存',
      );
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-primary">图标风格</span>
      <span className="text-sm text-secondary">
        统一服务图标的色彩处理，设置会实时生效并自动保存
      </span>
      <div
        role="radiogroup"
        aria-label="图标风格"
        className="grid grid-cols-2 gap-2"
      >
        {ICON_STYLE_OPTIONS.map((option) => {
          const selected = style === option.value;
          return (
            <label
              key={option.value}
              title={option.description}
              className={`group flex cursor-pointer flex-col gap-1.5 rounded-panel border-2 p-2 text-left transition-[border-color,box-shadow] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
                selected
                  ? 'border-accent ring-2 ring-accent/30'
                  : 'border-border hover:border-accent/50'
              }`}
            >
              <span
                className="flex h-12 w-full items-center justify-center gap-2 rounded-control bg-secondary/40"
                aria-hidden
              >
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-sky-500 to-indigo-500 text-xs font-bold text-white ${
                    option.value === 'mono' ? 'grayscale opacity-80' : ''
                  }`}
                >
                  A
                </span>
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-amber-400 to-rose-500 text-xs font-bold text-white ${
                    option.value === 'mono' ? 'grayscale opacity-80' : ''
                  }`}
                >
                  B
                </span>
              </span>
              <span
                className={`text-xs ${selected ? 'font-semibold text-accent' : 'font-medium text-primary'}`}
              >
                {option.label}
              </span>
              <input
                type="radio"
                name="icon-style"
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