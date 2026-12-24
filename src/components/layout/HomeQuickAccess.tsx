'use client';

import { useEffect, useState } from 'react';
import { QUICK_ACCESS_EVENT } from '@/components/layout/card-view-events';
import { QuickAccessBar } from '@/components/layout/QuickAccessBar';
import {
  CARD_USAGE_CHANGE_EVENT,
  type CardUsageRecord,
  loadCardUsage,
  recordCardUsage,
  saveCardUsage,
} from '@/lib/card-usage';
import type { Card, NetworkMode } from '@/types';

interface HomeQuickAccessProps {
  cards: Card[];
  networkMode: NetworkMode;
  initialEnabled?: boolean;
}

/**
 * 首页搜索栏正下方的「最近打开 / 最常使用」快捷条。
 *
 * 与卡片点击记录共用 localStorage 与 CARD_USAGE_CHANGE_EVENT：
 * 在页面任意位置点了卡片，这里都会即时刷新；
 * 无使用记录时不占位（返回 null）。
 */
export function HomeQuickAccess({
  cards,
  networkMode,
  initialEnabled = true,
}: HomeQuickAccessProps) {
  const [usage, setUsage] = useState<CardUsageRecord[]>([]);
  const [enabled, setEnabled] = useState(initialEnabled);

  useEffect(() => {
    setUsage(loadCardUsage());
    const refresh = () => setUsage(loadCardUsage());
    const onToggle = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail;
      if (typeof detail === 'boolean') setEnabled(detail);
    };
    window.addEventListener(CARD_USAGE_CHANGE_EVENT, refresh);
    window.addEventListener('storage', refresh);
    window.addEventListener(QUICK_ACCESS_EVENT, onToggle);
    return () => {
      window.removeEventListener(CARD_USAGE_CHANGE_EVENT, refresh);
      window.removeEventListener('storage', refresh);
      window.removeEventListener(QUICK_ACCESS_EVENT, onToggle);
    };
  }, []);

  const handleOpen = (cardId: string) => {
    setUsage((prev) => {
      const next = recordCardUsage(prev, cardId);
      saveCardUsage(next);
      return next;
    });
  };

  if (!enabled) return null;

  return (
    <QuickAccessBar
      cards={cards}
      usage={usage}
      networkMode={networkMode}
      onOpen={handleOpen}
    />
  );
}
