import { HolidayUtil, Solar } from 'lunar-typescript';
import type { HolidayYearMap, VacationRange } from '@/lib/calendar-types';
import { DONGYING_VACATIONS } from '@/lib/dongying-vacations';

export type CalendarTone =
  | 'normal'
  | 'weekend'
  | 'holiday'
  | 'festival'
  | 'jieqi'
  | 'vacation'
  | 'workday'
  | 'lunar-month';

export interface CalendarVacationInfo {
  id: string;
  type: 'winter' | 'summer' | 'spring' | 'autumn';
  label: string;
  short: string;
  scope: string;
  note?: string;
}

export interface CalendarDayInfo {
  /** YYYY-MM-DD（本地日历日） */
  key: string;
  year: number;
  month: number; // 1-12
  day: number;
  weekday: number; // 0=周日 ... 6=周六
  lunarMonth: string;
  lunarDay: string;
  lunarText: string;
  ganZhi: string;
  jieQi: string | null;
  lunarFestivals: string[];
  solarFestivals: string[];
  /** 农历/公历节日合并展示（去重） */
  festivals: string[];
  holidayName: string | null;
  isHolidayOff: boolean;
  isAdjustedWorkday: boolean;
  vacation: CalendarVacationInfo | null;
  /** 日历格子下方短标签（最多 3~4 个汉字） */
  cellLabel: string;
  cellTone: CalendarTone;
  /** 悬停/详情完整文案 */
  detailText: string;
}

const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

export function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** 法定节假日名称缩成适合格子显示的两个字 */
function shortHolidayName(name: string): string {
  const base = name.replace(/调休$/u, '');
  // 「春节」本身两个字就是常用简称，去掉「节」会变成单字「春」与春假混淆
  if (base === '春节' || base === '春节节') return '春节';
  return base.replace(/节$/u, '').replace(/日$/u, '');
}

/** 常见农历节日全称缩短为万年历常用简称 */
const FESTIVAL_SHORT: Record<string, string> = {
  龙头节: '龙抬头',
  上巳节: '上巳',
  端午节: '端午',
  七夕节: '七夕',
  中元节: '中元',
  中秋节: '中秋',
  重阳节: '重阳',
  腊八节: '腊八',
  小年: '小年',
};

function shortFestivalName(name: string): string {
  return FESTIVAL_SHORT[name] ?? name.replace(/节$/u, '');
}

export interface CalendarDataOverrides {
  holidaysByYear?: Record<string, HolidayYearMap>;
  vacations?: VacationRange[];
}

