import type { LayoutItem } from 'react-grid-layout';
import type { WidgetInstance, WidgetSize } from '@/types';

export const WIDGET_GRID_COLUMNS = 4;
export const WIDGET_GRID_MARGIN_X = 8;
/** 四角拖动缩放范围（网格单位）：宽 1-4 列、高 2-12 行（约 96px-616px） */
export const WIDGET_GRID_MIN_W = 1;
export const WIDGET_GRID_MAX_W = WIDGET_GRID_COLUMNS;
export const WIDGET_GRID_MIN_H = 2;
export const WIDGET_GRID_MAX_H = 12;
// 每列至少保留 256px：容器低于 4 列总宽先降 2 列，低于 2 列总宽再降单列。
const WIDGET_GRID_MIN_COLUMN_WIDTH = 256;
// 列数切换滞回：临界宽度附近测宽抖动时避免反复重排。
const WIDGET_GRID_MODE_SWITCH_BUFFER = 12;

export const WIDGET_GRID_FOUR_COLUMN_MIN_WIDTH =
  WIDGET_GRID_COLUMNS * WIDGET_GRID_MIN_COLUMN_WIDTH +
  WIDGET_GRID_MARGIN_X * (WIDGET_GRID_COLUMNS - 1);

export const WIDGET_GRID_TWO_COLUMN_MIN_WIDTH =
  2 * WIDGET_GRID_MIN_COLUMN_WIDTH + WIDGET_GRID_MARGIN_X;

export type WidgetLayoutMode = 'four' | 'two' | 'one';

const SIZE_TO_WH: Record<WidgetSize, { w: number; h: number }> = {
  S: { w: 1, h: 2 },
  M: { w: 1, h: 4 },
  L: { w: 2, h: 4 },
};

/**
 * 个别挂件内容天然偏方形（如月历 6 行 7 列），预设高度单独放宽，
 * 避免两列宽的大卡只有 200px 高显得又扁又挤。仅当实例没有自定义 w/h 时生效。
 */
const WIDGET_SIZE_TO_WH: Record<
  string,
  Partial<Record<WidgetSize, { w: number; h: number }>>
