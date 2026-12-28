'use client';

import { Card } from '@astryxdesign/core/Card';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  type CalendarDayInfo,
  type CalendarTone,
  getCalendarDayInfo,
} from '@/lib/calendar-data';
import type { CalendarRuntimeData } from '@/lib/calendar-types';
import { detectClientIpLocation } from '@/lib/client-ip-location';
import { request } from '@/lib/request/request';
import type { WidgetSize } from '@/types';

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];
const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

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

/** 当天摘要（左侧面板与 S 尺寸使用） */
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

/** 日历 widget：月历 + 农历 + 节气 + 农历节日 + 法定节假日 + 当前归属地寒暑假/春秋假 */
export function Calendar({ size = 'M' }: { size?: WidgetSize }) {
  const [mounted, setMounted] = useState(false);
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [today, setToday] = useState<Date | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [runtimeData, setRuntimeData] = useState<CalendarRuntimeData | null>(
    null,
  );

  useEffect(() => {
    const now = new Date();
    setMounted(true);
    setToday(now);
    setSelectedKey(dateKey(now));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const load = () => {
      request<CalendarRuntimeData>('/api/calendar', {
        signal: controller.signal,
      })
        .then((data) => {
          if (!cancelled) setRuntimeData(data);
        })
        .catch(() => {
          // 接口不可用时回退内置日历数据
        });
    };
    load();
    const handleUpdated = () => load();
    window.addEventListener('navdeck:calendar-updated', handleUpdated);
    return () => {
      cancelled = true;
      controller.abort();
      window.removeEventListener('navdeck:calendar-updated', handleUpdated);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void detectClientIpLocation().then(async (location) => {
      if (cancelled || !location?.city) return;
      try {
        const result = await request<{ changed: boolean }>(
          '/api/calendar/location',
          {
            method: 'POST',
            body: { city: location.city },
          },
        );
        if (!cancelled && result.changed) {
          window.dispatchEvent(new Event('navdeck:calendar-updated'));
        }
      } catch {
        // 归属地上报失败时沿用服务端缓存
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const overrides = useMemo(
    () =>
      runtimeData
        ? {
            holidaysByYear: runtimeData.holidaysByYear,
            vacations: runtimeData.vacations,
          }
        : undefined,
    [runtimeData],
  );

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
                overrides,
              ),
            }
          : null,
    );
  }, [cursor, overrides]);

  const todayInfo = useMemo(
    () =>
      today
        ? getCalendarDayInfo(
            today.getFullYear(),
            today.getMonth() + 1,
            today.getDate(),
            overrides,
          )
        : null,
    [today, overrides],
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

  const weekdayHeader = (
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
  );

  const monthGrid = (
    <div
      className={`grid min-h-0 flex-1 grid-cols-7 grid-rows-6 text-center ${
        detailed ? 'gap-x-0.5 gap-y-1' : 'gap-y-px'
      }`}
    >
      {cells.map((cell, index) => {
        if (!cell) {
          return (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: 固定 42 格日历网格占位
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
        const inner = (
          <>
            {badge}
            <span
              className={`flex-none leading-none tabular-nums ${
                detailed ? 'text-[13px]' : 'text-[11px]'
              } ${numberClass}`}
            >
              {date.getDate()}
            </span>
            <span
              className={`mt-0.5 max-w-full flex-none truncate leading-none ${
                detailed ? 'text-[10px]' : 'text-[8px]'
              } ${labelClass}`}
            >
              {info.cellLabel}
            </span>
          </>
        );
        const boxClass = `relative flex min-h-0 flex-col items-center justify-center overflow-hidden rounded-lg ${
          current ? 'calendar-today' : selected ? 'bg-accent/10' : ''
        }`;
        if (detailed) {
          return (
            <button
              key={info.key}
              type="button"
              title={info.detailText}
              aria-label={info.detailText.replace(/\n/g, '，')}
              onClick={() => setSelectedKey(info.key)}
              className={`${boxClass} transition-colors ${
                current ? '' : 'hover:bg-overlay-hover'
              }`}
            >
              {inner}
            </button>
          );
        }
        return (
          <div key={info.key} title={info.detailText} className={boxClass}>
            {inner}
          </div>
        );
      })}
    </div>
  );

  const selectedIsToday =
    !!today && !!selectedInfo && selectedInfo.key === dateKey(today);

  return (
    <Card
      className="widget-surface h-full"
      elevation="none"
      padding={compact ? 3 : 4}
    >
      <div className="flex h-full min-w-0 flex-col gap-1.5">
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
              style={{ fontSize: 'calc(1.9rem * var(--widget-fit-scale, 1))' }}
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
        ) : detailed && selectedInfo ? (
          <div className="flex min-h-0 flex-1 gap-3">
            {/* 左侧：所选日期信息面板（接近传统万年历的竖排今日栏） */}
            <div className="flex min-h-0 w-[136px] shrink-0 flex-col justify-center gap-1 overflow-hidden border-r border-border/50 pr-3">
              <span
                className={`calendar-side-day flex-none tabular-nums ${
                  selectedIsToday ? 'calendar-today-num' : 'text-primary'
                }`}
              >
                {selectedInfo.day}
              </span>
              <span className="truncate text-[11px] font-medium text-secondary">
                {selectedInfo.month}月{selectedInfo.day}日 星期
                {WEEKDAY_NAMES[selectedInfo.weekday]}
              </span>
              <span className="truncate text-[11px] text-tertiary">
                农历{selectedInfo.lunarText}
              </span>
              <span className="truncate text-[10px] text-tertiary">
                {selectedInfo.ganZhi}
              </span>
              {eventSummary(selectedInfo) && (
                <span
                  className={`mt-0.5 truncate text-[11px] font-medium ${
                    TONE_CLASS[selectedInfo.cellTone]
                  }`}
                >
                  {eventSummary(selectedInfo)}
                </span>
              )}
              {selectedInfo.vacation && selectedInfo.holidayName && (
                <span className="truncate text-[10px] text-tertiary">
                  {selectedInfo.vacation.scope}
                  {selectedInfo.vacation.label}
                </span>
              )}
            </div>
            {/* 右侧：方形月历网格 */}
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              {weekdayHeader}
              {monthGrid}
            </div>
          </div>
        ) : (
          <>
            {weekdayHeader}
            {monthGrid}
          </>
        )}
      </div>
    </Card>
  );
}
