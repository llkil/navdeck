import { describe, expect, it } from 'vitest';
import {
  getLatestVacationSlotKey,
  isSameVacationSchedule,
  mergeVacationRanges,
  normalizeVacationCity,
  parseHolidayCnYear,
  parseVacationNoticeText,
  parseVacationRangesFromResults,
  vacationCityLabel,
} from './calendar-sync';

const NOTICE_2027 = `关于公布2027年中小学寒假和春假时间安排的通知
各县区教育局，东营开发区教育管理部，东营港经济开发区教育体育局，省黄三角农高区社会事务管理局，局属各学校：
现就2027年我市中小学寒假和春假时间安排通知如下：
一、义务教育学校
义务教育学校寒假开始时间为公历2027年1月23日(农历腊月十六，星期六)，2027年2月22日(农历正月十七，星期一)开学。
春假时间为2027年4月1日、2日、6日，与清明节假期(4月3日-5日)形成6天连休。九年级不安排春假。
二、普通高中学校
普通高中学校寒假开始时间为公历2027年1月30日(农历腊月二十三，星期六)，高一、高二年级2027年2月22日(农历正月十七，星期一)开学，高三年级2027年2月14日(农历正月初九，星期日)开学。`;

const NOTICE_2026_SUMMER = `2026年东营中小学寒暑假时间定了！
市教育局明确放假、开学节点
一、义务教育学校假期安排
- 寒假：2026年2月4日（农历腊月十七）放假，3月5日（农历正月十七）正式开学；
- 暑假：2026年7月4日放假，9月1日开学。
二、普通高中学校假期安排
- 寒假：2026年2月10日放假；高一、高二年级3月5日开学；
- 暑假：2026年7月11日放假，9月1日开学。`;

const NOTICE_2026_AUTUMN = `东营市公布2026年中小学秋假时间安排 秋假3天衔接周末享5天假期
齐鲁网·闪电新闻9月8日讯 9月7日，东营市教育局发布通知，公布2026年全市中小学秋假时间安排。
根据通知内容，2026年东营市中小学秋假时间为11月12日、11月13日、11月16日，共计3天。本次秋假将与11月14日、11月15日周末衔接，形成连续5天的假期。
实施范围为东营市全市义务教育阶段学校1至9年级，全市幼儿园可参照执行。`;