> = {
  calendar: {
    M: { w: 1, h: 5 },
    L: { w: 2, h: 11 },
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

type DimensionInput = {
  widgetKey?: string;
  size: WidgetSize;
  w?: number | null;
  h?: number | null;
};

/** 实例实际占用的网格宽高：优先自定义四角缩放尺寸，缺省回退 S/M/L 预设 */
export function getWidgetDimensions(inst: DimensionInput): {
  w: number;
  h: number;
} {
  const preset =
    (inst.widgetKey
      ? WIDGET_SIZE_TO_WH[inst.widgetKey]?.[inst.size]
      : undefined) ??
    SIZE_TO_WH[inst.size] ??
    SIZE_TO_WH.M;
  return {
    w:
      typeof inst.w === 'number' && Number.isFinite(inst.w)
        ? clamp(inst.w, WIDGET_GRID_MIN_W, WIDGET_GRID_MAX_W)
        : preset.w,
    h:
      typeof inst.h === 'number' && Number.isFinite(inst.h)
        ? clamp(inst.h, WIDGET_GRID_MIN_H, WIDGET_GRID_MAX_H)
        : preset.h,
  };
}

/** 按实际宽高推导组件密度档位：矮卡用 S，宽卡用 L，其余 M（需在支持列表内） */
export function deriveWidgetSize(
  w: number,
  h: number,
  supported: readonly WidgetSize[],
): WidgetSize {
  const preferred: WidgetSize = h <= 3 ? 'S' : w >= 2 ? 'L' : 'M';
  if (supported.includes(preferred)) return preferred;
  if (supported.includes('M')) return 'M';
  if (supported.includes('S')) return 'S';
  return supported[0] ?? 'M';
}

/** 挂件内容自适应缩放：倍率下限 / 上限 */
const WIDGET_FIT_SCALE_MIN = 0.55;
const WIDGET_FIT_SCALE_MAX = 1.3;

/**
 * 自适应缩放的「基准尺寸」：默认取该档位预设大小；
 * 日历按方形月历（6 行 7 列 + 左侧详情栏）单独校准，保证预设 L 档不会撑爆。
 */
export function getWidgetFitReference(
  widgetKey: string,
  size: WidgetSize,
): { w: number; h: number } {
  if (widgetKey === 'calendar') {
    if (size === 'S') return { w: 1, h: 2 };
    if (size === 'L') return { w: 2, h: 6 };
    return { w: 1, h: 5 };
  }
  const preset =
    (widgetKey ? WIDGET_SIZE_TO_WH[widgetKey]?.[size] : undefined) ??
    SIZE_TO_WH[size];
  return preset ?? SIZE_TO_WH.M;
}

export type WidgetFitScaleInput = {
  widgetKey: string;
  size: WidgetSize;
  /** 卡片实际占用的网格宽高（单位：列 / 行） */
  w: number;
  h: number;
  /** 网格容器实测宽度（px） */
  containerWidth: number;
  /** 单行高度（px，随根字号缩放） */
  rowHeight: number;
  marginX?: number;
  marginY?: number;
};

/**
 * 按卡片实际宽高相对基准尺寸的比例计算自适应倍率：
 * 卡片被拉大 → 内容等比放大（最多 1.3 倍）；被压小 → 内容等比缩小（最少 0.55 倍）。
 * 只改字号等内联尺寸，内容项不变，避免小卡里数字和文字互相重叠。
 */
export function computeWidgetFitScale(input: WidgetFitScaleInput): number {
  const {
    widgetKey,
    size,
    w,
    h,
    containerWidth,
    rowHeight,
    marginX = WIDGET_GRID_MARGIN_X,
    marginY = WIDGET_GRID_MARGIN_X,
  } = input;
  if (!(containerWidth > 0) || !(rowHeight > 0) || !(w > 0) || !(h > 0)) {
    return 1;
  }
  const colWidth =
    (containerWidth - marginX * (WIDGET_GRID_COLUMNS - 1)) /
    WIDGET_GRID_COLUMNS;
  if (!(colWidth > 0)) return 1;

  const cardW = w * colWidth + (w - 1) * marginX;
  const cardH = h * rowHeight + (h - 1) * marginY;
  const ref = getWidgetFitReference(widgetKey, size);
  const refW = ref.w * colWidth + (ref.w - 1) * marginX;
  const refH = ref.h * rowHeight + (ref.h - 1) * marginY;
  const ratio = Math.min(cardW / refW, cardH / refH);
  if (!Number.isFinite(ratio) || ratio <= 0) return 1;

  const clamped = Math.min(
    WIDGET_FIT_SCALE_MAX,
    Math.max(WIDGET_FIT_SCALE_MIN, ratio),
  );
  return Math.round(clamped * 100) / 100;
}

/** 每档尺寸在当前列数模式下占的列宽（网格恒为 4 列） */
function spanFor(size: WidgetSize, mode: WidgetLayoutMode) {
  if (mode === 'one') return WIDGET_GRID_COLUMNS;
  if (mode === 'two') return size === 'L' ? WIDGET_GRID_COLUMNS : 2;
  return size === 'L' ? 2 : 1;
}

/**
 * 按容器实测宽解析列数模式（4 / 2 / 1 列），带切换滞回。
 *
 * 只信容器宽，不引入视口断点：容器和视口之间隔着 AppShell
 * 内边距与滚动条，两套阈值混用会出现「容器已放不下 4 列、
 * 视口却仍判宽」的挤压带。
 */
export function resolveLayoutMode(
  containerWidth: number,
  previous?: WidgetLayoutMode,
): WidgetLayoutMode {
  const fourMin = WIDGET_GRID_FOUR_COLUMN_MIN_WIDTH;
  const twoMin = WIDGET_GRID_TWO_COLUMN_MIN_WIDTH;
  const buffer = WIDGET_GRID_MODE_SWITCH_BUFFER;

  switch (previous) {
    case 'four':
      if (containerWidth >= fourMin - buffer) return 'four';
      return containerWidth >= twoMin + buffer ? 'two' : 'one';
    case 'two':
      if (containerWidth >= fourMin + buffer) return 'four';
      return containerWidth >= twoMin - buffer ? 'two' : 'one';
    case 'one':
      if (containerWidth >= fourMin + buffer) return 'four';
      return containerWidth >= twoMin + buffer ? 'two' : 'one';
    default:
      return containerWidth >= fourMin
        ? 'four'
        : containerWidth >= twoMin
          ? 'two'
          : 'one';
  }
}

type Rect = { x: number; y: number; w: number; h: number };

function collides(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  );
}

/** 从左上角逐行扫描第一个放得下 (w×h) 的空位 */
function firstFreeSlot(
  occupied: Rect[],
  w: number,
  h: number,
): { x: number; y: number } {
  for (let y = 0; ; y++) {
    for (let x = 0; x <= WIDGET_GRID_COLUMNS - w; x++) {
      if (!occupied.some((o) => collides({ x, y, w, h }, o))) {
        return { x, y };
      }
    }
  }
}

type PositionInput = {
  id: string;
  widgetKey?: string;
  size: WidgetSize;
  w?: number | null;
  h?: number | null;
  x: number | null;
  y: number | null;
};

/**
 * 为缺坐标的实例回填第一个不碰撞的空位；已定位实例保持不动。
 * 全部缺失时按 order 逐个扫描填充，结果与旧的顺序装箱一致。
 */
export function fillMissingPositions(
  instances: PositionInput[],
): Array<{ id: string; x: number; y: number }> {
  const occupied: Rect[] = [];
  const filled: Array<{ id: string; x: number; y: number }> = [];

  for (const inst of instances) {
    const { w, h } = getWidgetDimensions(inst);
    if (inst.x !== null && inst.y !== null) {
      occupied.push({ x: inst.x, y: inst.y, w, h });
      continue;
    }
    const slot = firstFreeSlot(occupied, w, h);
    occupied.push({ ...slot, w, h });
    filled.push({ id: inst.id, ...slot });
  }

  return filled;
}

/**
 * 布局构建：
 * - 4 列模式：实例坐标直读（自由布局，所见即所得）；缺失坐标回填空位
 * - 2 / 1 列：按 order 光标装箱（自动紧凑，移动端坐标不持久化）
 */
export function buildWidgetLayout(
  instances: Pick<
    WidgetInstance,
    'id' | 'widgetKey' | 'size' | 'x' | 'y' | 'order' | 'w' | 'h'
  >[],
  mode: WidgetLayoutMode,
): LayoutItem[] {
  if (mode === 'four') {
    // 已定位实例保持坐标，缺坐标实例（如新增）回填第一个空位
    const fills = fillMissingPositions(instances);
    return instances.map((inst) => {
      const fill = fills.find((f) => f.id === inst.id);
      const { w, h } = getWidgetDimensions(inst);
      return {
        i: inst.id,
        x: fill ? fill.x : (inst.x ?? 0),
        y: fill ? fill.y : (inst.y ?? 0),
        w,
        h,
        minW: WIDGET_GRID_MIN_W,
        maxW: WIDGET_GRID_MAX_W,
        minH: WIDGET_GRID_MIN_H,
        maxH: WIDGET_GRID_MAX_H,
      };
    });
  }
  return packByOrder(instances, mode);
}

/** 窄列模式 / 兼容回填：按 order 光标装箱（自动紧凑语义） */
function packByOrder(
  instances: Pick<
    WidgetInstance,
    'id' | 'widgetKey' | 'size' | 'order' | 'w' | 'h'
  >[],
  mode: WidgetLayoutMode,
): LayoutItem[] {
  const sorted = [...instances].sort((a, b) => a.order - b.order);
  const result: LayoutItem[] = [];
  let cursorX = 0;
  let cursorY = 0;
  let rowMaxH = 0;

  for (const inst of sorted) {
    const { w: customW, h } = getWidgetDimensions(inst);
    // 窄列模式不让用户左右拖（网格退化为 2/1 列），但保留自定义高度；
    // 宽度：自定义为多列则按整行铺开，否则沿用 S/M 半行、L 整行
    const w =
      mode === 'one'
        ? WIDGET_GRID_COLUMNS
        : customW >= 2
          ? WIDGET_GRID_COLUMNS
          : spanFor(inst.size, mode);
    if (cursorX + w > WIDGET_GRID_COLUMNS) {
      cursorY += rowMaxH;
      cursorX = 0;
      rowMaxH = 0;
    }
    result.push({
      i: inst.id,
      x: cursorX,
      y: cursorY,
      w,
      h,
      minW: WIDGET_GRID_MIN_W,
      maxW: WIDGET_GRID_MAX_W,
      minH: WIDGET_GRID_MIN_H,
      maxH: WIDGET_GRID_MAX_H,
    });
    cursorX += w;
    rowMaxH = Math.max(rowMaxH, h);
    if (cursorX >= WIDGET_GRID_COLUMNS) {
      cursorY += rowMaxH;
      cursorX = 0;
      rowMaxH = 0;
    }
  }

  return result;
}
