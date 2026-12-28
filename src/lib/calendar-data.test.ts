import { describe, expect, it } from 'vitest';
import { getCalendarDayInfo } from './calendar-data';

describe('getCalendarDayInfo 万年历信息', () => {
  it('返回农历与公历节日', () => {
    const info = getCalendarDayInfo(2026, 12, 24);
    expect(info.lunarText).toBe('冬月十六');
    expect(info.festivals).toContain('平安夜');
  });

  it('识别二十四节气', () => {
    const info = getCalendarDayInfo(2026, 12, 22);
    expect(info.jieQi).toBe('冬至');
    expect(info.cellLabel).toBe('冬至');
    expect(info.cellTone).toBe('jieqi');
  });

  it('识别农历节日与除夕优先显示', () => {
    const chuxi = getCalendarDayInfo(2026, 2, 16);
    expect(chuxi.lunarFestivals).toContain('除夕');
    expect(chuxi.cellLabel).toBe('除夕');
    expect(chuxi.cellTone).toBe('holiday');

    const duanwu = getCalendarDayInfo(2026, 6, 19);
    expect(duanwu.lunarFestivals).toContain('端午节');
    expect(duanwu.cellLabel).toBe('端午');
    expect(duanwu.isHolidayOff).toBe(true);
  });

  it('识别法定节假日与调休上班', () => {
    const off = getCalendarDayInfo(2027, 2, 5);
    expect(off.holidayName).toBe('春节');
    expect(off.isHolidayOff).toBe(true);
    expect(off.cellLabel).toBe('除夕');

    const chunjie = getCalendarDayInfo(2027, 2, 6);
    expect(chunjie.holidayName).toBe('春节');
    expect(chunjie.cellLabel).toBe('春节');
    expect(chunjie.cellTone).toBe('holiday');

    const workday = getCalendarDayInfo(2027, 1, 31);
    expect(workday.isAdjustedWorkday).toBe(true);
    expect(workday.cellLabel).toBe('班');
    expect(workday.cellTone).toBe('workday');
  });

  it('识别东营寒暑假与春秋假', () => {
    const winter = getCalendarDayInfo(2027, 1, 23);
    expect(winter.vacation?.label).toBe('寒假');
    expect(winter.vacation?.scope).toBe('东营义务教育');
    expect(winter.cellLabel).toBe('寒');
    expect(winter.cellTone).toBe('vacation');

    const summer = getCalendarDayInfo(2026, 7, 15);
    expect(summer.vacation?.label).toBe('暑假');
    expect(summer.cellLabel).toBe('暑');

    const autumn = getCalendarDayInfo(2026, 11, 12);
    expect(autumn.vacation?.label).toBe('秋假');
    expect(autumn.cellLabel).toBe('秋');

    const spring = getCalendarDayInfo(2027, 4, 1);
    expect(spring.vacation?.label).toBe('春假');
    expect(spring.cellLabel).toBe('春');

    const notSpring = getCalendarDayInfo(2027, 4, 4);
    expect(notSpring.vacation).toBeNull();
  });

  it('远程自动更新数据可覆盖内置节假日与假期', () => {
    const holiday = getCalendarDayInfo(2028, 1, 1, {
      holidaysByYear: {
        '2028': {
          '2028-01-01': { name: '元旦', isOffDay: true },
        },
      },
    });
    expect(holiday.holidayName).toBe('元旦');
    expect(holiday.isHolidayOff).toBe(true);
    expect(holiday.cellTone).toBe('holiday');

    const remoteVacation = getCalendarDayInfo(2027, 7, 15, {
      vacations: [
        {
          id: '2027-summer',
          type: 'summer',
          label: '暑假',
          short: '暑',
          scope: '东营义务教育',
          start: '2027-07-10',
          end: '2027-08-31',
        },
      ],
    });
    expect(remoteVacation.vacation?.label).toBe('暑假');
    expect(remoteVacation.cellLabel).toBe('暑');
  });

  it('二月廿九/三十按农历库正常解析', () => {
    const info = getCalendarDayInfo(2026, 12, 31);
    expect(info.detailText).toContain('农历冬月廿三');
    expect(info.detailText).toContain('干支：');
  });
});
