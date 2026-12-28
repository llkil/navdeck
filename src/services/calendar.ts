import {
  formatLocalDateKey,
  getHolidaySourceUrls,
  getLatestVacationSlotKey,
  isSameVacationSchedule,
  mergeVacationRanges,
  parseHolidayCnYear,
  parseVacationRangesFromResults,
} from '@/lib/calendar-sync';
import type {
  CalendarHolidayCache,
  CalendarHolidayDay,
  CalendarRuntimeData,
  CalendarSyncSettings,
  CalendarSyncStatus,
  CalendarVacationCache,
  HolidayYearMap,
  VacationRange,
} from '@/lib/calendar-types';
import { DONGYING_VACATIONS } from '@/lib/dongying-vacations';
import { getUserPreference, setUserPreference } from '@/lib/preferences';
import { type TavilySearchResult, tavilySearch } from '@/lib/tavily';

const SETTINGS_KEY = 'calendar:settings';
const HOLIDAY_CACHE_KEY = 'calendar:holiday-cache';
const VACATION_CACHE_KEY = 'calendar:vacation-cache';
const STATUS_KEY = 'calendar:sync-status';

const HOLIDAY_FRESH_MS = 30 * 24 * 60 * 60 * 1000;
const HOLIDAY_FETCH_TIMEOUT_MS = 15_000;
const CALENDAR_CHECK_INTERVAL_MS = 30 * 60 * 1000;

const DEFAULT_SETTINGS: CalendarSyncSettings = {
  holidayAutoUpdate: true,
  vacationAutoUpdate: true,
  tavilyApiKey: '',
};

const EMPTY_HOLIDAY_CACHE: CalendarHolidayCache = { years: {} };
const EMPTY_VACATION_CACHE: CalendarVacationCache = {
  items: [],
  updatedAt: '',
};

class HolidayNotPublishedError extends Error {}

const globalState = globalThis as typeof globalThis & {
  navdeckCalendarSync?: {
    timer?: NodeJS.Timeout;
    checking?: boolean;
  };
};
globalState.navdeckCalendarSync ??= {};
const schedulerState = globalState.navdeckCalendarSync;

export async function getCalendarSettings(): Promise<CalendarSyncSettings> {
  const stored = await getUserPreference<Partial<CalendarSyncSettings>>(
    SETTINGS_KEY,
    {},
  );
  return {
    holidayAutoUpdate:
      typeof stored.holidayAutoUpdate === 'boolean'
        ? stored.holidayAutoUpdate
        : DEFAULT_SETTINGS.holidayAutoUpdate,
    vacationAutoUpdate:
      typeof stored.vacationAutoUpdate === 'boolean'
        ? stored.vacationAutoUpdate
        : DEFAULT_SETTINGS.vacationAutoUpdate,
    tavilyApiKey:
      typeof stored.tavilyApiKey === 'string'
        ? stored.tavilyApiKey
        : DEFAULT_SETTINGS.tavilyApiKey,
  };
}

export async function updateCalendarSettings(
  update: Partial<CalendarSyncSettings>,
): Promise<CalendarSyncSettings> {
  const current = await getCalendarSettings();
  const next: CalendarSyncSettings = {
    holidayAutoUpdate: update.holidayAutoUpdate ?? current.holidayAutoUpdate,
    vacationAutoUpdate: update.vacationAutoUpdate ?? current.vacationAutoUpdate,
    tavilyApiKey:
      update.tavilyApiKey !== undefined
        ? update.tavilyApiKey.trim()
        : current.tavilyApiKey,
  };
  await setUserPreference(SETTINGS_KEY, next);
  return next;
}

export async function getCalendarSyncStatus(): Promise<CalendarSyncStatus> {
  return getUserPreference<CalendarSyncStatus>(STATUS_KEY, {});
}

async function updateCalendarSyncStatus(
  patch: Partial<CalendarSyncStatus>,
): Promise<CalendarSyncStatus> {
  const current = await getCalendarSyncStatus();
  const next = { ...current, ...patch };
  await setUserPreference(STATUS_KEY, next);
  return next;
}

