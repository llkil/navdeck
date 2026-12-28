export type VacationType = 'winter' | 'summer' | 'spring' | 'autumn';

export interface VacationRange {
  id: string;
  type: VacationType;
  label: string;
  short: string;
  scope: string;
  note?: string;
  /** 连续假期（含首尾，YYYY-MM-DD） */
  start?: string;
  end?: string;
  /** 零散假期日期（YYYY-MM-DD） */
  dates?: string[];
  /** 自动更新来源（手动内置数据可为空） */
  sourceUrl?: string;
  sourceTitle?: string;
}

export interface HolidayDayOverride {
  name: string;
  isOffDay: boolean;
}

/** date(YYYY-MM-DD) -> 法定节假日/调休覆盖 */
export type HolidayYearMap = Record<string, HolidayDayOverride>;

export interface CalendarHolidayDay extends HolidayDayOverride {
  date: string;
}

export interface CalendarHolidayYearCache {
  days: CalendarHolidayDay[];
  updatedAt: string;
  sourceUrl: string;
}

export interface CalendarHolidayCache {
  years: Record<string, CalendarHolidayYearCache>;
}

export interface CalendarVacationCache {
  items: VacationRange[];
  updatedAt: string;
}

export interface CalendarSyncSettings {
  holidayAutoUpdate: boolean;
  vacationAutoUpdate: boolean;
  tavilyApiKey: string;
}

export interface CalendarSyncStatus {
  holidayLastAttemptAt?: string;
  holidayLastSuccessAt?: string;
  holidayMessage?: string;
  holidaySourceUrl?: string;
  vacationLastAttemptAt?: string;
  vacationLastSuccessAt?: string;
  /** 最近一次已执行的每月 10/20 日调度槽（YYYY-MM-DD） */
  vacationLastSlot?: string;
  vacationMessage?: string;
  vacationSourceUrl?: string;
}

export interface CalendarRuntimeData {
  holidaysByYear: Record<string, HolidayYearMap>;
  vacations: VacationRange[];
  status: CalendarSyncStatus;
  updatedAt?: string;
}
