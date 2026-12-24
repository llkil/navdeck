'use client';

import { Card } from '@astryxdesign/core/Card';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  type CalendarDayInfo,
  type CalendarTone,
  getCalendarDayInfo,
} from '@/lib/calendar-data';
import type { WidgetSize } from '@/types';

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

interface DayCell {
  date: Date;
}

/** 月历只显示当月日期：月初/月末不足一周的位置留空，不混入上下月 */
function buildMonthGrid(year: number, month: number): Array<DayCell | null> {
  const first = new Date(year, month, 1);
  const firstDay = (first.getDay() + 6) % 7; // 周一为一周起点
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const slots: Array<DayCell | null> = Array.from({ length: 42 }, () => null);
  for (let day = 1; day <= daysInMonth; day++) {
    slots[firstDay + day - 1] = { date: new Date(year, month, day) };
  }
  return slots;
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// 显式逐项定义，避免遗漏 tone 时静默回退
const TONE_CLASS: Record<CalendarTone, string> = {
  normal: 'calendar-label-lunar',
  weekend: 'calendar-label-lunar',
  'lunar-month': 'calendar-label-month',
  holiday: 'calendar-label-holiday',
  festival: 'calendar-label-festival',
  jieqi: 'calendar-label-jieqi',
  vacation: 'calendar-label-vacation',
  workday: 'calendar-label-workday',
};

/** 当天摘要（L 尺寸底部与 S 尺寸使用） */
function eventSummary(info: CalendarDayInfo): string {
  if (info.holidayName) {
    return info.isAdjustedWorkday
      ? `${info.holidayName}调休上班`
      : `${info.holidayName}放假`;
  }
  if (info.jieQi) return `节气 ${info.jieQi}`;
  if (info.festivals.length > 0) return info.festivals.join(' · ');
  if (info.vacation) return `${info.vacation.scope}${info.vacation.label}`;
  return '';
}

/** 日历 widget：月历 + 农历 + 节气 + 农历节日 + 法定节假日 + 东营寒暑假 */
export function Calendar({ size = 'M' }: { size?: WidgetSize }) {
  const [mounted, setMounted] = useState(false);
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [today, setToday] = useState<Date | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  useEffect(() => {
    const now = new Date();
    setMounted(true);
    setToday(now);
    setSelectedKey(dateKey(now));
  }, []);

  const cells = useMemo(() => {
    return buildMonthGrid(cursor.getFullYear(), cursor.getMonth()).map(
      (cell) =>
        cell
          ? {
              ...cell,
              info: getCalendarDayInfo(
                cell.date.getFullYear(),
                cell.date.getMonth() + 1,
                cell.date.getDate(),
              ),
            }
          : null,
    );
  }, [cursor]);

  const todayInfo = useMemo(
    () =>
      today
        ? getCalendarDayInfo(
            today.getFullYear(),
            today.getMonth() + 1,
            today.getDate(),
          )
        : null,
    [today],
  );

  const selectedInfo = useMemo(() => {
    const selected = cells.find((c) => c?.info.key === selectedKey)?.info;
    if (selected) return selected;
    const isCurrentMonth =
      !!today &&
      today.getFullYear() === cursor.getFullYear() &&
      today.getMonth() === cursor.getMonth();
    if (isCurrentMonth && todayInfo) return todayInfo;
    return cells.find((c) => c !== null)?.info ?? todayInfo;
  }, [cells, cursor, selectedKey, today, todayInfo]);

  const shiftMonth = (delta: number) => {
    const next = new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1);
    setCursor(next);
    const isTodayMonth =
      !!today &&
      today.getFullYear() === next.getFullYear() &&
      today.getMonth() === next.getMonth();
    setSelectedKey(
      isTodayMonth && today
        ? dateKey(today)
        : `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`,
    );
  };

  const compact = size === 'S';
  const detailed = size === 'L';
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
      <div className="flex h-full min-w-0 flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <span
            className="widget-kicker"
            title={todayInfo ? todayInfo.detailText : undefined}
          >
            {mounted
              ? `${cursor.getFullYear()}年${cursor.getMonth() + 1}月`
              : '日历'}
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
          <div className="flex flex-1 min-w-0 flex-col items-center justify-center gap-0.5">
            <span
              className="nas-widget-value tabular-nums"
              style={{ fontSize: '1.9rem' }}
              title={todayInfo?.detailText}
            >
              {today ? today.getDate() : '--'}
            </span>
            <span className="calendar-s-compact max-w-full truncate">
              {today
                ? `${today.getMonth() + 1} 月 · ${todayInfo?.lunarText ?? ''}`
                : ''}
            </span>
            {todayInfo && eventSummary(todayInfo) && (
              <span
                className={`calendar-s-event max-w-full truncate ${
                  TONE_CLASS[todayInfo.cellTone]
                }`}
              >
                {eventSummary(todayInfo)}
              </span>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-7 text-center">
              {WEEKDAYS.map((w, index) => (
                <span
                  key={w}
                  className={`text-[10px] leading-none ${
                    index >= 5 ? 'calendar-weekday-weekend' : 'text-tertiary'
                  }`}
                >
                  {w}
                </span>
              ))}
            </div>
            <div
              className={`grid min-h-0 flex-1 grid-cols-7 grid-rows-6 text-center ${
                detailed ? 'gap-x-0.5 gap-y-1' : 'gap-y-px'
              }`}
            >
              {cells.map((cell, index) => {
                if (!cell) {
                  return (
                    <div
                      key={`calendar-blank-${index}`}
                      aria-hidden="true"
                      className="min-h-0"
                    />
                  );
                }
                const { date, info } = cell;
                const current = isToday(date);
                const selected = detailed && info.key === selectedKey;
                const numberClass = current
                  ? 'calendar-today-num'
                  : info.isAdjustedWorkday
                    ? 'text-tertiary'
                    : info.isHolidayOff
                      ? 'calendar-num-holiday font-semibold'
                      : info.weekday === 0 || info.weekday === 6
                        ? 'calendar-num-weekend'
                        : 'text-primary';
                const labelClass = current
                  ? 'calendar-today-label'
                  : TONE_CLASS[info.cellTone];
                const badge =
                  info.isHolidayOff || info.isAdjustedWorkday ? (
                    <span
                      className={`calendar-badge ${
                        info.isAdjustedWorkday
                          ? 'calendar-badge-work'
                          : 'calendar-badge-off'
                      }`}
                    >
                      {info.isAdjustedWorkday ? '班' : '休'}
                    </span>
                  ) : null;
                const cellInner = detailed ? (
                  <>
                    {badge}
                    <span
                      className={`text-xs leading-none tabular-nums ${numberClass}`}
                    >
                      {date.getDate()}
                    </span>
                    <span
                      className={`max-w-[72%] truncate text-[9px] leading-none ${labelClass}`}
                    >
                      {info.cellLabel}
                    </span>
                  </>
                ) : (
                  <>
                    {badge}
                    <span
                      className={`text-[11px] leading-none tabular-nums ${numberClass}`}
                    >
                      {date.getDate()}
                    </span>
                    <span
                      className={`mt-px max-w-full truncate text-[8px] leading-none ${labelClass}`}
                    >
                      {info.cellLabel}
                    </span>
                  </>
                );
                if (detailed) {
                  return (
                    <button
                      key={info.key}
                      type="button"
                      title={info.detailText}
                      aria-label={info.detailText.replace(/\n/g, '，')}
                      onClick={() => setSelectedKey(info.key)}
                      className={`relative flex min-h-0 flex-row items-center justify-center gap-1 overflow-hidden rounded-lg px-0.5 leading-none transition-colors ${
                        current
                          ? 'calendar-today'
                          : selected
                            ? 'bg-accent/10 hover:bg-accent/15'
                            : 'hover:bg-overlay-hover'
                      }`}
                    >
                      {cellInner}
                    </button>
                  );
                }
                return (
                  <div
                    key={info.key}
                    title={info.detailText}
                    className={`relative flex min-h-0 flex-col items-center justify-center overflow-hidden rounded-md ${
                      current ? 'calendar-today' : ''
                    }`}
                  >
                    {cellInner}
                  </div>
                );
              })}
            </div>
            {detailed && selectedInfo && (
              <div className="calendar-detail mt-1 flex min-w-0 flex-col gap-0.5 border-t border-border/50 pt-1.5">
                <div className="flex min-w-0 items-baseline justify-between gap-2">
                  <span className="truncate text-[11px] font-medium text-primary">
                    {selectedInfo.month}月{selectedInfo.day}日 星期
                    {
                      ['日', '一', '二', '三', '四', '五', '六'][
                        selectedInfo.weekday
                      ]
                    }
                    · 农历{selectedInfo.lunarText}
                  </span>
                  <span className="shrink-0 text-[10px] text-tertiary">
                    {selectedInfo.ganZhi}
                  </span>
                </div>
                <div className="flex min-w-0 items-center gap-1.5 text-[10px]">
                  {eventSummary(selectedInfo) ? (
                    <span
                      className={`truncate font-medium ${TONE_CLASS[selectedInfo.cellTone]}`}
                    >
                      {eventSummary(selectedInfo)}
                    </span>
                  ) : (
                    <span className="text-tertiary">无特殊节日</span>
                  )}
                  {selectedInfo.vacation && selectedInfo.holidayName && (
                    <span className="truncate text-tertiary">
                      · {selectedInfo.vacation.scope}
                      {selectedInfo.vacation.label}
                    </span>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