async function fetchJsonWithTimeout(
  url: string,
  timeoutMs: number,
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'NavDeck-CalendarSync/1.0',
      },
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 404) throw new HolidayNotPublishedError();
      throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('请求超时');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchHolidayYear(
  year: number,
): Promise<{ days: CalendarHolidayDay[]; sourceUrl: string }> {
  let lastError: unknown;
  let allNotFound = true;
  for (const url of getHolidaySourceUrls(year)) {
    try {
      const payload = await fetchJsonWithTimeout(url, HOLIDAY_FETCH_TIMEOUT_MS);
      const allDays = parseHolidayCnYear(payload);
      const days = allDays.filter((day) => day.date.startsWith(`${year}-`));
      if (days.length === 0) {
        throw new HolidayNotPublishedError();
      }
      return { days, sourceUrl: url };
    } catch (error) {
      lastError = error;
      if (!(error instanceof HolidayNotPublishedError)) {
        allNotFound = false;
      }
    }
  }
  if (allNotFound) throw new HolidayNotPublishedError('该年度暂无安排');
  throw lastError instanceof Error
    ? lastError
    : new Error('法定节假日数据获取失败');
}

export interface HolidayUpdateResult {
  ok: boolean;
  message: string;
  updatedYears: number[];
}

/** 拉取当前年度与下一年度的法定节假日（holiday-cn）并缓存 */
export async function runHolidayUpdate(
  options: { manual?: boolean; now?: Date } = {},
): Promise<HolidayUpdateResult> {
  const now = options.now ?? new Date();
  const manual = options.manual ?? false;
  const cache = await getUserPreference<CalendarHolidayCache>(
    HOLIDAY_CACHE_KEY,
    EMPTY_HOLIDAY_CACHE,
  );
  const years = [now.getFullYear(), now.getFullYear() + 1];
  const updatedYears: number[] = [];
  const unpublishedYears: number[] = [];
  const errors: string[] = [];
  let latestSourceUrl = '';

  for (const year of years) {
    const cached = cache.years?.[String(year)];
    const isFresh =
      !!cached?.updatedAt &&
      now.getTime() - Date.parse(cached.updatedAt) < HOLIDAY_FRESH_MS;
    if (!manual && isFresh) continue;
    try {
      const { days, sourceUrl } = await fetchHolidayYear(year);
      cache.years ??= {};
      cache.years[String(year)] = {
        days,
        updatedAt: now.toISOString(),
        sourceUrl,
      };
      updatedYears.push(year);
      latestSourceUrl = sourceUrl;
    } catch (error) {
      if (error instanceof HolidayNotPublishedError) {
        unpublishedYears.push(year);
      } else {
        errors.push(
          `${year}年：${error instanceof Error ? error.message : '获取失败'}`,
        );
      }
    }
  }

  if (updatedYears.length > 0) {
    await setUserPreference(HOLIDAY_CACHE_KEY, cache);
  }

  let message: string;
  if (updatedYears.length > 0) {
    message = `已更新法定节假日：${updatedYears.join('、')} 年`;
  } else if (errors.length > 0) {
    message = `法定节假日更新失败：${errors[0]}`;
  } else if (unpublishedYears.length > 0) {
    message = '法定节假日已是最新（下一年度安排尚未公布）';
  } else {
    message = '法定节假日数据已是最新';
  }

  const patch: Partial<CalendarSyncStatus> = {
    holidayLastAttemptAt: now.toISOString(),
    holidayMessage: message,
  };
  if (updatedYears.length > 0) {
    patch.holidayLastSuccessAt = now.toISOString();
    patch.holidaySourceUrl = latestSourceUrl;
  }
  await updateCalendarSyncStatus(patch);
  return { ok: errors.length === 0, message, updatedYears };
}

export interface VacationUpdateResult {
  ok: boolean;
  message: string;
  addedIds: string[];
  parsed: VacationRange[];
}

function vacationQuery(year: number): string {
  return `东营市 ${year}年 中小学 寒假 暑假 春假 秋假 放假 开学 时间安排 通知`;
}

