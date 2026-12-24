'use client';

import { Clock3, Flame } from 'lucide-react';
import { getCardUrl } from '@/components/cards/card-url';
import { IconImage } from '@/components/icons/IconImage';
import {
  type CardUsageRecord,
  getFrequentCardIds,
  getRecentCardIds,
} from '@/lib/card-usage';
import type { Card, NetworkMode } from '@/types';

interface QuickAccessBarProps {
  cards: Card[];
  usage: CardUsageRecord[];
  networkMode: NetworkMode;
  onOpen: (cardId: string) => void;
}

/**
 * 最近打开 / 最常使用快捷访问条（借鉴 nextDash Smart Collections）
 *
 * 仅存浏览器 localStorage，点击卡片即记录；无记录时不占位。
 */
export function QuickAccessBar({
  cards,
  usage,
  networkMode,
  onOpen,
}: QuickAccessBarProps) {
  const cardMap = new Map(cards.map((card) => [card.id, card]));
  const recent = getRecentCardIds(usage)
    .map((id) => cardMap.get(id))
    .filter((card): card is Card => Boolean(card));
  const frequent = getFrequentCardIds(usage)
    .map((id) => cardMap.get(id))
    .filter((card): card is Card => Boolean(card));

  if (recent.length === 0 && frequent.length === 0) return null;

  return (
    <div className="mb-3 flex flex-col gap-2 rounded-panel border border-border/70 bg-surface/45 px-3 py-2.5 backdrop-blur-md">
      {recent.length > 0 && (
        <QuickRow
          icon={<Clock3 size={12} aria-hidden />}
          label="最近打开"
          cards={recent}
          networkMode={networkMode}
          onOpen={onOpen}
        />
      )}
      {frequent.length > 0 && (
        <QuickRow
          icon={<Flame size={12} aria-hidden />}
          label="最常使用"
          cards={frequent}
          networkMode={networkMode}
          onOpen={onOpen}
        />
      )}
    </div>
  );
}

function QuickRow({
  icon,
  label,
  cards,
  networkMode,
  onOpen,
}: {
  icon: React.ReactNode;
  label: string;
  cards: Card[];
  networkMode: NetworkMode;
  onOpen: (cardId: string) => void;
}) {
  return (
    <div className="flex items-center gap-2 min-w-0">
      <span className="flex flex-none items-center gap-1 text-[10px] font-medium text-tertiary">
        {icon}
        {label}
      </span>
      <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {cards.map((card) => (
          <a
            key={card.id}
            href={getCardUrl(card, networkMode)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onOpen(card.id)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface/75 px-2 py-1 text-xs text-primary transition-colors hover:border-accent/50 hover:bg-surface"
          >
            <IconImage
              icon={card.icon}
              name={card.name}
              size={16}
              imageClassName="rounded"
              fallbackClassName="rounded bg-accent/10 text-accent"
            />
            <span className="max-w-[96px] truncate">{card.name}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
