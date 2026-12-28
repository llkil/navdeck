import type {
  CalendarHolidayDay,
  VacationRange,
  VacationType,
} from '@/lib/calendar-types';
import type { TavilySearchResult } from '@/lib/tavily';

export const HOLIDAY_CN_MIRRORS = [
  'https://raw.githubusercontent.com/NateScarlet/holiday-cn/master',
  'https://cdn.jsdelivr.net/gh/NateScarlet/holiday-cn@master',
  'https://fastly.jsdelivr.net/gh/NateScarlet/holiday-cn@master',
];

export function getHolidaySourceUrls(year: number): string[] {
  return HOLIDAY_CN_MIRRORS.map((base) => `${base}/${year}.json`);
}

/** 统一归属地城市名：去掉多余空格和「市/地区/盟」后缀 */
export function normalizeVacationCity(raw?: string): string {
  return (raw ?? '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/(市|地区|盟)$/u, '');
}

/** 搜索关键词用的城市显示名，如「东营」→「东营市」 */
export function vacationCityLabel(raw?: string): string {
  const city = normalizeVacationCity(raw);
  if (!city) return '';
  return /(市|州|盟|区)$/u.test(city) ? city : `${city}市`;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function isValidDateParts(year: number, month: number, day: number): boolean {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1)
    return false;
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function dateToKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function parseKeyToDate(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function shiftDateKey(key: string, deltaDays: number): string {
  const date = parseKeyToDate(key);
  date.setDate(date.getDate() + deltaDays);
  return formatLocalDateKey(date);
}

function diffDays(startKey: string, endKey: string): number {
  const start = parseKeyToDate(startKey).getTime();
  const end = parseKeyToDate(endKey).getTime();
  return Math.round((end - start) / 86_400_000);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** 解析 holiday-cn 年度 JSON（结构：{ year, days: [{ name, date, isOffDay }] }） */
export function parseHolidayCnYear(payload: unknown): CalendarHolidayDay[] {
  if (!isRecord(payload) || !Array.isArray(payload.days)) {
    throw new Error('法定节假日数据格式不正确');
  }
  const byDate = new Map<string, CalendarHolidayDay>();
  for (const raw of payload.days) {
    if (!isRecord(raw)) continue;
    const name = typeof raw.name === 'string' ? raw.name.trim() : '';
    const date = typeof raw.date === 'string' ? raw.date.trim() : '';
    const isOffDay = raw.isOffDay;
    if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    if (typeof isOffDay !== 'boolean') continue;
    const [year, month, day] = date.split('-').map(Number);
    if (!isValidDateParts(year, month, day)) continue;
    byDate.set(date, { date, name, isOffDay });
  }
  const days = [...byDate.values()].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  if (days.length === 0) throw new Error('法定节假日数据为空');
  return days;
}

/** 判断两段假期安排的日期是否一致（忽略来源和说明差异） */
export function isSameVacationSchedule(
  a: VacationRange,
  b: VacationRange,
): boolean {
  if (a.start !== b.start || a.end !== b.end) return false;
  const aDates = a.dates ?? [];
  const bDates = b.dates ?? [];
  return (
    aDates.length === bDates.length &&
    aDates.every((date, index) => date === bDates[index])
  );
}

/** 合并远程假期更新到已有配置，同 id 覆盖并按起始日期排序 */
export function mergeVacationRanges(
  base: VacationRange[],
  updates: VacationRange[],
): VacationRange[] {
  const map = new Map<string, VacationRange>();
  for (const item of base) map.set(item.id, item);
  for (const item of updates) map.set(item.id, item);
  return [...map.values()].sort((a, b) => {
    const aStart = a.start ?? a.dates?.[0] ?? '';
    const bStart = b.start ?? b.dates?.[0] ?? '';
    if (aStart !== bStart) return aStart.localeCompare(bStart);
    return a.id.localeCompare(b.id);
  });
}

/** 距离当前最近的每月 10 日 / 20 日调度槽（YYYY-MM-DD） */
export function getLatestVacationSlotKey(now: Date): string {
  let year = now.getFullYear();
  let month = now.getMonth() + 1;
  let day = now.getDate();
  if (day < 10) {
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
    day = 20;
  } else if (day < 20) {
    day = 10;
  } else {
    day = 20;
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

interface ParsedDate {
  key: string;
  index: number;
  end: number;
  year: number;
  month: number;
  day: number;
}

function extractDates(segment: string, defaultYear: number): ParsedDate[] {
  const dates: ParsedDate[] = [];
  const pattern = /(?:(\d{4})\s*年\s*)?(?:(\d{1,2})\s*月\s*)?(\d{1,2})\s*日/g;
  let currentYear = defaultYear;
  let currentMonth: number | null = null;
  let match = pattern.exec(segment);
  while (match !== null) {
    const year: number = match[1] ? Number(match[1]) : currentYear;
    const month: number | null = match[2] ? Number(match[2]) : currentMonth;
    const day = Number(match[3]);
    if (match[1]) currentYear = year;
    if (match[2]) currentMonth = month;
    if (
      month !== null &&
      isValidDateParts(year, month, day) &&
      match.index !== undefined
    ) {
      dates.push({
        key: dateToKey(year, month, day),
        index: match.index,
        end: match.index + match[0].length,
        year,
        month,
        day,
      });
    }
    match = pattern.exec(segment);
  }
  return dates;
}

function splitSentences(text: string): string[] {
  const normalized = text
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/^[ \t]*#{1,6}[ \t]*/gm, '')
    .replace(/^[ \t]*[-*+][ \t]+/gm, '');
  return normalized
    .split(/(?<=[。；;！!?？\n])/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function stripOtherHolidayTail(sentence: string): string {
  return sentence
    .replace(
      /(?:，|,)?\s*(?:将)?与[^。；;]*?(?:周末|双休日|清明节|劳动节|国庆节|端午节|中秋节|元旦|春节)[^。；;]*/g,
      '',
    )
    .trim();
}

function inferNoticeYear(
  result: TavilySearchResult,
  fallbackYear: number,
  cityName: string,
): number {
  const titleYear = result.title.match(/(20\d{2})\s*年/);
  if (titleYear) return Number(titleYear[1]);
  const urlYear = result.url.match(/\/art\/(20\d{2})\//);
  if (urlYear) return Number(urlYear[1]);
  const escapedCity = cityName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const contentYear = result.content.match(
    new RegExp(`(20\\d{2})\\s*年(?:${escapedCity}|全市|中小学)`),
  );
  if (contentYear) return Number(contentYear[1]);
  return fallbackYear;
}

function focusCityText(text: string, cityName: string): string {
  let focused = text;
  // 多城市汇总文章：截断到下一个其他城市的小节标题
  const otherCities = [
    '临沂',
    '潍坊',
    '青岛',
    '济南',
    '淄博',
    '枣庄',
    '烟台',
    '威海',
    '日照',
    '滨州',
    '德州',
    '聊城',
    '济宁',
    '泰安',
    '菏泽',
  ].filter((name) => name !== cityName);
  if (otherCities.length === 0) return focused;
  const cutoff = new RegExp(
    `\\n\\s*(?:#{1,4}\\s*)?(?:[-*+]\\s*)?(?:${otherCities.join('|')})市?(?:\\s*[:：]|\\s*\\n|\\s*$)`,
  );
  const match = cutoff.exec(focused);
  if (match && match.index > 300) {
    focused = focused.slice(0, match.index);
  }
  return focused;
}

function extractCompulsoryText(text: string): string {
  const compulsoryIndex = text.search(/义务教育/);
  const highSchoolIndex = text.search(/普通高中/);
  if (
    compulsoryIndex >= 0 &&
    highSchoolIndex > compulsoryIndex &&
    highSchoolIndex - compulsoryIndex < 1200
  ) {
    return text.slice(compulsoryIndex, highSchoolIndex);
  }
  return text;
}

function typeFromKeyword(keyword: string): VacationType {
  if (keyword === '寒假') return 'winter';
  if (keyword === '暑假') return 'summer';
  if (keyword === '春假') return 'spring';
  return 'autumn';
}

function vacationMeta(type: VacationType): {
  label: string;
  short: string;
} {
  switch (type) {
    case 'winter':
      return { label: '寒假', short: '寒' };
    case 'summer':
      return { label: '暑假', short: '暑' };
    case 'spring':
      return { label: '春假', short: '春' };
    case 'autumn':
      return { label: '秋假', short: '秋' };
  }
}

function parseSeasonRange(
  sentence: string,
  keyword: '寒假' | '暑假',
  defaultYear: number,
  source: { sourceUrl: string; sourceTitle: string },
  cityName: string,
): VacationRange | null {
  const keyIndex = sentence.indexOf(keyword);
  if (keyIndex < 0) return null;
  const otherKeyword = keyword === '寒假' ? '暑假' : '寒假';
  const otherIndex = sentence.indexOf(otherKeyword, keyIndex + keyword.length);
  let segment = sentence.slice(
    keyIndex,
    otherIndex > keyIndex ? otherIndex : undefined,
  );
  segment = stripOtherHolidayTail(segment);
  const relativeDates = extractDates(segment, defaultYear);
  if (relativeDates.length < 2) return null;
  const startDate = relativeDates[0];
  const offset = keyIndex;
  const absoluteDates = relativeDates.map((date) => ({
    ...date,
    index: date.index + offset,
    end: date.end + offset,
  }));
  const dates = absoluteDates;

  const startCueMatch = segment.match(/开始|放假|起|自/);
  if (!startCueMatch) return null;
  const startCueIndex = keyIndex + (startCueMatch.index ?? 0);
  const firstDate = dates[0];
  // 开始时间通常是开始提示词附近的第一条日期
  if (firstDate.end < startCueIndex - 40) return null;

  let endKey: string | null = null;
  const openSchoolMatch = /开学/.exec(sentence);
  const endMatch = /结束/.exec(sentence);
  const endCue = endMatch ?? openSchoolMatch;
  if (endCue?.index !== undefined) {
    const cueIndex = endCue.index;
    const beforeCue = dates.filter((d) => d.index < cueIndex);
    const candidate = beforeCue[beforeCue.length - 1];
    if (candidate) {
      endKey =
        endMatch && endMatch.index !== undefined
          ? candidate.key
          : shiftDateKey(candidate.key, -1);
    }
  }
  if (!endKey) {
    const second = dates[1];
    const between = sentence.slice(firstDate.end, second.index);
    if (/至|到|—|–|-|~|～/.test(between)) {
      endKey = second.key;
    }
  }
  if (!endKey) return null;

  const type = typeFromKeyword(keyword);
  const startKey = startDate.key;
  const duration = diffDays(startKey, endKey);
  const startMonth = Number(startKey.slice(5, 7));
  const endMonth = Number(endKey.slice(5, 7));
  if (type === 'winter') {
    if (![12, 1, 2].includes(startMonth)) return null;
    if (![1, 2, 3].includes(endMonth)) return null;
    if (duration < 10 || duration > 70) return null;
  } else {
    if (![6, 7].includes(startMonth)) return null;
    if (![7, 8, 9].includes(endMonth)) return null;
    if (duration < 30 || duration > 100) return null;
  }
  const meta = vacationMeta(type);
  const vacationYear =
    type === 'winter' && startMonth === 12
      ? Number(startKey.slice(0, 4)) + 1
      : Number(startKey.slice(0, 4));
  return {
    id: `${vacationYear}-${type}`,
    type,
    label: meta.label,
    short: meta.short,
    scope: sentence.includes('义务教育')
      ? `${cityName}义务教育`
      : `${cityName}中小学`,
    note: `${startKey} 放假，${shiftDateKey(endKey, 1)} 开学`,
    start: startKey,
    end: endKey,
    ...source,
  };
}

function parseDiscreteSeason(
  sentence: string,
  keyword: '春假' | '秋假',
  defaultYear: number,
  source: { sourceUrl: string; sourceTitle: string },
  cityName: string,
): VacationRange | null {
  const keyIndex = sentence.indexOf(keyword);
  if (keyIndex < 0) return null;
  const nextOther = sentence.indexOf(
    keyword === '春假' ? '秋假' : '春假',
    keyIndex + keyword.length,
  );
  let segment = sentence.slice(
    keyIndex,
    nextOther > keyIndex ? nextOther : undefined,
  );
  // 只接受「春假时间为…」「春假安排在…」这类明确给出安排的表述，排除政策泛述与公告日期
  const cue = segment.match(/(?:时间|假期)?\s*(?:为|是|定于|安排在|：|:)/);
  if (!cue) return null;
  segment = stripOtherHolidayTail(segment);
  const dates = extractDates(segment, defaultYear).filter((date) => {
    const month = date.month;
    return keyword === '春假'
      ? month >= 3 && month <= 5
      : month >= 10 && month <= 12;
  });
  if (dates.length === 0) return null;

  const expanded: ParsedDate[] = [];
  for (let i = 0; i < dates.length; i++) {
    const current = dates[i];
    const next = dates[i + 1];
    if (next) {
      const between = segment.slice(current.end, next.index);
      const span = diffDays(current.key, next.key);
      if (/至|到|—|–|-|~|～/.test(between) && span > 0 && span <= 7) {
        for (let offset = 0; offset <= span; offset++) {
          const key = shiftDateKey(current.key, offset);
          const [year, month, day] = key.split('-').map(Number);
          expanded.push({
            key,
            index: current.index,
            end: current.end,
            year,
            month,
            day,
          });
        }
        continue;
      }
    }
    expanded.push(current);
  }

  const uniqueKeys = Array.from(
    new Set(expanded.map((date) => date.key)),
  ).sort();
  if (uniqueKeys.length === 0 || uniqueKeys.length > 8) return null;
  const year = Number(uniqueKeys[0].slice(0, 4));
  const type = typeFromKeyword(keyword);
  const meta = vacationMeta(type);
  return {
    id: `${year}-${type}`,
    type,
    label: meta.label,
    short: meta.short,
    scope: sentence.includes('义务教育')
      ? `${cityName}义务教育`
      : `${cityName}中小学`,
    note: uniqueKeys.join('、'),
    dates: uniqueKeys,
    ...source,
  };
}

export interface VacationNoticeParseOptions {
  defaultYear?: number;
  sourceUrl?: string;
  sourceTitle?: string;
  /** 归属地城市，如「东营」；用于匹配通知范围和生成假期标识 */
  city?: string;
}

/** 从一篇当地教育局通知/通报正文中解析寒暑假与春秋假安排 */
export function parseVacationNoticeText(
  rawText: string,
  options: VacationNoticeParseOptions = {},
): VacationRange[] {
  const defaultYear = options.defaultYear ?? new Date().getFullYear();
  const cityName = normalizeVacationCity(options.city) || '东营';
  const source = {
    sourceUrl: options.sourceUrl ?? '',
    sourceTitle: options.sourceTitle ?? '',
  };
  const focused = focusCityText(rawText, cityName);
  const compulsory = extractCompulsoryText(focused);
  const sentences = splitSentences(compulsory);
  const results = new Map<string, VacationRange>();
  const compulsoryScope = compulsory.includes('义务教育')
    ? `${cityName}义务教育`
    : `${cityName}中小学`;

  for (const sentence of sentences) {
    for (const keyword of ['寒假', '暑假'] as const) {
      const parsed = parseSeasonRange(
        sentence,
        keyword,
        defaultYear,
        source,
        cityName,
      );
      if (parsed && !results.has(parsed.id)) {
        results.set(parsed.id, { ...parsed, scope: compulsoryScope });
      }
    }
    for (const keyword of ['春假', '秋假'] as const) {
      const parsed = parseDiscreteSeason(
        sentence,
        keyword,
        defaultYear,
        source,
        cityName,
      );
      if (parsed && !results.has(parsed.id)) {
        results.set(parsed.id, { ...parsed, scope: compulsoryScope });
      }
    }
  }
  return [...results.values()];
}

const EXCLUDED_TITLE_PATTERN =
  /招聘|教师|咨询|办件|建议|答复|投诉|问政|招生|考试|中考|高考|校历|工作计划|会议/;
const VACATION_KEYWORD_PATTERN = /寒假|暑假|春假|秋假/;
const EDUCATION_BUREAU_PATTERN = /教育局|教育体育局|教育和体育局|教体局/;

function isVacationResult(
  result: TavilySearchResult,
  cityName: string,
): boolean {
  if (!result.url || !result.title) return false;
  if (!result.title.includes(cityName)) return false;
  if (EXCLUDED_TITLE_PATTERN.test(result.title)) return false;
  const text = `${result.title}\n${result.content}\n${result.rawContent ?? ''}`;
  return (
    text.includes(cityName) &&
    EDUCATION_BUREAU_PATTERN.test(text) &&
    VACATION_KEYWORD_PATTERN.test(text)
  );
}

function resultPriority(result: TavilySearchResult): number {
  let score = result.score ?? 0;
  try {
    const host = new URL(result.url).hostname;
    if (host.endsWith('gov.cn')) score += 100;
    if (host.endsWith('iqilu.com') || host.endsWith('dzng.com')) score += 20;
  } catch {
    // 忽略非法 URL
  }
  if (/通知|时间安排|放假/.test(result.title)) score += 10;
  if (/关于公布|关于做好/.test(result.title)) score += 5;
  return score;
}

/** 从 Tavily 搜索结果中筛选当地官方通知并解析假期 */
export function parseVacationRangesFromResults(
  results: TavilySearchResult[],
  fallbackYear = new Date().getFullYear(),
  city = '东营',
): VacationRange[] {
  const cityName = normalizeVacationCity(city) || '东营';
  const ranked = results
    .filter((result) => isVacationResult(result, cityName))
    .map((result) => ({ result, priority: resultPriority(result) }))
    .sort((a, b) => b.priority - a.priority);

  const byId = new Map<string, VacationRange>();
  for (const { result } of ranked) {
    const text = result.rawContent || result.content;
    if (!text) continue;
    const ranges = parseVacationNoticeText(text, {
      defaultYear: inferNoticeYear(result, fallbackYear, cityName),
      sourceUrl: result.url,
      sourceTitle: result.title,
      city: cityName,
    });
    for (const range of ranges) {
      if (!byId.has(range.id)) byId.set(range.id, range);
    }
  }
  return [...byId.values()].sort((a, b) => {
    const aStart = a.start ?? a.dates?.[0] ?? '';
    const bStart = b.start ?? b.dates?.[0] ?? '';
    return aStart.localeCompare(bStart);
  });
}