/** 用 Tavily 搜索东营市教育局寒暑假/春秋假通知并解析更新 */
export async function runVacationUpdate(
  options: { manual?: boolean; now?: Date; slot?: string } = {},
): Promise<VacationUpdateResult> {
  const now = options.now ?? new Date();
  const manual = options.manual ?? false;
  const config = await getCalendarSettings();
  if (!manual && !config.vacationAutoUpdate) {
    return {
      ok: true,
      message: '东营寒暑假自动检查已关闭',
      addedIds: [],
      parsed: [],
    };
  }
  const apiKey = config.tavilyApiKey.trim();
  if (!apiKey) {
    const message = '请先在设置中填写 Tavily API Key';
    await updateCalendarSyncStatus({
      vacationLastAttemptAt: now.toISOString(),
      vacationMessage: message,
      ...(options.slot ? { vacationLastSlot: options.slot } : {}),
    });
    return { ok: false, message, addedIds: [], parsed: [] };
  }

  await updateCalendarSyncStatus({
    vacationLastAttemptAt: now.toISOString(),
    ...(options.slot ? { vacationLastSlot: options.slot } : {}),
  });

  const years = [now.getFullYear(), now.getFullYear() + 1];
  const results: TavilySearchResult[] = [];
  const errors: string[] = [];
  for (const year of years) {
    try {
      const found = await tavilySearch(apiKey, vacationQuery(year), {
        maxResults: 8,
        includeRawContent: true,
        searchDepth: 'advanced',
      });
      results.push(...found);
    } catch (error) {
      errors.push(
        `${year}年：${error instanceof Error ? error.message : '搜索失败'}`,
      );
    }
  }

  if (results.length === 0 && errors.length > 0) {
    const message = `寒暑假检查失败：${errors[0]}`;
    await updateCalendarSyncStatus({ vacationMessage: message });
    return { ok: false, message, addedIds: [], parsed: [] };
  }

  const parsed = parseVacationRangesFromResults(results, now.getFullYear());
  const cache = await getUserPreference<CalendarVacationCache>(
    VACATION_CACHE_KEY,
    EMPTY_VACATION_CACHE,
  );
  const previousItems = Array.isArray(cache.items) ? cache.items : [];
  const mergedRemote = mergeVacationRanges(previousItems, parsed);
  const changed =
    JSON.stringify(mergedRemote) !== JSON.stringify(previousItems);
  if (changed) {
    await setUserPreference(VACATION_CACHE_KEY, {
      items: mergedRemote,
      updatedAt: now.toISOString(),
    } satisfies CalendarVacationCache);
  }

  const previousById = new Map(
    mergeVacationRanges(DONGYING_VACATIONS, previousItems).map((item) => [
      item.id,
      item,
    ]),
  );
  const added = parsed.filter((item) => !previousById.has(item.id));
  const changedExisting = parsed.filter((item) => {
    const old = previousById.get(item.id);
    return old && !isSameVacationSchedule(old, item);
  });

  let message: string;
  if (added.length > 0) {
    message = `发现并添加 ${added.length} 条假期安排：${added
      .map((item) => item.id)
      .join('、')}`;
  } else if (changedExisting.length > 0) {
    message = `已更新 ${changedExisting.length} 条假期安排`;
  } else if (errors.length > 0) {
    message = `检查完成，部分搜索失败（${errors[0]}）`;
  } else if (parsed.length > 0) {
    message = '检查完成，未发现新的寒暑假/春秋假安排';
  } else {
    message = '检查完成，未发现新的寒暑假/春秋假安排';
  }

  const patch: Partial<CalendarSyncStatus> = {
    vacationMessage: message,
  };
  if (errors.length === 0) {
    patch.vacationLastSuccessAt = now.toISOString();
  }
  const changedSource =
    added[0]?.sourceUrl ??
    changedExisting[0]?.sourceUrl ??
    parsed[0]?.sourceUrl;
  if (changedSource) {
    patch.vacationSourceUrl = changedSource;
  }
  const statusPatch = {
    ...patch,
    // 手动触发不覆盖调度槽标记
    ...(options.slot ? { vacationLastSlot: options.slot } : {}),
  } as Partial<CalendarSyncStatus>;
  await updateCalendarSyncStatus(statusPatch);
  return {
    ok: errors.length === 0,
    message,
    addedIds: added.map((item) => item.id),
    parsed,
  };
}

