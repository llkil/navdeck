'use client';

import { Card } from '@astryxdesign/core/Card';
import { VStack } from '@astryxdesign/core/VStack';
import { formatRate } from '@/components/widgets/system-format';
import type { SystemStats, WidgetSize } from '@/types';

interface NetworkSpeedProps {
  stats: SystemStats;
  size?: WidgetSize;
  /** 卡片在网格中的实际列数 / 行数（自定义拖拽尺寸后以实际占位为准） */
  gridCols?: number;
  gridRows?: number;
}

function splitRate(rate: string): { value: string; unit: string } {
  const idx = rate.lastIndexOf(' ');
  if (idx <= 0) return { value: rate, unit: '' };
  return { value: rate.slice(0, idx), unit: rate.slice(idx + 1) };
}

/** 网络速率 widget：实时下行 / 上行速率 */
export function NetworkSpeed({
  stats,
  size = 'M',
  gridCols,
  gridRows,
}: NetworkSpeedProps) {
  const compact = size === 'S';
  // 长条卡（≥2 列且 ≤3 行）：上下行合并到同一行横排，不再上下堆叠。
  // 注意：2×2 / 2×3 自定义尺寸会被 deriveWidgetSize 归为 S 档，这里按实际网格占位判断，
  // 不受 size 档位影响。
  const inline =
    typeof gridCols === 'number' &&
    typeof gridRows === 'number' &&
    gridCols >= 2 &&
    gridRows <= 3;
  // 极矮的长条（仅 2 行高）省掉顶部标题行，把空间留给一排速率
  const hideHeader = inline && (gridRows ?? 0) <= 2;
  const cardPadding = compact || hideHeader || inline ? 3 : 4;

  if (!stats.available) {
    return (
      <Card className="widget-surface" elevation="none" padding={cardPadding}>
        <VStack gap={2} className="h-full min-w-0">
          <span className="widget-kicker">网速</span>
          <span className="nas-widget-legend">
            当前环境不支持读取宿主机指标
          </span>
        </VStack>
      </Card>
    );
  }
  const rx = splitRate(formatRate(stats.netRxBytesPerSec));
  const tx = splitRate(formatRate(stats.netTxBytesPerSec));

  if (inline) {
    const inlineSize = `calc(${hideHeader ? '1.45rem' : '1.6rem'} * var(--widget-fit-scale, 1))`;
    // 速率行：↓ 下行、↑ 上行始终并排在同一行
    const ratesRow = (
      <div className="flex min-w-0 items-baseline justify-between gap-4">
        <span className="flex min-w-0 items-baseline gap-1.5 whitespace-nowrap">
          <span
            className="nas-widget-hero-total"
            style={{ color: 'var(--color-success)' }}
          >
            ↓
          </span>
          <span className="nas-widget-value" style={{ fontSize: inlineSize }}>
            {rx.value}
          </span>
          <span className="nas-widget-hero-total">{rx.unit}</span>
        </span>
        <span className="flex min-w-0 items-baseline gap-1.5 whitespace-nowrap">
          <span
            className="nas-widget-hero-total"
            style={{ color: 'var(--color-warning)' }}
          >
            ↑
          </span>
          <span className="nas-widget-value" style={{ fontSize: inlineSize }}>
            {tx.value}
          </span>
          <span className="nas-widget-hero-total">{tx.unit}</span>
        </span>
      </div>
    );
    return (
      <Card className="widget-surface" elevation="none" padding={cardPadding}>
        <VStack
          gap={1}
          className={`h-full min-w-0 ${hideHeader ? 'justify-center' : 'justify-between'}`}
        >
          {hideHeader ? (
            // 2 行高的极矮长条：标题行与速率合并到同一行，保留「网速」标签不丢失
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <span className="widget-kicker shrink-0 whitespace-nowrap">
                网速
              </span>
              {ratesRow}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="widget-kicker shrink-0 whitespace-nowrap">
                  网速
                </span>
                <span className="nas-widget-legend min-w-0 truncate">实时</span>
              </div>
              {ratesRow}
            </>
          )}
        </VStack>
      </Card>
    );
  }

  return (
    <Card className="widget-surface" elevation="none" padding={cardPadding}>
      <VStack
        gap={compact ? 1.5 : 2}
        className="h-full min-w-0 justify-between"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="widget-kicker shrink-0 whitespace-nowrap">网速</span>
          <span className="nas-widget-legend min-w-0 truncate">实时</span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span
            className="nas-widget-hero-total"
            style={{ color: 'var(--color-success)' }}
          >
            ↓
          </span>
          <span
            className="nas-widget-value"
            style={{
              fontSize: compact
                ? 'calc(1.9rem * var(--widget-fit-scale, 1))'
                : 'calc(2.3rem * var(--widget-fit-scale, 1))',
            }}
          >
            {rx.value}
          </span>
          <span className="nas-widget-hero-total">{rx.unit}</span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span
            className="nas-widget-hero-total"
            style={{ color: 'var(--color-warning)' }}
          >
            ↑
          </span>
          <span
            className="nas-widget-value"
            style={{
              fontSize: compact
                ? 'calc(1.15rem * var(--widget-fit-scale, 1))'
                : 'calc(1.4rem * var(--widget-fit-scale, 1))',
            }}
          >
            {tx.value}
          </span>
          <span className="nas-widget-hero-total">{tx.unit}</span>
        </div>
      </VStack>
    </Card>
  );
}
