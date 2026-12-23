'use client';

import { useId, useState } from 'react';
import { FONT_FAMILY_EVENT } from '@/components/layout/card-view-events';
import { ApiError } from '@/lib/request/ApiError';
import { preferencesApi } from '@/services';
import {
  FONT_FAMILY_OPTIONS,
  type FontFamilyPreference,
} from '@/types';

interface FontFamilySettingProps {
  initialFont: FontFamilyPreference;
}

/** 全局界面字体风格设置（设置 → 外观 / 外观快捷面板共用） */
export function FontFamilySetting({ initialFont }: FontFamilySettingProps) {
  const groupName = useId();
  const [font, setFont] = useState<FontFamilyPreference>(initialFont);
  const [msg, setMsg] = useState<string | null>(null);

  const handleChange = async (next: FontFamilyPreference) => {
    if (next === font) return;
    const prev = font;
    setFont(next);
    setMsg(null);
    document.documentElement.dataset.fontFamily = next;
    window.dispatchEvent(
      new CustomEvent(FONT_FAMILY_EVENT, { detail: next }),
    );
    try {
      await preferencesApi.update('fontFamily', next);
    } catch (error) {
      setFont(prev);
      document.documentElement.dataset.fontFamily = prev;
      window.dispatchEvent(
        new CustomEvent(FONT_FAMILY_EVENT, { detail: prev }),
      );
      setMsg(
        error instanceof ApiError && error.isNetworkError
          ? '网络错误，字体设置未保存'
          : '字体设置未保存',
      );
    }
  };

  const fontPreviewClass: Record<FontFamilyPreference, string> = {
    default: '',
    rounded:
      'font-[ui-rounded,"SF_Pro_Rounded","PingFang_SC","Microsoft_YaHei_UI",sans-serif]',
    serif: 'font-[Georgia,"Songti_SC","SimSun",serif]',
    mono: 'font-[ui-monospace,"SF_Mono",Consolas,"Courier_New",monospace]',
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-primary">界面字体</span>
      <span className="text-sm text-secondary">
        切换全局界面字体风格（使用系统字体，不额外加载网络字体）
      </span>
      <div
        className="grid grid-cols-4 gap-2"
        role="radiogroup"
        aria-label="界面字体"
      >
        {FONT_FAMILY_OPTIONS.map((option) => {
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
                className={`text-sm font-medium ${
                  selected ? 'text-accent' : 'text-primary'
                } ${fontPreviewClass[option.value]}`}
              >
                {option.sample}
              </span>
              <span
                className={`text-xs ${
                  selected ? 'text-accent' : 'text-secondary'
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