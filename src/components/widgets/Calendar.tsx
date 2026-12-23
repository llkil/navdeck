'use client';

import { Card } from '@astryxdesign/core/Card';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { WidgetSize } from '@/types';

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

interface DayCell {
  date: Date;
  inMonth: boolean;
}

function buildMonthGrid(year: number, month: number): DayCell[] {
  const first = new Date(year, month, 1);
  const firstDay = (first.getDay() + 6) % 7; // 周一为一周起点
  const start = new Date(year, month, 1 - firstDay);
  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { date, inMonth: date.getMonth() === month };
  });
}

/** 日历 widget：月历视图，可切换月份 */
export function Calendar({ size = 'M' }: { size?: WidgetSize }) {
  const [mounted, setMounted] = useState(false);
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    setMounted(true);
    setToday(new Date());
  }, []);

  const cells = useMemo(
    () => buildMonthGrid(cursor.getFullYear(), cursor.getMonth()),
    [cursor],
  );

  const shiftMonth = (delta: number) => {
    setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const compact = size === 'S';
  const isToday = (d: Date) =>
    !!today &&
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();

  return (
    <Card
      className="widget-surface h-full"
      elevation="none"
      padding={compact ? 3 : 4}
    >
      <div className="flex h-full min-w-0 flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="widget-kicker">
            {mounted ? `${cursor.getFullYear()}年${cursor.getMonth() + 1}月` : '日历'}
          </span>
          {!compact && (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                aria-label="上个月"
                onClick={() => shiftMonth(-1)}
                className="rounded-control p-0.5 text-tertiary transition-colors hover:bg-overlay-hover hover:text-primary"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                aria-label="下个月"
                onClick={() => shiftMonth(1)}
                className="rounded-control p-0.5 text-tertiary transition-colors hover:bg-overlay-hover hover:text-primary"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>

        {compact ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-0.5">
            <span
              className="nas-widget-value tabular-nums"
              style={{ fontSize: '1.9rem' }}
            >
              {today ? today.getDate() : '--'}
            </span>
            <span className="nas-widget-legend">
              {today ? `${today.getMonth() + 1} 月` : ''}
            </span>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-7 text-center">
              {WEEKDAYS.map((w) => (
                <span key={w} className="text-[10px] text-tertiary">
                  {w}
                </span>
              ))}
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6 text-center">
              {cells.map(({ date, inMonth }) => {
                const current = isToday(date);
                return (
                  <span
                    key={date.toISOString()}
                    className={`flex items-center justify-center rounded-full text-[11px] tabular-nums ${
                      current
                        ? 'bg-accent font-semibold text-on-accent'
                        : inMonth
                          ? 'text-primary'
                          : 'text-tertiary/50'
                    }`}
                  >
                    {date.getDate()}
                  </span>
                );
              })}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}