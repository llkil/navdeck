import { describe, expect, it } from 'vitest';
import type { WidgetInstance } from '@/types';
import {
  buildWidgetLayout,
  computeWidgetFitScale,
  getWidgetFitReference,
  resolveLayoutMode,
  WIDGET_GRID_FOUR_COLUMN_MIN_WIDTH,
  WIDGET_GRID_TWO_COLUMN_MIN_WIDTH,
} from './widget-grid-layout';

function createInstance(
  id: string,
  order: number,
  size: WidgetInstance['size'],
): WidgetInstance {
  return {
    id,
    widgetKey: 'nas-status',
    order,
    size,
    x: null,
    y: null,
  };
}

describe('widget-grid-layout', () => {
  it('初始按容器宽判定 4 / 2 / 1 列', () => {
    expect(resolveLayoutMode(WIDGET_GRID_FOUR_COLUMN_MIN_WIDTH)).toBe('four');
    expect(resolveLayoutMode(WIDGET_GRID_FOUR_COLUMN_MIN_WIDTH - 1)).toBe(
      'two',
    );
    expect(resolveLayoutMode(WIDGET_GRID_TWO_COLUMN_MIN_WIDTH)).toBe('two');
    expect(resolveLayoutMode(WIDGET_GRID_TWO_COLUMN_MIN_WIDTH - 1)).toBe('one');
  });

  it('列数切换在临界宽度附近保留滞回', () => {
    expect(resolveLayoutMode(1036, 'four')).toBe('four');
    expect(resolveLayoutMode(1035, 'four')).toBe('two');
    expect(resolveLayoutMode(1059, 'two')).toBe('two');
    expect(resolveLayoutMode(1060, 'two')).toBe('four');
    expect(resolveLayoutMode(509, 'two')).toBe('two');
    expect(resolveLayoutMode(507, 'two')).toBe('one');
    expect(resolveLayoutMode(531, 'one')).toBe('one');
    expect(resolveLayoutMode(532, 'one')).toBe('two');
  });

  it('4 列横条按顺序排列小卡', () => {
    const layout = buildWidgetLayout(
      [
        createInstance('a', 0, 'S'),
        createInstance('b', 1, 'S'),
        createInstance('c', 2, 'S'),
        createInstance('d', 3, 'S'),
      ],
      'four',
    );

    expect(layout).toMatchObject([
      { i: 'a', x: 0, y: 0, w: 1, h: 2, maxW: 4 },
      { i: 'b', x: 1, y: 0, w: 1, h: 2, maxW: 4 },
      { i: 'c', x: 2, y: 0, w: 1, h: 2, maxW: 4 },
      { i: 'd', x: 3, y: 0, w: 1, h: 2, maxW: 4 },
    ]);
  });

  it('大卡占用两列，小卡继续填充同行', () => {
    const layout = buildWidgetLayout(
      [
        createInstance('a', 0, 'L'),
        createInstance('b', 1, 'S'),
        createInstance('c', 2, 'S'),
      ],
      'four',
    );

    expect(layout).toMatchObject([
      { i: 'a', x: 0, y: 0, w: 2, h: 4 },
      { i: 'b', x: 2, y: 0, w: 1, h: 2 },
      { i: 'c', x: 3, y: 0, w: 1, h: 2 },
    ]);
  });

  it('2 列模式下 S/M 占半行、L 占整行', () => {
    const layout = buildWidgetLayout(
      [
        createInstance('a', 0, 'S'),
        createInstance('b', 1, 'M'),
        createInstance('c', 2, 'L'),
      ],
      'two',
    );

    expect(layout).toMatchObject([
      { i: 'a', x: 0, y: 0, w: 2, h: 2 },
      { i: 'b', x: 2, y: 0, w: 2, h: 4 },
      { i: 'c', x: 0, y: 4, w: 4, h: 4 },
    ]);
  });

  it('单列退化时让所有卡片占满整行并顺序下排', () => {
    const layout = buildWidgetLayout(
      [createInstance('a', 0, 'S'), createInstance('b', 1, 'M')],
      'one',
    );

    expect(layout).toMatchObject([
      { i: 'a', x: 0, y: 0, w: 4, h: 2 },
      { i: 'b', x: 0, y: 2, w: 4, h: 4 },
    ]);
  });

  it('四角拖动后的自定义宽高优先于 S/M/L 预设，且限制在 1-4 列 / 2-12 行', () => {
    const layout = buildWidgetLayout(
      [
        {
          ...createInstance('a', 0, 'M'),
          x: 0,
          y: 0,
          w: 3,
          h: 6,
        },
        {
          ...createInstance('b', 1, 'S'),
          x: 3,
          y: 0,
          w: 9,
          h: 1,
        },
      ],
      'four',
    );

    expect(layout).toMatchObject([
      { i: 'a', x: 0, y: 0, w: 3, h: 6, minW: 1, maxW: 4, minH: 2, maxH: 12 },
      { i: 'b', x: 3, y: 0, w: 4, h: 2 },
    ]);
  });

  it('calendar 的 L 预设更接近方形（2 列 × 11 行），已有自定义 w/h 时仍以自定义为准', () => {
    const layout = buildWidgetLayout(
      [
        {
          ...createInstance('cal', 0, 'L'),
          widgetKey: 'calendar',
          x: 0,
          y: 0,
        },
        {
          ...createInstance('cal2', 1, 'L'),
          widgetKey: 'calendar',
          x: 2,
          y: 0,
          w: 2,
          h: 4,
        },
      ],
      'four',
    );

    expect(layout).toMatchObject([
      { i: 'cal', x: 0, y: 0, w: 2, h: 11 },
      { i: 'cal2', x: 2, y: 0, w: 2, h: 4 },
    ]);
  });

  it('窄列模式保留自定义高度，多列宽卡自动占满整行', () => {
    const layout = buildWidgetLayout(
      [
        {
          ...createInstance('a', 0, 'M'),
          w: 3,
          h: 5,
        },
        {
          ...createInstance('b', 1, 'M'),
          w: 1,
          h: 3,
        },
      ],
      'two',
    );

    expect(layout).toMatchObject([
      { i: 'a', x: 0, y: 0, w: 4, h: 5 },
      { i: 'b', x: 0, y: 5, w: 2, h: 3 },
    ]);
  });
});