export async function getCalendarRuntimeData(): Promise<CalendarRuntimeData> {
  const [holidayCache, vacationCache, status] = await Promise.all([
    getUserPreference<CalendarHolidayCache>(
      HOLIDAY_CACHE_KEY,
      EMPTY_HOLIDAY_CACHE,
    ),
    getUserPreference<CalendarVacationCache>(
      VACATION_CACHE_KEY,
      EMPTY_VACATION_CACHE,
    ),
    getCalendarSyncStatus(),
  ]);

  const holidaysByYear: Record<string, HolidayYearMap> = {};
  for (const [year, entry] of Object.entries(holidayCache.years ?? {})) {
    if (!entry || !Array.isArray(entry.days)) continue;
    const map: HolidayYearMap = {};
    for (const day of entry.days) {
      map[day.date] = { name: day.name, isOffDay: day.isOffDay };
    }
    holidaysByYear[year] = map;
  }

  const remoteVacations = Array.isArray(vacationCache.items)
    ? vacationCache.items
    : [];
  const builtinById = new Map(
    DONGYING_VACATIONS.map((item) => [item.id, item]),
  );
  const preparedRemote = remoteVacations.map((item) => {
    const builtin = builtinById.get(item.id);
    if (builtin && isSameVacationSchedule(builtin, item)) {
      // 日期相同则保留内置数据更详细的备注/口径，同时补上更新来源
      return {
        ...builtin,
        ...(item.sourceUrl ? { sourceUrl: item.sourceUrl } : {}),
        ...(item.sourceTitle ? { sourceTitle: item.sourceTitle } : {}),
      };
    }
    return item;
  });
  const vacations = mergeVacationRanges(DONGYING_VACATIONS, preparedRemote);

  const updatedTimestamps = [
    vacationCache.updatedAt,
    ...Object.values(holidayCache.years ?? {}).map((entry) => entry.updatedAt),
  ].filter(Boolean);
  const updatedAt =
    updatedTimestamps.length > 0 ? updatedTimestamps.sort().at(-1) : undefined;

  return { holidaysByYear, vacations, status, updatedAt };
}

export interface CalendarSyncResult {
  holiday?: HolidayUpdateResult;
  vacation?: VacationUpdateResult;
  data: CalendarRuntimeData;
}

export async function syncCalendarNow(
  options: {
    target?: 'all' | 'holiday' | 'vacation';
    manual?: boolean;
    now?: Date;
  } = {},
): Promise<CalendarSyncResult> {
  const target = options.target ?? 'all';
  const manual = options.manual ?? true;
  const holiday =
    target === 'all' || target === 'holiday'
      ? await runHolidayUpdate({ manual, now: options.now })
      : undefined;
  const vacation =
    target === 'all' || target === 'vacation'
      ? await runVacationUpdate({ manual, now: options.now })
      : undefined;
  return {
    ...(holiday ? { holiday } : {}),
    ...(vacation ? { vacation } : {}),
    data: await getCalendarRuntimeData(),
  };
}

async function checkScheduledCalendarUpdate(): Promise<void> {
  if (schedulerState.checking) return;
  schedulerState.checking = true;
  try {
    const [config, status] = await Promise.all([
      getCalendarSettings(),
      getCalendarSyncStatus(),
    ]);
    const now = new Date();

    if (config.holidayAutoUpdate) {
      const todayKey = formatLocalDateKey(now);
      const lastAttemptKey = status.holidayLastAttemptAt
        ? formatLocalDateKey(new Date(status.holidayLastAttemptAt))
        : '';
      if (lastAttemptKey !== todayKey) {
        await runHolidayUpdate({ manual: false, now });
      }
    }

    const slot = getLatestVacationSlotKey(now);
    if (
      config.vacationAutoUpdate &&
      config.tavilyApiKey.trim() &&
      status.vacationLastSlot !== slot
    ) {
      await runVacationUpdate({ manual: false, now, slot });
    }
  } finally {
    schedulerState.checking = false;
  }
}

/** 启动日历后台任务：节假日每日检查，寒暑假/春秋假每月 10 日、20 日搜索 */
export function startCalendarAutoUpdate(): void {
  if (schedulerState.timer) return;
  schedulerState.timer = setInterval(() => {
    void checkScheduledCalendarUpdate().catch(() =>
      console.warn('日历自动更新检查失败'),
    );
  }, CALENDAR_CHECK_INTERVAL_MS);
  schedulerState.timer.unref();
  const startupTimer = setTimeout(() => {
    void checkScheduledCalendarUpdate().catch(() =>
      console.warn('日历自动更新启动检查失败'),
    );
  }, 5_000);
  startupTimer.unref();
}