export function getCalendarDayInfo(
  year: number,
  month: number,
  day: number,
  overrides?: CalendarDataOverrides,
): CalendarDayInfo {
  const solar = Solar.fromYmd(year, month, day);
  const lunar = solar.getLunar();
  const key = dateKey(year, month, day);
  const weekday = new Date(year, month - 1, day).getDay();

  const jieQi = lunar.getJieQi() || null;
  const lunarFestivals = lunar.getFestivals();
  const solarFestivals = solar.getFestivals();
  const otherFestivals = (solar.getOtherFestivals?.() ?? []).filter(
    // 过滤掉国际日/纪念日等泛信息，只保留大众万年历会标注的节日
    (f) =>
      /^(元旦|春节|元宵|情人节|妇女节|植树节|愚人节|劳动节|青年节|儿童节|建党节|建军节|教师节|国庆节|万圣节|平安夜|圣诞节|感恩节|母亲节|父亲节|消费者权益日|护士节|记者节|宪法日)$/u.test(
        f,
      ),
  );
  const festivals = Array.from(
    new Set([...lunarFestivals, ...solarFestivals, ...otherFestivals]),
  );

  // 有远程更新的年份时以远程数据为准（整年完整数据），否则回退 lunar-typescript 内置表
  const remoteHolidayYear = overrides?.holidaysByYear?.[String(year)];
  const builtinHoliday = remoteHolidayYear
    ? null
    : HolidayUtil.getHoliday(year, month, day);
  const holiday = remoteHolidayYear
    ? (remoteHolidayYear[key] ?? null)
    : builtinHoliday
      ? { name: builtinHoliday.getName(), isOffDay: !builtinHoliday.isWork() }
      : null;
  const isAdjustedWorkday = !!holiday && !holiday.isOffDay;
  const isHolidayOff = !!holiday && holiday.isOffDay;
  const holidayName = holiday ? holiday.name : null;

  const vacations = overrides?.vacations ?? DONGYING_VACATIONS;
  const vacationRange = vacations.find((v) => {
    if (v.dates) return v.dates.includes(key);
    if (v.start && v.end) return key >= v.start && key <= v.end;
    return false;
  });
  const vacation: CalendarVacationInfo | null = vacationRange
    ? {
        id: vacationRange.id,
        type: vacationRange.type,
        label: vacationRange.label,
        short: vacationRange.short,
        scope: vacationRange.scope,
        note: vacationRange.note,
      }
    : null;

  const lunarMonth = `${lunar.getMonthInChinese()}月`;
  const lunarDay = lunar.getDayInChinese();
  const lunarText = `${lunarMonth}${lunarDay}`;

  const solarFestivalsAll = [...solarFestivals, ...otherFestivals];

  let cellLabel = lunarDay;
  let cellTone: CalendarTone = lunarDay === '初一' ? 'lunar-month' : 'normal';
  if (lunarDay === '初一') cellLabel = lunarMonth;

  // 标签优先级：调休上班 > 法定放假 > 农历节日 > 节气 > 寒暑假/春秋假 > 公历节日 > 农历日
  if (solarFestivalsAll.length > 0) {
    cellLabel = shortFestivalName(solarFestivalsAll[0]);
    cellTone = 'festival';
  }
  if (vacation) {
    cellLabel = vacation.short;
    cellTone = 'vacation';
  }
  if (jieQi) {
    cellLabel = jieQi;
    cellTone = 'jieqi';
  }
  if (lunarFestivals.length > 0) {
    cellLabel = shortFestivalName(lunarFestivals[0]);
    cellTone = 'festival';
  }
  if (isHolidayOff && holidayName) {
    cellLabel = shortHolidayName(holidayName);
    cellTone = 'holiday';
    // 除夕当天法定假期名称是「春节」，但万年历习惯优先显示除夕
    if (lunarFestivals.includes('除夕')) cellLabel = '除夕';
  }
  if (isAdjustedWorkday && holidayName) {
    cellLabel = '班';
    cellTone = 'workday';
  }

  const detailLines = [
    `${year}年${month}月${day}日 星期${WEEKDAY_NAMES[weekday]}`,
    `农历${lunarText}`,
    `干支：${lunar.getYearInGanZhi()}年 ${lunar.getMonthInGanZhi()}月 ${lunar.getDayInGanZhi()}日（${lunar.getYearShengXiao()}年）`,
  ];
  if (jieQi) detailLines.push(`节气：${jieQi}`);
  if (festivals.length > 0) detailLines.push(`节日：${festivals.join('、')}`);
  if (holidayName) {
    detailLines.push(
      isAdjustedWorkday
        ? `法定节假日：${holidayName}（调休上班）`
        : `法定节假日：${holidayName}（放假）`,
    );
  }
  if (vacation) {
    detailLines.push(
      `${vacation.scope}${vacation.label}${vacation.note ? `（${vacation.note}）` : ''}`,
    );
  }

  return {
    key,
    year,
    month,
    day,
    weekday,
    lunarMonth,
    lunarDay,
    lunarText,
    ganZhi: `${lunar.getYearInGanZhi()}年 ${lunar.getDayInGanZhi()}日`,
    jieQi,
    lunarFestivals,
    solarFestivals,
    festivals,
    holidayName,
    isHolidayOff,
    isAdjustedWorkday,
    vacation,
    cellLabel,
    cellTone,
    detailText: detailLines.join('\n'),
  };
}
