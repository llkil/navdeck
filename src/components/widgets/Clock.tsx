'use client';

import { Card } from '@astryxdesign/core/Card';
import { useEffect, useState } from 'react';
import type { WidgetSize } from '@/types';

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** 时钟 widget：实时显示时分秒、日期与星期 */
export function Clock({ size = 'M' }: { size?: WidgetSize }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const compact = size === 'S';
  const time = now
    ? `${pad(now.getHours())}:${pad(now.getMinutes())}`
    : '--:--';
  const seconds = now ? pad(now.getSeconds()) : '--';
  const dateText = now
    ? `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`
    : '';
  const weekday = now ? WEEKDAYS[now.getDay()] : '';

  return (
    <Card
      className="widget-surface h-full"
      elevation="none"
      padding={compact ? 3 : 4}
    >
      <div className="flex h-full min-w-0 flex-col justify-between gap-1">
        <div className="flex items-center justify-between gap-2">
          <span className="widget-kicker">时钟</span>
          {!compact && now && (
            <span className="nas-widget-legend">{weekday}</span>
          )}
        </div>
        <div className="flex items-baseline gap-1.5 whitespace-nowrap">
          <span
            className="nas-widget-value tabular-nums"
            style={{ fontSize: compact ? 'calc(1.9rem * var(--widget-fit-scale, 1))' : 'calc(2.4rem * var(--widget-fit-scale, 1))' }}
          >
            {time}
          </span>
          {!compact && (
            <span className="nas-widget-hero-total tabular-nums">
              :{seconds}
            </span>
          )}
        </div>
        {!compact && (
          <span className="truncate text-xs text-tertiary">
            {dateText} {weekday}
          </span>
        )}
      </div>
    </Card>
  );
}
