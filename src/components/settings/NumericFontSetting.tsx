'use client';

import { useId, useState } from 'react';
import { ApiError } from '@/lib/request/ApiError';
import { preferencesApi } from '@/services';
import {
  NUMERIC_FONT_OPTIONS,
  type NumericFontPreference,
} from '@/types';

interface NumericFontSettingProps {
  initialFont: NumericFontPreference;
}

const previewClass: Record<NumericFontPreference, string> = {
  default: 'tabular-nums',
  'neue-machina': 'numeric-preview-neue',
  gilroy: 'numeric-preview-gilroy',
};

/** 数字字体设置：Neue Machina / Gilroy（挂件大数字、时钟、统计数字） */
export function NumericFontSetting({ initialFont }: NumericFontSettingProps) {
  const groupName = useId();
  const [font, setFont] = useState<NumericFontPreference>(initialFont);
  const [msg, setMsg] = useState<string | null>(null);

  const handleChange = async (next: NumericFontPreference) => {
    if (next === font) return;
    const prev = font;
    setFont(next);
    setMsg(null);
    document.documentElement.dataset.numericFont = next;
    try {
      await preferencesApi.update('numericFont', next);
    } catch (error) {
      setFont(prev);
      document.documentElement.dataset.numericFont = prev;
      setMsg(
        error instanceof ApiError && error.isNetworkError
          ? '网络错误，数字字体设置未保存'
          : '数字字体设置未保存',
      );
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-primary">数字字体</span>
      <span className="text-sm text-secondary">
        用于容器统计、时钟、系统监控等挂件的大号数字（已内置字体文件，离线可用）
      </span>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="数字字体">
        {NUMERIC_FONT_OPTIONS.map((option) => {
          const selected = font === option.value;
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
                className={`text-lg leading-tight ${previewClass[option.value]} ${
                  selected ? 'text-accent' : 'text-primary'
                }`}
              >
                012345
              </span>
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