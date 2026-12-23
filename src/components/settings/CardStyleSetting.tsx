'use client';

import { useState } from 'react';
import { CARD_STYLE_EVENT } from '@/components/layout/card-view-events';
import { ApiError } from '@/lib/request/ApiError';
import { preferencesApi } from '@/services';
import { CARD_STYLE_OPTIONS, type CardStyle } from '@/types';

interface CardStyleSettingProps {
  initialStyle: CardStyle;
}

/**
 * 卡片外观风格选择（外观设置 / 快捷面板共用）
 *
 * 三张迷你卡片实时表达毛玻璃 / 立体 / 扁平三种质感，
 * 切换后立即派发事件让主页即时生效，并持久化到用户偏好。
 */
export function CardStyleSetting({ initialStyle }: CardStyleSettingProps) {
  const [style, setStyle] = useState<CardStyle>(initialStyle);
  const [msg, setMsg] = useState<string | null>(null);

  const handleChange = async (next: CardStyle) => {
    if (next === style) return;
    const prev = style;
    setStyle(next);
    setMsg(null);
    window.dispatchEvent(new CustomEvent(CARD_STYLE_EVENT, { detail: next }));
    try {
      await preferencesApi.update('cardStyle', next);
    } catch (error) {
      setStyle(prev);
      window.dispatchEvent(new CustomEvent(CARD_STYLE_EVENT, { detail: prev }));
      setMsg(
        error instanceof ApiError && error.isNetworkError
          ? '网络错误，卡片风格未保存'
          : '卡片风格未保存',
      );
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-primary">卡片风格</span>
      <span className="text-sm text-secondary">
        改变服务卡片的质感，设置会实时预览并自动保存
      </span>
      <div
        role="radiogroup"
        aria-label="卡片风格"
        className="grid grid-cols-3 gap-2"
      >
        {CARD_STYLE_OPTIONS.map((option) => {
          const selected = style === option.value;
          return (
            <label
              key={option.value}
              title={option.description}
              className={`group flex flex-col items-center gap-1.5 rounded-panel border-2 p-2 text-left transition-[border-color,box-shadow,transform] cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
                selected
                  ? 'border-accent ring-2 ring-accent/30'
                  : 'border-border hover:border-accent/50'
              }`}
            >
              <span
                className="flex h-12 w-full items-center justify-center rounded-control bg-secondary/40"
                aria-hidden
              >
                <span
                  className={`h-8 w-8 rounded-[10px] border ${
                    option.value === 'glass'
                      ? 'border-white/50 bg-white/20 shadow-[0_6px_18px_rgba(15,23,42,0.16)] backdrop-blur-md'
                      : option.value === 'flat'
                        ? 'border-border bg-surface shadow-none'
                        : 'border-border bg-surface shadow-[0_5px_12px_rgba(15,23,42,0.18)]'
                  }`}
                >
                  <span className="mx-auto mt-2 block h-2.5 w-2.5 rounded-md bg-accent/80" />
                </span>
              </span>
              <span
                className={`text-xs ${selected ? 'font-semibold text-accent' : 'font-medium text-primary'}`}
              >
                {option.label}
              </span>
              <input
                type="radio"
                name="card-style"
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
