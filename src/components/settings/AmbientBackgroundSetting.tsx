'use client';

import { useId, useState } from 'react';
import { AMBIENT_BACKGROUND_EVENT } from '@/components/layout/card-view-events';
import { ApiError } from '@/lib/request/ApiError';
import { preferencesApi } from '@/services';
import {
  AMBIENT_BACKGROUND_OPTIONS,
  type AmbientBackground,
} from '@/types';

interface AmbientBackgroundSettingProps {
  initialValue: AmbientBackground;
}

const PREVIEW_CLASS: Record<AmbientBackground, string> = {
  none: 'bg-surface-secondary',
  aurora:
    'bg-[radial-gradient(circle_at_20%_30%,#34d399_0%,transparent_45%),radial-gradient(circle_at_80%_25%,#38bdf8_0%,transparent_48%),radial-gradient(circle_at_50%_85%,#818cf8_0%,transparent_50%)]',
  dusk: 'bg-[radial-gradient(circle_at_25%_30%,#fb7185_0%,transparent_46%),radial-gradient(circle_at_78%_35%,#c084fc_0%,transparent_50%),radial-gradient(circle_at_50%_85%,#fbbf24_0%,transparent_48%)]',
};

/** 动态氛围背景设置（设置 → 外观 / 外观快捷面板共用） */
export function AmbientBackgroundSetting({
  initialValue,
}: AmbientBackgroundSettingProps) {
  const groupName = useId();
  const [value, setValue] = useState<AmbientBackground>(initialValue);
  const [msg, setMsg] = useState<string | null>(null);

  const handleChange = async (next: AmbientBackground) => {
    if (next === value) return;
    const prev = value;
    setValue(next);
    setMsg(null);
    window.dispatchEvent(
      new CustomEvent(AMBIENT_BACKGROUND_EVENT, { detail: next }),
    );
    try {
      await preferencesApi.update('ambientBackground', next);
    } catch (error) {
      setValue(prev);
      window.dispatchEvent(
        new CustomEvent(AMBIENT_BACKGROUND_EVENT, { detail: prev }),
      );
      setMsg(
        error instanceof ApiError && error.isNetworkError
          ? '网络错误，动态背景设置未保存'
          : '动态背景设置未保存',
      );
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-primary">动态背景</span>
      <span className="text-sm text-secondary">
        纯 CSS 动态光影，可叠加在纯色或壁纸之上；系统开启“减少动态效果”时自动静止
      </span>
      <div
        className="grid grid-cols-3 gap-2"
        role="radiogroup"
        aria-label="动态背景"
      >
        {AMBIENT_BACKGROUND_OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <label
              key={option.value}
              title={option.description}
              className={`flex cursor-pointer flex-col gap-1.5 rounded-control border-2 p-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
                selected
                  ? 'border-accent bg-accent/5 ring-2 ring-accent/25'
                  : 'border-border hover:border-accent/50'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-8 w-full rounded-md border border-border/50 ${PREVIEW_CLASS[option.value]}`}
              />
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