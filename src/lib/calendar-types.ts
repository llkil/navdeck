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

export type CalendarLocationMode = 'auto' | 'manual';

export interface CalendarLocationInfo {
  mode: CalendarLocationMode;
  city: string;
  source: 'manual' | 'client-ip' | 'server-ip' | 'legacy' | 'unknown';
}

export interface CalendarVacationCache {
  /** 缓存对应的归属地城市（旧数据没有该字段时按东营兼容） */
  city?: string;
  items: VacationRange[];
  updatedAt: string;
}

export interface CalendarSyncSettings {
  holidayAutoUpdate: boolean;
  vacationAutoUpdate: boolean;
  tavilyApiKey: string;
  /** 寒暑假/春秋假归属地：默认按当前 IP 自动识别，也可手动指定城市 */
  locationMode: CalendarLocationMode;
  /** 手动模式下的城市名 */
  location: string;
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
  /** 最近一次寒暑假搜索使用的归属地城市 */
  vacationLocation?: string;
}

export interface CalendarRuntimeData {
  holidaysByYear: Record<string, HolidayYearMap>;
  vacations: VacationRange[];
  location: CalendarLocationInfo;
  status: CalendarSyncStatus;
  updatedAt?: string;
}
