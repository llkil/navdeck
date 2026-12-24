'use client';

import {
  IconButton,
  type IconButtonProps,
} from '@astryxdesign/core/IconButton';
import { Slider } from '@astryxdesign/core/Slider';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { cardIconScaleOf, normalizeCardIconSize } from '@/lib/card-icon-size';
import { preferencesApi } from '@/services';
import {
  CARD_ICON_SIZE_DEFAULT,
  CARD_ICON_SIZE_MAX,
  CARD_ICON_SIZE_MIN,
  CARD_ICON_SIZE_STEP,
  type CardIconSizePreference,
} from '@/types';

interface IconSizeControlProps {
  /** 触发按钮属性（与工具栏 IconButton 同款） */
  action: IconButtonProps;
  /** SSR 初始值（偏好接口未返回时的兜底） */
  initialSize: CardIconSizePreference;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** false 时只渲染浮层（用于窄屏菜单触发的场景） */
  withTrigger?: boolean;
}

function clampIconSize(value: number): number {
  return Math.min(
    CARD_ICON_SIZE_MAX,
    Math.max(CARD_ICON_SIZE_MIN, Math.round(value)),
  );
}

/**
 * 顶部工具栏的「快捷方式图标大小」无极调节入口：
 * 滑杆 1px 步进实时预览（写根节点 --card-tile-size / --card-icon-scale），
 * 松手或点加减按钮自动保存到 cardIconSize 偏好，全站卡片（含以后新增的）统一生效。
 */
export function IconSizeControl({
  action,
  initialSize,
  open,
  onOpenChange,
  withTrigger = true,
}: IconSizeControlProps) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const { data } = useSWR(preferencesApi.getKey, preferencesApi.get, {
    revalidateOnFocus: false,
  });
  const { mutate } = useSWRConfig();
  const [size, setSize] = useState<number>(() =>
    normalizeCardIconSize(initialSize),
  );
  const latestRef = useRef<number>(size);
  const savedRef = useRef<number>(size);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 打开面板时从偏好接口校准当前值（可能刚在设置页改过）
  useEffect(() => {
    if (!open) return;
    const next = normalizeCardIconSize(data?.cardIconSize ?? initialSize);
    setSize(next);
    latestRef.current = next;
    savedRef.current = next;
  }, [open, data?.cardIconSize, initialSize]);

  const applyIconSize = useCallback((value: number) => {
    const clamped = clampIconSize(value);
    setSize(clamped);
    latestRef.current = clamped;
    document.documentElement.style.setProperty(
      '--card-tile-size',
      `${clamped}px`,
    );
    document.documentElement.style.setProperty(
      '--card-icon-scale',
      `${cardIconScaleOf(clamped)}`,
    );
    return clamped;
  }, []);

  const persist = useCallback(
    async (value: number) => {
      const clamped = clampIconSize(value);
      if (clamped === savedRef.current) return;
      const previous = savedRef.current;
      savedRef.current = clamped;
      try {
        await preferencesApi.update('cardIconSize', clamped);
        await mutate(preferencesApi.getKey);
      } catch {
        // 保存失败回滚到上一次成功保存的尺寸
        savedRef.current = previous;
        applyIconSize(previous);
      }
    },
    [applyIconSize, mutate],
  );

  const schedulePersist = useCallback(
    (value: number) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void persist(latestRef.current);
      }, 300);
    },
    [persist],
  );

  const commitNow = useCallback(
    (value: number) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const clamped = applyIconSize(value);
      void persist(clamped);
    },
    [applyIconSize, persist],
  );

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  // 点击外部 / ESC 关闭面板（触发按钮本身也算「内部」，避免点击按钮时先关闭再打开）
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (anchorRef.current?.contains(target)) return;
      if (target.closest?.('[data-icon-size-trigger]')) return;
      onOpenChange(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onOpenChange]);

  const panel = open ? (
    <div
      role="dialog"
      aria-label="快捷方式图标大小"
      className="absolute right-0 top-[calc(100%+10px)] z-chrome w-[20rem] max-w-[calc(100vw-2rem)] rounded-panel border border-border bg-surface/95 p-4 text-left shadow-float backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-primary">
          快捷方式图标大小
        </span>
        <span className="rounded-full bg-accent/10 px-2 py-0.5 text-sm font-semibold tabular-nums text-accent">
          {size}px
        </span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-secondary">
        拖动滑杆无级调节，实时预览并自动保存；对首页所有分类和以后新增的图标统一生效。
      </p>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          aria-label="缩小图标"
          title={`缩小图标（-${CARD_ICON_SIZE_STEP}px）`}
          onClick={() => commitNow(size - CARD_ICON_SIZE_STEP)}
          disabled={size <= CARD_ICON_SIZE_MIN}
          className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border text-secondary transition-colors hover:bg-overlay-hover hover:text-primary disabled:opacity-40"
        >
          <Minus size={13} />
        </button>
        <div className="min-w-0 flex-1">
          <Slider
            label="快捷方式图标大小"
            isLabelHidden
            value={size}
            onChange={(value: number | [number, number]) => {
              if (typeof value !== 'number') return;
              applyIconSize(value);
              schedulePersist(value);
            }}
            onChangeEnd={(value: number) => {
              commitNow(value);
            }}
            min={CARD_ICON_SIZE_MIN}
            max={CARD_ICON_SIZE_MAX}
            step={CARD_ICON_SIZE_STEP}
            marks={[
              { value: CARD_ICON_SIZE_MIN },
              { value: CARD_ICON_SIZE_DEFAULT },
              { value: CARD_ICON_SIZE_MAX },
            ]}
            formatValue={(value) => `${value}px`}
            valueDisplay="none"
            width="100%"
          />
        </div>
        <button
          type="button"
          aria-label="放大图标"
          title={`放大图标（+${CARD_ICON_SIZE_STEP}px）`}
          onClick={() => commitNow(size + CARD_ICON_SIZE_STEP)}
          disabled={size >= CARD_ICON_SIZE_MAX}
          className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border text-secondary transition-colors hover:bg-overlay-hover hover:text-primary disabled:opacity-40"
        >
          <Plus size={13} />
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-tertiary">
        <span>{CARD_ICON_SIZE_MIN}px</span>
        <button
          type="button"
          onClick={() => commitNow(CARD_ICON_SIZE_DEFAULT)}
          title="恢复默认图标大小"
          className="inline-flex items-center gap-1 rounded-control px-1.5 py-0.5 transition-colors hover:bg-overlay-hover hover:text-primary"
        >
          <RotateCcw size={11} />
          默认 {CARD_ICON_SIZE_DEFAULT}px
        </button>
        <span>{CARD_ICON_SIZE_MAX}px</span>
      </div>
    </div>
  ) : null;

  if (!withTrigger) return panel;

  return (
    <span
      ref={anchorRef}
      data-icon-size-trigger=""
      className="relative flex items-center"
    >
      <IconButton
        {...action}
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
      />
      {panel}
    </span>
  );
}