describe('calendar-sync', () => {
  it('解析 holiday-cn 年度 JSON', () => {
    const days = parseHolidayCnYear({
      year: 2026,
      days: [
        { name: '元旦', date: '2026-01-01', isOffDay: true },
        { name: '元旦', date: '2026-01-02', isOffDay: true },
        { name: '春节', date: '2026-02-15', isOffDay: false },
      ],
    });
    expect(days).toHaveLength(3);
    expect(days[0]).toEqual({
      date: '2026-01-01',
      name: '元旦',
      isOffDay: true,
    });
    expect(() => parseHolidayCnYear({ days: [] })).toThrow();
  });

  it('解析官方 2027 寒假与春假通知，仅取义务教育口径', () => {
    const ranges = parseVacationNoticeText(NOTICE_2027, {
      defaultYear: 2027,
      sourceUrl: 'https://www.dongying.gov.cn/example.html',
      sourceTitle: '关于公布2027年中小学寒假和春假时间安排的通知',
    });
    const winter = ranges.find((r) => r.id === '2027-winter');
    expect(winter).toMatchObject({
      start: '2027-01-23',
      end: '2027-02-21',
      scope: '东营义务教育',
    });
    const spring = ranges.find((r) => r.id === '2027-spring');
    expect(spring?.dates).toEqual(['2027-04-01', '2027-04-02', '2027-04-06']);
  });

  it('解析 2026 寒暑假摘要', () => {
    const ranges = parseVacationNoticeText(NOTICE_2026_SUMMER, {
      defaultYear: 2026,
    });
    expect(ranges.find((r) => r.id === '2026-winter')).toMatchObject({
      start: '2026-02-04',
      end: '2026-03-04',
    });
    expect(ranges.find((r) => r.id === '2026-summer')).toMatchObject({
      start: '2026-07-04',
      end: '2026-08-31',
    });
    expect(
      ranges.some((r) => r.id === '2026-winter' && r.note?.includes('03-05')),
    ).toBe(true);
  });

  it('解析 2026 秋假，过滤周末连休日期', () => {
    const ranges = parseVacationNoticeText(NOTICE_2026_AUTUMN, {
      defaultYear: 2026,
    });
    const autumn = ranges.find((r) => r.id === '2026-autumn');
    expect(autumn?.dates).toEqual(['2026-11-12', '2026-11-13', '2026-11-16']);
  });

  it('解析非东营归属地的寒暑假通知', () => {
    const ranges = parseVacationNoticeText(
      NOTICE_2026_SUMMER.replaceAll('东营', '青岛'),
      {
        defaultYear: 2026,
        city: '青岛',
      },
    );
    expect(ranges.find((r) => r.id === '2026-winter')).toMatchObject({
      start: '2026-02-04',
      end: '2026-03-04',
      scope: '青岛义务教育',
    });
    expect(ranges.find((r) => r.id === '2026-summer')).toMatchObject({
      scope: '青岛义务教育',
    });
  });

  it('归一化城市名并生成搜索城市标签', () => {
    expect(normalizeVacationCity(' 东营市 ')).toBe('东营');
    expect(normalizeVacationCity('青岛地区')).toBe('青岛');
    expect(vacationCityLabel('青岛')).toBe('青岛市');
    expect(vacationCityLabel('北京市')).toBe('北京市');
  });

  it('从 Tavily 结果中只采纳当前归属地相关通知', () => {
    const ranges = parseVacationRangesFromResults(
      [
        {
          title: '山东16地市中小学2027年暑假时间确定',
          url: 'https://example.com/roundup',
          content: '东营市教育局 2027年7月4日放假，9月1日开学',
        },
        {
          title: '东营市公布2026年中小学秋假时间安排 秋假3天衔接周末享5天假期',
          url: 'https://c.m.163.com/news/a/example.html',
          content: NOTICE_2026_AUTUMN,
          rawContent: NOTICE_2026_AUTUMN,
        },
      ],
      2026,
      '东营',
    );
    expect(ranges.map((r) => r.id)).toEqual(['2026-autumn']);
    expect(ranges[0].sourceUrl).toContain('163.com');

    const qingdaoRanges = parseVacationRangesFromResults(
      [
        {
          title: '东营市公布2026年中小学秋假时间安排',
          url: 'https://example.com/dongying',
          content: NOTICE_2026_AUTUMN,
          rawContent: NOTICE_2026_AUTUMN,
        },
        {
          title: '青岛市教育局公布2026年中小学寒暑假时间安排',
          url: 'https://example.com/qingdao',
          content: NOTICE_2026_SUMMER.replaceAll('东营', '青岛'),
          rawContent: NOTICE_2026_SUMMER.replaceAll('东营', '青岛'),
        },
      ],
      2026,
      '青岛',
    );
    expect(qingdaoRanges.map((r) => r.id)).toEqual([
      '2026-winter',
      '2026-summer',
    ]);
    expect(qingdaoRanges.every((r) => r.scope === '青岛义务教育')).toBe(true);
  });

  it('每月 10 日、20 日调度槽计算', () => {
    expect(getLatestVacationSlotKey(new Date(2026, 11, 9))).toBe('2026-11-20');
    expect(getLatestVacationSlotKey(new Date(2026, 11, 10))).toBe('2026-12-10');
    expect(getLatestVacationSlotKey(new Date(2026, 11, 19))).toBe('2026-12-10');
    expect(getLatestVacationSlotKey(new Date(2026, 11, 20))).toBe('2026-12-20');
    expect(getLatestVacationSlotKey(new Date(2027, 0, 5))).toBe('2026-12-20');
  });

  it('合并假期更新时同 id 覆盖并按日期排序', () => {
    const merged = mergeVacationRanges(
      [
        {
          id: '2027-spring',
          type: 'spring',
          label: '春假',
          short: '春',
          scope: '东营义务教育',
          dates: ['2027-04-01'],
        },
        {
          id: '2027-winter',
          type: 'winter',
          label: '寒假',
          short: '寒',
          scope: '东营义务教育',
          start: '2027-01-23',
          end: '2027-02-21',
        },
      ],
      [
        {
          id: '2027-spring',
          type: 'spring',
          label: '春假',
          short: '春',
          scope: '东营义务教育',
          dates: ['2027-04-01', '2027-04-02', '2027-04-06'],
        },
        {
          id: '2027-summer',
          type: 'summer',
          label: '暑假',
          short: '暑',
          scope: '东营义务教育',
          start: '2027-07-04',
          end: '2027-08-31',
        },
      ],
    );
    expect(merged.map((r) => r.id)).toEqual([
      '2027-winter',
      '2027-spring',
      '2027-summer',
    ]);
    expect(merged[1].dates).toHaveLength(3);
  });

  it('判断假期日期是否一致时忽略备注与来源差异', () => {
    const base = {
      id: '2027-spring',
      type: 'spring' as const,
      label: '春假',
      short: '春',
      scope: '东营义务教育',
      dates: ['2027-04-01', '2027-04-02', '2027-04-06'],
    };
    expect(
      isSameVacationSchedule(base, {
        ...base,
        scope: '东营中小学',
        note: '不同说明',
        sourceUrl: 'https://example.com',
      }),
    ).toBe(true);
    expect(
      isSameVacationSchedule(base, {
        ...base,
        dates: ['2027-04-01'],
      }),
    ).toBe(false);
  });
});