describe('computeWidgetFitScale 卡片长宽自适应', () => {
  const base = {
    containerWidth: 1200,
    rowHeight: 44,
    marginX: 8,
    marginY: 8,
  };

  it('预设尺寸（基准）倍率为 1', () => {
    expect(
      computeWidgetFitScale({
        ...base,
        widgetKey: 'weather',
        size: 'M',
        w: 1,
        h: 4,
      }),
    ).toBe(1);
    expect(
      computeWidgetFitScale({
        ...base,
        widgetKey: 'nas-status',
        size: 'L',
        w: 2,
        h: 4,
      }),
    ).toBe(1);
  });

  it('日历 L 档被压矮（2×5）时按高度等比缩小', () => {
    const ref = getWidgetFitReference('calendar', 'L');
    expect(ref).toEqual({ w: 2, h: 6 });
    const scale = computeWidgetFitScale({
      ...base,
      widgetKey: 'calendar',
      size: 'L',
      w: 2,
      h: 5,
    });
    // 252 / 304 ≈ 0.829
    expect(scale).toBeGreaterThan(0.8);
    expect(scale).toBeLessThan(0.9);
  });

  it('卡片被拉大时放大但有上限 1.3', () => {
    // 3 列宽 × 5 行高相对 L 基准（2×4）：宽高比取较小值 252 / 200 = 1.26
    expect(
      computeWidgetFitScale({
        ...base,
        widgetKey: 'nas-status',
        size: 'L',
        w: 3,
        h: 5,
      }),
    ).toBe(1.26);
    expect(
      computeWidgetFitScale({
        ...base,
        widgetKey: 'nas-status',
        size: 'L',
        w: 4,
        h: 12,
      }),
    ).toBe(1.3);
  });

  it('卡片被压到极小时不小于下限 0.55；容器未测宽时回退 1', () => {
    expect(
      computeWidgetFitScale({
        ...base,
        widgetKey: 'nas-status',
        size: 'L',
        w: 1,
        h: 2,
      }),
    ).toBe(0.55);
    expect(
      computeWidgetFitScale({
        ...base,
        containerWidth: 0,
        widgetKey: 'weather',
        size: 'M',
        w: 1,
        h: 4,
      }),
    ).toBe(1);
  });
});
