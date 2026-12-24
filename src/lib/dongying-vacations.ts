/**
 * 东营市中小学寒暑假 / 春秋假时间（按官方通知维护）
 *
 * 数据来源：
 * - 东营市教育局《关于公布2026年中小学寒暑假时间安排的通知》（2025-12-22）
 * - 东营市教育局《关于设立中小学春秋假期的通知》（2026-04-16）
 * - 东营市教育局《关于公布2027年中小学寒假和春假时间安排的通知》（2026-12-15）
 *
 * 口径：默认按「义务教育学校」展示（覆盖范围最广）；
 * 普通高中寒假开始更晚（2027-01-30），高三开学更早（2027-02-14），
 * 具体以学校通知为准。2027 年暑假安排通常到 2027 年中公布，公布后再补充。
 */
export interface VacationRange {
  id: string;
  type: 'winter' | 'summer' | 'spring' | 'autumn';
  label: string;
  short: string;
  scope: string;
  note?: string;
  /** 连续假期（含首尾，YYYY-MM-DD） */
  start?: string;
  end?: string;
  /** 零散假期日期（YYYY-MM-DD） */
  dates?: string[];
}

export const DONGYING_VACATIONS: VacationRange[] = [
  {
    id: '2026-winter',
    type: 'winter',
    label: '寒假',
    short: '寒',
    scope: '东营义务教育',
    note: '2026-02-04 放假，2026-03-05 开学',
    start: '2026-02-04',
    end: '2026-03-04',
  },
  {
    id: '2026-spring',
    type: 'spring',
    label: '春假',
    short: '春',
    scope: '东营义务教育',
    note: '2026-04-29、04-30、05-06，与劳动节连休',
    dates: ['2026-04-29', '2026-04-30', '2026-05-06'],
  },
  {
    id: '2026-summer',
    type: 'summer',
    label: '暑假',
    short: '暑',
    scope: '东营义务教育',
    note: '2026-07-04 放假，2026-09-01 开学',
    start: '2026-07-04',
    end: '2026-08-31',
  },
  {
    id: '2027-winter',
    type: 'winter',
    label: '寒假',
    short: '寒',
    scope: '东营义务教育',
    note: '2027-01-23 放假，2027-02-22 开学；普通高中 01-30 开始放假',
    start: '2027-01-23',
    end: '2027-02-21',
  },
  {
    id: '2027-spring',
    type: 'spring',
    label: '春假',
    short: '春',
    scope: '东营义务教育（九年级除外）',
    note: '2027-04-01、04-02、04-06，与清明节连休 6 天',
    dates: ['2027-04-01', '2027-04-02', '2027-04-06'],
  },
];